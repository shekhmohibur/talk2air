# Seeds the default multilingual banned-word list (English, Bangla,
# Banglish) from apps.moderation.seed_words. Safe to re-run: words that
# already exist are left untouched, so admin edits are never overwritten.

from django.db import migrations


def seed_forward(apps, schema_editor):
    from apps.moderation.seed_words import seed_banned_words

    BannedWord = apps.get_model("moderation", "BannedWord")
    seed_banned_words(BannedWord)


def seed_reverse(apps, schema_editor):
    from apps.moderation.seed_words import SEED_WORDS

    BannedWord = apps.get_model("moderation", "BannedWord")
    words = {w.strip().lower() for w, _lang, _cat, _sev in SEED_WORDS}
    BannedWord.objects.filter(word__in=words).delete()


class Migration(migrations.Migration):

    dependencies = [
        ("moderation", "0002_bannedword_language_category"),
    ]

    operations = [
        migrations.RunPython(seed_forward, seed_reverse),
    ]
