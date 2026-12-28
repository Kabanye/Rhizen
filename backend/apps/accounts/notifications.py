"""
In-app notification dispatcher for the accounts app.

No email delivery — every notification is a database row read by the
bell dropdown in the Shell and the /notifications page.

Honors per-user NotificationPreference toggles.
"""

from .models import Notification, NotificationPreference

# Maps Notification.kind -> NotificationPreference field name
KIND_TO_PREF_FIELD = {
    "analysis_complete": "analysis_complete",
    "analysis_failed": "analysis_failed",
    "analysis_inconclusive": "analysis_inconclusive",
    "password_changed": "password_changed",
    "profile_updated": "profile_updated",
}

# Default titles/links per kind, used when caller doesn't override them
KIND_DEFAULTS = {
    "analysis_complete": {
        "title": "Analysis complete",
        "link": "/history",
        "priority": "normal",
    },
    "analysis_failed": {
        "title": "Analysis failed",
        "link": "/history",
        "priority": "high",
    },
    "analysis_inconclusive": {
        "title": "Analysis inconclusive",
        "link": "/history",
        "priority": "normal",
    },
    "password_changed": {
        "title": "Password changed",
        "link": "/settings",
        "priority": "high",
    },
    "profile_updated": {
        "title": "Profile updated",
        "link": "/profile",
        "priority": "normal",
    },
}


def dispatch(user, kind, *, title=None, body="", link=None, priority=None):
    """
    Create an in-app notification for `user` unless they've disabled
    that kind in their NotificationPreference.

    Returns the created Notification, or None if suppressed.
    """
    # Respect user preference — in-app only, but still opt-outable
    field = KIND_TO_PREF_FIELD.get(kind)
    if field:
        prefs = NotificationPreference.for_user(user)
        if not getattr(prefs, field, True):
            return None

    defaults = KIND_DEFAULTS.get(kind, {})
    return Notification.objects.create(
        user=user,
        kind=kind,
        title=title or defaults.get("title", kind.replace("_", " ").title()),
        body=body,
        link=link if link is not None else defaults.get("link"),
        priority=priority or defaults.get("priority", "normal"),
    )