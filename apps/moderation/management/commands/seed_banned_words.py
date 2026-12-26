from django.core.management.base import BaseCommand

from apps.moderation.models import BannedWord
from apps.moderation.seed_words import seed_banned_words


class Command(BaseCommand):
    help = (
        "Seed the default multilingual banned-word list "
        "(English, Bangla, Banglish). Existing words are left untouched."
    )

    def handle(self, *args, **options):
        created, skipped = seed_banned_words(BannedWord)
        self.stdout.write(
            self.style.SUCCESS(
                f"Seeded {created} banned words ({skipped} already existed)."
            )
        )
