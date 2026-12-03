from django.contrib import admin
from .models import AsciiPortrait, SecurityAuditLog


@admin.register(AsciiPortrait)
class AsciiPortraitAdmin(admin.ModelAdmin):
    list_display = ("id", "title", "cols", "rows", "created_at")
    readonly_fields = ("id", "created_at")


@admin.register(SecurityAuditLog)
class SecurityAuditLogAdmin(admin.ModelAdmin):
    list_display = ("event_type", "ip_hash", "timestamp")
    list_filter = ("event_type",)
    readonly_fields = ("event_type", "ip_hash", "timestamp")