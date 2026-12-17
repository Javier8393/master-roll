import pytest

from characters import rules


@pytest.mark.parametrize("level,expected", [(1, 10), (2, 15), (3, 20)])
def test_total_points_follow_design_formula(level, expected):
    assert rules.total_points(level) == expected


def test_max_hp_is_ten_per_endurance_with_minimum():
    assert rules.max_hp_from_endurance(10) == 100
    assert rules.max_hp_from_endurance(0) == rules.MIN_MAX_HP
    assert rules.max_hp_from_endurance(-3) == rules.MIN_MAX_HP


def test_experience_levels_up_and_keeps_remainder():
    assert rules.apply_experience(1, 0, 50) == (1, 50, 0)
    assert rules.apply_experience(1, 50, 50) == (2, 0, 1)
    # 100 to reach level 2, 200 to reach level 3, 50 left over.
    assert rules.apply_experience(1, 0, 350) == (3, 50, 2)


def test_final_stat_example_from_design_document():
    line = rules.StatLine(1, "strength", "Fuerza", race=1, job=3, allocated=5)
    assert line.total == 9
