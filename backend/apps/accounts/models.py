import re

from django.conf import settings
from django.contrib.auth.models import AbstractUser, UserManager
from django.db import models
from django.utils import timezone


class SoftDeleteUserManager(UserManager):
    """Default manager — hides soft-deleted users."""

    def get_queryset(self):
        return super().get_queryset().filter(deleted_at__isnull=True)


def avatar_upload_to(instance, filename):
    ext = (filename.rsplit(".", 1)[-1] if "." in filename else "png").lower()
    # Include pk when available; fallback to username for first save
    ident = instance.pk or instance.username or "user"
    return f"avatars/{ident}/{ident}.{ext}"


class User(AbstractUser):
    full_name = models.CharField(max_length=255, blank=True)
    email = models.EmailField(unique=True)
    deleted_at = models.DateTimeField(null=True, blank=True, db_index=True)

    avatar = models.ImageField(upload_to=avatar_upload_to, blank=True, null=True)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["username"]

    objects = SoftDeleteUserManager()
    all_objects = UserManager()

    def save(self, *args, **kwargs):
        combined = f"{self.first_name} {self.last_name}".strip()
        if combined:
            self.full_name = combined
        super().save(*args, **kwargs)

    def soft_delete(self):
        now = timezone.now()
        ts = int(now.timestamp())
        if not self.email.startswith("deleted-"):
            self.email = f"deleted-{ts}-{self.email}"
        if self.username and not self.username.startswith("deleted-"):
            self.username = f"deleted-{ts}-{self.username}"
        self.deleted_at = now
        self.is_active = False
        self.save(
            update_fields=["deleted_at", "is_active", "email", "username"]
        )

    def restore(self):
        """
        Clear deleted_at, reactivate, and strip the 'deleted-<ts>-' alias
        prefix from email and username when the original value is still free.

        If a new account has already claimed the original email/username while
        this one was soft-deleted, keep the aliased value so the unique
        constraint isn't violated.
        """

        def _strip_alias(value: str) -> str:
            return re.sub(r"^deleted-\d+-", "", value or "")

        update_fields = ["deleted_at", "is_active"]

        original_email = _strip_alias(self.email)
        if original_email and original_email != self.email:
            taken_email = (
                User.all_objects.filter(email__iexact=original_email)
                .exclude(pk=self.pk)
                .exists()
            )
            if not taken_email:
                self.email = original_email
                update_fields.append("email")

        original_username = _strip_alias(self.username)
        if original_username and original_username != self.username:
            taken_username = (
                User.all_objects.filter(username__iexact=original_username)
                .exclude(pk=self.pk)
                .exists()
            )
            if not taken_username:
                self.username = original_username
                update_fields.append("username")

        self.deleted_at = None
        self.is_active = True
        self.save(update_fields=update_fields)

    def __str__(self):
        return self.email


class NotificationPreference(models.Model):
    """In-app only. No email toggles."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="notification_prefs",
    )
    analysis_complete = models.BooleanField(default=True)
    analysis_failed = models.BooleanField(default=True)
    analysis_inconclusive = models.BooleanField(default=True)
    password_changed = models.BooleanField(default=True)
    profile_updated = models.BooleanField(default=True)

    @classmethod
    def for_user(cls, user):
        obj, _ = cls.objects.get_or_create(user=user)
        return obj