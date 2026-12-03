import uuid
from django.db import models


class AsciiPortrait(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    title = models.CharField(max_length=80, default="Untitled Portrait")
    cols = models.PositiveSmallIntegerField()
    rows = models.PositiveSmallIntegerField()
    bg_color = models.CharField(max_length=7, default="#0a0a0a")
    payload_compressed = models.BinaryField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.title} ({self.cols}x{self.rows})"


class SecurityAuditLog(models.Model):
    event_type = models.CharField(max_length=50)
    ip_hash = models.CharField(max_length=64)
    timestamp = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-timestamp"]

    def __str__(self):
        return f"{self.event_type} @ {self.timestamp:%Y-%m-%d %H:%M:%S}"