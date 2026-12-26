import uuid
from django.conf import settings
from django.db import models
from django.utils import timezone


class PremiumPlan(models.Model):
    MONTHLY = "monthly"
    YEARLY = "yearly"
    CODE_CHOICES = [(MONTHLY, "Monthly"), (YEARLY, "Yearly")]

    code = models.CharField(max_length=20, unique=True, choices=CODE_CHOICES)
    name = models.CharField(max_length=60)
    price_bdt = models.PositiveIntegerField()
    price_points = models.PositiveIntegerField()
    duration_days = models.PositiveIntegerField()
    is_active = models.BooleanField(default=True)

    def __str__(self):
        return f"{self.name} (BDT {self.price_bdt} / {self.price_points} pts)"


class Subscription(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="subscriptions")
    plan = models.ForeignKey(PremiumPlan, on_delete=models.PROTECT)
    source = models.CharField(max_length=20, default="points")  # "points" or "manual_payment"
    started_at = models.DateTimeField(default=timezone.now)
    expires_at = models.DateTimeField()
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["-expires_at"]

    @property
    def is_valid(self):
        return self.is_active and self.expires_at > timezone.now()


class ManualPaymentRequest(models.Model):
    # Locked manual payment methods (no auto gateway)
    BKASH = "bkash"
    NAGAD = "nagad"
    ROCKET = "rocket"
    BANK = "bank"
    VISA_DEBIT = "visa_debit"
    BINANCE = "binance"

    METHOD_CHOICES = [
        (BKASH, "bKash (BD)"),
        (NAGAD, "Nagad (BD)"),
        (ROCKET, "Rocket (BD)"),
        (BANK, "Bank Transfer (BD)"),
        (VISA_DEBIT, "Visa / Debit Card (Foreign)"),
        (BINANCE, "Binance (Foreign)"),
    ]

    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"
    STATUS_CHOICES = [(PENDING, "Pending"), (APPROVED, "Approved"), (REJECTED, "Rejected")]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="manual_payments")
    plan = models.ForeignKey(PremiumPlan, on_delete=models.PROTECT)
    method = models.CharField(max_length=20, choices=METHOD_CHOICES)
    amount_bdt = models.PositiveIntegerField()
    sender_account = models.CharField(max_length=120)
    transaction_id = models.CharField(max_length=120, unique=True)
    screenshot = models.ImageField(upload_to="payment_proofs/", blank=True, null=True)
    status = models.CharField(max_length=16, choices=STATUS_CHOICES, default=PENDING)
    admin_note = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    processed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]