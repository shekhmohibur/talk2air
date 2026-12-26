from django.conf import settings
from django.db import models
from django.utils import timezone


class BannedWord(models.Model):
    SEVERITY_CHOICES = [
        ("warn", "Mask & Warn (+1 strike)"),
        ("block", "Block Message (+1 strike)"),
        ("ban", "Instant Ban"),
    ]
    LANGUAGE_CHOICES = [
        ("en", "English"),
        ("bn", "Bangla (বাংলা)"),
        ("bn-roman", "Banglish (Romanized Bangla)"),
    ]
    CATEGORY_CHOICES = [
        ("profanity", "Profanity / Abuse"),
        ("sexual", "Sexual / Explicit"),
        ("spam", "Spam / Scam"),
        ("other", "Other"),
    ]
    word = models.CharField(max_length=100, unique=True)
    severity = models.CharField(max_length=10, choices=SEVERITY_CHOICES, default="block")
    language = models.CharField(max_length=10, choices=LANGUAGE_CHOICES, default="en")
    category = models.CharField(max_length=10, choices=CATEGORY_CHOICES, default="profanity")
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        self.word = self.word.strip().lower()
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.word} ({self.severity})"


class IPBan(models.Model):
    ip_address = models.GenericIPAddressField(unique=True)
    reason = models.CharField(max_length=255, blank=True)
    expires_at = models.DateTimeField(null=True, blank=True)  # Null = permanent
    created_at = models.DateTimeField(auto_now_add=True)

    def is_expired(self):
        return self.expires_at is not None and timezone.now() >= self.expires_at

    def __str__(self):
        return f"{self.ip_address} ({'perm' if not self.expires_at else self.expires_at})"


class ModerationViolation(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    matched_word = models.CharField(max_length=100)
    message_text = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]