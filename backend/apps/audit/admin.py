from django.contrib import admin
from .models import AuditLog


@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    list_display = ("created_at", "user", "action", "description", "ip_address")
    list_filter = ("action", "created_at")
    search_fields = ("user__email", "description")
    readonly_fields = ("user", "action", "description", "ip_address", "user_agent", "metadata", "created_at")