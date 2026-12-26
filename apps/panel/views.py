import json
from datetime import timedelta
from django.contrib.auth import get_user_model
from django.db.models import Q
from django.http import JsonResponse
from django.shortcuts import get_object_or_404, render
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAdminUser
from apps.moderation.models import BannedWord, IPBan, ModerationViolation
from .models import AuditLog, PlatformSetting

User = get_user_model()


def _log(actor, action, target="", details=""):
    field_names = {f.name for f in AuditLog._meta.fields}
    kwargs = {}
    if "actor" in field_names:
        kwargs["actor"] = actor
    if "action" in field_names:
        kwargs["action"] = action
    if "target" in field_names:
        kwargs["target"] = str(target)
    elif "target_id" in field_names:
        kwargs["target_id"] = str(target)
    if "details" in field_names:
        kwargs["details"] = details
    elif "metadata" in field_names:
        kwargs["metadata"] = {"target": str(target), "details": details}
    AuditLog.objects.create(**kwargs)


def panel_dashboard(request):
    return render(request, "panel/dashboard.html")


@api_view(["GET"])
@permission_classes([IsAdminUser])
def api_stats(request):
    total_users = User.objects.count()
    banned_users = User.objects.filter(is_active=False).count()

    # Safe counts for optional app models
    active_sessions = 0
    pending_payouts = 0
    vpn_blocks = 0

    try:
        from apps.chat.models import ChatSession
        active_sessions = ChatSession.objects.filter(ended_at__isnull=True).count()
    except Exception:
        pass

    try:
        from apps.earning.models import PayoutRequest
        pending_payouts = PayoutRequest.objects.filter(status="pending").count()
    except Exception:
        pass

    try:
        since_24h = timezone.now() - timedelta(hours=24)
        violations_24h = ModerationViolation.objects.filter(created_at__gte=since_24h).count()
        banned_words_count = BannedWord.objects.filter(is_active=True).count()
    except Exception:
        violations_24h = 0
        banned_words_count = 0

    return JsonResponse({
        "total_users": total_users,
        "banned_users": banned_users,
        "active_sessions": active_sessions,
        "pending_payouts": pending_payouts,
        "vpn_blocks": vpn_blocks,
        "violations_24h": violations_24h,
        "banned_words_count": banned_words_count,
    })


@api_view(["GET"])
@permission_classes([IsAdminUser])
def api_users(request):
    q = request.GET.get("q", "").strip()
    status = request.GET.get("status", "all")

    qs = User.objects.all().order_by("-created_at")
    if q:
        qs = qs.filter(Q(email__icontains=q) | Q(display_name__icontains=q))
    if status == "banned":
        qs = qs.filter(is_active=False)
    elif status == "staff":
        qs = qs.filter(is_staff=True)

    data = []
    for u in qs[:100]:
        profile = getattr(u, "profile", None)
        data.append({
            "id": str(u.pk),
            "email": u.email,
            "display_name": getattr(u, "display_name", u.email.split("@")[0]),
            "role": "Superuser" if u.is_superuser else ("Staff" if u.is_staff else "User"),
            "is_staff": u.is_staff,
            "is_superuser": u.is_superuser,
            "is_banned": not u.is_active,
            "level": getattr(profile, "level", 1),
            "points": getattr(profile, "points", 0),
            "joined": u.created_at.strftime("%Y-%m-%d") if getattr(u, "created_at", None) else "",
        })
    return JsonResponse(data, safe=False)


@api_view(["POST"])
@permission_classes([IsAdminUser])
def api_user_action(request, user_id):
    target = get_object_or_404(User, pk=user_id)
    body = request.data
    action = body.get("action")

    if action == "toggle_ban":
        if target == request.user:
            return JsonResponse({"error": "You cannot ban yourself."}, status=400)
        target.is_active = not target.is_active
        target.save(update_fields=["is_active"])
        _log(request.user, "unban_user" if target.is_active else "ban_user", target.email)

    elif action == "update_user":
        if "display_name" in body and hasattr(target, "display_name"):
            target.display_name = body["display_name"].strip()
        if "is_staff" in body and target != request.user:
            target.is_staff = bool(body["is_staff"])
        target.save()

        profile = getattr(target, "profile", None)
        if profile is not None:
            if "points" in body and hasattr(profile, "points"):
                profile.points = max(0, int(body["points"]))
            if "level" in body and hasattr(profile, "level"):
                profile.level = max(1, int(body["level"]))
            profile.save()
        _log(request.user, "update_user", target.email, json.dumps(body))

    elif action == "reset_device":
        profile = getattr(target, "profile", None)
        if profile and hasattr(profile, "device_id"):
            profile.device_id = ""
            profile.save(update_fields=["device_id"])
        _log(request.user, "reset_device", target.email)

    else:
        return JsonResponse({"error": "Unknown action."}, status=400)

    return JsonResponse({"ok": True})


@api_view(["GET"])
@permission_classes([IsAdminUser])
def api_payouts(request):
    status_filter = request.GET.get("status", "all")
    try:
        from apps.earning.models import PayoutRequest
        qs = PayoutRequest.objects.select_related("user").order_by("-created_at")
        if status_filter != "all":
            qs = qs.filter(status=status_filter)
        data = [{
            "id": str(p.pk),
            "user_email": p.user.email,
            "amount_bdt": float(getattr(p, "amount_bdt", 0)),
            "points": getattr(p, "points", 0),
            "method": getattr(p, "method", "bkash"),
            "account_number": getattr(p, "account_number", ""),
            "account_holder_name": getattr(p, "account_holder_name", ""),
            "status": p.status,
            "created_at": p.created_at.strftime("%Y-%m-%d %H:%M"),
        } for p in qs[:100]]
    except Exception:
        data = []
    return JsonResponse(data, safe=False)


@api_view(["POST"])
@permission_classes([IsAdminUser])
def api_payout_action(request, payout_id):
    from apps.earning.models import PayoutRequest
    payout = get_object_or_404(PayoutRequest, pk=payout_id)
    action = request.data.get("action")
    note = request.data.get("note", "").strip()

    if action == "approve":
        payout.status = "approved"
    elif action == "reject":
        payout.status = "rejected"
    else:
        return JsonResponse({"error": "Invalid action."}, status=400)

    if hasattr(payout, "admin_note"):
        payout.admin_note = note
    payout.save()
    _log(request.user, f"payout_{action}", f"{payout.user.email} (৳{payout.amount_bdt})", note)
    return JsonResponse({"ok": True})


@api_view(["GET", "POST"])
@permission_classes([IsAdminUser])
def api_settings(request):
    cfg = PlatformSetting.get_solo()
    if request.method == "POST":
        d = request.data
        cfg.points_per_hour = int(d.get("points_per_hour", cfg.points_per_hour))
        cfg.points_per_bdt = int(d.get("points_per_bdt", cfg.points_per_bdt))
        cfg.min_payout_bdt = int(d.get("min_payout_bdt", cfg.min_payout_bdt))
        cfg.allow_guest_chat = bool(d.get("allow_guest_chat", cfg.allow_guest_chat))
        cfg.maintenance_mode = bool(d.get("maintenance_mode", cfg.maintenance_mode))
        cfg.save()
        _log(request.user, "update_settings", "PlatformSetting", json.dumps(d))
        return JsonResponse({"ok": True})

    return JsonResponse({
        "points_per_hour": cfg.points_per_hour,
        "points_per_bdt": cfg.points_per_bdt,
        "min_payout_bdt": cfg.min_payout_bdt,
        "allow_guest_chat": cfg.allow_guest_chat,
        "maintenance_mode": cfg.maintenance_mode,
    })


@api_view(["GET"])
@permission_classes([IsAdminUser])
def api_audit_logs(request):
    logs = AuditLog.objects.select_related("actor")[:100]
    data = [{
        "actor": l.actor.email if getattr(l, "actor", None) else "System",
        "action": getattr(l, "action", ""),
        "target": getattr(l, "target", None) or getattr(l, "target_id", "") or "",
        "details": getattr(l, "details", None) or str(getattr(l, "metadata", "")),
        "created_at": l.created_at.isoformat(),
    } for l in logs]
    return JsonResponse(data, safe=False)

@api_view(["GET", "POST"])
@permission_classes([IsAdminUser])
def api_banned_words(request):
    if request.method == "POST":
        word = request.data.get("word", "").strip().lower()
        severity = request.data.get("severity", "block")
        language = request.data.get("language", "en")
        category = request.data.get("category", "profanity")
        valid_languages = {c[0] for c in BannedWord.LANGUAGE_CHOICES}
        valid_categories = {c[0] for c in BannedWord.CATEGORY_CHOICES}
        if language not in valid_languages:
            language = "en"
        if category not in valid_categories:
            category = "profanity"
        if not word:
            return JsonResponse({"error": "Word is required."}, status=400)
        obj, _ = BannedWord.objects.update_or_create(
            word=word,
            defaults={"severity": severity, "language": language, "category": category, "is_active": True},
        )
        _log(request.user, "add_banned_word", obj.word, f"{language}/{category}/{severity}")
        return JsonResponse({"ok": True, "id": obj.id})

    qs = BannedWord.objects.all()
    language = request.GET.get("language", "")
    category = request.GET.get("category", "")
    q = request.GET.get("q", "").strip()
    if language:
        qs = qs.filter(language=language)
    if category:
        qs = qs.filter(category=category)
    if q:
        qs = qs.filter(word__icontains=q)
    data = list(qs.values("id", "word", "severity", "language", "category", "is_active").order_by("-id")[:500])
    return JsonResponse(data, safe=False)


@api_view(["GET"])
@permission_classes([IsAdminUser])
def api_violations(request):
    qs = ModerationViolation.objects.select_related("user").order_by("-created_at")
    data = [{
        "id": v.id,
        "matched_word": v.matched_word,
        "user_email": v.user.email if v.user else "Guest",
        "ip_address": v.ip_address or "",
        "message_text": (v.message_text or "")[:200],
        "created_at": v.created_at.strftime("%Y-%m-%d %H:%M"),
    } for v in qs[:100]]
    return JsonResponse(data, safe=False)


@api_view(["DELETE"])
@permission_classes([IsAdminUser])
def api_banned_word_delete(request, word_id):
    obj = get_object_or_404(BannedWord, pk=word_id)
    _log(request.user, "delete_banned_word", obj.word)
    obj.delete()
    return JsonResponse({"ok": True})


@api_view(["GET", "POST"])
@permission_classes([IsAdminUser])
def api_ip_bans(request):
    if request.method == "POST":
        ip = request.data.get("ip_address", "").strip()
        reason = request.data.get("reason", "Manual ban").strip()
        if not ip:
            return JsonResponse({"error": "IP address is required."}, status=400)
        IPBan.objects.update_or_create(ip_address=ip, defaults={"reason": reason, "expires_at": None})
        _log(request.user, "ban_ip", ip, reason)
        return JsonResponse({"ok": True})

    data = [{
        "id": b.id,
        "ip_address": b.ip_address,
        "reason": b.reason,
        "expires_at": b.expires_at.strftime("%Y-%m-%d %H:%M") if b.expires_at else "Permanent",
    } for b in IPBan.objects.order_by("-created_at")[:100]]
    return JsonResponse(data, safe=False)


@api_view(["DELETE"])
@permission_classes([IsAdminUser])
def api_ip_ban_delete(request, ban_id):
    obj = get_object_or_404(IPBan, pk=ban_id)
    _log(request.user, "unban_ip", obj.ip_address)
    obj.delete()
    return JsonResponse({"ok": True})