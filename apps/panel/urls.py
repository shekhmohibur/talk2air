from django.urls import path
from . import views

urlpatterns = [
    path("", views.panel_dashboard, name="panel_dashboard"),
    path("api/stats/", views.PanelStatsAPIView.as_view(), name="panel_api_stats"),
    path("api/users/", views.PanelUsersAPIView.as_view(), name="panel_api_users"),
    path("api/users/<uuid:user_id>/action/", views.PanelUserActionAPIView.as_view(), name="panel_api_user_action"),
    path("api/payouts/", views.PanelPayoutQueueAPIView.as_view(), name="panel_api_payouts"),
    path("api/payouts/<uuid:payout_id>/action/", views.PanelPayoutActionAPIView.as_view(), name="panel_api_payout_action"),
    path("api/earning-config/", views.PanelEarningConfigAPIView.as_view(), name="panel_api_earning_config"),
    path("api/audit-logs/", views.PanelAuditLogAPIView.as_view(), name="panel_api_audit_logs"),
]