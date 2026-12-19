from django.db import models
from apps.crops.models import Crop


class Disease(models.Model):
    crop = models.ForeignKey(Crop, on_delete=models.CASCADE, related_name="diseases")
    disease_name = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    symptoms = models.TextField(blank=True)
    management_information = models.TextField(blank=True)

    class Meta:
        unique_together = ("crop", "disease_name")
        ordering = ["crop__crop_name", "disease_name"]

    def __str__(self):
        return f"{self.crop.crop_name} — {self.disease_name}"