from django.contrib.auth import get_user_model
from django.db.models import Q
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import NotificationPreference

User = get_user_model()


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    username = serializers.CharField(required=False, allow_blank=True)
    first_name = serializers.CharField(required=True, max_length=150)
    last_name = serializers.CharField(required=True, max_length=150)

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "username",
            "first_name",
            "last_name",
            "full_name",
            "password",
        ]
        read_only_fields = ["full_name"]

    def validate_username(self, value):
        if value and User.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError("This username is already taken.")
        return value

    def validate_email(self, value):
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return value.lower()

    def create(self, validated_data):
        username = validated_data.get("username") or validated_data["email"]
        first_name = validated_data["first_name"].strip()
        last_name = validated_data["last_name"].strip()
        return User.objects.create_user(
            username=username,
            email=validated_data["email"],
            first_name=first_name,
            last_name=last_name,
            full_name=f"{first_name} {last_name}".strip(),
            password=validated_data["password"],
        )


class UserSerializer(serializers.ModelSerializer):
    avatar_url = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "username",
            "first_name",
            "last_name",
            "full_name",
            "avatar",
            "avatar_url",
        ]
        read_only_fields = ["id", "email", "username", "avatar_url"]

    def get_avatar_url(self, obj):
        if not obj.avatar:
            return None
        request = self.context.get("request")
        url = obj.avatar.url
        return request.build_absolute_uri(url) if request else url


class ProfileUpdateSerializer(serializers.ModelSerializer):
    avatar = serializers.ImageField(required=False, allow_null=True)

    class Meta:
        model = User
        fields = [
            "email",
            "username",
            "first_name",
            "last_name",
            "full_name",
            "avatar",
        ]

    def validate_email(self, value):
        value = (value or "").strip().lower()
        if not value:
            raise serializers.ValidationError("Email is required.")
        qs = User.objects.filter(email__iexact=value).exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("That email is already in use.")
        return value

    def validate_username(self, value):
        value = (value or "").strip()
        if len(value) < 3:
            raise serializers.ValidationError("Username must be at least 3 characters.")
        if not all(c.isalnum() or c in "_-." for c in value):
            raise serializers.ValidationError(
                "Use letters, numbers, dashes, underscores, or dots only."
            )
        qs = User.objects.filter(username__iexact=value).exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("That username is already taken.")
        return value

    def validate_avatar(self, file):
        if file is None:
            return None
        if file.size > 2 * 1024 * 1024:
            raise serializers.ValidationError("Image must be 2 MB or smaller.")
        if getattr(file, "content_type", "") not in (
            "image/jpeg",
            "image/png",
            "image/webp",
        ):
            raise serializers.ValidationError("Only JPG, PNG, or WEBP images are allowed.")
        return file

    def update(self, instance, validated_data):
        avatar_present = "avatar" in validated_data
        avatar_value = validated_data.pop("avatar", None)

        first = validated_data.get("first_name", instance.first_name).strip()
        last = validated_data.get("last_name", instance.last_name).strip()
        instance.first_name = first
        instance.last_name = last
        instance.full_name = f"{first} {last}".strip()

        for attr in ("email", "username"):
            if attr in validated_data:
                setattr(instance, attr, validated_data[attr])

        if avatar_present:
            instance.avatar = avatar_value

        instance.save()
        return instance


class LoginSerializer(TokenObtainPairSerializer):
    identifier = serializers.CharField(required=False, write_only=True)
    email = serializers.CharField(required=False, write_only=True)

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields[self.username_field].required = False

    def validate(self, attrs):
        identifier = (
            attrs.get("identifier")
            or attrs.get("email")
            or attrs.get(self.username_field)
            or ""
        ).strip()

        if not identifier:
            raise serializers.ValidationError("Email or username is required")

        user = User.objects.filter(
            Q(email__iexact=identifier) | Q(username__iexact=identifier)
        ).first()

        if user is None:
            raise serializers.ValidationError("Invalid credentials")

        attrs[self.username_field] = getattr(user, self.username_field)
        return super().validate(attrs)


class NotificationPrefsSerializer(serializers.ModelSerializer):
    class Meta:
        model = NotificationPreference
        fields = [
            "analysis_complete",
            "analysis_failed",
            "analysis_inconclusive",
            "password_changed",
            "profile_updated",
        ]


class AccountDeleteSerializer(serializers.Serializer):
    confirm = serializers.CharField()

    def validate_confirm(self, value):
        user = self.context["request"].user
        expected = {user.username.lower(), (user.email or "").lower()}
        if value.strip().lower() not in expected:
            raise serializers.ValidationError(
                "Type your username or email to confirm."
            )
        return value