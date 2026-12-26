from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from .models import Profile, Role

User = get_user_model()


class ProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = Profile
        fields = ["avatar", "country_code", "language", "interests", "gender", "total_voice_seconds", "level"]
        read_only_fields = ["total_voice_seconds", "level"]


class UserSerializer(serializers.ModelSerializer):
    profile = ProfileSerializer(read_only=True)
    role_code = serializers.CharField(source="role.code", read_only=True)

    class Meta:
        model = User
        fields = ["id", "email", "display_name", "role_code", "is_verified", "created_at", "profile"]


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, validators=[validate_password])

    class Meta:
        model = User
        fields = ["email", "display_name", "password"]

    def create(self, validated_data):
        default_role = Role.objects.filter(code=Role.USER).first()
        user = User.objects.create_user(
            email=validated_data["email"],
            display_name=validated_data["display_name"],
            password=validated_data["password"],
            role=default_role,
        )
        Profile.objects.create(user=user)
        return user