from django.contrib import admin

from .models import BannedWord, IPBan, ModerationViolation


@admin.register(BannedWord)
class BannedWordAdmin(admin.ModelAdmin):
    list_display = ("word", "language", "category", "severity", "is_active", "created_at")
    list_filter = ("language", "category", "severity", "is_active")
    search_fields = ("word",)
    list_editable = ("severity", "is_active")


@admin.register(IPBan)
class IPBanAdmin(admin.ModelAdmin):
    list_display = ("ip_address", "reason", "expires_at", "created_at")
    search_fields = ("ip_address", "reason")


@admin.register(ModerationViolation)
class ModerationViolationAdmin(admin.ModelAdmin):
    list_display = ("matched_word", "user", "ip_address", "created_at")
    list_filter = ("created_at",)
    search_fields = ("matched_word", "message_text", "ip_address")
    readonly_fields = ("user", "ip_address", "matched_word", "message_text", "created_at")
