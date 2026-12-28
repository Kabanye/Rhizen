"""
Notification service — the single entry point for creating notifications.

Design:
- All creation goes through `notify()` — one function, one contract.
- Domain-specific helpers (`notify_analysis_complete`, `notify_account_created`, etc.)
  call `notify()` with appropriate arguments.
- Never raises — notification failures never break the primary action.
- Idempotent where needed (deduplication by kind + user + time window).
"""

import logging
from datetime import timedelta

from django.utils import timezone

from .models import Notification

logger = logging.getLogger(__name__)


def notify(
    user,
    kind: str,
    title: str,
    body: str = "",
    link: str = "",
    priority: str = Notification.Priority.NORMAL,
    dedupe_window_minutes: int = 0,
) -> Notification | None:
    """
    Create a notification for a user.

    Args:
        user: The user to notify.
        kind: Notification.Kind value.
        title: Short title — kept under 160 chars.
        body: Optional explanatory text.
        link: In-app route to open when the user clicks.
        priority: Notification.Priority — low / normal / high.
        dedupe_window_minutes: If > 0, skip creation if an identical
            (user, kind, title) notification already exists within the
            window. Useful for noisy events like repeated scans.

    Returns:
        The created Notification, or None if deduped.
    Never raises.
    """
    if user is None:
        return None

    try:
        if dedupe_window_minutes > 0:
            cutoff = timezone.now() - timedelta(minutes=dedupe_window_minutes)
            exists = Notification.objects.filter(
                user=user,
                kind=kind,
                title=title[:160],
                created_at__gte=cutoff,
            ).exists()
            if exists:
                return None

        return Notification.objects.create(
            user=user,
            kind=kind,
            priority=priority,
            title=title[:160],
            body=body,
            link=link[:200],
        )
    except Exception as exc:
        logger.exception("notify() failed — user=%s kind=%s", user, kind)
        return None


# ── Friendly error message mapping for failed analyses ────────
def _friendly_analysis_error(error_message: str) -> str:
    """
    Turn a technical error message from the AI service into something
    a farmer can read. The full technical message stays in
    `Analysis.error_message` for debugging — the notification body
    only needs the human-friendly part.
    """
    raw = (error_message or "").lower()

    if any(k in raw for k in ("503", "content safety screening", "temporarily unavailable")):
        return "The AI service is temporarily unavailable. Try again in a minute."

    if any(k in raw for k in ("timeout", "timed out", "readtimeout")):
        return "The analysis took too long. Try again with a smaller photo."

    if any(k in raw for k in ("connect", "network", "unreachable")):
        return "Could not reach the AI service. Check your connection and try again."

    if "invalid image" in raw or "unsupported" in raw:
        return "The image couldn't be processed. Try a JPEG, PNG, or WebP under 8MB."

    if "nvidia_api_key" in raw or "zai_api_key" in raw or "groq_api_key" in raw:
        return "The AI service is not configured. Contact support."

    if "all ai providers failed" in raw:
        return "The AI service is unavailable right now. Please try again shortly."

    # Fallback — don't show the raw technical text
    return "The analysis couldn't be completed. Please try again."


# ── Domain-specific helpers ───────────────────────────────────


def notify_account_created(user):
    notify(
        user=user,
        kind=Notification.Kind.ACCOUNT_CREATED,
        title="Welcome to RHIZEN",
        body="Upload a crop photo to identify it or check for disease.",
        link="/identify",
        priority=Notification.Priority.HIGH,
    )


def notify_password_changed(user):
    notify(
        user=user,
        kind=Notification.Kind.PASSWORD_CHANGED,
        title="Password changed",
        body="Your account password was updated. If this wasn't you, change it immediately.",
        link="/settings",
        priority=Notification.Priority.HIGH,
    )


def notify_profile_updated(user):
    notify(
        user=user,
        kind=Notification.Kind.PROFILE_UPDATED,
        title="Profile updated",
        body="Your profile details were changed.",
        link="/profile",
        priority=Notification.Priority.NORMAL,
        dedupe_window_minutes=5,
    )


def notify_analysis_complete(user, analysis):
    """
    Called after an analysis finishes — sends the right notification
    based on status (completed / inconclusive / failed).
    """
    status = analysis.status
    label = (analysis.predicted_label or "").strip()
    crop = (analysis.crop_name or "").strip()

    if status == "completed":
        title = f"{label or 'Analysis'} complete"
        body_parts = []
        if crop:
            body_parts.append(crop)
        if label and label.lower() != crop.lower():
            body_parts.append(label)
        body = " · ".join(body_parts) if body_parts else "Open History to review."
        notify(
            user=user,
            kind=Notification.Kind.ANALYSIS_COMPLETE,
            title=title,
            body=body,
            link="/history",
            priority=Notification.Priority.NORMAL,
        )

    elif status == "inconclusive":
        notify(
            user=user,
            kind=Notification.Kind.ANALYSIS_INCONCLUSIVE,
            title="Analysis inconclusive",
            body="Try a clearer, closer photo of the affected leaf.",
            link="/history",
            priority=Notification.Priority.NORMAL,
        )

    elif status == "failed":
        # Use the friendly message — never expose raw provider errors
        friendly = _friendly_analysis_error(analysis.error_message or "")
        notify(
            user=user,
            kind=Notification.Kind.ANALYSIS_FAILED,
            title="Analysis failed",
            body=friendly,
            link="/history",
            priority=Notification.Priority.HIGH,
        )


# ── Cleanup helpers ───────────────────────────────────────────


def clear_read_notifications(user) -> int:
    """
    Delete all read notifications for a user.
    Returns the number of notifications deleted.
    """
    try:
        deleted, _ = Notification.objects.filter(
            user=user, read_at__isnull=False
        ).delete()
        return deleted
    except Exception:
        logger.exception("clear_read_notifications failed — user=%s", user)
        return 0


def prune_old_notifications(user, days: int = 30) -> int:
    """
    Delete notifications (read or unread) older than `days` days.
    Safe to call from a scheduled task or on login.
    """
    try:
        cutoff = timezone.now() - timedelta(days=days)
        deleted, _ = Notification.objects.filter(
            user=user, created_at__lt=cutoff
        ).delete()
        return deleted
    except Exception:
        logger.exception("prune_old_notifications failed — user=%s", user)
        return 0