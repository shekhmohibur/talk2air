from datetime import timedelta
from decimal import Decimal
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.earning.models import PointLedgerEntry, PointWallet
from apps.panel.permissions import IsPanelStaff, log_admin_action
from .models import ManualPaymentRequest, PremiumPlan, Subscription


def activate_subscription(user, plan: PremiumPlan, source: str) -> Subscription:
    now = timezone.now()
    current = Subscription.objects.filter(user=user, is_active=True, expires_at__gt=now).first()
    start = current.expires_at if current else now
    return Subscription.objects.create(
        user=user,
        plan=plan,
        source=source,
        started_at=now,
        expires_at=start + timedelta(days=plan.duration_days),
        is_active=True,
    )


class PremiumPlansAPIView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        plans = list(
            PremiumPlan.objects.filter(is_active=True).values(
                "code", "name", "price_bdt", "price_points", "duration_days"
            )
        )
        return Response({"plans": plans})


class RedeemPremiumWithPointsAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def post(self, request):
        plan = get_object_or_404(PremiumPlan, code=request.data.get("plan_code"), is_active=True)
        wallet, _ = PointWallet.objects.get_or_create(user=request.user)

        if wallet.balance_points < Decimal(plan.price_points):
            return Response(
                {"detail": f"Need {plan.price_points} points to redeem {plan.name}."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        sub = activate_subscription(request.user, plan, source="points")
        PointLedgerEntry.objects.create(
            wallet=wallet,
            entry_type=PointLedgerEntry.PREMIUM_REDEEM,
            points=-Decimal(plan.price_points),
            reference_id=str(sub.id),
            note=f"Redeemed {plan.name}",
        )
        return Response({"subscription_id": str(sub.id), "expires_at": sub.expires_at}, status=status.HTTP_201_CREATED)


class ManualPaymentSubmitAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        plan = get_object_or_404(PremiumPlan, code=request.data.get("plan_code"), is_active=True)
        method = request.data.get("method")
        valid_methods = {c[0] for c in ManualPaymentRequest.METHOD_CHOICES}
        if method not in valid_methods:
            return Response({"detail": "Unsupported payment method."}, status=status.HTTP_400_BAD_REQUEST)

        sender_account = (request.data.get("sender_account") or "").strip()
        tx_id = (request.data.get("transaction_id") or "").strip()
        if not (sender_account and tx_id):
            return Response({"detail": "Sender account and transaction ID are required."}, status=status.HTTP_400_BAD_REQUEST)

        if ManualPaymentRequest.objects.filter(transaction_id=tx_id).exists():
            return Response({"detail": "This transaction ID was already submitted."}, status=status.HTTP_400_BAD_REQUEST)

        req = ManualPaymentRequest.objects.create(
            user=request.user,
            plan=plan,
            method=method,
            amount_bdt=plan.price_bdt,
            sender_account=sender_account,
            transaction_id=tx_id,
            screenshot=request.FILES.get("screenshot"),
        )
        return Response({"id": str(req.id), "status": req.status}, status=status.HTTP_201_CREATED)


class AdminManualPaymentVerifyAPIView(APIView):
    permission_classes = [IsPanelStaff]

    @transaction.atomic
    def post(self, request, payment_id):
        req = get_object_or_404(ManualPaymentRequest, id=payment_id, status=ManualPaymentRequest.PENDING)
        action = request.data.get("action")  # "approve" or "reject"
        note = (request.data.get("note") or "").strip()

        if action == "approve":
            req.status = ManualPaymentRequest.APPROVED
            req.admin_note = note
            req.processed_at = timezone.now()
            req.save(update_fields=["status", "admin_note", "processed_at"])
            sub = activate_subscription(req.user, req.plan, source="manual_payment")
            log_admin_action(request, "manual_payment.approve", "ManualPaymentRequest", req.id, {"sub_id": str(sub.id)})
            return Response({"status": req.status, "expires_at": sub.expires_at})

        if action == "reject":
            req.status = ManualPaymentRequest.REJECTED
            req.admin_note = note
            req.processed_at = timezone.now()
            req.save(update_fields=["status", "admin_note", "processed_at"])
            log_admin_action(request, "manual_payment.reject", "ManualPaymentRequest", req.id, {"note": note})
            return Response({"status": req.status})

        return Response({"detail": "Invalid action."}, status=status.HTTP_400_BAD_REQUEST)