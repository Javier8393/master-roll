from django.contrib import admin

from .models import Character, CharacterStatAllocation


class AllocationInline(admin.TabularInline):
    model = CharacterStatAllocation
    extra = 0


@admin.register(Character)
class CharacterAdmin(admin.ModelAdmin):
    list_display = ("name", "user", "race", "job", "level", "is_active")
    list_filter = ("race", "job", "is_active")
    search_fields = ("name", "user__username")
    inlines = [AllocationInline]
