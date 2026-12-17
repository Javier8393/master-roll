"""Game rules from docs/database-design.md.

Everything that can be calculated is calculated here and never stored:
final statistics, maximum HP and available stat points.
"""

from dataclasses import dataclass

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

    @property
    def total(self) -> int:
        return self.race + self.job + self.allocated


def total_points(level: int) -> int:
    return STARTING_POINTS + (level - 1) * POINTS_PER_LEVEL


def xp_to_next_level(level: int) -> int:
    return level * 100


def max_hp_from_endurance(final_endurance: int) -> int:
    return max(final_endurance * HP_PER_ENDURANCE, MIN_MAX_HP)


def apply_experience(level: int, experience: int, amount: int) -> tuple[int, int, int]:
    """Adds experience and levels up as many times as needed.

    Experience counts progress inside the current level, so it is reset to
    the remainder after each level up. Returns (level, experience, levels_gained).
    """
    experience += amount
    gained = 0
    while experience >= xp_to_next_level(level):
        experience -= xp_to_next_level(level)
        level += 1
        gained += 1
    return level, experience, gained


def stat_lines(character, stats) -> list[StatLine]:
    """Final statistics = race + job + allocated points.

    ``stats`` are the active statistics; deactivated ones are still shown if
    the character already has values for them.
    """
    race = {m.stat_id: m.value for m in character.race.modifiers.all()}
    job = {m.stat_id: m.value for m in character.job.modifiers.all()}
    allocated = {a.stat_id: a.value for a in character.allocations.all()}
    used = set(race) | set(job) | set(allocated)
    return [
        StatLine(s.id, s.code, s.name, race.get(s.id, 0), job.get(s.id, 0), allocated.get(s.id, 0))
        for s in stats
        if s.is_active or s.id in used
    ]


def current_hp(stored: int, maximum: int) -> int:
    """Current HP never exceeds max HP, even if content changes lowered it."""
    return min(stored, maximum)


def max_hp(lines: list[StatLine]) -> int:
    endurance = next((line.total for line in lines if line.code == HP_STAT_CODE), 0)
    return max_hp_from_endurance(endurance)
