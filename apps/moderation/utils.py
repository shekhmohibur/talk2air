"""Multilingual bad-word / sexuality-word filter for Talk2Air chat.

Languages covered: English (``en``), Bangla in Bengali script (``bn``)
and Banglish — romanized Bangla (``bn-roman``). Words are managed in the
``BannedWord`` model (admin panel / Django admin) and seeded from
``apps.moderation.seed_words``.

Matching rules (false-positive safe):
  * Messages are tokenized into whole words only. A banned word matches
    only a whole token — so ``ass`` never matches inside ``class`` and
    ``bal`` never matches inside ``balance``. This fixes the old
    ``bw.word in norm.replace(" ", "")`` substring bug.
  * Evasion tricks are still caught: leet-speak (``@`` -> ``a``, ``0`` ->
    ``o`` ...), repeated letters (``fuuuck`` / ``kutta`` vs ``kuta``),
    spaced-out letters (``f u c k``) and punctuation tricks (``f.u.c.k``)
    are normalized before matching. Spaced-out matching only applies to
    words of 4+ characters, so short words stay false-positive safe.
  * Multi-word entries (e.g. ``oral sex``) match as a phrase.

Return contract (unchanged, used by ``apps.chat.consumers``)::

    {"action": "allow", "text": ...}
    {"action": "warn", "text": <masked>, "strikes": n, ...}
    {"action": "block", "reason": ..., "strikes": n, ...}
    {"action": "ban", "reason": ..., ...}
"""

import re
import time
from datetime import timedelta

from django.utils import timezone

from .models import BannedWord, IPBan, ModerationViolation

MAX_STRIKES = 3

LEET_MAP = str.maketrans({
    "@": "a", "4": "a", "3": "e", "1": "i", "!": "i", "0": "o", "$": "s", "5": "s", "*": ""
})

# Zero-width / invisible characters used to dodge filters.
_ZERO_WIDTH = dict.fromkeys(map(ord, "\u200b\u200c\u200d\ufeff"))

# Tokens = runs of Latin or Bengali-script letters (incl. Bengali vowel
# signs, which Python's \w does NOT treat as word characters — "\u09ac\u09be\u09b2"
# would otherwise split into "\u09ac" + "\u09b2"). Digits/underscore break tokens.
_TOKEN_RE = re.compile(r"[A-Za-z\u0980-\u09FF]+")

# Banned-word list cache: the filter runs on every chat message, so avoid
# a DB hit per message. Refreshed every 60 seconds.
_WORD_CACHE_TTL = 60
_word_cache = {"at": 0.0, "words": []}


def clear_word_cache():
    _word_cache["at"] = 0.0
    _word_cache["words"] = []


def _get_active_words():
    now = time.monotonic()
    if now - _word_cache["at"] > _WORD_CACHE_TTL:
        _word_cache["words"] = list(
            BannedWord.objects.filter(is_active=True).values(
                "word", "severity", "language", "category"
            )
        )
        _word_cache["at"] = now
    return _word_cache["words"]


def _collapse_runs(text: str, limit: int) -> str:
    """Collapse any run of the same char longer than ``limit`` to ``limit``."""
    if limit <= 0:
        return re.sub(r"(.)\1+", r"\1", text)
    return re.sub(r"(.)\1{%d,}" % limit, r"\1" * limit, text)


def _normalize(text: str) -> str:
    """Lowercase + leet decode + strip invisible chars + punctuation to
    spaces, collapsing repeated letters to at most 2 (``fuuuck`` ->
    ``fuuck``). Returns a space-separated, token-safe string."""
    text = text.lower().translate(LEET_MAP)
    text = text.translate(_ZERO_WIDTH)
    text = re.sub(r"[^A-Za-z\u0980-\u09FF\s]", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return _collapse_runs(text, 2)


def _squash(text: str) -> str:
    """Collapse every repeated-letter run to a single letter.
    Used for variant matching: ``kutta``/``kuta``, ``chood``/``chod``,
    ``fuuuck``/``fuck`` all squash to the same form."""
    return _collapse_runs(text, 0)


def _word_forms(word: str):
    """Return ``(norm, squash)`` forms of a banned word, spaces removed
    for the squash form so multi-word entries compare cleanly."""
    norm = _normalize(word)
    return norm, _squash(norm.replace(" ", ""))


def _find_match(text: str):
    """Return the matched banned-word dict, or ``None``.

    Whole-token matching first (false-positive safe); squashed-token
    matching second (repeated-letter / spelling variants); compact
    matching last (spaced-out evasion, 4+ letter words only).
    ``ban`` severity wins over other matches.
    """
    norm = _normalize(text)
    if not norm:
        return None
    tokens = _TOKEN_RE.findall(norm)
    token_set = set(tokens)
    squash_set = {_squash(t) for t in tokens}
    compact = _squash(norm.replace(" ", ""))
    padded = f" {norm} "

    fallback = None
    for bw in _get_active_words():
        norm_word, squash_word = _word_forms(bw["word"])
        if not norm_word:
            continue
        matched = False
        if " " in norm_word:
            # Multi-word entry: phrase match on word boundaries.
            if f" {norm_word} " in padded or squash_word in compact:
                matched = True
        elif norm_word in token_set or squash_word in squash_set:
            matched = True
        elif len(squash_word) >= 4 and squash_word in compact:
            # Spaced-out / joined evasion: "f u c k", "fu ck".
            matched = True
        if matched:
            if bw["severity"] == "ban":
                return bw
            if fallback is None:
                fallback = bw
    return fallback


def _mask_text(text: str, matched_word: str) -> str:
    """Replace every token (or phrase) in the original text that matches
    the banned word with ``***``, preserving the rest of the message."""
    norm_word, squash_word = _word_forms(matched_word)
    if not norm_word:
        return text
    if " " in norm_word:
        parts = [re.escape(p) for p in norm_word.split(" ")]
        pattern = re.compile(r"\b" + r"\W+".join(parts) + r"\b", re.IGNORECASE)
        return pattern.sub("***", text)

    def _replace(m):
        tok = m.group(0)
        if _normalize(tok) == norm_word or _squash(_normalize(tok)) == squash_word:
            return "***"
        return tok

    return _TOKEN_RE.sub(_replace, text)


def is_user_or_ip_banned(user=None, ip_address=None) -> bool:
    if user and getattr(user, "is_authenticated", False) and not user.is_active:
        return True
    if ip_address:
        ban = IPBan.objects.filter(ip_address=ip_address).first()
        if ban:
            if ban.is_expired():
                ban.delete()
                return False
            return True
    return False


def ban_user_and_ip(user=None, ip_address=None, reason="Auto-banned for repeated violations", hours=None):
    if user and getattr(user, "is_authenticated", False) and not user.is_superuser:
        user.is_active = False
        user.save(update_fields=["is_active"])
    if ip_address:
        expires = timezone.now() + timedelta(hours=hours) if hours else None
        IPBan.objects.update_or_create(
            ip_address=ip_address,
            defaults={"reason": reason, "expires_at": expires},
        )


def check_message(text: str, user=None, ip_address=None) -> dict:
    matched = _find_match(text)
    if not matched:
        return {"action": "allow", "text": text}

    ModerationViolation.objects.create(
        user=user if (user and getattr(user, "is_authenticated", False)) else None,
        ip_address=ip_address,
        matched_word=matched["word"],
        message_text=text[:500],
    )

    since = timezone.now() - timedelta(hours=24)
    qs = ModerationViolation.objects.filter(created_at__gte=since)
    if user and getattr(user, "is_authenticated", False):
        strikes = qs.filter(user=user).count()
    else:
        strikes = qs.filter(ip_address=ip_address).count()

    extra = {
        "matched_word": matched["word"],
        "language": matched.get("language", "en"),
        "category": matched.get("category", "profanity"),
        "strikes": strikes,
    }

    if matched["severity"] == "ban" or strikes >= MAX_STRIKES:
        reason = f"Banned for prohibited language ('{matched['word']}')"
        ban_user_and_ip(user=user, ip_address=ip_address, reason=reason, hours=24)
        return {"action": "ban", "reason": reason, **extra}

    if matched["severity"] == "warn":
        masked = _mask_text(text, matched["word"])
        return {"action": "warn", "text": masked, **extra}

    return {
        "action": "block",
        "reason": f"Message blocked (Strike {strikes}/{MAX_STRIKES}). Continued violations result in a ban.",
        **extra,
    }
