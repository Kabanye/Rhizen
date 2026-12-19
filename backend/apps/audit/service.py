from .models import AuditLog


def log_action(request, action: str, description: str = "", user=None, metadata=None):
    """Central helper to record an audit event."""
    try:
        ip = None
        if request is not None:
            xff = request.META.get("HTTP_X_FORWARDED_FOR")
            ip = xff.split(",")[0].strip() if xff else request.META.get("REMOTE_ADDR")
        ua = ""
        if request is not None:
            ua = request.META.get("HTTP_USER_AGENT", "")[:255]
        AuditLog.objects.create(
            user=user or (request.user if request and request.user.is_authenticated else None),
            action=action,
            description=description[:255],
            ip_address=ip,
            user_agent=ua,
            metadata=metadata or {},
        )
    except Exception:
        # Auditing must never break a request
        pass