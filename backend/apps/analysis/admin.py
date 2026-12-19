from django.contrib import admin
from .models import Analysis


@admin.register(Analysis)
class AnalysisAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "user",
        "analysis_type",
        "predicted_label",
        "confidence_display",
        "status",
        "deleted_display",
        "created_at",
    )
    list_filter = ("analysis_type", "status", "deleted_at", "created_at")
    search_fields = ("predicted_label", "user__email", "user__username")
    readonly_fields = ("created_at", "deleted_at", "model_version", "error_message")
    list_select_related = ("user", "crop")
    date_hierarchy = "created_at"
    list_per_page = 50
    actions = ["restore_selected", "hard_delete_selected"]

    # Show soft-deleted rows in admin — use the unfiltered manager
    def get_queryset(self, request):
        return Analysis.all_objects.select_related("user", "crop")

    @admin.display(description="Confidence", ordering="confidence_score")
    def confidence_display(self, obj):
        if obj.confidence_score is None:
            return "—"
        return f"{obj.confidence_score * 100:.0f}%"

    @admin.display(description="Deleted?", boolean=True, ordering="deleted_at")
    def deleted_display(self, obj):
        return obj.deleted_at is not None

    # ── Admin actions ─────────────────────────────────────────

    @admin.action(description="Restore selected (undo soft delete)")
    def restore_selected(self, request, queryset):
        count = 0
        for a in queryset:
            if a.deleted_at is not None:
                a.restore()
                count += 1
        self.message_user(request, f"Restored {count} analysis record(s).")

    @admin.action(description="⚠ Hard delete selected (permanent)")
    def hard_delete_selected(self, request, queryset):
        if not request.user.is_superuser:
            self.message_user(
                request, "Only superusers can hard-delete analyses.", level="ERROR"
            )
            return
        count = queryset.count()
        queryset.delete()
        self.message_user(
            request,
            f"Permanently deleted {count} analysis record(s).",
            level="WARNING",
        )

    def has_delete_permission(self, request, obj=None):
        return request.user.is_superuser

    def delete_model(self, request, obj):
        obj.delete()

    def delete_queryset(self, request, queryset):
        queryset.delete()