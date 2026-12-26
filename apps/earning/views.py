from decimal import Decimal
from django.db import transaction
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import EarningConfig, PayoutRequest, PointLedgerEntry, PointWallet


class WalletAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        wallet, _ = PointWallet.objects.get_or_create(user=request.user)
        entries = list(
            wallet.entries.values("id", "entry_type", "points", "note", "created_at")[:30]
        )
        return Response({
            "balance_points": wallet.balance_points,
            "balance_bdt": wallet.balance_bdt,
            "level": request.user.profile.level,
            "total_voice_seconds": request.user.profile.total_voice_seconds,
            "recent_ledger": entries,
        })


class PayoutRequestAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def post(self, request):
        cfg = EarningConfig.get_solo()
        wallet, _ = PointWallet.objects.get_or_create(user=request.user)

        try:
            points = int(request.data.get("points", 0))
        except (TypeError, ValueError):
            return Response({"detail": "Invalid points amount."}, status=status.HTTP_400_BAD_REQUEST)

        if points < cfg.min_payout_points:
            return Response(
                {"detail": f"Minimum payout is {cfg.min_payout_points} points (BDT 50)."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if wallet.balance_points < Decimal(points):
            return Response({"detail": "Insufficient point balance."}, status=status.HTTP_400_BAD_REQUEST)

        method = request.data.get("method")
        account_number = (request.data.get("account_number") or "").strip()
        account_holder_name = (request.data.get("account_holder_name") or "").strip()
        if not (method and account_number and account_holder_name):
            return Response({"detail": "Method, account number, and holder name are required."}, status=status.HTTP_400_BAD_REQUEST)

        amount_bdt = (Decimal(points) / Decimal(cfg.points_per_bdt)).quantize(Decimal("0.01"))
        payout = PayoutRequest.objects.create(
            user=request.user,
            points=points,
            amount_bdt=amount_bdt,
            method=method,
            account_number=account_number,
            account_holder_name=account_holder_name,
        )
        PointLedgerEntry.objects.create(
            wallet=wallet,
            entry_type=PointLedgerEntry.PAYOUT_DEBIT,
            points=-Decimal(points),
            reference_id=str(payout.id),
            note=f"Payout request ({method})",
        )
        return Response({"id": str(payout.id), "amount_bdt": amount_bdt, "status": payout.status}, status=status.HTTP_201_CREATED)