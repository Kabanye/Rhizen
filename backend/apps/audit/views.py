from rest_framework import generics, permissions
from .models import AuditLog
from .serializers import AuditLogSerializer


class MyAuditLogView(generics.ListAPIView):
    """The signed-in user's own audit log."""
    serializer_class = AuditLogSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return AuditLog.objects.filter(user=self.request.user)


class AllAuditLogView(generics.ListAPIView):
    """Admin-only — every user's audit log."""
    serializer_class = AuditLogSerializer
    permission_classes = [permissions.IsAdminUser]

    def get_queryset(self):
        return AuditLog.objects.select_related("user").all()