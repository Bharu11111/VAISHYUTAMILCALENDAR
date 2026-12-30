"""Isolated Astronomical Topocentric Supplement — Moonrise & Moonset.

Strictly separated from `engines/pure-vakya/` (canonical KSRI 1962 Vakyakarana).
Uses Jean Meeus, *Astronomical Algorithms* (2nd ed., 1998): Ch. 7, 10, 12, 15, 22, 47.
"""

from .moonrise import (
    MODULE_NAME,
    SOURCE_REFERENCE,
    AstronomicalMoonResult,
    calculate_astronomical_moonrise_moonset,
)

__all__ = [
    "MODULE_NAME",
    "SOURCE_REFERENCE",
    "AstronomicalMoonResult",
    "calculate_astronomical_moonrise_moonset",
]
