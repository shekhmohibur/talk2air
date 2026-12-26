from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import FriendMessage, FriendRequest, Friendship
from .serializers import FriendMessageSerializer, FriendRequestSerializer, FriendshipSerializer


class FriendListAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        friends = Friendship.objects.filter(user=request.user).select_related("friend")
        return Response(FriendshipSerializer(friends, many=True).data)


class FriendRequestAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        pending = FriendRequest.objects.filter(receiver=request.user, status=FriendRequest.PENDING)
        return Response(FriendRequestSerializer(pending, many=True).data)

    def post(self, request):
        receiver_id = request.data.get("receiver_id")
        if str(request.user.id) == str(receiver_id):
            return Response({"detail": "Cannot add yourself."}, status=status.HTTP_400_BAD_REQUEST)
        req, created = FriendRequest.objects.get_or_create(sender=request.user, receiver_id=receiver_id)
        if not created:
            return Response({"detail": "Request already exists."}, status=status.HTTP_400_BAD_REQUEST)
        return Response(FriendRequestSerializer(req).data, status=status.HTTP_201_CREATED)


class FriendRequestRespondAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        freq = get_object_or_404(FriendRequest, pk=pk, receiver=request.user, status=FriendRequest.PENDING)
        action = request.data.get("action")  # "accept" or "decline"
        if action == "accept":
            freq.status = FriendRequest.ACCEPTED
            freq.save(update_fields=["status"])
            Friendship.objects.get_or_create(user=freq.sender, friend=freq.receiver)
            Friendship.objects.get_or_create(user=freq.receiver, friend=freq.sender)
            return Response({"detail": "Friend request accepted."})
        elif action == "decline":
            freq.status = FriendRequest.DECLINED
            freq.save(update_fields=["status"])
            return Response({"detail": "Friend request declined."})
        return Response({"detail": "Invalid action."}, status=status.HTTP_400_BAD_REQUEST)


class FriendMessagesAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, friend_id):
        msgs = FriendMessage.objects.filter(
            Q(sender=request.user, receiver_id=friend_id) | Q(sender_id=friend_id, receiver=request.user)
        )
        return Response(FriendMessageSerializer(msgs, many=True).data)

    def post(self, request, friend_id):
        if not Friendship.objects.filter(user=request.user, friend_id=friend_id).exists():
            return Response({"detail": "Not friends with this user."}, status=status.HTTP_403_FORBIDDEN)
        text = (request.data.get("text") or "").strip()
        if not text:
            return Response({"detail": "Message cannot be empty."}, status=status.HTTP_400_BAD_REQUEST)
        msg = FriendMessage.objects.create(sender=request.user, receiver_id=friend_id, text=text)
        return Response(FriendMessageSerializer(msg).data, status=status.HTTP_201_CREATED)