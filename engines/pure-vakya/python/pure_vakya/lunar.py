"""Component 4: Traditional Lunar Calculation Engine (Phase B3).

Implements the verified Vakyakarana Chapter 1 (1282 CE) Moon algorithm:
  - Verified Dhruva & Q1/Q2/Q3 cyclic lunar arcs from `data/verified/lunar-vakyakarana-dhruva.v1.json`:
      * Dhruva (k = 0, 22 May 1282 CE Julian) = 7r 02d 00' 07" = 763,207"
      * Q1 (12,372 days = 449 anom. months)   = 9r 27d 48' 10" = 1,072,090"
      * Q2 (3,031 days  = 110 anom. months)   = 11r 07d 31' 01" = 1,215,061"
      * Q3 (248 days    = 9 anom. months)     = 0r 27d 44' 06" = 99,846"
      * Exact identity: (4 * Q2 + Q3) mod 360 == Q1 (0.000000 arcsec residual).
  - Verified Sanskrit Katapayadi decoder (IAST & ASCII) & 248-entry Vararuci table validator
    enforcing daily motion bounds and Vararuci's Bhavet-Sukham symmetry rule:
      V[n] + V[248 - n] == V[248] (mod 360 deg).
  - Exact 3-point quadratic (Newton-Stirling) intra-day interpolation for Moon longitude
    and instantaneous daily motion (Candra-gati), plus Bhujantara sunrise shift reporting.

STRICT VERIFICATION GATE:
  The complete 248-entry Vararuci Chandravakya table is NOT fabricated.
  When `VakyakaranaLunarEngine` is instantiated with the default `VakyaDataCore` and no
  verified table is injected, `compute_lunar_state()` calls
  `data_core.require_verified_table("vararuci_chandravakya_248")` and raises `PendingVerificationError`.
"""

from __future__ import annotations

import json
import math
import unicodedata
from abc import ABC, abstractmethod
from typing import Dict, List, Optional, Sequence, Tuple

from .ahargana import (
    CYCLE_248_DAYS,
    KhandaDecomposition,
    VAKYAKARANA_SHODHYADINA,
    decompose_vakyakarana_khanda,
)
from .data_core import DEFAULT_ENGINE_ROOT, FileSystemVakyaDataCore, VakyaDataCore
from .solar import normalize_deg, signed_angle_diff_deg
from .types import (
    AharganaSnapshot,
    ChandravakyaEntry,
    LunarState,
    PendingVerificationError,
    SolarState,
)

LUNAR_CONSTANTS_PATH = DEFAULT_ENGINE_ROOT / "data" / "verified" / "lunar-vakyakarana-dhruva.v1.json"
CIRCLE_ARCSEC = 1_296_000  # 360 * 3600
NAKSHATRA_SPAN_DEG = 360.0 / 27.0  # 13.333333333333334 deg
PADA_SPAN_DEG = NAKSHATRA_SPAN_DEG / 4.0  # 3.3333333333333335 deg


def _load_verified_lunar_constants() -> dict:
    with LUNAR_CONSTANTS_PATH.open("r", encoding="utf-8") as fh:
        payload = json.load(fh)
    if payload.get("verificationStatus") != "VERIFIED":
        raise PendingVerificationError(
            component="LunarEngine",
            reason="lunar-vakyakarana-dhruva.v1.json is not marked VERIFIED.",
        )
    return payload["constants"]


_LUNAR_CONSTS = _load_verified_lunar_constants()

MOON_DHRUVA_ARCSEC: int = int(_LUNAR_CONSTS["moonDhruva"]["totalArcseconds"])  # 763,207"
Q1_ARC_12372_ARCSEC: int = int(_LUNAR_CONSTS["q1Arc12372Days"]["totalArcseconds"])  # 1,072,090"
Q2_ARC_3031_ARCSEC: int = int(_LUNAR_CONSTS["q2Arc3031Days"]["totalArcseconds"])  # 1,215,061"
Q3_ARC_248_ARCSEC: int = int(_LUNAR_CONSTS["q3Arc248Days"]["totalArcseconds"])  # 99,846"

MOON_DHRUVA_DEG: float = MOON_DHRUVA_ARCSEC / 3600.0
Q1_ARC_12372_DEG: float = Q1_ARC_12372_ARCSEC / 3600.0
Q2_ARC_3031_DEG: float = Q2_ARC_3031_ARCSEC / 3600.0
Q3_ARC_248_DEG: float = Q3_ARC_248_ARCSEC / 3600.0

# Verified Vakyakarana Ch. 1 Verses I.12-14a (KSRI 1962 p. 254, Example 3) anomaly-drift constants:
#   correction_arcsec = (g_day_deg - 13d 11') * (32 * q3 - 8 * q2)
KSRI_ANOMALY_Q3_VINADIS: int = int(_LUNAR_CONSTS["khandasesaAnomalyDrift"]["q3VinadisPerUnit"])  # +32
KSRI_ANOMALY_Q2_VINADIS: int = int(_LUNAR_CONSTS["khandasesaAnomalyDrift"]["q2VinadisPerUnit"])  # -8
KSRI_ANOMALY_MEAN_MOTION_DEG: float = float(
    _LUNAR_CONSTS["khandasesaAnomalyDrift"]["meanLunarMotionDegPerDay"]
)  # 13 + 11/60 deg/day

# Canonical South Indian Katapayadi consonant map (longest tokens checked first)
_KATAPAYADI_TOKENS: Tuple[Tuple[str, int], ...] = (
    ("kh", 2), ("gh", 4), ("ch", 7), ("jh", 9),
    ("ṭh", 2), ("ḍh", 4), ("th", 7), ("dh", 9),
    ("ph", 2), ("bh", 4),
    ("k", 1), ("g", 3), ("ṅ", 5), ("c", 6), ("j", 8), ("ñ", 0),
    ("ṭ", 1), ("ḍ", 3), ("ṇ", 5), ("t", 6), ("d", 8), ("n", 0),
    ("p", 1), ("b", 3), ("m", 5),
    ("y", 1), ("r", 2), ("l", 3), ("v", 4), ("ś", 5), ("ṣ", 6), ("s", 7), ("h", 8), ("ḷ", 9),
)
_VOWEL_TOKENS: Tuple[str, ...] = (
    "ai", "au", "ṝ", "ḹ", "ā", "ī", "ū", "ṛ", "ḷ", "a", "i", "u", "e", "o",
)


def decode_katapayadi_digits(phrase_iast: str) -> List[int]:
    """Decodes an IAST Sanskrit Katapayadi phrase into digits (in written left-to-right order).

    Follows classical South Indian Katapayadi rules:
      - In a consonant cluster before a vowel, ONLY the consonant immediately preceding the
        vowel contributes its numeral value.
      - Vowelless final consonants, visarga (ḥ), and anusvara (ṃ/ṁ) are ignored.
      - Standalone word-initial vowels represent 0 (not used in standard Vararuci phrases).
    """
    text = unicodedata.normalize("NFC", phrase_iast).lower()
    # Strip spaces, punctuation, visarga, anusvara while keeping syllable boundaries across spaces?
    # Note: in Sanskrit sandhi (e.g. 'bhavet sukham' -> bha-ve-tsu-kha), consonants across word
    # breaks before a vowel form a conjunct (only 's' before 'u' counts, 't' is vowelless).
    cleaned = "".join(ch for ch in text if ch.isalpha() and ch not in ("ḥ", "ṃ", "ṁ"))

    digits: List[int] = []
    i = 0
    n = len(cleaned)
    pending_consonant_val: Optional[int] = None

    while i < n:
        # Check vowel first (except 'ḷ' which acts as consonant in South Indian Katapayadi when followed by vowel)
        matched_cons: Optional[Tuple[str, int]] = None
        for tok, val in _KATAPAYADI_TOKENS:
            if cleaned.startswith(tok, i):
                # Disambiguate 'ḷ' consonant vs vocalic ḷ
                if tok == "ḷ" and pending_consonant_val is not None:
                    break
                matched_cons = (tok, val)
                break

        if matched_cons is not None:
            pending_consonant_val = matched_cons[1]
            i += len(matched_cons[0])
            continue

        matched_vowel: Optional[str] = None
        for vtok in _VOWEL_TOKENS:
            if cleaned.startswith(vtok, i):
                matched_vowel = vtok
                break

        if matched_vowel is not None:
            if pending_consonant_val is not None:
                digits.append(pending_consonant_val)
                pending_consonant_val = None
            else:
                digits.append(0)
            i += len(matched_vowel)
            continue

        i += 1

    return digits


def decode_katapayadi_rdm(phrase_iast: str) -> Tuple[int, int, int, float]:
    """Decodes an IAST Katapayadi Chandravakya phrase into (rasi, degrees, minutes, decimal_degrees)
    using classical reversed-digit reading (ankanam vamato gatih).
    """
    digits = decode_katapayadi_digits(phrase_iast)
    if not digits:
        raise ValueError(f"No Katapayadi syllables found in phrase: {phrase_iast!r}")
    value = 0
    for d in reversed(digits):
        value = value * 10 + d
    minutes = value % 100
    degrees = (value // 100) % 100
    rasi = value // 10000
    if not (0 <= minutes < 60 and 0 <= degrees < 30 and 0 <= rasi < 12):
        raise ValueError(
            f"Decoded Katapayadi value {value} ({rasi}r {degrees}d {minutes}') out of RDM range for {phrase_iast!r}"
        )
    decimal_deg = rasi * 30.0 + degrees + minutes / 60.0
    return rasi, degrees, minutes, decimal_deg


def compute_lunar_dhruva_base_arcsec(khanda: KhandaDecomposition) -> int:
    """Computes exact integer-arcsecond Vakyakarana base longitude:
        (Dhruva + Q1 * 297d48'10" + Q2 * 337d31'01" + Q3 * 27d44'06") mod 1,296,000"
    Exact integer arithmetic eliminates floating-point accumulation drift across millennia.
    """
    total = (
        MOON_DHRUVA_ARCSEC
        + khanda.q1_12372 * Q1_ARC_12372_ARCSEC
        + khanda.q2_3031 * Q2_ARC_3031_ARCSEC
        + khanda.q3_248 * Q3_ARC_248_ARCSEC
    )
    return total % CIRCLE_ARCSEC


def compute_lunar_dhruva_base_deg(khanda: KhandaDecomposition) -> float:
    """Returns exact Vakyakarana base lunar longitude in [0, 360) degrees."""
    return compute_lunar_dhruva_base_arcsec(khanda) / 3600.0


def compute_lunar_anomaly_drift_arcsec(
    khanda: KhandaDecomposition,
    daily_motion_deg: float,
) -> float:
    """Verified Vakyakarana Ch. 1 Verses I.12-14a anomaly-drift correction (KSRI 1962 p. 254).

    Formula:
        anom_vinadis = 32 * q3 - 8 * q2
        correction_arcsec = (daily_motion_deg - 13d 11') * anom_vinadis

    Verified against KSRI 1962 Worked Example 3 (Kali day 1,844,004: q2=2, q3=7,
    g_day=14d12' -> +211.47\" -> True Moon = 4r 11d 17' 32\", exact 0\" error).
    """
    anom_vinadis = KSRI_ANOMALY_Q3_VINADIS * khanda.q3_248 + KSRI_ANOMALY_Q2_VINADIS * khanda.q2_3031
    return (daily_motion_deg - KSRI_ANOMALY_MEAN_MOTION_DEG) * float(anom_vinadis)


class ChandravakyaTable:
    """Validated, immutable 248-entry Vararuci Chandravakya lookup table."""

    def __init__(
        self,
        entries: Sequence[ChandravakyaEntry],
        source_label: str = "VERIFIED_TABLE",
        symmetry_tolerance_arcmin: float = 3.0,
    ) -> None:
        self.source_label = source_label
        self._by_index: Dict[int, ChandravakyaEntry] = validate_chandravakya_entries(
            entries, symmetry_tolerance_arcmin=symmetry_tolerance_arcmin
        )

    def get_entry(self, index: int) -> ChandravakyaEntry:
        if index not in self._by_index:
            raise ValueError(f"Chandravakya index must be in 1..248, got {index}")
        return self._by_index[index]

    def get_longitude_deg(self, index: int) -> float:
        """Returns V[index] in degrees; index == 0 returns 0.0 (exact cycle boundary)."""
        if index == 0:
            return 0.0
        return self.get_entry(index).decimal_degrees

    @classmethod
    def from_json_payload(cls, payload: dict) -> "ChandravakyaTable":
        raw_entries = payload.get("entries", [])
        parsed = []
        for e in raw_entries:
            val = e.get("value") if isinstance(e.get("value"), dict) else e
            rasi = int(val["rasi"])
            degrees = int(val["degrees"])
            minutes = int(val["minutes"])
            parsed.append(
                ChandravakyaEntry(
                    index=int(e["index"]),
                    rasi=rasi,
                    degrees=degrees,
                    minutes=minutes,
                    decimal_degrees=float(
                        e.get("decimalDegrees", rasi * 30.0 + degrees + minutes / 60.0)
                    ),
                    katapayadi_phrase_iast=str(e.get("katapayadiPhraseIast", "")),
                )
            )
        return cls(parsed, source_label=str(payload.get("tableId", "vararuci_chandravakya_248")))


def validate_chandravakya_entries(
    entries: Sequence[ChandravakyaEntry],
    symmetry_tolerance_arcmin: float = 3.0,
) -> Dict[int, ChandravakyaEntry]:
    """Strictly validates a 248-entry Vararuci Chandravakya table before lunar computation.

    Checks:
      1. Exact count = 248 with unique indices 1..248.
      2. Valid Rasi (0..11), Degrees (0..29), Minutes (0..59) matching decimal_degrees.
      3. Daily Moon increment V[n] - V[n-1] strictly inside [11.0, 15.5] deg/day.
      4. Vararuci Bhavet-Sukham symmetry: V[n] + V[248-n] == V[248] (mod 360) within tolerance.
    """
    if len(entries) != CYCLE_248_DAYS:
        raise ValueError(f"Chandravakya table requires exactly 248 entries, got {len(entries)}")

    by_idx: Dict[int, ChandravakyaEntry] = {}
    for e in entries:
        if not (1 <= e.index <= CYCLE_248_DAYS):
            raise ValueError(f"Invalid Chandravakya index: {e.index}")
        if e.index in by_idx:
            raise ValueError(f"Duplicate Chandravakya index: {e.index}")
        if not (0 <= e.rasi <= 11 and 0 <= e.degrees <= 29 and 0 <= e.minutes <= 59):
            raise ValueError(f"Invalid RDM at index {e.index}: {e.rasi}r {e.degrees}d {e.minutes}'")
        expected_dec = e.rasi * 30.0 + e.degrees + e.minutes / 60.0
        if abs(e.decimal_degrees - expected_dec) > 1e-4:
            raise ValueError(f"Decimal degree mismatch at index {e.index}: {e.decimal_degrees} vs {expected_dec}")
        by_idx[e.index] = e

    # Daily motion bounds check (V[0] = 0.0 -> V[1] .. V[248])
    prev_deg = 0.0
    for idx in range(1, CYCLE_248_DAYS + 1):
        cur_deg = by_idx[idx].decimal_degrees
        step = (cur_deg - prev_deg) % 360.0
        if not (11.0 <= step <= 15.5):
            raise ValueError(f"Implausible daily Moon motion at index {idx}: {step:.4f} deg/day")
        prev_deg = cur_deg

    # Vararuci Bhavet-Sukham symmetry check: V[n] + V[248 - n] == V[248] (mod 360)
    v248 = by_idx[CYCLE_248_DAYS].decimal_degrees
    tol_deg = symmetry_tolerance_arcmin / 60.0
    for n in range(1, 124):
        pair_sum = normalize_deg(by_idx[n].decimal_degrees + by_idx[CYCLE_248_DAYS - n].decimal_degrees)
        err_deg = abs(signed_angle_diff_deg(pair_sum, v248))
        if err_deg > tol_deg:
            raise ValueError(
                f"Vararuci symmetry failed for pair ({n}, {CYCLE_248_DAYS - n}): "
                f"V[{n}] + V[{CYCLE_248_DAYS - n}] = {pair_sum:.4f} vs V[248] = {v248:.4f} (err={err_deg * 60:.2f}')"
            )

    return by_idx


class LunarEngine(ABC):
    """Computes traditional Vakya sidereal Moon longitude and daily velocity
    exclusively from Vararuci's verified 248 Chandravakya table and Vakyakarana Dhruva.
    """

    @abstractmethod
    def compute_lunar_state(self, ahargana: AharganaSnapshot, solar: SolarState) -> LunarState:
        """Computes Vakya Moon state at the given Ahargana and solar state."""


class PendingLunarEngine(LunarEngine):
    """Phase A guard stub — blocks execution until all 248 Vararuci Chandravakyas are verified."""

    def compute_lunar_state(self, ahargana: AharganaSnapshot, solar: SolarState) -> LunarState:
        raise PendingVerificationError(
            component="LunarEngine",
            reason="All 248 Vararuci Chandravakyas (V[n] + V[248-n] = V[248]) are PENDING_VERIFICATION.",
        )


class VakyakaranaLunarEngine(LunarEngine):
    """Phase B3 Traditional Vakyakarana Ch. 1 Lunar Engine.

    Uses verified Dhruva (212d 00' 07") & Q1/Q2/Q3 arcs (297d48'10", 337d31'01", 27d44'06")
    with a strictly verified 248-entry Vararuci Chandravakya table.
    Raises `PendingVerificationError` whenever the 248 table has not yet passed independent
    primary verification in `VakyaDataCore`.
    """

    def __init__(
        self,
        data_core: Optional[VakyaDataCore] = None,
        chandravakya_table: Optional[ChandravakyaTable] = None,
    ) -> None:
        self._data_core = data_core or FileSystemVakyaDataCore()
        self._injected_table = chandravakya_table
        self._cached_verified_table: Optional[ChandravakyaTable] = None

    def _require_table(self) -> ChandravakyaTable:
        if self._injected_table is not None:
            return self._injected_table
        if self._cached_verified_table is None:
            payload = self._data_core.require_verified_table("vararuci_chandravakya_248")
            self._cached_verified_table = ChandravakyaTable.from_json_payload(payload)
        return self._cached_verified_table

    def compute_dhruva_base_deg(self, kali_ahargana_int: int) -> Tuple[KhandaDecomposition, float]:
        """Computes verified Vakyakarana Khanda reduction and Dhruva+Q1/Q2/Q3 base longitude."""
        kh = decompose_vakyakarana_khanda(kali_ahargana_int)
        return kh, compute_lunar_dhruva_base_deg(kh)

    def compute_daily_sunrise_moon_deg(self, kali_ahargana_int: int) -> Tuple[float, KhandaDecomposition, float, float]:
        """Computes Vakyakarana True Moon longitude at Prime Meridian Mean Sunrise for integer
        Kali Ahargana day, applying verified KSRI 1962 Ch. 1 Verses I.12-14a anomaly-drift
        correction `(g_day - 13d11') * (32*q3 - 8*q2)` arcseconds.
        Returns (moon_lon_deg, khanda, dhruva_base_deg, vakya_deg).
        """
        table = self._require_table()
        kh = decompose_vakyakarana_khanda(kali_ahargana_int)
        dhruva_base = compute_lunar_dhruva_base_deg(kh)
        vakya_deg = table.get_longitude_deg(kh.chandravakya_index)
        if kh.chandravakya_index == 0:
            g_day = (table.get_longitude_deg(CYCLE_248_DAYS) - table.get_longitude_deg(CYCLE_248_DAYS - 1)) % 360.0
        else:
            g_day = (vakya_deg - table.get_longitude_deg(kh.chandravakya_index - 1)) % 360.0
        anom_corr_arcsec = compute_lunar_anomaly_drift_arcsec(kh, g_day)
        moon_lon = normalize_deg(dhruva_base + vakya_deg + anom_corr_arcsec / 3600.0)
        return moon_lon, kh, dhruva_base, vakya_deg

    def compute_lunar_state_from_ahargana_days(
        self,
        kali_ahargana_days: float,
        solar: SolarState,
    ) -> LunarState:
        """Computes continuous Vakya LunarState at fractional Kali Ahargana days via
        3-point Newton-Stirling quadratic interpolation across consecutive Vakyakarana days.
        """
        # Ensure table is verified before any calculation
        self._require_table()

        k_float = kali_ahargana_days - float(VAKYAKARANA_SHODHYADINA)
        k0 = math.floor(k_float)
        f = k_float - float(k0)
        ah0 = k0 + VAKYAKARANA_SHODHYADINA

        l_prev, _, _, _ = self.compute_daily_sunrise_moon_deg(ah0 - 1)
        l_curr, kh0, dhruva_base0, vakya_deg0 = self.compute_daily_sunrise_moon_deg(ah0)
        l_next, _, _, _ = self.compute_daily_sunrise_moon_deg(ah0 + 1)

        g_fwd = (l_next - l_curr) % 360.0
        g_bwd = (l_curr - l_prev) % 360.0
        d2 = g_fwd - g_bwd

        # 3-point quadratic interpolation: exact at f=0 (l_curr) and f=1 (l_next)
        moon_lon = normalize_deg(l_curr + f * g_fwd + 0.5 * f * (f - 1.0) * d2)
        daily_motion = 0.5 * (g_fwd + g_bwd) + f * d2

        rasi_code = int(moon_lon // 30.0) + 1
        if rasi_code > 12:
            rasi_code = 12
        rasi_progress = moon_lon - (rasi_code - 1) * 30.0

        nak_idx0 = int(moon_lon // NAKSHATRA_SPAN_DEG)
        if nak_idx0 >= 27:
            nak_idx0 = 26
        nak_code = nak_idx0 + 1
        nak_progress = moon_lon - nak_idx0 * NAKSHATRA_SPAN_DEG
        pada = int(nak_progress // PADA_SPAN_DEG) + 1
        if pada > 4:
            pada = 4

        bhujantara_shift_deg = solar.bhujantara_days * daily_motion

        return LunarState(
            sidereal_longitude_deg=moon_lon,
            daily_motion_deg=daily_motion,
            rasi_code=rasi_code,
            nakshatra_code=nak_code,
            chandravakya_index=kh0.chandravakya_index,
            nakshatra_pada=pada,
            dhruva_base_deg=dhruva_base0,
            vakya_value_deg=vakya_deg0,
            bhujantara_sunrise_shift_deg=bhujantara_shift_deg,
            interpolation_fraction_days=f,
            rasi_progress_deg=rasi_progress,
            nakshatra_progress_deg=nak_progress,
        )

    def compute_lunar_state(self, ahargana: AharganaSnapshot, solar: SolarState) -> LunarState:
        return self.compute_lunar_state_from_ahargana_days(ahargana.kali_ahargana_days, solar)
