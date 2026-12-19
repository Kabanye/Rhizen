from rest_framework import serializers
from .models import Disease


class DiseaseSerializer(serializers.ModelSerializer):
    crop_name = serializers.CharField(source="crop.crop_name", read_only=True)

    class Meta:
        model = Disease
        fields = [
            "id", "crop", "crop_name", "disease_name",
            "description", "symptoms", "management_information",
        ]