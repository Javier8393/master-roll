"""Loads fictional demo data. Running it again resets the demo.

    python manage.py seed_demo

All names, characters and campaigns are invented for the demo.
"""

from django.contrib.auth import get_user_model
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from campaigns import services
from campaigns.models import Campaign, CampaignCharacter, CampaignEvent
from characters import rules
from characters.models import Character, CharacterStatAllocation
from game.models import Job, JobStatModifier, Race, RaceStatModifier, Stat

DEMO_PASSWORD = "demo-master-roll"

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
    help = "Carga (o restaura) los datos ficticios de demostración."

    def add_arguments(self, parser):
        parser.add_argument("--force", action="store_true", help="Ejecutar aunque DEMO_MODE esté desactivado.")

    @transaction.atomic
    def handle(self, *args, **options):
        # It deletes all characters and campaigns: never run it by accident on real data.
        if not (settings.DEMO_MODE or options["force"]):
            raise CommandError("Este comando borra los datos. Actívalo con DEMO_MODE=True o usa --force.")
        User = get_user_model()
        CampaignEvent.objects.all().delete()
        CampaignCharacter.objects.all().delete()
        Campaign.objects.all().delete()
        Character.objects.all().delete()
        User.objects.filter(username__in=[u[0] for u in USERS]).delete()
        RaceStatModifier.objects.all().delete()
        JobStatModifier.objects.all().delete()
        Race.objects.all().delete()
        Job.objects.all().delete()
        Stat.objects.all().delete()

        stats = {code: Stat.objects.create(code=code, name=name, description=desc, order=i)
                 for i, (code, name, desc) in enumerate(STATS)}
        races = {}
        for name, desc, skill, mods in RACES:
            races[name] = Race.objects.create(name=name, description=desc, racial_skill=skill)
            RaceStatModifier.objects.bulk_create(RaceStatModifier(race=races[name], stat=stats[c], value=v) for c, v in mods.items())
        jobs = {}
        for name, desc, skill, mods in JOBS:
            jobs[name] = Job.objects.create(name=name, description=desc, job_skill=skill)
            JobStatModifier.objects.bulk_create(JobStatModifier(job=jobs[name], stat=stats[c], value=v) for c, v in mods.items())
        Race.objects.create(name="Dragón antiguo", description="Raza no jugable reservada para enemigos.", playable=False)

        users = {}
        for username, email, is_master, is_admin in USERS:
            users[username] = User.objects.create_user(username, email, DEMO_PASSWORD, is_master=is_master,
                                                       is_admin=is_admin, is_staff=is_admin, is_superuser=is_admin)

        all_stats = list(Stat.objects.all())
        characters = {}
        for owner, name, gender, age, race, job, allocs in CHARACTERS:
            c = Character.objects.create(user=users[owner], name=name, gender=gender, age=age, race=races[race], job=jobs[job])
            CharacterStatAllocation.objects.bulk_create(CharacterStatAllocation(character=c, stat=stats[s], value=v) for s, v in allocs.items())
            c = Character.objects.prefetch_related("race__modifiers", "job__modifiers", "allocations").get(pk=c.pk)
            c.current_hp = rules.max_hp(rules.stat_lines(c, all_stats))
            c.save(update_fields=["current_hp"])
            characters[name] = c

        for name, desc, difficulty, master, members in CAMPAIGNS:
            campaign = Campaign.objects.create(name=name, description=desc, difficulty=difficulty, master=users[master])
            for member in members:
                CampaignCharacter.objects.create(campaign=campaign, character=characters[member])
                CampaignEvent.objects.create(campaign=campaign, character=characters[member], kind="joined",
                                             message=f"{member} se une a la campaña")

        # A few sessions already played, so the demo shows progress.
        valdren = Campaign.objects.get(name="La cripta de Valdren")
        for member in ["Elandra Vientoalto", "Thorgar Martillo de Hierro", "Hilda la Serena", "Kael Sombrafría"]:
            services.grant_experience(valdren, characters[member], 150)
        services.change_hp(valdren, characters["Thorgar Martillo de Hierro"], "damage", 45)
        services.change_hp(valdren, characters["Kael Sombrafría"], "damage", 30)
        services.change_hp(valdren, characters["Thorgar Martillo de Hierro"], "heal", 20)
        sal = Campaign.objects.get(name="Sal y acero")
        services.grant_experience(sal, characters["Grukka"], 60)
        services.change_hp(sal, characters["Mira Piesligeros"], "damage", 15)

        self.stdout.write(self.style.SUCCESS(
            f"Demo cargada: {len(USERS)} usuarios (contraseña {DEMO_PASSWORD}), {len(CHARACTERS)} personajes, {len(CAMPAIGNS)} campañas."
        ))
