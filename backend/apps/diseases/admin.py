from django.contrib import admin
from .models import Disease


@admin.register(Disease)
class DiseaseAdmin(admin.ModelAdmin):
    list_display = ("disease_name", "crop")
    list_filter = ("crop",)
    search_fields = ("disease_name",)