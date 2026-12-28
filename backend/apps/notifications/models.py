from django.conf import settings
from django.db import models
from django.utils import timezone


class NotificationQuerySet(models.QuerySet):
    def unread(self):
        return self.filter(read_at__isnull=True)

    def read(self):
        return self.filter(read_at__isnull=False)

    def for_user(self, user):
        return self.filter(user=user)


class NotificationManager(models.Manager.from_queryset(NotificationQuerySet)):
    pass


class Notification(models.Model):
    """A persistent, user-facing in-app notification."""

    class Kind(models.TextChoices):
        ACCOUNT_CREATED = "account_created", "Account created"
        PASSWORD_CHANGED = "password_changed", "Password changed"
        PROFILE_UPDATED = "profile_updated", "Profile updated"
        ANALYSIS_COMPLETE = "analysis_complete", "Analysis complete"
        ANALYSIS_INCONCLUSIVE = "analysis_inconclusive", "Analysis inconclusive"
        ANALYSIS_FAILED = "analysis_failed", "Analysis failed"
        SYSTEM = "system", "System"

    class Priority(models.TextChoices):
        LOW = "low", "Low"
        NORMAL = "normal", "Normal"
        HIGH = "high", "High"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="notifications",
    )
    kind = models.CharField(max_length=32, choices=Kind.choices, db_index=True)
    priority = models.CharField(
        max_length=8, choices=Priority.choices, default=Priority.NORMAL
    )

    title = models.CharField(max_length=160)
    body = models.TextField(blank=True)
    link = models.CharField(
        max_length=200,
        blank=True,
        help_text="In-app route to navigate to on click (e.g. /history).",
    )

    read_at = models.DateTimeField(null=True, blank=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    objects = NotificationManager()

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["user", "-created_at"]),
            models.Index(fields=["user", "read_at", "-created_at"]),
            models.Index(fields=["user", "kind", "read_at"]),
        ]

    def mark_read(self):
        if self.read_at is None:
            self.read_at = timezone.now()
            self.save(update_fields=["read_at"])

    def mark_unread(self):
        if self.read_at is not None:
            self.read_at = None
            self.save(update_fields=["read_at"])

    @property
    def is_read(self) -> bool:
        return self.read_at is not None

    def __str__(self):
        return f"[{self.kind}] {self.title} → {self.user_id}"