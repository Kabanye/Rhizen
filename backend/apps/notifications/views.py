from django.utils import timezone
from rest_framework import mixins, permissions, viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import Notification
from .serializers import NotificationSerializer


class NotificationViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    viewsets.GenericViewSet,
):
    """
    Endpoints:
      GET    /api/v1/notifications/                → list (paginated)
      GET    /api/v1/notifications/?unread=true    → only unread
      GET    /api/v1/notifications/unread-count/   → { unread: N }
      POST   /api/v1/notifications/{id}/read/      → mark read
      POST   /api/v1/notifications/{id}/unread/    → mark unread
      POST   /api/v1/notifications/mark-all-read/  → bulk mark all read
      POST   /api/v1/notifications/clear-read/     → delete all read (optional)
    """

    serializer_class = NotificationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = Notification.objects.filter(user=self.request.user)

        unread = self.request.query_params.get("unread")
        if unread is not None and unread.lower() in {"1", "true", "yes"}:
            qs = qs.filter(read_at__isnull=True)
        elif unread is not None and unread.lower() in {"0", "false", "no"}:
            qs = qs.filter(read_at__isnull=False)

        return qs

    @action(detail=False, methods=["get"], url_path="unread-count")
    def unread_count(self, request):
        count = Notification.objects.filter(
            user=request.user, read_at__isnull=True
        ).count()
        return Response({"unread": count})

    @action(detail=True, methods=["post"], url_path="read")
    def mark_read(self, request, pk=None):
        n = self.get_object()
        n.mark_read()
        return Response(NotificationSerializer(n).data)

    @action(detail=True, methods=["post"], url_path="unread")
    def mark_unread(self, request, pk=None):
        n = self.get_object()
        n.mark_unread()
        return Response(NotificationSerializer(n).data)

    @action(detail=False, methods=["post"], url_path="mark-all-read")
    def mark_all_read(self, request):
        updated = Notification.objects.filter(
            user=request.user, read_at__isnull=True
        ).update(read_at=timezone.now())
        return Response({"marked": updated})

    @action(detail=False, methods=["post"], url_path="clear-read")
    def clear_read(self, request):
        deleted, _ = Notification.objects.filter(
            user=request.user, read_at__isnull=False
        ).delete()
        return Response({"deleted": deleted})