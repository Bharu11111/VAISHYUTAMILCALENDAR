"""Component 13: Validation and Testing Engine.

Phase A implements structural validation:
- Verifies manifest integrity & schema files exist
- Enforces mandatory 5-field provenance on all tables & entries
- Enforces zero invented/unverified data silently marked verified
- Enforces zero forbidden Drik / Swiss Ephemeris imports anywhere inside engines/pure-vakya
"""

from __future__ import annotations

import json
from abc import ABC, abstractmethod
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional

from .data_core import DEFAULT_ENGINE_ROOT, FileSystemVakyaDataCore, VakyaDataCore, parse_provenance
from .types import ValidationIssue, ValidationReport, VerificationStatus

FORBIDDEN_LIBRARY_TOKENS = (
    "import skyfield",
    "from skyfield",
    "import swisseph",
    "from swisseph",
    "pyswisseph",
    "astronomy-engine",
)


class ValidationEngine(ABC):
    """Abstract interface for Component 13: Validation and Testing Engine."""

    @abstractmethod
    def run_structural_validation(self) -> ValidationReport:
        """Validates schemas, manifests, provenance metadata, and forbidden-library isolation."""

    @abstractmethod
    def validate_chandravakya_symmetry(self, entries: List[dict]) -> ValidationReport:
        """Checks Vararuci's V[n] + V[248-n] == V[248] mathematical symmetry rule (Phase B)."""


class StructuralValidationEngine(ValidationEngine):
    """Phase A structural & provenance validator."""

    def __init__(
        self,
        data_core: Optional[VakyaDataCore] = None,
        engine_root: Optional[Path] = None,
    ) -> None:
        self.engine_root = Path(engine_root) if engine_root is not None else DEFAULT_ENGINE_ROOT
        self.data_core = data_core or FileSystemVakyaDataCore(self.engine_root)

    def run_structural_validation(self) -> ValidationReport:
        issues: List[ValidationIssue] = []
        manifest = self.data_core.load_manifest()

        # 1. Verify all declared schemas and pending table files exist & have valid provenance
        for item in manifest.get("tables", []):
            table_id = str(item.get("tableId", "<unknown>"))
            schema_path = (self.engine_root / "data" / item["schemaPath"]).resolve()
            data_path = (self.engine_root / "data" / item["dataPath"]).resolve()

            if not schema_path.exists():
                issues.append(
                    ValidationIssue("ERROR", "ValidationEngine", "MISSING_SCHEMA", f"Missing schema for {table_id}: {schema_path}")
                )
            else:
                json.loads(schema_path.read_text(encoding="utf-8"))

            if not data_path.exists():
                issues.append(
                    ValidationIssue("ERROR", "ValidationEngine", "MISSING_TABLE_FILE", f"Missing data file for {table_id}: {data_path}")
                )
                continue

            table_raw = self.data_core.load_raw_table(table_id)
            prov = parse_provenance(table_raw["provenance"], table_id)
            if prov.verification_status == VerificationStatus.PENDING_VERIFICATION:
                # Ensure Phase A placeholders do not smuggle fabricated entries
                entries = table_raw.get("entries")
                if isinstance(entries, list) and len(entries) > 0:
                    issues.append(
                        ValidationIssue(
                            "ERROR",
                            "ValidationEngine",
                            "INVENTED_ENTRIES_FORBIDDEN",
                            f"Table {table_id} is PENDING_VERIFICATION but contains {len(entries)} entries.",
                        )
                    )

        # 2. Verify zero forbidden Drik/Swiss Ephemeris imports in python/ and typescript/
        for code_dir in (self.engine_root / "python", self.engine_root / "typescript"):
            if not code_dir.exists():
                continue
            for file_path in code_dir.rglob("*"):
                if file_path.suffix not in (".py", ".ts"):
                    continue
                if file_path.name == "validation.py" or file_path.name == "validation.ts":
                    continue
                text = file_path.read_text(encoding="utf-8").lower()
                for token in FORBIDDEN_LIBRARY_TOKENS:
                    if token in text:
                        issues.append(
                            ValidationIssue(
                                "ERROR",
                                "ValidationEngine",
                                "FORBIDDEN_EXTERNAL_EPHEMERIS",
                                f"Forbidden Drik/Swiss Ephemeris token '{token}' found in {file_path}",
                            )
                        )

        has_errors = any(i.severity == "ERROR" for i in issues)
        return ValidationReport(
            passed=not has_errors,
            checked_at_utc=datetime.now(timezone.utc).isoformat(),
            issues=issues,
        )

    def validate_chandravakya_symmetry(self, entries: List[dict]) -> ValidationReport:
        issues: List[ValidationIssue] = []
        if len(entries) != 248:
            issues.append(
                ValidationIssue(
                    "ERROR",
                    "ValidationEngine",
                    "INCOMPLETE_CHANDRAVAKYA_COUNT",
                    f"Expected exactly 248 Vararuci Chandravakya entries, received {len(entries)}.",
                )
            )
            return ValidationReport(
                passed=False,
                checked_at_utc=datetime.now(timezone.utc).isoformat(),
                issues=issues,
            )

        by_idx = {int(e["index"]): float(e["decimalDegrees"]) for e in entries}
        v248 = by_idx[248]
        for n in range(1, 248):
            pair_sum = (by_idx[n] + by_idx[248 - n]) % 360.0
            delta = abs(((pair_sum - v248 + 180.0) % 360.0) - 180.0)
            if delta > (1.0 / 60.0) + 1e-6:
                issues.append(
                    ValidationIssue(
                        "ERROR",
                        "ValidationEngine",
                        "CHANDRAVAKYA_SYMMETRY_FAILURE",
                        f"Symmetry check failed for pair ({n}, {248 - n}): sum={pair_sum:.4f} vs V[248]={v248:.4f}",
                    )
                )

        return ValidationReport(
            passed=not any(i.severity == "ERROR" for i in issues),
            checked_at_utc=datetime.now(timezone.utc).isoformat(),
            issues=issues,
        )
