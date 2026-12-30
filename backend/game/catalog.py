"""Shared starting catalogue, independent of demo accounts."""
from .models import Job, JobStatModifier, Race, RaceStatModifier, Stat
from .progression import seed_abilities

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
    ("Mago", "Domina la magia arcana a costa de su fragilidad.", "Misil mágico.", {"intelligence": 4, "perception": 1}),
    ("Pícaro", "Sigilo, cerraduras y ataques por la espalda.", "Ataque furtivo.", {"dexterity": 3, "agility": 2, "luck": 1}),
    ("Clérigo", "Sanador del grupo y canal de su dios.", "Curación divina.", {"endurance": 1, "charisma": 2, "intelligence": 1}),
    ("Explorador", "Rastreador y arquero experto en terreno salvaje.", "Disparo certero.", {"dexterity": 2, "perception": 3}),
]


def seed_catalog(reset=False):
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
    seed_abilities(stats, races, jobs)
    return stats, races, jobs
