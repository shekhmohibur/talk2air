import uuid
from django.conf import settings
from django.db import models

class PlatformSetting(models.Model):
    points_per_hour = models.PositiveIntegerField(default=30)
    points_per_bdt = models.PositiveIntegerField(default=20)  # 100 pts = 5 BDT
    min_payout_bdt = models.PositiveIntegerField(default=50)
    allow_guest_chat = models.BooleanField(default=True)
    maintenance_mode = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)

    @classmethod
    def get_solo(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj

class AuditLog(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="audit_logs")
    action = models.CharField(max_length=80)         # e.g., "payout.approve", "user.ban", "earning.update"
    target_type = models.CharField(max_length=50)    # e.g., "PayoutRequest", "User"
    target_id = models.CharField(max_length=64, blank=True)
    details = models.JSONField(default=dict, blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.action} by {self.actor} on {self.target_type}:{self.target_id}"