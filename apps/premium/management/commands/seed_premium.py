from django.core.management.base import BaseCommand
from apps.premium.models import PremiumPlan


LOCKED_PLANS = [
    (PremiumPlan.MONTHLY, "Premium Monthly", 180, 3600, 30),
    (PremiumPlan.YEARLY, "Premium Yearly", 1500, 30000, 365),
]


class Command(BaseCommand):
    help = "Seed locked Talk2Air Premium plans."

    def handle(self, *args, **options):
        for code, name, bdt, pts, days in LOCKED_PLANS:
            PremiumPlan.objects.update_or_create(
                code=code,
                defaults={
                    "name": name,
                    "price_bdt": bdt,
                    "price_points": pts,
                    "duration_days": days,
                    "is_active": True,
                },
            )
        self.stdout.write(self.style.SUCCESS("Seeded locked Premium plans (BDT 180/mo, BDT 1,500/yr)."))