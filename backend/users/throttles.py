from hashlib import sha256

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
        # A mistyped login (e.g. an alias with spaces) must still be a valid cache key.
        ident = sha256(username.strip().lower().encode()).hexdigest()
        return self.cache_format % {"scope": self.scope, "ident": ident}
