from rest_framework import viewsets, mixins, status
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import Analysis
from .serializers import AnalysisSerializer, AnalysisCreateSerializer
from .services.orchestration import run_analysis
from apps.audit.service import log_action


class AnalysisViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.DestroyModelMixin,
    viewsets.GenericViewSet,
):
    serializer_class = AnalysisSerializer

    def get_queryset(self):
        # Default manager excludes soft-deleted rows
        return Analysis.objects.filter(user=self.request.user)

    @action(detail=False, methods=["post"], url_path="create")
    def create_analysis(self, request):
        ser = AnalysisCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        record = run_analysis(
            request.user,
            ser.validated_data["analysis_type"],
            ser.validated_data["image"],
        )
        log_action(
            request,
            "analysis_create",
            f"{record.analysis_type}: {record.predicted_label or 'no result'}",
            metadata={
                "analysis_id": record.id,
                "status": record.status,
                "confidence": record.confidence_score,
            },
        )
        out = AnalysisSerializer(record, context={"request": request})
        return Response(out.data, status=status.HTTP_201_CREATED)

    def perform_destroy(self, instance):
        # Soft delete + audit log — the record is hidden, not removed
        log_action(
            self.request,
            "analysis_delete",
            f"Deleted analysis #{instance.id} ({instance.analysis_type})",
            metadata={
                "analysis_id": instance.id,
                "predicted_label": instance.predicted_label,
            },
        )
        instance.soft_delete()