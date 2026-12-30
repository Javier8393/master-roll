from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ("username", "alias", "is_master", "is_admin", "is_active")
    list_filter = ("is_master", "is_admin", "is_active")
    search_fields = ("username", "alias")
    add_fieldsets = ((None, {"classes": ("wide",), "fields": ("username", "alias", "password1", "password2")}),)
    fieldsets = (
        (None, {"fields": ("username", "alias", "password")}),
        *BaseUserAdmin.fieldsets[2:],
        ("Master Roll", {"fields": ("is_master", "is_admin")}),
    )
