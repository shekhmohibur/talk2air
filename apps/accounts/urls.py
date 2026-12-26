from django.urls import path
from . import views

urlpatterns = [
    path("register/", views.RegisterAPIView.as_view(), name="api_register"),
    path("me/", views.MeAPIView.as_view(), name="api_me"),
]