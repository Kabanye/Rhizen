from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from .views import (
    ChangePasswordView,
    CheckAvailabilityView,
    DeleteAccountView,
    HealthView,
    LoginView,
    MeView,
    NotificationPrefsView,
    ProfileView,
    RegisterView,
)

urlpatterns = [
    path("register/", RegisterView.as_view()),
    path("login/", LoginView.as_view()),
    path("refresh/", TokenRefreshView.as_view()),
    path("me/", MeView.as_view()),
    path("profile/", ProfileView.as_view()),
    path("check-availability/", CheckAvailabilityView.as_view()),
    path("notification-prefs/", NotificationPrefsView.as_view()),
    path("change-password/", ChangePasswordView.as_view()),
    path("account/", DeleteAccountView.as_view()),
    path("health/", HealthView.as_view()),
]