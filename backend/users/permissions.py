from rest_framework.permissions import SAFE_METHODS, BasePermission


class IsMaster(BasePermission):
    message = "Necesitas permisos de máster."

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.has_master_access)


class IsGameAdmin(BasePermission):
    message = "Necesitas permisos de administrador."

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.has_admin_access)


class IsGameAdminOrReadOnly(BasePermission):
    """Any authenticated user can read game content; only admins can change it."""

    message = "Solo un administrador puede modificar el contenido del juego."

    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        return request.method in SAFE_METHODS or request.user.has_admin_access
