import json
import random
import uuid
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async
from django.utils import timezone
from .models import ChatMessage, TalkSession
from apps.moderation.utils import check_message, is_user_or_ip_banned

# In-memory queue for local dev; swap to Redis list in production
WAITING_QUEUES = {"voice": [], "text": []}
ACTIVE_ROOMS = {}


def _get_client_ip(scope):
    headers = dict(scope.get("headers", []))
    xff = headers.get(b"x-forwarded-for")
    if xff:
        return xff.decode().split(",")[0].strip()
    client = scope.get("client")
    return client[0] if client else None


class ChatConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        self.client_ip = _get_client_ip(self.scope)
        self.user = self.scope.get("user")
        if await database_sync_to_async(is_user_or_ip_banned)(self.user, self.client_ip):
            await self.close(code=4003)
            return

        self.mode = self.scope["url_route"]["kwargs"]["mode"]
        self.peer_id = str(self.user.id) if (self.user and self.user.is_authenticated) else f"guest_{uuid.uuid4().hex[:8]}"
        self.display_name = self.user.display_name if (self.user and self.user.is_authenticated) else f"Guest{random.randint(1000, 9999)}"
        self.room_group_name = None
        self.session_id = None

        await self.accept()
        await self.send_json({
            "type": "presence.ready",
            "peer_id": self.peer_id,
            "display_name": self.display_name,
            "mode": self.mode,
        })

    async def disconnect(self, close_code):
        if hasattr(self, "mode"):
            self._remove_from_queue()
        if hasattr(self, "room_group_name"):
            await self._leave_room(reason="disconnect")

    async def receive(self, text_data):
        data = json.loads(text_data)
        event_type = data.get("type")

        if event_type == "queue.join":
            await self._join_queue()
        elif event_type == "queue.leave":
            self._remove_from_queue()
            await self.send_json({"type": "queue.left"})
        elif event_type in ("webrtc.offer", "webrtc.answer", "webrtc.ice"):
            if self.room_group_name:
                await self.channel_layer.group_send(
                    self.room_group_name,
                    {"type": "relay.signal", "payload": data, "sender": self.peer_id},
                )
        elif event_type == "chat.message":
            text = (data.get("text") or "").strip()
            if not text or not self.room_group_name:
                return

            result = await database_sync_to_async(check_message)(
                text, self.user, self.client_ip
            )

            if result["action"] == "ban":
                await self.send_json({"type": "moderation.banned", "reason": result["reason"]})
                await self._leave_room(reason="banned")
                await self.close(code=4003)
                return

            if result["action"] == "block":
                await self.send_json({"type": "moderation.warning", "message": result["reason"]})
                return

            if result["action"] == "warn":
                text = result["text"]
                await self.send_json({
                    "type": "moderation.warning",
                    "message": f"Watch your language (Strike {result['strikes']}/3).",
                })

            if self.session_id:
                await self._save_message(self.session_id, self.peer_id, text)
            await self.channel_layer.group_send(
                self.room_group_name,
                {
                    "type": "relay.chat",
                    "sender": self.peer_id,
                    "display_name": self.display_name,
                    "text": text,
                },
            )
        elif event_type == "chat.typing":
            if self.room_group_name:
                await self.channel_layer.group_send(
                    self.room_group_name,
                    {"type": "relay.typing", "sender": self.peer_id, "is_typing": bool(data.get("is_typing"))},
                )
        elif event_type in ("game.move", "game.reset"):
            if self.room_group_name:
                await self.channel_layer.group_send(
                    self.room_group_name,
                    {"type": "relay.game", "payload": data, "sender": self.peer_id},
                )
        elif event_type in ("call.end", "call.next"):
            await self._leave_room(reason=event_type)
            if event_type == "call.next":
                await self._join_queue()

    async def _join_queue(self):
        self._remove_from_queue()
        queue = WAITING_QUEUES[self.mode]

        # Find first waiting stranger who is not self
        partner = None
        for idx, entry in enumerate(queue):
            if entry["peer_id"] != self.peer_id:
                partner = queue.pop(idx)
                break

        if partner:
            session = await self._create_session(self.mode, partner["peer_id"], self.peer_id)
            room_name = f"room_{session.id.hex}"
            self.session_id = str(session.id)
            self.room_group_name = room_name

            await self.channel_layer.group_add(room_name, self.channel_name)
            await self.channel_layer.group_add(room_name, partner["channel_name"])

            # Notify both peers (partner initiates WebRTC offer)
            await self.channel_layer.send(
                partner["channel_name"],
                {
                    "type": "match.established",
                    "room_name": room_name,
                    "session_id": self.session_id,
                    "partner_name": self.display_name,
                    "is_initiator": True,
                },
            )
            await self.send_json({
                "type": "match.found",
                "session_id": self.session_id,
                "partner_name": partner["display_name"],
                "is_initiator": False,
            })
        else:
            queue.append({
                "peer_id": self.peer_id,
                "display_name": self.display_name,
                "channel_name": self.channel_name,
            })
            await self.send_json({"type": "queue.waiting"})

    async def _leave_room(self, reason="ended"):
        if self.room_group_name:
            room = self.room_group_name
            session_id = self.session_id
            self.room_group_name = None
            self.session_id = None

            await self.channel_layer.group_send(
                room,
                {"type": "relay.ended", "sender": self.peer_id, "reason": reason},
            )
            await self.channel_layer.group_discard(room, self.channel_name)
            if session_id:
                await self._end_session(session_id, reason)

    def _remove_from_queue(self):
        WAITING_QUEUES[self.mode] = [
            e for e in WAITING_QUEUES[self.mode] if e["channel_name"] != self.channel_name
        ]

    # Group event handlers
    async def match_established(self, event):
        self.room_group_name = event["room_name"]
        self.session_id = event["session_id"]
        await self.send_json({
            "type": "match.found",
            "session_id": event["session_id"],
            "partner_name": event["partner_name"],
            "is_initiator": event["is_initiator"],
        })

    async def relay_signal(self, event):
        if event["sender"] != self.peer_id:
            await self.send_json(event["payload"])

    async def relay_chat(self, event):
        await self.send_json({
            "type": "chat.message",
            "is_self": event["sender"] == self.peer_id,
            "display_name": event["display_name"],
            "text": event["text"],
        })

    async def relay_typing(self, event):
        if event["sender"] != self.peer_id:
            await self.send_json({"type": "chat.typing", "is_typing": event["is_typing"]})

    async def relay_game(self, event):
        await self.send_json(event["payload"])

    async def relay_ended(self, event):
        if event["sender"] != self.peer_id:
            if self.room_group_name:
                await self.channel_layer.group_discard(self.room_group_name, self.channel_name)
                self.room_group_name = None
                self.session_id = None
            await self.send_json({"type": "call.ended", "reason": event["reason"]})

    async def send_json(self, content):
        await self.send(text_data=json.dumps(content))

    # DB helpers
    @database_sync_to_async
    def _create_session(self, mode, peer_a, peer_b):
        return TalkSession.objects.create(mode=mode, guest_a_id=peer_a, guest_b_id=peer_b)

    @database_sync_to_async
    def _end_session(self, session_id, reason):
        session = TalkSession.objects.filter(id=session_id, status=TalkSession.ACTIVE).first()
        if session:
            now = timezone.now()
            session.status = TalkSession.ENDED
            session.ended_at = now
            session.duration_seconds = int((now - session.started_at).total_seconds())
            session.end_reason = reason
            session.save(update_fields=["status", "ended_at", "duration_seconds", "end_reason"])

    @database_sync_to_async
    def _save_message(self, session_id, sender_id, text):
        ChatMessage.objects.create(session_id=session_id, sender_id=sender_id, text=text)