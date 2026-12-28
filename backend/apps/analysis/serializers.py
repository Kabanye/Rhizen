from rest_framework import serializers
from .models import Analysis


class AnalysisSerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()
    model_display = serializers.CharField(read_only=True)

    class Meta:
        model = Analysis
        fields = [
            "id",
            "analysis_type",
            "image_url",
            "crop",
            "predicted_label",
            "confidence_score",
            "confidence_level",
            "model_version",
            "model_display",
            "crop_name",
            "crop_status",
            "symptoms",
            "alternatives",
            "status",
            "error_message",
            "created_at",
        ]
        read_only_fields = fields

    def get_image_url(self, obj):
        request = self.context.get("request")
        if not obj.image:
            return None
        url = obj.image.url
        return request.build_absolute_uri(url) if request else url


class AnalysisCreateSerializer(serializers.Serializer):
    analysis_type = serializers.ChoiceField(choices=["identify", "detect"])
    image = serializers.ImageField()
    crop = serializers.CharField(required=False, allow_blank=True, max_length=120)

    def validate_image(self, value):
        if value.size > 8 * 1024 * 1024:
            raise serializers.ValidationError("Image must be under 8MB.")
        if value.content_type not in {"image/jpeg", "image/png", "image/webp"}:
            raise serializers.ValidationError("Unsupported image type.")
        return value