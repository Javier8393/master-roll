"""Loads the fictional demo data. Safe to run on every start.

    python manage.py seed_demo           # creates or restores the demo data
    python manage.py seed_demo --reset   # wipes ALL game data first (explicit)

Without ``--reset`` the command only touches data owned by the demo:
the five demo accounts (kept with the same ids, so open sessions survive),
their characters and the campaigns they run, and the seeded stats, races
and jobs (matched by code or name). Accounts, characters, campaigns and
content created by anyone else are never modified.

``--reset`` deletes every character, campaign and game content row before
seeding (user accounts are kept). Both modes need DEMO_MODE=True or --force.

All names, characters and campaigns are invented for the demo.
"""

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from campaigns import services
from campaigns.models import Campaign, CampaignCharacter, CampaignEvent
from characters import rules
from characters.models import Character, CharacterStatAllocation
from game.demo import DEMO_PASSWORD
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
    help = "Carga o restaura los datos ficticios de demostración sin tocar los datos de otros usuarios."

    def add_arguments(self, parser):
        parser.add_argument("--force", action="store_true", help="Ejecutar aunque DEMO_MODE esté desactivado.")
        parser.add_argument("--reset", action="store_true",
                            help="Borra TODOS los personajes, campañas y contenido del juego antes de cargar la demo.")

    @transaction.atomic
    def handle(self, *args, **options):
        if not (settings.DEMO_MODE or options["force"]):
            raise CommandError("Este comando restaura los datos de demostración. Actívalo con DEMO_MODE=True o usa --force.")
        if options["reset"]:
            self._wipe_game_data()
        users = self._demo_users()
        # Only demo-owned rows: campaigns run by demo accounts (their links and
        # log go with them) and characters of demo accounts.
        Campaign.objects.filter(master__in=users.values()).delete()
        Character.objects.filter(user__in=users.values()).delete()
        stats, races, jobs = self._content()
        characters = self._characters(users, stats, races, jobs)
        self._campaigns(users, characters)
        self.stdout.write(self.style.SUCCESS(
            f"Demo cargada: {len(USERS)} usuarios (contraseña {DEMO_PASSWORD}), {len(CHARACTERS)} personajes, {len(CAMPAIGNS)} campañas."
        ))

    def _wipe_game_data(self):
        CampaignEvent.objects.all().delete()
        CampaignCharacter.objects.all().delete()
        Campaign.objects.all().delete()
        Character.objects.all().delete()
        RaceStatModifier.objects.all().delete()
        JobStatModifier.objects.all().delete()
        Race.objects.all().delete()
        Job.objects.all().delete()
        Stat.objects.all().delete()

    def _demo_users(self):
        User = get_user_model()
        users = {}
        for username, email, is_master, is_admin in USERS:
            user = User.objects.filter(username=username).first() or User(username=username)
            user.email, user.is_master, user.is_admin, user.is_active = email, is_master, is_admin, True
            user.set_password(DEMO_PASSWORD)
            user.save()  # is_staff follows is_admin (User.save)
            users[username] = user
        return users

    def _content(self):
        stats = {}
        for i, (code, name, desc) in enumerate(STATS):
            stats[code], _ = Stat.objects.update_or_create(
                code=code, defaults={"name": name, "description": desc, "order": i, "is_active": True})
        races = {}
        for name, desc, skill, mods in RACES:
            races[name], _ = Race.objects.update_or_create(
                name=name, defaults={"description": desc, "racial_skill": skill, "playable": True, "is_active": True})
            races[name].modifiers.all().delete()
            RaceStatModifier.objects.bulk_create(RaceStatModifier(race=races[name], stat=stats[c], value=v) for c, v in mods.items())
        Race.objects.update_or_create(name="Dragón antiguo", defaults={
            "description": "Raza no jugable reservada para enemigos.", "racial_skill": "", "playable": False, "is_active": True})
        jobs = {}
        for name, desc, skill, mods in JOBS:
            jobs[name], _ = Job.objects.update_or_create(
                name=name, defaults={"description": desc, "job_skill": skill, "is_active": True})
            jobs[name].modifiers.all().delete()
            JobStatModifier.objects.bulk_create(JobStatModifier(job=jobs[name], stat=stats[c], value=v) for c, v in mods.items())
        return stats, races, jobs

    def _characters(self, users, stats, races, jobs):
        all_stats = list(Stat.objects.all())
        characters = {}
        for owner, name, gender, age, race, job, allocs in CHARACTERS:
            c = Character.objects.create(user=users[owner], name=name, gender=gender, age=age, race=races[race], job=jobs[job])
            CharacterStatAllocation.objects.bulk_create(CharacterStatAllocation(character=c, stat=stats[s], value=v) for s, v in allocs.items())
            c = Character.objects.prefetch_related("race__modifiers", "job__modifiers", "allocations").get(pk=c.pk)
            c.current_hp = rules.max_hp(rules.stat_lines(c, all_stats))
            c.save(update_fields=["current_hp"])
            characters[name] = c
        return characters

    def _campaigns(self, users, characters):
        for name, desc, difficulty, master, members in CAMPAIGNS:
            campaign = Campaign.objects.create(name=name, description=desc, difficulty=difficulty, master=users[master])
            for member in members:
                services.join(campaign, characters[member])

        # A few sessions already played, so the demo shows progress.
        valdren = Campaign.objects.get(name="La cripta de Valdren", master=users["master"])
        for member in ["Elandra Vientoalto", "Thorgar Martillo de Hierro", "Hilda la Serena", "Kael Sombrafría"]:
            services.grant_experience(valdren, characters[member], 150)
        services.change_hp(valdren, characters["Thorgar Martillo de Hierro"], "damage", 45)
        services.change_hp(valdren, characters["Kael Sombrafría"], "damage", 30)
        services.change_hp(valdren, characters["Thorgar Martillo de Hierro"], "heal", 20)
        sal = Campaign.objects.get(name="Sal y acero", master=users["master"])
        services.grant_experience(sal, characters["Grukka"], 60)
        services.change_hp(sal, characters["Mira Piesligeros"], "damage", 15)
