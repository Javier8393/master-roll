"""Game rules from docs/database-design.md.

Everything that can be calculated is calculated here and never stored:
final statistics, maximum HP and available stat points.
"""

from collections import Counter
from dataclasses import dataclass

MAX_LEVEL = 10
SPECIALIZATION_LEVEL = 5

STARTING_POINTS = 10
POINTS_PER_LEVEL = 5
HP_PER_ENDURANCE = 10
MIN_MAX_HP = 10  # Decision pending review: avoids characters born with 0 HP.
HP_STAT_CODE = "endurance"


@dataclass(frozen=True)
class StatLine:
    stat_id: int
    code: str
    name: str
    race: int
    job: int
    allocated: int
    passive: int = 0

    @property
    def total(self) -> int:
        return self.race + self.job + self.allocated + self.passive


def total_points(level: int) -> int:
    return STARTING_POINTS + (min(level, MAX_LEVEL) - 1) * POINTS_PER_LEVEL


def xp_to_next_level(level: int) -> int:
    return level * 100 if level < MAX_LEVEL else 0


def remaining_xp(level, experience):
    return max(0, sum(xp_to_next_level(n) for n in range(level, MAX_LEVEL)) - experience)


def max_hp_from_endurance(final_endurance: int) -> int:
    return max(final_endurance * HP_PER_ENDURANCE, MIN_MAX_HP)


def apply_experience(level: int, experience: int, amount: int) -> tuple[int, int, int]:
    """Adds experience and levels up as many times as needed.

    Experience counts progress inside the current level, so it is reset to
    the remainder after each level up. Returns (level, experience, levels_gained).
    """
    experience += min(amount, remaining_xp(level, experience))
    gained = 0
    while level < MAX_LEVEL and experience >= xp_to_next_level(level):
        experience -= xp_to_next_level(level)
        level += 1
        gained += 1
    return level, experience if level < MAX_LEVEL else 0, gained


def abilities(character):
    sources = [character.race, character.job]
    if character.specialization_id:
        sources.append(character.specialization)
    return sorted((a for source in sources for a in source.abilities.all() if a.is_active), key=lambda a: a.level)


def derived_stats(lines):
    stats = Counter({line.code: line.total for line in lines})
    defense = max(0, stats["endurance"] + stats["luck"] / 2)
    return {
        "melee": max(0, 5 + 2 * stats["strength"]),
        "ranged": max(0, 5 + 2 * stats["dexterity"]),
        "magic": max(0, 5 + 2 * stats["intelligence"]),
        "initiative": stats["agility"] + stats["dexterity"] // 2,
        "dodge": min(60, max(0, 2 * stats["agility"] + stats["dexterity"] + stats["luck"])),
        "defense": defense,
        "reduction": round(100 * defense / (15 + defense), 2),
    }


def stat_lines(character, stats) -> list[StatLine]:
    """Final statistics = race + job + allocated points + unlocked passive bonuses.

    ``stats`` are the active statistics; deactivated ones are still shown if
    the character already has values for them.
    """
    race = {m.stat_id: m.value for m in character.race.modifiers.all()}
    job = {m.stat_id: m.value for m in character.job.modifiers.all()}
    allocated = {a.stat_id: a.value for a in character.allocations.all()}
    passive = Counter()
    for skill in abilities(character):
        if skill.level <= character.level and skill.kind == "passive" and skill.stat_id:
            passive[skill.stat_id] += skill.bonus
    used = set(race) | set(job) | set(allocated) | set(passive)
    return [
        StatLine(s.id, s.code, s.name, race.get(s.id, 0), job.get(s.id, 0), allocated.get(s.id, 0), passive[s.id])
        for s in stats
        if s.is_active or s.id in used
    ]


def current_hp(stored: int, maximum: int) -> int:
    """Current HP never exceeds max HP, even if content changes lowered it."""
    return min(stored, maximum)


def max_hp(lines: list[StatLine]) -> int:
    endurance = next((line.total for line in lines if line.code == HP_STAT_CODE), 0)
    return max_hp_from_endurance(endurance)
