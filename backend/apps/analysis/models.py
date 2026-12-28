from django.conf import settings
from django.db import models
from django.utils import timezone

from apps.crops.models import Crop


# Friendly names for the raw model_version strings.
# Update this map when you add a new provider — one line per model.
MODEL_DISPLAY_MAP = {
    "nvidia/nemotron-3.5-super-vl-120b-a12b": "NVIDIA Nemotron 120B VL",
    "glm-4.6v-flash": "Z.ai GLM-4.6V Flash",
    "qwen/qwen3.8-27b": "Groq Qwen 3.8 27B",   # ← was qwen3.6
    "meta-llama/Llama-Vision-Free": "Together Llama Vision",
    "gemini-2.5-flash-lite": "Google Gemini 2.5 Flash Lite",
}


class AnalysisQuerySet(models.QuerySet):
    def alive(self):
        return self.filter(deleted_at__isnull=True)

    def deleted(self):
        return self.filter(deleted_at__isnull=False)


class AnalysisManager(models.Manager.from_queryset(AnalysisQuerySet)):
    """Default manager — hides soft-deleted analyses."""

    def get_queryset(self):
        return super().get_queryset().filter(deleted_at__isnull=True)


class Analysis(models.Model):
    class Type(models.TextChoices):
        IDENTIFY = "identify", "Crop Identification"
        DETECT = "detect", "Disease Detection"

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        COMPLETED = "completed", "Completed"
        INCONCLUSIVE = "inconclusive", "Inconclusive"
        FAILED = "failed", "Failed"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="analyses",
    )
    analysis_type = models.CharField(max_length=16, choices=Type.choices)
    image = models.ImageField(upload_to="analyses/%Y/%m/")
    crop = models.ForeignKey(Crop, null=True, blank=True, on_delete=models.SET_NULL)

    # Core prediction
    predicted_label = models.CharField(max_length=200, blank=True)
    confidence_score = models.FloatField(null=True, blank=True)
    model_version = models.CharField(max_length=64, blank=True)

    # Rich output from the two-stage VLM
    crop_name = models.CharField(max_length=120, blank=True)
    crop_status = models.CharField(max_length=32, blank=True)
    confidence_level = models.CharField(max_length=16, blank=True)
    symptoms = models.TextField(blank=True)
    alternatives = models.JSONField(default=list, blank=True)

    status = models.CharField(
        max_length=16, choices=Status.choices, default=Status.PENDING
    )
    error_message = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    deleted_at = models.DateTimeField(null=True, blank=True, db_index=True)

    objects = AnalysisManager()
    all_objects = models.Manager()  # unfiltered — for admin + restore

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["user", "-created_at"]),
            models.Index(fields=["deleted_at"]),
        ]

    @property
    def model_display(self) -> str:
        """
        Friendly model name for the UI.
        Falls back to the last path segment of the raw ID if unknown.
        """
        if not self.model_version:
            return ""
        if self.model_version in MODEL_DISPLAY_MAP:
            return MODEL_DISPLAY_MAP[self.model_version]
        # Unknown model — take the last segment (after /) and trim to 40 chars
        tail = self.model_version.split("/")[-1]
        return tail[:40]

    def soft_delete(self):
        self.deleted_at = timezone.now()
        self.save(update_fields=["deleted_at"])

    def restore(self):
        self.deleted_at = None
        self.save(update_fields=["deleted_at"])

    def __str__(self):
        return f"#{self.id} {self.analysis_type} — {self.predicted_label or 'pending'}"