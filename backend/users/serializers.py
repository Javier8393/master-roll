from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.validators import UnicodeUsernameValidator
from rest_framework import serializers

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    has_master_access = serializers.BooleanField(read_only=True)
    has_admin_access = serializers.BooleanField(read_only=True)

    class Meta:
        model = User
        fields = ("id", "username", "email", "is_master", "is_admin", "has_master_access", "has_admin_access")
        read_only_fields = fields


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8, style={"input_type": "password"})

    class Meta:
        model = User
        fields = ("username", "email", "password")
        # Uniqueness is checked below, ignoring case and with our own messages.
        extra_kwargs = {"username": {"validators": [UnicodeUsernameValidator()]}, "email": {"validators": []}}

    def validate_username(self, value):
        if User.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError("Ya existe una cuenta con ese nombre de usuario.")
        return value

    def validate_email(self, value):
        value = value.lower()
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("Ya existe una cuenta con este email.")
        return value

    def validate(self, attrs):
        validate_password(attrs["password"], User(username=attrs["username"], email=attrs["email"]))
        return attrs

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)


class AdminUserSerializer(serializers.ModelSerializer):
    """Used by admins to grant or revoke privileges and (de)activate accounts.

    Django admin access (``is_staff``) follows ``is_admin`` automatically
    (see ``User.save``).
    """

    class Meta:
        model = User
        fields = ("id", "username", "email", "is_master", "is_admin", "is_active", "date_joined")
        read_only_fields = ("id", "username", "email", "date_joined")

    def validate(self, attrs):
        request = self.context["request"]
        if self.instance == request.user and (attrs.get("is_admin") is False or attrs.get("is_active") is False):
            raise serializers.ValidationError("No puedes quitarte a ti mismo los permisos de administrador ni desactivar tu cuenta.")
        return attrs
