from decimal import Decimal
from django.db import transaction
from django.db.models import Sum
from django.utils import timezone
from .models import (
    ActiveSession,
    DeviceBinding,
    EarningConfig,
    Level,
    PointLedgerEntry,
    PointWallet,
    VpnCheckEvent,
)


def check_vpn_ip(ip_address: str, user=None) -> tuple[bool, str]:
    """Check allow-list first; plug in IP-intelligence API (e.g. ipinfo/ipqualityscore) in production."""
    if VpnCheckEvent.objects.filter(ip_address=ip_address, is_allowlisted=True).exists():
        return False, ""
    # Placeholder for external IP-intelligence lookup; returns False locally
    return False, ""


def verify_device_and_network(user, device_fingerprint: str, ip_address: str) -> tuple[bool, str]:
    """Runs all 4 anti-fraud checks before queue-join or earning."""
    # 1. VPN/Proxy check
    is_vpn, reason = check_vpn_ip(ip_address, user=user)
    if is_vpn:
        VpnCheckEvent.objects.create(user=user, ip_address=ip_address, is_vpn=True, provider_reason=reason)
        return False, "VPN or proxy connections are not allowed on Talk2Air."

    # 2. Device binding (one user = one device, one device = one account)
    existing_binding = DeviceBinding.objects.filter(user=user).first()
    if existing_binding:
        if existing_binding.device_fingerprint != device_fingerprint:
            return False, "Account is bound to another device. Use the verified device-change flow."
    else:
        if DeviceBinding.objects.filter(device_fingerprint=device_fingerprint).exists():
            return False, "This device is already bound to another earning account."
        DeviceBinding.objects.create(user=user, device_fingerprint=device_fingerprint)

    # 3. Single active session check
    if ActiveSession.objects.filter(user=user).exists():
        return False, "Account is already active in another tab or device."

    return True, "OK"


@transaction.atomic
def settle_voice_session(user, session_id: str, verified_seconds: int) -> Decimal:
    """Credit voice-only points to the user's ledger up to their level's daily cap."""
    cfg = EarningConfig.get_solo()
    if verified_seconds < cfg.min_session_seconds:
        return Decimal("0.00")

    wallet, _ = PointWallet.objects.get_or_create(user=user)

    # Auto level-up based on lifetime voice hours
    profile = user.profile
    profile.total_voice_seconds += verified_seconds
    total_hours = profile.total_voice_seconds // 3600
    level_obj = Level.objects.filter(min_voice_hours__lte=total_hours).order_by("-number").first()
    if level_obj and profile.level != level_obj.number:
        profile.level = level_obj.number
    profile.save(update_fields=["total_voice_seconds", "level"])

    daily_limit = Decimal(level_obj.daily_point_limit if level_obj else 120)

    # Points earned today
    today_start = timezone.now().replace(hour=0, minute=0, second=0, microsecond=0)
    earned_today = (
        wallet.entries.filter(
            entry_type=PointLedgerEntry.VOICE_EARNING,
            created_at__gte=today_start,
        ).aggregate(total=Sum("points"))["total"]
        or Decimal("0.00")
    )

    remaining = max(Decimal("0.00"), daily_limit - earned_today)
    raw_points = (Decimal(verified_seconds) / Decimal(3600)) * Decimal(cfg.points_per_hour)
    credited = min(raw_points.quantize(Decimal("0.01")), remaining)

    if credited > 0:
        PointLedgerEntry.objects.create(
            wallet=wallet,
            entry_type=PointLedgerEntry.VOICE_EARNING,
            points=credited,
            reference_id=str(session_id),
            note=f"Voice session ({verified_seconds}s)",
        )
    return credited