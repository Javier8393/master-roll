from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ("username", "email", "is_master", "is_admin", "is_active")
    list_filter = ("is_master", "is_admin", "is_active")
    fieldsets = BaseUserAdmin.fieldsets + (("Master Roll", {"fields": ("is_master", "is_admin")}),)
