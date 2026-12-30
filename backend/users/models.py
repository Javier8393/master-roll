from django.contrib.auth.models import AbstractUser
from django.contrib.auth.models import UserManager as BaseUserManager
from django.db import models
from django.db.models.functions import Lower

# Django admin sections an admin of the game can manage (stats, races, jobs).
ADMIN_SITE_APPS = {"game"}


class UserManager(BaseUserManager):
    def create_superuser(self, username, email=None, password=None, **extra_fields):
        # A superuser created with `createsuperuser` is also an admin of the game;
        # otherwise User.save() would remove the superuser flag (see below).
        extra_fields.setdefault("is_admin", True)
        return super().create_superuser(username, email, password, **extra_fields)


class User(AbstractUser):
    """Account in the application. Every active user is a Player.

    Master and Admin are extra privileges stored as flags. Permission checks
    must use the ``has_*_access`` properties, never the raw flags
    (docs/project-definition.md, "Permission Evaluation Rules").

    ``is_admin`` is the only source of truth for administration: Django's
    ``is_staff`` follows it, and ``is_superuser`` is removed when it is
    revoked. Admins manage game content in Django admin through
    ``has_perm`` below, without being superusers.
    """

    REQUIRED_FIELDS = ["alias"]

    alias = models.CharField(max_length=150)
    # Keep existing addresses and the internal marker used by seed_demo.
    email = models.EmailField(blank=True, editable=False)
    is_master = models.BooleanField(default=False)
    is_admin = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = UserManager()

    class Meta:
        ordering = ["username"]
        constraints = [
            # «Jugadora» and «jugadora» would look like the same person.
            models.UniqueConstraint(Lower("username"), name="unique_username_ci"),
        ]

    def save(self, *args, **kwargs):
        if self._state.adding and not self.alias:
            self.alias = self.username
        self.is_staff = self.is_admin
        if not self.is_admin:
            self.is_superuser = False
        update_fields = kwargs.get("update_fields")
        if update_fields is not None:
            kwargs["update_fields"] = {*update_fields, "is_staff", "is_superuser"}
        super().save(*args, **kwargs)

    @property
    def has_player_access(self) -> bool:
        return self.is_active

    @property
    def has_master_access(self) -> bool:
        return self.is_active and (self.is_master or self.is_admin)

    @property
    def has_admin_access(self) -> bool:
        return self.is_active and self.is_admin

    def has_perm(self, perm, obj=None) -> bool:
        if self.has_admin_access and perm.split(".", 1)[0] in ADMIN_SITE_APPS:
            return True
        return super().has_perm(perm, obj)

    def has_module_perms(self, app_label) -> bool:
        if self.has_admin_access and app_label in ADMIN_SITE_APPS:
            return True
        return super().has_module_perms(app_label)

    def __str__(self) -> str:
        return self.username
