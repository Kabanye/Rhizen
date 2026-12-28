from django.contrib import admin
from .models import Notification


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "user",
        "kind",
        "priority",
        "title",
        "is_read",
        "created_at",
    )
    list_filter = ("kind", "priority", "read_at")
    search_fields = ("user__email", "title", "body")
    readonly_fields = ("created_at", "read_at")
    date_hierarchy = "created_at"
    list_select_related = ("user",)
    list_per_page = 50

    @admin.display(description="Read?", boolean=True, ordering="read_at")
    def is_read(self, obj):
        return obj.read_at is not None