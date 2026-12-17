from django.contrib import admin

from .models import Job, JobStatModifier, Race, RaceStatModifier, Stat


@admin.register(Stat)
class StatAdmin(admin.ModelAdmin):
    list_display = ("name", "code", "order", "is_active")
    list_editable = ("order", "is_active")

    def get_readonly_fields(self, request, obj=None):
        # Same rule as the API: the game rules refer to stats by code.
        return ("code",) if obj else ()


class RaceModifierInline(admin.TabularInline):
    model = RaceStatModifier
    extra = 0


class JobModifierInline(admin.TabularInline):
    model = JobStatModifier
    extra = 0


@admin.register(Race)
class RaceAdmin(admin.ModelAdmin):
    list_display = ("name", "playable", "is_active")
    inlines = [RaceModifierInline]


@admin.register(Job)
class JobAdmin(admin.ModelAdmin):
    list_display = ("name", "is_active")
    inlines = [JobModifierInline]
