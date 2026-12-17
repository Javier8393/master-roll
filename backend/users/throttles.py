from rest_framework.throttling import SimpleRateThrottle


class LoginUsernameThrottle(SimpleRateThrottle):
    """Limits login attempts per username, whatever IP they come from.

    The per-IP limit alone does not stop a distributed attack on one account.
    """

    scope = "login_user"

    def get_cache_key(self, request, view):
        username = request.data.get("username") if hasattr(request.data, "get") else None
        if not username or not isinstance(username, str):
            return None
        return self.cache_format % {"scope": self.scope, "ident": username.strip().lower()}
