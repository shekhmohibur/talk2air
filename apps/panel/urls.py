from django.urls import path
from . import views

urlpatterns = [
    path("", views.panel_dashboard, name="panel_dashboard"),
    path("api/stats/", views.api_stats, name="panel_stats"),
    path("api/users/", views.api_users, name="panel_users"),
    path("api/users/<str:user_id>/action/", views.api_user_action, name="panel_user_action"),
    path("api/payouts/", views.api_payouts, name="panel_payouts"),
    path("api/payouts/<str:payout_id>/action/", views.api_payout_action, name="panel_payout_action"),
    path("api/settings/", views.api_settings, name="panel_settings"),
    path("api/audit-logs/", views.api_audit_logs, name="panel_audit_logs"),
    path("api/moderation/words/", views.api_banned_words, name="panel_banned_words"),
    path("api/moderation/words/<int:word_id>/", views.api_banned_word_delete, name="panel_banned_word_delete"),
    path("api/moderation/ip-bans/", views.api_ip_bans, name="panel_ip_bans"),
    path("api/moderation/ip-bans/<int:ban_id>/", views.api_ip_ban_delete, name="panel_ip_ban_delete"),
    path("api/moderation/violations/", views.api_violations, name="panel_violations"),
]