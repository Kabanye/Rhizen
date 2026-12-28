from django.contrib.auth import get_user_model
from rest_framework import generics, permissions, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView

from apps.audit.service import log_action

from .models import NotificationPreference
from .serializers import (
    AccountDeleteSerializer,
    LoginSerializer,
    NotificationPrefsSerializer,
    ProfileUpdateSerializer,
    RegisterSerializer,
    UserSerializer,
)
from .throttles import (
    ChangePasswordThrottle,
    CheckAvailabilityThrottle,
    DeleteAccountThrottle,
    ProfileUpdateThrottle,
)

User = get_user_model()


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]

    def perform_create(self, serializer):
        user = serializer.save()
        log_action(
            self.request,
            "register",
            f"New account created: {user.email}",
            user=user,
        )
        try:
            from apps.notifications.service import notify_account_created

            notify_account_created(user)
        except Exception:
            pass


class LoginView(TokenObtainPairView):
    serializer_class = LoginSerializer

    def post(self, request, *args, **kwargs):
        response = super().post(request, *args, **kwargs)
        if response.status_code == 200:
            identifier = (
                request.data.get("identifier")
                or request.data.get("email")
                or ""
            )
            user = (
                User.objects.filter(email__iexact=identifier).first()
                or User.objects.filter(username__iexact=identifier).first()
            )
            if user:
                log_action(
                    request,
                    "login",
                    f"Signed in as {user.email}",
                    user=user,
                )
        return response


def _update_profile(request):
    """
    Shared logic for MeView.patch and ProfileView.patch.
    Returns the serialized user response.
    """
    ser = ProfileUpdateSerializer(
        request.user,
        data=request.data,
        partial=True,
        context={"request": request},
    )
    ser.is_valid(raise_exception=True)
    ser.save()

    log_action(request, "profile_update", "Updated profile details")
    try:
        from apps.notifications.service import notify_profile_updated

        notify_profile_updated(request.user)
    except Exception:
        pass

    return Response(
        UserSerializer(request.user, context={"request": request}).data
    )


class MeView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get(self, request):
        return Response(
            UserSerializer(request.user, context={"request": request}).data
        )

    def patch(self, request):
        return _update_profile(request)


class ProfileView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [ProfileUpdateThrottle]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get(self, request):
        return Response(
            UserSerializer(request.user, context={"request": request}).data
        )

    def patch(self, request):
        return _update_profile(request)


class CheckAvailabilityView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [CheckAvailabilityThrottle]

    def get(self, request):
        email = (request.query_params.get("email") or "").strip().lower()
        username = (request.query_params.get("username") or "").strip()
        out = {}

        # SoftDeleteUserManager already hides deleted_at != null rows,
        # and soft_delete() renames email/username to deleted-<ts>-...
        # So deleted accounts never block a new signup or a rename.
        if email:
            out["email_taken"] = (
                User.objects.filter(email__iexact=email)
                .exclude(pk=request.user.pk)
                .exists()
            )
        if username:
            out["username_taken"] = (
                User.objects.filter(username__iexact=username)
                .exclude(pk=request.user.pk)
                .exists()
            )
        return Response(out)


class NotificationPrefsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        prefs = NotificationPreference.for_user(request.user)
        return Response(NotificationPrefsSerializer(prefs).data)

    def patch(self, request):
        prefs = NotificationPreference.for_user(request.user)
        ser = NotificationPrefsSerializer(prefs, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(ser.data)


class ChangePasswordView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [ChangePasswordThrottle]

    def post(self, request):
        user = request.user
        current = request.data.get("current_password", "")
        new = request.data.get("new_password", "")
        confirm = request.data.get("confirm_password", "")

        if not user.check_password(current):
            return Response(
                {"current_password": "Current password is incorrect."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if len(new) < 8:
            return Response(
                {"new_password": "Password must be at least 8 characters."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if new != confirm:
            return Response(
                {"confirm_password": "Passwords do not match."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user.set_password(new)
        user.save()
        log_action(request, "password_change", "Changed password")

        try:
            from apps.notifications.service import notify_password_changed

            notify_password_changed(user)
        except Exception:
            pass

        return Response({"detail": "Password updated."})


class DeleteAccountView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [DeleteAccountThrottle]

    def delete(self, request):
        ser = AccountDeleteSerializer(
            data=request.data, context={"request": request}
        )
        ser.is_valid(raise_exception=True)

        user = request.user
        user.soft_delete()
        log_action(request, "account_delete", "Soft-deleted account", user=user)

        return Response(status=status.HTTP_204_NO_CONTENT)


class HealthView(APIView):
    """
    Lightweight liveness probe for UptimeRobot / Render.

    - No authentication
    - No database query (won't wake Neon or burn compute hours)
    - Responds to both GET and HEAD → 200
    """
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def get(self, request):
        return Response({"status": "ok"})

    def head(self, request):
        return Response(status=status.HTTP_200_OK)