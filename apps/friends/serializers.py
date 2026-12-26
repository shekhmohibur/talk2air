from rest_framework import serializers
from .models import FriendMessage, FriendRequest, Friendship


class FriendRequestSerializer(serializers.ModelSerializer):
    sender_name = serializers.CharField(source="sender.display_name", read_only=True)
    receiver_name = serializers.CharField(source="receiver.display_name", read_only=True)

    class Meta:
        model = FriendRequest
        fields = ["id", "sender", "sender_name", "receiver", "receiver_name", "status", "created_at"]
        read_only_fields = ["sender", "status"]


class FriendshipSerializer(serializers.ModelSerializer):
    friend_id = serializers.UUIDField(source="friend.id", read_only=True)
    friend_name = serializers.CharField(source="friend.display_name", read_only=True)

    class Meta:
        model = Friendship
        fields = ["id", "friend_id", "friend_name", "created_at"]


class FriendMessageSerializer(serializers.ModelSerializer):
    sender_name = serializers.CharField(source="sender.display_name", read_only=True)

    class Meta:
        model = FriendMessage
        fields = ["id", "sender", "sender_name", "receiver", "text", "is_read", "created_at"]
        read_only_fields = ["sender", "is_read"]