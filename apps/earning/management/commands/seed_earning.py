from django.core.management.base import BaseCommand
from apps.earning.models import EarningConfig, Level


LOCKED_LEVELS = [
    (1, 0, 120),    # Level 1: 0h -> 120 pts/day (BDT 6)
    (2, 10, 180),   # Level 2: 10h -> 180 pts/day (BDT 9)
    (3, 30, 240),   # Level 3: 30h -> 240 pts/day (BDT 12)
    (4, 60, 300),   # Level 4: 60h -> 300 pts/day (BDT 15)
    (5, 100, 360),  # Level 5: 100h -> 360 pts/day (BDT 18)
]


class Command(BaseCommand):
    help = "Seed locked Talk2Air earning config and Levels 1-5."

    def handle(self, *args, **options):
        EarningConfig.get_solo()
        for num, hours, limit in LOCKED_LEVELS:
            Level.objects.update_or_create(
                number=num,
                defaults={"min_voice_hours": hours, "daily_point_limit": limit},
            )
        self.stdout.write(self.style.SUCCESS("Seeded locked earning config and Levels 1-5."))