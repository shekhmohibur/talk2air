import uuid
from decimal import Decimal
from django.conf import settings
from django.db import models
from django.db.models import Sum


class EarningConfig(models.Model):
    """Admin-editable earning rates, seeded with locked defaults."""
    points_per_hour = models.PositiveIntegerField(default=30)          # 0.5 pts/min
    points_per_bdt = models.PositiveIntegerField(default=20)           # 100 pts = BDT 5
    min_session_seconds = models.PositiveIntegerField(default=60)
    min_payout_points = models.PositiveIntegerField(default=1000)      # BDT 50
    voice_only = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)

    @classmethod
    def get_solo(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj


class Level(models.Model):
    number = models.PositiveSmallIntegerField(unique=True)
    min_voice_hours = models.PositiveIntegerField()
    daily_point_limit = models.PositiveIntegerField()

    class Meta:
        ordering = ["number"]

    def __str__(self):
        return f"Level {self.number} ({self.min_voice_hours}h · {self.daily_point_limit} pts/day)"


class PointWallet(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="wallet")
    created_at = models.DateTimeField(auto_now_add=True)

    @property
    def balance_points(self) -> Decimal:
        total = self.entries.aggregate(total=Sum("points"))["total"]
        return total or Decimal("0.00")

    @property
    def balance_bdt(self) -> Decimal:
        cfg = EarningConfig.get_solo()
        return (self.balance_points / Decimal(cfg.points_per_bdt)).quantize(Decimal("0.01"))


class PointLedgerEntry(models.Model):
    VOICE_EARNING = "voice_earning"
    GOAL_BONUS = "goal_bonus"
    TASK_BONUS = "task_bonus"
    PAYOUT_DEBIT = "payout_debit"
    PREMIUM_REDEEM = "premium_redeem"
    ADMIN_ADJUST = "admin_adjust"
    FRAUD_VOID = "fraud_void"

    ENTRY_TYPES = [
        (VOICE_EARNING, "Voice Call Earning"),
        (GOAL_BONUS, "Goal Bonus"),
        (TASK_BONUS, "Task Bonus"),
        (PAYOUT_DEBIT, "Payout Withdrawal"),
        (PREMIUM_REDEEM, "Premium Redemption"),
        (ADMIN_ADJUST, "Admin Adjustment"),
        (FRAUD_VOID, "Fraud Reversal"),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    wallet = models.ForeignKey(PointWallet, on_delete=models.CASCADE, related_name="entries")
    entry_type = models.CharField(max_length=24, choices=ENTRY_TYPES)
    points = models.DecimalField(max_digits=10, decimal_places=2)  # Positive = credit, Negative = debit
    reference_id = models.CharField(max_length=64, blank=True)     # Session ID, Payout ID, etc.
    note = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class PayoutRequest(models.Model):
    BKASH = "bkash"
    NAGAD = "nagad"
    ROCKET = "rocket"
    BANK = "bank"
    METHOD_CHOICES = [
        (BKASH, "bKash"),
        (NAGAD, "Nagad"),
        (ROCKET, "Rocket"),
        (BANK, "Bank Transfer"),
    ]

    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"
    STATUS_CHOICES = [(PENDING, "Pending"), (APPROVED, "Approved"), (REJECTED, "Rejected")]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="payout_requests")
    points = models.PositiveIntegerField()
    amount_bdt = models.DecimalField(max_digits=10, decimal_places=2)
    method = models.CharField(max_length=20, choices=METHOD_CHOICES)
    account_number = models.CharField(max_length=80)
    account_holder_name = models.CharField(max_length=120)
    status = models.CharField(max_length=16, choices=STATUS_CHOICES, default=PENDING)
    admin_note = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    processed_at = models.DateTimeField(null=True, blank=True)


# --- Anti-Fraud System Models ---

class DeviceBinding(models.Model):
    """1. One user = one bound device; one device = one earning account."""
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="device_binding")
    device_fingerprint = models.CharField(max_length=128, unique=True)
    bound_at = models.DateTimeField(auto_now_add=True)
    last_seen_at = models.DateTimeField(auto_now=True)


class ActiveSession(models.Model):
    """2. Single active session lock (blocks second tab/device)."""
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="active_session")
    session_token = models.CharField(max_length=64)
    ip_address = models.GenericIPAddressField()
    started_at = models.DateTimeField(auto_now_add=True)
    last_heartbeat = models.DateTimeField(auto_now=True)


class VpnCheckEvent(models.Model):
    """4. VPN/proxy detection log & admin allow-list."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)
    ip_address = models.GenericIPAddressField()
    is_vpn = models.BooleanField(default=False)
    provider_reason = models.CharField(max_length=120, blank=True)
    is_allowlisted = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)