"""Seed list for the multilingual bad-word / sexuality-word filter.

Covers three languages:
  * ``en``       - English bad words + sexuality words
  * ``bn``       - Bangla words in Bengali script
  * ``bn-roman`` - Banglish, i.e. Bangla words written in Latin letters

Each entry is ``(word, language, category, severity)``.
The list is the *default* set only: admins can add / edit / disable any
word from the admin panel (BannedWord is fully admin-manageable), and
re-running the seed never duplicates or overwrites admin edits - it only
adds words that are missing.

Note: ``word`` is unique on the model, so a word that is used in more than
one language (e.g. "sex" in English and in Banglish) is seeded once, under
the first language listed here.
"""

# (word, language, category, severity)
SEED_WORDS = [
    # ------------------------------------------------------------------
    # English - profanity / abuse
    # ------------------------------------------------------------------
    ("fuck", "en", "profanity", "block"),
    ("fucker", "en", "profanity", "block"),
    ("fucking", "en", "profanity", "block"),
    ("motherfucker", "en", "profanity", "ban"),
    ("shit", "en", "profanity", "block"),
    ("shithead", "en", "profanity", "block"),
    ("bitch", "en", "profanity", "block"),
    ("bastard", "en", "profanity", "block"),
    ("asshole", "en", "profanity", "block"),
    ("dickhead", "en", "profanity", "block"),
    ("cunt", "en", "profanity", "ban"),
    ("dumbass", "en", "profanity", "block"),
    ("jackass", "en", "profanity", "block"),
    ("wanker", "en", "profanity", "block"),
    ("tosser", "en", "profanity", "block"),
    ("piss", "en", "profanity", "warn"),
    ("crap", "en", "profanity", "warn"),
    ("damn", "en", "profanity", "warn"),
    ("bloody", "en", "profanity", "warn"),
    # English - sexuality / explicit
    ("sex", "en", "sexual", "block"),
    ("sexy", "en", "sexual", "block"),
    ("porn", "en", "sexual", "block"),
    ("porno", "en", "sexual", "block"),
    ("nude", "en", "sexual", "block"),
    ("nudes", "en", "sexual", "block"),
    ("naked", "en", "sexual", "block"),
    ("horny", "en", "sexual", "block"),
    ("blowjob", "en", "sexual", "block"),
    ("handjob", "en", "sexual", "block"),
    ("pussy", "en", "sexual", "block"),
    ("dick", "en", "sexual", "block"),
    ("cock", "en", "sexual", "block"),
    ("boobs", "en", "sexual", "block"),
    ("tits", "en", "sexual", "block"),
    ("slut", "en", "sexual", "block"),
    ("whore", "en", "sexual", "block"),
    ("cum", "en", "sexual", "block"),
    ("orgasm", "en", "sexual", "block"),
    ("masturbate", "en", "sexual", "block"),
    ("penis", "en", "sexual", "block"),
    ("vagina", "en", "sexual", "block"),
    ("anal", "en", "sexual", "block"),
    ("sexting", "en", "sexual", "block"),
    ("escort", "en", "sexual", "block"),
    ("oral sex", "en", "sexual", "block"),
    ("phone sex", "en", "sexual", "block"),
    ("video sex", "en", "sexual", "block"),
    ("send nudes", "en", "sexual", "block"),
    # ------------------------------------------------------------------
    # Bangla (Bengali script) - profanity / abuse
    # ------------------------------------------------------------------
    ("\u09ac\u09be\u09b2", "bn", "profanity", "block"),
    ("\u0996\u09be\u09a8\u0995\u09bf", "bn", "profanity", "block"),
    ("\u09ae\u09be\u0997\u09bf", "bn", "profanity", "block"),
    ("\u0995\u09c1\u09a4\u09cd\u09a4\u09be", "bn", "profanity", "block"),
    ("\u09b9\u09be\u09b0\u09be\u09ae\u09bf", "bn", "profanity", "block"),
    ("\u09b6\u09be\u09b2\u09be", "bn", "profanity", "block"),
    ("\u09b6\u09c1\u09df\u09cb\u09b0", "bn", "profanity", "block"),
    ("\u099a\u09cb\u09a6\u09be", "bn", "profanity", "block"),
    ("\u099a\u09c1\u09a6\u09bf", "bn", "profanity", "block"),
    ("\u09ac\u09be\u0987\u09a8\u099a\u09cb\u09a6", "bn", "profanity", "ban"),
    ("\u09ae\u09be\u09a6\u09be\u09b0\u099a\u09cb\u09a6", "bn", "profanity", "ban"),
    ("\u09ac\u09cb\u0995\u09be\u099a\u09cb\u09a6\u09be", "bn", "profanity", "ban"),
    ("\u099a\u09cb\u09a6\u09a8", "bn", "profanity", "block"),
    ("\u0996\u09be\u09a8\u0995\u09bf\u09b0", "bn", "profanity", "block"),
    ("\u09ae\u09be\u0997\u09bf\u09b0", "bn", "profanity", "block"),
    # Bangla (Bengali script) - sexuality / explicit
    ("\u09b8\u09c7\u0995\u09cd\u09b8", "bn", "sexual", "block"),
    ("\u09aa\u09b0\u09cd\u09a8", "bn", "sexual", "block"),
    ("\u09a8\u0997\u09cd\u09a8", "bn", "sexual", "block"),
    ("\u0989\u09b2\u0999\u09cd\u0997", "bn", "sexual", "block"),
    ("\u09af\u09cc\u09a8", "bn", "sexual", "block"),
    ("\u09a7\u09cb\u09a8", "bn", "sexual", "block"),
    ("\u0997\u09c1\u09a6", "bn", "sexual", "block"),
    ("\u09ad\u09cb\u09a6\u09be", "bn", "sexual", "block"),
    ("\u09ac\u09be\u09b0\u09be", "bn", "sexual", "block"),
    ("\u09a8\u09c1\u09a8\u09c1", "bn", "sexual", "block"),
    ("\u09aa\u09cb\u0981\u09a6", "bn", "sexual", "block"),
    # ------------------------------------------------------------------
    # Banglish (romanized Bangla) - profanity / abuse
    # ------------------------------------------------------------------
    ("bal", "bn-roman", "profanity", "block"),
    ("khanki", "bn-roman", "profanity", "block"),
    ("magi", "bn-roman", "profanity", "block"),
    ("kutta", "bn-roman", "profanity", "block"),
    ("harami", "bn-roman", "profanity", "block"),
    ("shala", "bn-roman", "profanity", "block"),
    ("shuor", "bn-roman", "profanity", "block"),
    ("choda", "bn-roman", "profanity", "block"),
    ("chudi", "bn-roman", "profanity", "block"),
    ("bainchod", "bn-roman", "profanity", "ban"),
    ("madarchod", "bn-roman", "profanity", "ban"),
    ("bokachoda", "bn-roman", "profanity", "ban"),
    ("bokachuda", "bn-roman", "profanity", "ban"),
    ("chodon", "bn-roman", "profanity", "block"),
    ("khankir", "bn-roman", "profanity", "block"),
    ("magir", "bn-roman", "profanity", "block"),
    ("chod", "bn-roman", "profanity", "block"),
    ("chud", "bn-roman", "profanity", "block"),
    ("haramjada", "bn-roman", "profanity", "block"),
    ("chutiya", "bn-roman", "profanity", "block"),
    # Banglish (romanized Bangla) - sexuality / explicit
    ("dhon", "bn-roman", "sexual", "block"),
    ("gud", "bn-roman", "sexual", "block"),
    ("bhoda", "bn-roman", "sexual", "block"),
    ("voda", "bn-roman", "sexual", "block"),
    ("bara", "bn-roman", "sexual", "block"),
    ("nunu", "bn-roman", "sexual", "block"),
    ("pod", "bn-roman", "sexual", "block"),
    ("chodar", "bn-roman", "sexual", "block"),
    ("chudar", "bn-roman", "sexual", "block"),
]


def seed_banned_words(BannedWord):
    """Insert missing seed words. Returns ``(created, skipped)``.

    ``BannedWord`` is the model class (or the historical model from a
    migration). Words already in the DB are left untouched so admin edits
    are never overwritten. Duplicate words inside the list are seeded once.
    """
    created, skipped = 0, 0
    seen = set()
    for word, language, category, severity in SEED_WORDS:
        word = word.strip().lower()
        if not word or word in seen:
            skipped += 1
            continue
        seen.add(word)
        _, was_created = BannedWord.objects.get_or_create(
            word=word,
            defaults={
                "language": language,
                "category": category,
                "severity": severity,
                "is_active": True,
            },
        )
        if was_created:
            created += 1
        else:
            skipped += 1
    return created, skipped
