from django.contrib import admin

from .models import Ability, Job, JobStatModifier, Race, RaceStatModifier, Specialization, Stat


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


class AbilityInline(admin.StackedInline):
    model = Ability
    fields = (("level", "kind", "is_active"), "name", "description", ("stat", "bonus"), ("target", "duration", "uses"))
    extra = 0


@admin.register(Race)
class RaceAdmin(admin.ModelAdmin):
    list_display = ("name", "playable", "is_active")
    inlines = [RaceModifierInline, AbilityInline]


@admin.register(Job)
class JobAdmin(admin.ModelAdmin):
    list_display = ("name", "is_active")
    inlines = [JobModifierInline, AbilityInline]


@admin.register(Specialization)
class SpecializationAdmin(admin.ModelAdmin):
    list_display = ("name", "job", "is_active")
    list_filter = ("job", "is_active")
    inlines = [AbilityInline]

    def get_readonly_fields(self, request, obj=None):
        return ("job",) if obj else ()

    def get_form(self, request, obj=None, **kwargs):
        # Serialize publication of branches of the same job inside the admin transaction.
        if request.method == "POST":
            job_id = obj.job_id if obj else request.POST.get("job", "")
            if str(job_id).isdigit():
                Job.objects.select_for_update().filter(pk=job_id).first()
        return super().get_form(request, obj, **kwargs)


@admin.register(Ability)
class AbilityAdmin(admin.ModelAdmin):
    list_display = ("name", "level", "kind", "job", "specialization", "race", "is_active")
    list_filter = ("job", "specialization", "race", "kind", "level", "is_active")
    search_fields = ("name",)
    fieldsets = (
        ("Origen", {"fields": ("race", "job", "specialization"), "description": "Elige solo uno. Raza al nivel 1, oficio del 1 al 4 o especialización del 5 al 10."}),
        ("Desbloqueo", {"fields": ("name", "level", "kind", "is_active")}),
        ("Efecto", {"fields": ("description", "stat", "bonus", "target", "duration", "uses")}),
    )
