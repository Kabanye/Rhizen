from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from django.utils import timezone
from .models import User


@admin.register(User)
class RhizenUserAdmin(BaseUserAdmin):
    list_display = (
        "email",
        "username",
        "first_name",
        "last_name",
        "is_active",
        "deleted_display",
        "is_staff",
        "date_joined",
    )
    list_filter = ("is_staff", "is_active", "is_superuser", "deleted_at")
    search_fields = ("email", "username", "first_name", "last_name")
    ordering = ("-date_joined",)
    actions = ["restore_selected", "hard_delete_selected"]

    fieldsets = BaseUserAdmin.fieldsets + (
        ("RHIZEN profile", {"fields": ("full_name", "deleted_at")}),
    )
    readonly_fields = ("deleted_at",)

    add_fieldsets = BaseUserAdmin.add_fieldsets + (
        ("RHIZEN profile", {"fields": ("email", "full_name")}),
    )

    # Show soft-deleted users too — admin needs to see + restore them
    def get_queryset(self, request):
        return User.all_objects.all()

    @admin.display(description="Deleted?", boolean=True, ordering="deleted_at")
    def deleted_display(self, obj):
        return obj.deleted_at is not None

    # ── Soft delete / restore actions ─────────────────────────

    @admin.action(description="Deactivate (soft delete) selected users")
    def soft_delete_selected(self, request, queryset):
        count = 0
        for u in queryset:
            if u.deleted_at is None:
                u.soft_delete()
                count += 1
        self.message_user(request, f"Soft-deleted {count} user(s).")

    @admin.action(description="Restore selected (undo soft delete)")
    def restore_selected(self, request, queryset):
        count = 0
        for u in queryset:
            if u.deleted_at is not None:
                u.restore()
                count += 1
        self.message_user(request, f"Restored {count} user(s).")

    # ── Hard delete (superuser only) ──────────────────────────

    @admin.action(description="⚠ Hard delete selected users (permanent)")
    def hard_delete_selected(self, request, queryset):
        if not request.user.is_superuser:
            self.message_user(request, "Only superusers can hard-delete users.", level="ERROR")
            return
        # Don't allow deleting yourself
        if queryset.filter(pk=request.user.pk).exists():
            self.message_user(request, "You cannot delete your own account.", level="ERROR")
            return
        count = queryset.count()
        # Use the raw queryset (all_objects) so hard delete actually removes rows
        queryset.delete()
        self.message_user(
            request,
            f"Permanently deleted {count} user(s) and their related records.",
            level="WARNING",
        )

    def has_delete_permission(self, request, obj=None):
        # Hide the standard "Delete" button unless superuser
        return request.user.is_superuser

    def delete_model(self, request, obj):
        """Admin single delete = hard delete (superuser-only via has_delete_permission)."""
        obj.delete()

    def delete_queryset(self, request, queryset):
        """Admin 'Delete selected' = hard delete."""
        queryset.delete()