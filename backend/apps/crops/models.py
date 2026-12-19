from django.db import models


class Crop(models.Model):
    crop_name = models.CharField(max_length=120, unique=True)
    scientific_name = models.CharField(max_length=200, blank=True)
    description = models.TextField(blank=True)
    image_reference = models.ImageField(upload_to="crops/", blank=True, null=True)

    class Meta:
        ordering = ["crop_name"]

    def __str__(self):
        return self.crop_name