from django.contrib import admin

from .models import Campaign, CampaignCharacter, CampaignEvent


class LinkInline(admin.TabularInline):
    model = CampaignCharacter
    extra = 0


@admin.register(Campaign)
class CampaignAdmin(admin.ModelAdmin):
    list_display = ("name", "master", "difficulty", "is_active")
    inlines = [LinkInline]


admin.site.register(CampaignEvent)
