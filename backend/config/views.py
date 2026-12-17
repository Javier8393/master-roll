import logging

from django.db import DatabaseError, connection
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import serializers, status
from rest_framework.decorators import api_view, authentication_classes, permission_classes, throttle_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

logger = logging.getLogger("masterroll.health")


@extend_schema(
    responses={
        200: inline_serializer('Health', {'status': serializers.CharField()}),
        503: inline_serializer('HealthDown', {'status': serializers.CharField(), 'database': serializers.CharField()}),
    },
    description='Comprueba que la API responde y que la base de datos está disponible.',
)
@api_view(['GET'])
@authentication_classes([])
@permission_classes([AllowAny])
@throttle_classes([])
def health_check(request):
    """Public and cheap: one `SELECT 1`, so monitors notice a database outage."""
    try:
        with connection.cursor() as cursor:
            cursor.execute('SELECT 1')
            cursor.fetchone()
    except DatabaseError:
        logger.warning('Health check: database unavailable', exc_info=True)
        return Response({'status': 'error', 'database': 'unavailable'}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
    return Response({'status': 'ok'})
