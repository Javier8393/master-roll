"""One error format for the whole API, with messages in Spanish.

Every error response has the shape::

    {"detail": "Mensaje para mostrar"}                       # any error
    {"detail": "Revisa los campos marcados.", "fields": {...}}  # validation

``fields`` maps each field to a list of messages. Errors that do not belong
to a field (``non_field_errors``) become the ``detail``.
"""

import logging

from django.http import Http404
from django.utils.translation import gettext as _
from rest_framework import exceptions, status
from rest_framework.response import Response
from rest_framework.views import exception_handler as drf_exception_handler

logger = logging.getLogger("masterroll.api")

GENERIC_VALIDATION = "Revisa los campos marcados."
# SimpleJWT messages are partly untranslated; they are replaced by code.
JWT_MESSAGES = {
    "token_not_valid": "La sesión ha caducado o no es válida. Vuelve a entrar.",
    "no_active_account": "Usuario o contraseña incorrectos.",
    "user_not_found": "La sesión ha caducado o no es válida. Vuelve a entrar.",
    "user_inactive": "Esta cuenta está desactivada.",
}


def _messages(value) -> list[str]:
    """Flattens DRF's nested error structures into a list of strings."""
    if isinstance(value, dict):
        return [msg for item in value.values() for msg in _messages(item)]
    if isinstance(value, (list, tuple)):
        return [msg for item in value for msg in _messages(item)]
    return [str(value)]


def _validation_body(data) -> dict:
    if not isinstance(data, dict):
        messages = _messages(data)
        return {"detail": messages[0] if messages else GENERIC_VALIDATION, "fields": {}}
    fields = {key: _messages(value) for key, value in data.items()}
    general = fields.pop("non_field_errors", []) + fields.pop("detail", [])
    return {"detail": general[0] if general else GENERIC_VALIDATION, "fields": fields}


def exception_handler(exc, context):
    if isinstance(exc, Http404):
        # get_object_or_404 messages are in English and name the model.
        exc = exceptions.NotFound(_("Not found."))

    response = drf_exception_handler(exc, context)
    if response is None:
        # Unhandled error: log the traceback and answer JSON, never an HTML page.
        logger.exception("Error no controlado en %s", getattr(context.get("request"), "path", "?"))
        return Response({"detail": "Error interno del servidor."}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    if isinstance(exc, exceptions.ValidationError):
        response.data = _validation_body(response.data)
    elif isinstance(exc, exceptions.Throttled):
        wait = f" en {int(exc.wait)} segundos" if exc.wait else ""
        response.data = {"detail": f"Demasiados intentos. Inténtalo de nuevo{wait}."}
    else:
        codes = exc.get_codes() if isinstance(exc, exceptions.APIException) else None
        code = codes.get("code") if isinstance(codes, dict) else codes
        detail = JWT_MESSAGES.get(code) if isinstance(code, str) else None
        if detail is None:
            data = response.data
            detail = data.get("detail", "") if isinstance(data, dict) else data
            detail = _messages(detail)[0] if detail else str(exc)
        response.data = {"detail": str(detail)}
    return response
