"""Loads the fictional demo data.

    python manage.py seed_demo           # creates what is missing (safe on every start)
    python manage.py seed_demo --reset   # wipes and reloads the demo data

Without ``--reset`` the command never deletes or overwrites anything: it
creates the stats, races and jobs of the catalogue, the five demo accounts
and their sample characters and campaigns only when they do not exist yet.
Whatever visitors did with the demo accounts is kept.

``--reset`` restores the demo to its initial state: it deletes the
characters and campaigns owned by the demo accounts, resets those accounts
(same ids, so open sessions survive; password and permissions restored)
and the seeded catalogue, and loads the sample data again. Accounts,
characters, campaigns and content of anyone else are never touched.

Both modes need DEMO_MODE=True (the accounts have public passwords and
``--reset`` deletes data); ``--force`` skips the check. DEBUG alone is not
enough: a development database may hold real accounts.

Demo accounts are recognised by username **and** the ``@demo.local`` email.
A real account that happens to use one of the demo usernames is never
modified, and its data is never deleted: the command skips that demo account
and says so.

All names, characters and campaigns are invented for the demo.
"""

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from campaigns import services
from campaigns.models import Campaign
from characters import rules
from characters.models import Character, CharacterStatAllocation
from game.demo import DEMO_EMAIL_DOMAIN, DEMO_PASSWORD
from game.models import Job, JobStatModifier, Race, RaceStatModifier, Stat

STATS = [
    ("strength", "Fuerza", "Potencia física y daño cuerpo a cuerpo."),
    ("endurance", "Resistencia", "Aguante. Cada punto da 10 PV máximos."),
    ("dexterity", "Destreza", "Precisión y manejo de armas a distancia."),
    ("agility", "Agilidad", "Velocidad de movimiento y esquiva."),
    ("intelligence", "Inteligencia", "Magia arcana y conocimiento."),
    ("perception", "Percepción", "Detectar trampas, enemigos y detalles."),
    ("charisma", "Carisma", "Persuasión, liderazgo y comercio."),
    ("luck", "Suerte", "Golpes críticos y hallazgos inesperados."),
]

RACES = [
    ("Humano", "Versátiles y ambiciosos, se adaptan a cualquier oficio.", "Adaptable: +1 a una tirada por sesión.", {"strength": 1, "dexterity": 1, "charisma": 1}),
    ("Elfo", "Longevos y perceptivos, ligados a los bosques antiguos.", "Visión nocturna.", {"intelligence": 2, "perception": 2, "endurance": -1}),
    ("Enano", "Tozudos y resistentes, maestros de la piedra y la forja.", "Resistencia a venenos.", {"endurance": 3, "strength": 1, "agility": -1}),
    ("Orco", "Fuertes e intimidantes, criados en clanes guerreros.", "Furia: +2 de daño con poca vida.", {"strength": 3, "endurance": 1, "charisma": -1}),
    ("Mediano", "Pequeños, discretos y con una suerte legendaria.", "Escurridizo: puede repetir una tirada de esquiva.", {"agility": 2, "luck": 2, "strength": -1}),
]

JOBS = [
    ("Guerrero", "Primera línea del grupo. Aguanta y golpea.", "Golpe poderoso.", {"strength": 3, "endurance": 2}),
    ("Mago", "Domina la magia arcana a costa de su fragilidad.", "Bola de fuego.", {"intelligence": 4, "perception": 1}),
    ("Pícaro", "Sigilo, cerraduras y ataques por la espalda.", "Ataque furtivo.", {"dexterity": 3, "agility": 2, "luck": 1}),
    ("Clérigo", "Sanador del grupo y canal de su dios.", "Curación divina.", {"endurance": 1, "charisma": 2, "intelligence": 1}),
    ("Explorador", "Rastreador y arquero experto en terreno salvaje.", "Disparo certero.", {"dexterity": 2, "perception": 3}),
]

USERS = [
    # username, email, is_master, is_admin
    ("jugadora", "jugadora@demo.local", False, False),
    ("master", "master@demo.local", True, False),
    ("admin", "admin@demo.local", True, True),
    ("bruno", "bruno@demo.local", False, False),
    ("carla", "carla@demo.local", False, False),
]

CHARACTERS = [
    # owner, name, gender, age, race, job, allocations
    ("jugadora", "Elandra Vientoalto", "female", 142, "Elfo", "Mago", {"intelligence": 4, "endurance": 5, "perception": 1}),
    ("jugadora", "Mira Piesligeros", "female", 27, "Mediano", "Pícaro", {"agility": 3, "dexterity": 2, "luck": 2, "endurance": 3}),
    ("bruno", "Thorgar Martillo de Hierro", "male", 96, "Enano", "Guerrero", {"strength": 5, "endurance": 5}),
    ("bruno", "Kael Sombrafría", "male", 31, "Humano", "Explorador", {"dexterity": 3, "perception": 3, "endurance": 4}),
    ("carla", "Hilda la Serena", "female", 38, "Humano", "Clérigo", {"charisma": 4, "endurance": 4, "intelligence": 2}),
    ("carla", "Grukka", "female", 22, "Orco", "Guerrero", {"strength": 4, "endurance": 4, "agility": 2}),
    ("master", "Fenwick el Tuerto", "male", 54, "Mediano", "Explorador", {"perception": 4, "luck": 2, "endurance": 4}),
]

CAMPAIGNS = [
    ("La cripta de Valdren", "Una antigua cripta enana ha despertado bajo el pueblo minero de Valdren. Algo sube por los pozos de noche.", "normal", "master",
     ["Elandra Vientoalto", "Thorgar Martillo de Hierro", "Hilda la Serena", "Kael Sombrafría"]),
    ("Sal y acero", "Una campaña de piratas en el archipiélago de Varnia. Contratos, motines y un mapa partido en tres.", "hard", "master",
     ["Mira Piesligeros", "Grukka"]),
    ("Torneo de Altoroble", "Partida corta para nuevos jugadores: un torneo de cinco pruebas en la ciudad de Altoroble.", "easy", "admin", []),
]


class Command(BaseCommand):
    help = "Crea los datos ficticios de demostración que falten; con --reset, los restaura."

    def add_arguments(self, parser):
        parser.add_argument("--force", action="store_true", help="Ejecutar aunque DEMO_MODE (o DEBUG, con --reset) esté desactivado.")
        parser.add_argument("--reset", action="store_true",
                            help="Borra y vuelve a cargar los datos de las cuentas de demo y el catálogo sembrado.")

    @transaction.atomic
    def handle(self, *args, **options):
        reset, force = options["reset"], options["force"]
        if not (settings.DEMO_MODE or force):
            raise CommandError(
                "Las cuentas de demo tienen contraseñas públicas y --reset borra datos. "
                "Actívalo con DEMO_MODE=True o usa --force."
            )

        users, new_users = self._demo_users(reset)
        if reset:
            self._free_seeded_stat_names()
            # Only rows owned by the demo accounts: the campaigns they run (with
            # their participants and log) and their characters.
            Campaign.objects.filter(master__in=users.values()).delete()
            Character.objects.filter(user__in=users.values()).delete()
        stats, races, jobs = self._content(reset)
        characters, new_characters = self._characters(users, stats, races, jobs)
        created = len(new_characters)
        campaigns = self._campaigns(users, characters, new_characters)
        self.stdout.write(self.style.SUCCESS(
            f"Demo {'restaurada' if reset else 'comprobada'}: {new_users} cuentas, {created} personajes y "
            f"{campaigns} campañas creados (contraseña de las cuentas de demo: {DEMO_PASSWORD})."
        ))

    def _demo_users(self, reset):
        User = get_user_model()
        users, created = {}, 0
        for username, email, is_master, is_admin in USERS:
            user = User.objects.filter(username__iexact=username).first()
            if user is not None and not user.email.lower().endswith(DEMO_EMAIL_DOMAIN):
                # A real account uses this name: never take it over.
                self.stderr.write(f"Se omite la cuenta de demo «{username}»: ese nombre lo usa una cuenta real.")
                continue
            if user is None or reset:
                user = user or User(username=username)
                created += user.pk is None
                user.email, user.is_master, user.is_admin, user.is_active = email, is_master, is_admin, True
                # The demo passwords are public: demo accounts are never superusers.
                user.is_superuser = False
                user.set_password(DEMO_PASSWORD)
                user.save()  # is_staff follows is_admin (User.save)
            users[username] = user
        return users, created

    def _free_seeded_stat_names(self):
        """Admins may rename stats (e.g. swap two names). Give the seeded stats
        temporary unique names first so restoring the originals cannot clash."""
        for stat in Stat.objects.filter(code__in=[code for code, _, _ in STATS]):
            stat.name = f"__seed_{stat.code}"
            stat.save(update_fields=["name"])
        taken = Stat.objects.exclude(code__in=[c for c, _, _ in STATS]).filter(name__in=[n for _, n, _ in STATS])
        if taken.exists():
            raise CommandError(
                "No se puede restaurar el catálogo: estas estadísticas no sembradas usan un nombre de la demo: "
                + ", ".join(taken.values_list("name", flat=True))
            )

    def _content(self, reset):
        """Catalogue rows are created if missing; only --reset restores their values."""
        def put(model, lookup, defaults):
            if reset:
                return model.objects.update_or_create(**lookup, defaults=defaults)
            return model.objects.get_or_create(**lookup, defaults=defaults)

        stats = {}
        for i, (code, name, desc) in enumerate(STATS):
            stats[code], _ = put(Stat, {"code": code}, {"name": name, "description": desc, "order": i, "is_active": True})
        races = {}
        for name, desc, skill, mods in RACES:
            races[name], created = put(Race, {"name": name}, {"description": desc, "racial_skill": skill, "playable": True, "is_active": True})
            if created or reset:
                races[name].modifiers.all().delete()
                RaceStatModifier.objects.bulk_create(RaceStatModifier(race=races[name], stat=stats[c], value=v) for c, v in mods.items())
        put(Race, {"name": "Dragón antiguo"}, {"description": "Raza no jugable reservada para enemigos.", "racial_skill": "", "playable": False, "is_active": True})
        jobs = {}
        for name, desc, skill, mods in JOBS:
            jobs[name], created = put(Job, {"name": name}, {"description": desc, "job_skill": skill, "is_active": True})
            if created or reset:
                jobs[name].modifiers.all().delete()
                JobStatModifier.objects.bulk_create(JobStatModifier(job=jobs[name], stat=stats[c], value=v) for c, v in mods.items())
        return stats, races, jobs

    def _characters(self, users, stats, races, jobs):
        """Sample characters that do not exist yet (matched by owner and name).
        Returns all of them by name and the set of names created in this run."""
        all_stats = list(Stat.objects.all())
        characters, created = {}, set()
        for owner, name, gender, age, race, job, allocs in CHARACTERS:
            if owner not in users:
                continue
            existing = Character.objects.filter(user=users[owner], name=name, is_active=True).first()
            if existing:
                characters[name] = existing
                continue
            c = Character.objects.create(user=users[owner], name=name, gender=gender, age=age, race=races[race], job=jobs[job])
            CharacterStatAllocation.objects.bulk_create(CharacterStatAllocation(character=c, stat=stats[s], value=v) for s, v in allocs.items())
            c = Character.objects.prefetch_related("race__modifiers", "job__modifiers", "allocations").get(pk=c.pk)
            c.current_hp = rules.max_hp(rules.stat_lines(c, all_stats))
            c.save(update_fields=["current_hp"])
            characters[name] = c
            created.add(name)
        return characters, created

    def _campaigns(self, users, characters, new_characters):
        """Sample campaigns that do not exist yet, with a few sessions played.

        Only characters created in this same run join a recreated campaign and
        get its sample experience and damage: a character that already existed
        (and may have been played by visitors) is never modified.
        """
        created = {}
        for name, desc, difficulty, master, members in CAMPAIGNS:
            if master not in users or Campaign.objects.filter(master=users[master], name=name, is_active=True).exists():
                continue
            campaign = Campaign.objects.create(name=name, description=desc, difficulty=difficulty, master=users[master])
            created[name] = campaign
            for member in members:
                if member in new_characters:
                    services.join(campaign, characters[member])

        def fresh(*names):
            return all(n in new_characters for n in names)

        if valdren := created.get("La cripta de Valdren"):
            for member in ["Elandra Vientoalto", "Thorgar Martillo de Hierro", "Hilda la Serena", "Kael Sombrafría"]:
                if fresh(member):
                    services.grant_experience(valdren, characters[member], 150)
            if fresh("Thorgar Martillo de Hierro"):
                services.change_hp(valdren, characters["Thorgar Martillo de Hierro"], "damage", 45)
                services.change_hp(valdren, characters["Thorgar Martillo de Hierro"], "heal", 20)
            if fresh("Kael Sombrafría"):
                services.change_hp(valdren, characters["Kael Sombrafría"], "damage", 30)
        if sal := created.get("Sal y acero"):
            if fresh("Grukka"):
                services.grant_experience(sal, characters["Grukka"], 60)
            if fresh("Mira Piesligeros"):
                services.change_hp(sal, characters["Mira Piesligeros"], "damage", 15)
        return len(created)
