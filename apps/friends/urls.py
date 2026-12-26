from django.urls import path
from . import views

urlpatterns = [
    path("", views.FriendListAPIView.as_view(), name="friend_list"),
    path("requests/", views.FriendRequestAPIView.as_view(), name="friend_requests"),
    path("requests/<uuid:pk>/respond/", views.FriendRequestRespondAPIView.as_view(), name="friend_request_respond"),
    path("<uuid:friend_id>/messages/", views.FriendMessagesAPIView.as_view(), name="friend_messages"),
]