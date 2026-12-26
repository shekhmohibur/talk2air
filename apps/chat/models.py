import uuid
from django.conf import settings
from django.db import models


class TalkSession(models.Model):
    VOICE = "voice"
    TEXT = "text"
    MODE_CHOICES = [(VOICE, "Voice"), (TEXT, "Text")]

    ACTIVE = "active"
    ENDED = "ended"
    STATUS_CHOICES = [(ACTIVE, "Active"), (ENDED, "Ended")]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    mode = models.CharField(max_length=10, choices=MODE_CHOICES)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default=ACTIVE)

    user_a = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="sessions_as_a"
    )
    user_b = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="sessions_as_b"
    )
    guest_a_id = models.CharField(max_length=64, blank=True)
    guest_b_id = models.CharField(max_length=64, blank=True)

    started_at = models.DateTimeField(auto_now_add=True)
    ended_at = models.DateTimeField(null=True, blank=True)
    duration_seconds = models.PositiveIntegerField(default=0)
    end_reason = models.CharField(max_length=40, blank=True)

    def __str__(self):
        return f"{self.mode} session {self.id}"


class ChatMessage(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    session = models.ForeignKey(TalkSession, on_delete=models.CASCADE, related_name="messages")
    sender_id = models.CharField(max_length=64)  # User UUID or guest_id
    text = models.TextField(max_length=1000)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]