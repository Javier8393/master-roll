"""Default progression for player characters. Administrators edit the resulting rows."""
from .models import Specialization


def active(name, description, uses=3, target="Un enemigo"):
    return dict(name=name, description=description, kind="active", target=target, uses=uses)


def passive(name, description, code, bonus=2):
    return dict(name=name, description=description, kind="passive", stat_code=code, bonus=bonus, target="Personal", duration="Permanente")


def ultimate(name, description, target="Todos los enemigos"):
    return dict(name=name, description=description, kind="ultimate", target=target, uses=1)


COMMON = {
    "Guerrero": (
        active("Golpe poderoso", "Ataca con un 150 % del daño físico habitual."),
        passive("Constitución de hierro", "El entrenamiento endurece tu cuerpo.", "endurance"),
        active("Provocación", "Atrae el siguiente ataque del objetivo hacia ti."),
    ),
    "Mago": (
        active("Misil mágico", "Lanza un proyectil arcano que inflige daño mágico."),
        passive("Sabiduría arcana", "Aprendes a concentrar el poder de tus hechizos.", "intelligence"),
        active("Barrera arcana", "Absorbe el próximo impacto que reciba un aliado.", 2, "Un aliado"),
    ),
    "Pícaro": (
        active("Ataque furtivo", "Duplica el daño contra un objetivo desprevenido."),
        passive("Reflejos felinos", "Te mueves con pasos rápidos y silenciosos.", "agility"),
        active("Bomba de humo", "Cubre tu retirada y te permite esconderte.", 2, "Personal"),
    ),
    "Clérigo": (
        active("Curación divina", "Restaura 10 PV más el doble de tu Inteligencia.", 3, "Un aliado"),
        passive("Fe inquebrantable", "La meditación potencia tus plegarias.", "intelligence"),
        active("Escudo sagrado", "Reduce a la mitad el próximo daño recibido.", 2, "Un aliado"),
    ),
    "Explorador": (
        active("Disparo certero", "Repite una tirada de ataque a distancia y conserva la mejor."),
        passive("Ojo de halcón", "Distingues rastros y movimientos lejanos.", "perception"),
        active("Trampa de cazador", "Inmoviliza a una criatura durante un turno.", 2),
    ),
}

# Each path has its own level 5, 7, 8 and 10 unlocks.
PATHS = {
    "Guerrero": {
        "Guardián": (
            "Defensivo. Resiste los golpes y protege a tus compañeros.",
            passive("Piel de acero", "Refuerzas tu capacidad de aguante.", "endurance"),
            active("Muro de escudos", "Intercepta el siguiente golpe dirigido a un aliado.", 2, "Un aliado"),
            passive("Fortaleza", "Mantienes la posición incluso bajo asedio.", "endurance", 3),
            ultimate("Bastión inmortal", "Evita caer por debajo de 1 PV durante dos turnos.", "Personal"),
        ),
        "Berserker": (
            "Ofensivo. Sacrifica la cautela para golpear con furia.",
            passive("Furia de batalla", "Canalizas la rabia en tus ataques.", "strength"),
            active("Torbellino", "Golpea a todos los enemigos a tu alcance.", 2, "Enemigos cercanos"),
            passive("Sed de sangre", "Cada combate afila tu instinto de ataque.", "strength", 3),
            ultimate("Ira desatada", "Realiza tres ataques consecutivos.", "Un enemigo"),
        ),
    },
    "Mago": {
        "Mago de fuego": (
            "Daño en área y quemaduras.",
            passive("Ascuas vivas", "Dominas el calor de las llamas.", "intelligence"),
            active("Bola de fuego", "Una explosión abrasa a los objetivos de la zona.", 2, "Una zona"),
            passive("Corazón ígneo", "El calor interior intensifica tus conjuros.", "intelligence", 3),
            ultimate("Lluvia de meteoritos", "Inflige el doble de daño mágico y provoca quemaduras."),
        ),
        "Mago de hielo": (
            "Control de enemigos y protección.",
            passive("Velo de escarcha", "Una fina capa de hielo te protege.", "endurance"),
            active("Prisión de hielo", "Congela al objetivo durante un turno.", 2),
            passive("Mente glacial", "Mantienes la concentración bajo presión.", "intelligence", 3),
            ultimate("Invierno eterno", "Congela durante una ronda a los enemigos en la zona."),
        ),
        "Mago de tierra": (
            "Defensa del grupo y dominio del terreno.",
            passive("Piel de roca", "La piedra fortalece tu cuerpo.", "endurance"),
            active("Muralla de piedra", "Bloquea los ataques a distancia durante una ronda.", 2, "El grupo"),
            passive("Raíces profundas", "Extraes vigor del suelo.", "endurance", 3),
            ultimate("Terremoto", "Derriba a los enemigos y les inflige daño mágico."),
        ),
        "Mago de viento": (
            "Movilidad y control de la iniciativa.",
            passive("Paso ligero", "Te desplazas impulsado por el viento.", "agility"),
            active("Ráfaga", "Empuja a un enemigo fuera del alcance cuerpo a cuerpo.", 2),
            passive("Corriente ascendente", "El viento guía tus movimientos.", "dexterity", 3),
            ultimate("Huracán", "Dispersa a los enemigos e interrumpe sus conjuros."),
        ),
    },
    "Pícaro": {
        "Asesino": (
            "Ataques precisos contra un único objetivo.",
            passive("Pulso firme", "Dominas los golpes de precisión.", "dexterity"),
            active("Puñalada venenosa", "Envenena al objetivo durante tres turnos.", 2),
            passive("Instinto letal", "Localizas las debilidades de tu presa.", "perception", 3),
            ultimate("Sentencia de muerte", "Cuadruplica el daño del siguiente ataque.", "Un enemigo"),
        ),
        "Saboteador": (
            "Trampas, distracciones y sabotaje.",
            passive("Manos rápidas", "Preparas mecanismos complejos con facilidad.", "dexterity"),
            active("Carga cegadora", "Ciega al grupo enemigo durante un turno.", 2, "Una zona"),
            passive("Plan de escape", "Anticipas el peligro y reaccionas antes.", "agility", 3),
            ultimate("Reacción en cadena", "Detona todas tus trampas a la vez."),
        ),
    },
    "Clérigo": {
        "Sacerdote": (
            "Sanación y recuperación del grupo.",
            passive("Devoción", "Tu fe fortalece tus plegarias.", "intelligence"),
            active("Santuario", "Cura a cada aliado por un valor igual a tu Inteligencia.", 2, "El grupo"),
            passive("Guía espiritual", "Tu presencia inspira confianza.", "charisma", 3),
            ultimate("Luz del alba", "Devuelve a los aliados inconscientes la mitad de sus PV.", "El grupo"),
        ),
        "Paladín": (
            "Combate sagrado en primera línea.",
            passive("Juramento", "Tu juramento te ayuda a resistir.", "endurance"),
            active("Castigo divino", "Añade tu Inteligencia al daño de un ataque físico.", 2),
            passive("Brazo justiciero", "Tu arma golpea con fervor renovado.", "strength", 3),
            ultimate("Égida radiante", "Reduce a la mitad el daño al grupo durante dos rondas.", "El grupo"),
        ),
    },
    "Explorador": {
        "Francotirador": (
            "Precisión y potencia a larga distancia.",
            passive("Buen pulso", "Controlas la respiración al disparar.", "dexterity"),
            active("Disparo perforante", "Ignora la mitad de la defensa del objetivo.", 2),
            passive("Vista de águila", "Detectas aperturas a gran distancia.", "perception", 3),
            ultimate("Flecha del destino", "Dispara un crítico que ignora la defensa.", "Un enemigo"),
        ),
        "Maestro de bestias": (
            "Rastreo y coordinación con un compañero animal.",
            passive("Vínculo animal", "Ganas la confianza de las criaturas.", "charisma"),
            active("Ataque coordinado", "Tu compañero ataca junto a ti e inflige daño adicional.", 2),
            passive("Sentidos compartidos", "Percibes el entorno a través de tu compañero.", "perception", 3),
            ultimate("Llamada de la manada", "Una manada acude y ataca a todos los oponentes."),
        ),
    },
}


def seed_abilities(stats, races, jobs):
    def create(owner, levels, skills):
        for level, definition in zip(levels, skills, strict=True):
            fields = definition.copy()
            code = fields.pop("stat_code", None)
            owner.abilities.create(level=level, stat=stats[code] if code else None, **fields)

    for name, race in races.items():
        if race.abilities.exists() or not race.racial_skill:
            continue
        title, _, effect = race.racial_skill.partition(": ")
        manual = name in ("Humano", "Mediano")
        race.abilities.create(name=title.rstrip(".")[:80], description=effect or race.racial_skill,
                              level=1, kind="active" if manual else "passive", uses=1 if manual else None, target="Personal")

    for name, job in jobs.items():
        if not job.abilities.exists():
            create(job, (1, 2, 4), COMMON[name])
        if not job.specializations.exists():
            for title, (description, *skills) in PATHS[name].items():
                branch = Specialization.objects.create(job=job, name=title, description=description)
                create(branch, (5, 7, 8, 10), skills)
