import os
import dj_database_url
from django.core.exceptions import ImproperlyConfigured

from .base import *  # noqa: F401, F403

DEBUG = False

# ── Hosts ────────────────────────────────────────────────────
# Render injects RENDER_EXTERNAL_HOSTNAME for the service's own hostname.
RENDER_EXTERNAL_HOSTNAME = os.environ.get("RENDER_EXTERNAL_HOSTNAME")
ALLOWED_HOSTS = (
    [RENDER_EXTERNAL_HOSTNAME, "localhost", "127.0.0.1"]
    if RENDER_EXTERNAL_HOSTNAME
    else ["localhost", "127.0.0.1"]
)

# ── CORS / CSRF ──────────────────────────────────────────────
# For Stage 2 this is fine; tighten to the exact Vercel domain once you know it.
CORS_ALLOW_ALL_ORIGINS = True

CSRF_TRUSTED_ORIGINS = [
    "https://*.vercel.app",
    "https://*.onrender.com",
    "http://localhost:5173",
]
_extra_csrf = os.environ.get("CSRF_TRUSTED_ORIGINS", "")
if _extra_csrf:
    CSRF_TRUSTED_ORIGINS += [o.strip() for o in _extra_csrf.split(",") if o.strip()]

# ── Database (Neon) ──────────────────────────────────────────
DATABASE_URL = os.environ.get("DATABASE_URL")
if not DATABASE_URL:
    raise ImproperlyConfigured(
        "DATABASE_URL is not set. Add it in Render environment variables."
    )

DATABASES = {
    "default": dj_database_url.parse(
        DATABASE_URL,
        conn_max_age=300,
        conn_health_checks=True,
        disable_server_side_cursors=True,
        ssl_require=True,
    )
}
# Neon drops non-SSL connections — make sure sslmode is present in OPTIONS too.
DATABASES["default"].setdefault("OPTIONS", {}).setdefault("sslmode", "require")

# ── Static files (WhiteNoise) ────────────────────────────────
MIDDLEWARE.insert(1, "whitenoise.middleware.WhiteNoiseMiddleware")
STATICFILES_STORAGE = "whitenoise.storage.CompressedManifestStaticFilesStorage"
STATIC_ROOT = BASE_DIR / "staticfiles"

# ── Secret key ───────────────────────────────────────────────
SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY")
if not SECRET_KEY:
    raise ImproperlyConfigured("DJANGO_SECRET_KEY is not set.")

# ── Media (avatars) ──────────────────────────────────────────
# Render free tier has ephemeral disk — files are lost on redeploy.
# For prod, attach a Render disk mounted at /var/data and set MEDIA_ROOT
# to /var/data/media, or move to S3/Cloudinary.
MEDIA_URL = "/media/"
MEDIA_ROOT = os.environ.get("MEDIA_ROOT", str(BASE_DIR / "media"))

# ── Reverse proxy / HTTPS ────────────────────────────────────
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
USE_X_FORWARDED_HOST = True

# ── Logging ──────────────────────────────────────────────────
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {"console": {"class": "logging.StreamHandler"}},
    "root": {"handlers": ["console"], "level": "INFO"},
}