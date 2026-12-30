from django.core.management.base import BaseCommand
from django.db import transaction

from game.catalog import seed_catalog


class Command(BaseCommand):
    help = "Completa el catálogo inicial sin crear usuarios ni partidas."

    @transaction.atomic
    def handle(self, *args, **options):
        seed_catalog()
        self.stdout.write(self.style.SUCCESS("Catálogo de razas, oficios y especializaciones preparado."))
