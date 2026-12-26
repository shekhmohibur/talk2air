from django.urls import path
from . import views

urlpatterns = [
    path("plans/", views.PremiumPlansAPIView.as_view(), name="api_premium_plans"),
    path("redeem/", views.RedeemPremiumWithPointsAPIView.as_view(), name="api_premium_redeem"),
    path("manual-payment/", views.ManualPaymentSubmitAPIView.as_view(), name="api_manual_payment"),
    path("manual-payment/<uuid:payment_id>/verify/", views.AdminManualPaymentVerifyAPIView.as_view(), name="api_manual_payment_verify"),
]