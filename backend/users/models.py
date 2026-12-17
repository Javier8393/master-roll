from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    """Account in the application. Every active user is a Player.

    Master and Admin are extra privileges stored as flags. Permission checks
    must use the ``has_*_access`` properties, never the raw flags
    (docs/project-definition.md, "Permission Evaluation Rules").
    """

    email = models.EmailField(unique=True)
    is_master = models.BooleanField(default=False)
    is_admin = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["username"]

    @property
    def has_player_access(self) -> bool:
        return self.is_active

    @property
    def has_master_access(self) -> bool:
        return self.is_active and (self.is_master or self.is_admin)

    @property
    def has_admin_access(self) -> bool:
        return self.is_active and self.is_admin

    def __str__(self) -> str:
        return self.username
