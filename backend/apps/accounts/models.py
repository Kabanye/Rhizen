from django.contrib.auth.models import AbstractUser, UserManager
from django.db import models
from django.utils import timezone


class SoftDeleteUserManager(UserManager):
    """Default manager — hides soft-deleted users."""

    def get_queryset(self):
        return super().get_queryset().filter(deleted_at__isnull=True)


class User(AbstractUser):
    full_name = models.CharField(max_length=255, blank=True)
    email = models.EmailField(unique=True)
    deleted_at = models.DateTimeField(null=True, blank=True, db_index=True)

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
        """
        Soft delete = hide from active queries + deactivate login.
        The email is replaced with a unique alias so the original
        address can be registered again by a new account.
        """
        now = timezone.now()
        ts = int(now.timestamp())

        # Free up the original email so a new user can sign up with it
        if not self.email.startswith("deleted-"):
            self.email = f"deleted-{ts}-{self.email}"

        # Free up the username the same way (so a new user can claim it)
        if self.username and not self.username.startswith("deleted-"):
            self.username = f"deleted-{ts}-{self.username}"

        self.deleted_at = now
        self.is_active = False
        self.save(update_fields=["deleted_at", "is_active", "email", "username"])

    def restore(self):
        """Restore clears deleted_at and reactivates the account."""
        self.deleted_at = None
        self.is_active = True
        self.save(update_fields=["deleted_at", "is_active"])

    def __str__(self):
        return self.email