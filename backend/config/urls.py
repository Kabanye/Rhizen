from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static

# ── RHIZEN admin branding ───────────────────────────────────
admin.site.site_header = "RHIZEN Administration"
admin.site.site_title = "RHIZEN Admin"
admin.site.index_title = "Workspace overview"

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/auth/", include("apps.accounts.urls")),
    path("api/v1/", include("apps.crops.urls")),
    path("api/v1/", include("apps.diseases.urls")),
    path("api/v1/", include("apps.analysis.urls")),
    path("api/v1/", include("apps.audit.urls")),
    path("api/v1/", include("apps.notifications.urls")),
]

# Always serve media — even when DEBUG=False (dev convenience)
urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)