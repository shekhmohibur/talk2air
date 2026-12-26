from django.urls import path
from . import views

urlpatterns = [
    path("wallet/", views.WalletAPIView.as_view(), name="api_wallet"),
    path("payout/", views.PayoutRequestAPIView.as_view(), name="api_payout"),
]