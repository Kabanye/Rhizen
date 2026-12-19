import os
import dj_database_url
from .base import *
from django.core.exceptions import ImproperlyConfigured

DEBUG = False

# Render provides RENDER_EXTERNAL_HOSTNAME
RENDER_EXTERNAL_HOSTNAME = os.environ.get("RENDER_EXTERNAL_HOSTNAME")
ALLOWED_HOSTS = ["*"] if RENDER_EXTERNAL_HOSTNAME else ["localhost", "127.0.0.1"]

# CORS — allow your Vercel frontend domain
CORS_ALLOW_ALL_ORIGINS = True  # tighten later to your Vercel URL

# CSRF trusted origins — add your Vercel URL after deploy
CSRF_TRUSTED_ORIGINS = [
    "https://*.vercel.app",
    "https://*.onrender.com",
    "http://localhost:5173",
]

# Database — from DATABASE_URL env var (Neon connection string)
DATABASE_URL = os.environ.get("DATABASE_URL")
if not DATABASE_URL:
    raise ImproperlyConfigured("DATABASE_URL is not set. Add it in Render environment variables.")

DATABASES = {
    "default": dj_database_url.parse(
        DATABASE_URL,
        conn_max_age=600,
        ssl_require=True,
    )
}

# Static files — WhiteNoise
MIDDLEWARE.insert(1, "whitenoise.middleware.WhiteNoiseMiddleware")
STATICFILES_STORAGE = "whitenoise.storage.CompressedManifestStaticFilesStorage"
STATIC_ROOT = BASE_DIR / "staticfiles"



# Secret key — from env var
SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY")
if not SECRET_KEY:
    raise ImproperlyConfigured("DJANGO_SECRET_KEY is not set.")

# Media — note: Render free tier has ephemeral disk
# For the demo, media files live on local disk and are lost on redeploy
MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"

# Logging — print to stdout so Render captures it
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {"console": {"class": "logging.StreamHandler"}},
    "root": {"handlers": ["console"], "level": "INFO"},
}