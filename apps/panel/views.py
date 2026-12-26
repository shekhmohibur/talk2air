from decimal import Decimal
from django.contrib.auth import get_user_model
from django.db import transaction
from django.shortcuts import get_object_or_404, render
from django.utils import timezone
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role
from apps.chat.models import TalkSession
from apps.earning.models import (
    DeviceBinding,
    EarningConfig,
    PayoutRequest,
    PointLedgerEntry,
    PointWallet,
    VpnCheckEvent,
)
from .models import AuditLog
from .permissions import IsPanelStaff, log_admin_action

User = get_user_model()


def panel_dashboard(request):
    return render(request, "panel/dashboard.html")


class PanelStatsAPIView(APIView):
    permission_classes = [IsPanelStaff]

    def get(self, request):
        return Response({
            "total_users": User.objects.count(),
            "active_sessions": TalkSession.objects.filter(status=TalkSession.ACTIVE).count(),
            "pending_payouts": PayoutRequest.objects.filter(status=PayoutRequest.PENDING).count(),
            "vpn_blocks": VpnCheckEvent.objects.filter(is_vpn=True).count(),
        })


class PanelUsersAPIView(APIView):
    permission_classes = [IsPanelStaff]

    def get(self, request):
        q = (request.query_params.get("q") or "").strip()
        qs = User.objects.select_related("role", "profile").order_by("-created_at")
        if q:
            qs = qs.filter(email__icontains=q) | qs.filter(display_name__icontains=q)
        data = [
            {
                "id": str(u.id),
                "email": u.email,
                "display_name": u.display_name,
                "role": u.role.code if u.role else "user",
                "is_banned": u.is_banned,
                "level": u.profile.level if hasattr(u, "profile") else 1,
                "created_at": u.created_at,
            }
            for u in qs[:50]
        ]
        return Response(data)


class PanelUserActionAPIView(APIView):
    permission_classes = [IsPanelStaff]

    def post(self, request, user_id):
        target = get_object_or_404(User, id=user_id)
        action = request.data.get("action")

        if action == "toggle_ban":
            target.is_banned = not target.is_banned
            target.save(update_fields=["is_banned"])
            log_admin_action(request, "user.toggle_ban", "User", target.id, {"is_banned": target.is_banned})
            return Response({"is_banned": target.is_banned})

        if action == "reset_device":
            deleted, _ = DeviceBinding.objects.filter(user=target).delete()
            log_admin_action(request, "user.reset_device", "User", target.id, {"unbound": bool(deleted)})
            return Response({"detail": "Device binding cleared."})

        if action == "set_role":
            role_code = request.data.get("role_code")
            role = get_object_or_404(Role, code=role_code)
            target.role = role
            target.save(update_fields=["role"])
            log_admin_action(request, "user.set_role", "User", target.id, {"role": role_code})
            return Response({"role": role.code})

        return Response({"detail": "Unknown action."}, status=status.HTTP_400_BAD_REQUEST)


class PanelPayoutQueueAPIView(APIView):
    permission_classes = [IsPanelStaff]

    def get(self, request):
        payouts = PayoutRequest.objects.select_related("user").order_by("-created_at")[:50]
        data = [
            {
                "id": str(p.id),
                "user_email": p.user.email,
                "points": p.points,
                "amount_bdt": str(p.amount_bdt),
                "method": p.method,
                "account_number": p.account_number,
                "account_holder_name": p.account_holder_name,
                "status": p.status,
                "created_at": p.created_at,
            }
            for p in payouts
        ]
        return Response(data)


class PanelPayoutActionAPIView(APIView):
    permission_classes = [IsPanelStaff]

    @transaction.atomic
    def post(self, request, payout_id):
        payout = get_object_or_404(PayoutRequest, id=payout_id, status=PayoutRequest.PENDING)
        action = request.data.get("action")  # "approve" or "reject"
        note = (request.data.get("note") or "").strip()

        if action == "approve":
            payout.status = PayoutRequest.APPROVED
            payout.admin_note = note
            payout.processed_at = timezone.now()
            payout.save(update_fields=["status", "admin_note", "processed_at"])
            log_admin_action(request, "payout.approve", "PayoutRequest", payout.id, {"note": note})
            return Response({"status": payout.status})

        if action == "reject":
            payout.status = PayoutRequest.REJECTED
            payout.admin_note = note
            payout.processed_at = timezone.now()
            payout.save(update_fields=["status", "admin_note", "processed_at"])
            # Refund points back to wallet ledger
            wallet, _ = PointWallet.objects.get_or_create(user=payout.user)
            PointLedgerEntry.objects.create(
                wallet=wallet,
                entry_type=PointLedgerEntry.ADMIN_ADJUST,
                points=Decimal(payout.points),
                reference_id=str(payout.id),
                note=f"Payout rejected refund: {note}",
            )
            log_admin_action(request, "payout.reject", "PayoutRequest", payout.id, {"note": note})
            return Response({"status": payout.status})

        return Response({"detail": "Invalid action."}, status=status.HTTP_400_BAD_REQUEST)


class PanelEarningConfigAPIView(APIView):
    permission_classes = [IsPanelStaff]

    def get(self, request):
        cfg = EarningConfig.get_solo()
        return Response({
            "points_per_hour": cfg.points_per_hour,
            "points_per_bdt": cfg.points_per_bdt,
            "min_session_seconds": cfg.min_session_seconds,
            "min_payout_points": cfg.min_payout_points,
            "voice_only": cfg.voice_only,
        })

    def post(self, request):
        cfg = EarningConfig.get_solo()
        for field in ("points_per_hour", "points_per_bdt", "min_session_seconds", "min_payout_points"):
            if field in request.data:
                setattr(cfg, field, int(request.data[field]))
        if "voice_only" in request.data:
            cfg.voice_only = bool(request.data["voice_only"])
        cfg.save()
        log_admin_action(request, "earning.update_config", "EarningConfig", cfg.id, request.data)
        return Response({"detail": "Earning settings updated."})


class PanelAuditLogAPIView(APIView):
    permission_classes = [IsPanelStaff]

    def get(self, request):
        logs = AuditLog.objects.select_related("actor")[:50]
        return Response([
            {
                "id": str(l.id),
                "actor": l.actor.email if l.actor else "System",
                "action": l.action,
                "target": f"{l.target_type}:{l.target_id}",
                "details": l.details,
                "created_at": l.created_at,
            }
            for l in logs
        ])