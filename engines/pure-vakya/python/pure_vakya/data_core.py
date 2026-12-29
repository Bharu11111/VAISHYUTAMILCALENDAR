"""Component 1: Vakya Data Core.

Responsible for loading the immutable Vakya table manifest, enforcing the 5 mandatory
provenance metadata fields on every table and entry, and blocking calculations whenever
any required traditional table remains PENDING_VERIFICATION.
"""

from __future__ import annotations

import json
from abc import ABC, abstractmethod
from pathlib import Path
from typing import Any, Dict, List, Optional

from .types import (
    IndependentTranscriptionConfirmation,
    PendingVerificationError,
    ProvenanceRecord,
    VerificationStatus,
)

DEFAULT_ENGINE_ROOT = Path(__file__).resolve().parents[2]
REQUIRED_PROVENANCE_KEYS = (
    "sourceReference",
    "edition",
    "pageNumber",
    "verificationStatus",
    "independentTranscriptionConfirmation",
)
REQUIRED_CONFIRMATION_KEYS = (
    "confirmed",
    "primaryTranscriber",
    "independentVerifier",
    "verifiedAtUtc",
    "checksumPassed",
    "notes",
)


def parse_provenance(raw: Dict[str, Any], context: str) -> ProvenanceRecord:
    """Validates and parses a mandatory 5-field provenance dictionary."""
    missing = [k for k in REQUIRED_PROVENANCE_KEYS if k not in raw]
    if missing:
        raise ValueError(f"Provenance for {context} missing required keys: {missing}")

    conf_raw = raw["independentTranscriptionConfirmation"]
    if not isinstance(conf_raw, dict):
        raise ValueError(f"independentTranscriptionConfirmation for {context} must be an object")
    missing_conf = [k for k in REQUIRED_CONFIRMATION_KEYS if k not in conf_raw]
    if missing_conf:
        raise ValueError(
            f"independentTranscriptionConfirmation for {context} missing keys: {missing_conf}"
        )

    status = VerificationStatus(raw["verificationStatus"])
    confirmation = IndependentTranscriptionConfirmation(
        confirmed=bool(conf_raw["confirmed"]),
        primary_transcriber=conf_raw["primaryTranscriber"],
        independent_verifier=conf_raw["independentVerifier"],
        verified_at_utc=conf_raw["verifiedAtUtc"],
        checksum_passed=bool(conf_raw["checksumPassed"]),
        notes=str(conf_raw["notes"]),
    )
    return ProvenanceRecord(
        source_reference=str(raw["sourceReference"]),
        edition=str(raw["edition"]),
        page_number=str(raw["pageNumber"]),
        verification_status=status,
        independent_transcription_confirmation=confirmation,
    )


class VakyaDataCore(ABC):
    """Abstract interface for Component 1: Vakya Data Core."""

    @abstractmethod
    def load_manifest(self) -> Dict[str, Any]:
        """Returns the parsed master Vakya tables manifest."""

    @abstractmethod
    def list_table_ids(self) -> List[str]:
        """Lists all declared traditional Vakya table IDs."""

    @abstractmethod
    def get_table_status(self, table_id: str) -> VerificationStatus:
        """Returns current verification status for a declared table."""

    @abstractmethod
    def load_raw_table(self, table_id: str) -> Dict[str, Any]:
        """Loads raw table JSON and validates its mandatory provenance metadata."""

    @abstractmethod
    def require_verified_table(self, table_id: str) -> Dict[str, Any]:
        """Loads a table ONLY if INDEPENDENTLY_CONFIRMED & checksum-passed; otherwise raises PendingVerificationError."""


class FileSystemVakyaDataCore(VakyaDataCore):
    """Phase A read-only filesystem implementation of Vakya Data Core."""

    def __init__(self, engine_root: Optional[Path] = None) -> None:
        self.engine_root = Path(engine_root) if engine_root is not None else DEFAULT_ENGINE_ROOT
        self.manifest_path = self.engine_root / "data" / "tables-manifest.json"

    def load_manifest(self) -> Dict[str, Any]:
        with self.manifest_path.open("r", encoding="utf-8") as fh:
            return json.load(fh)

    def list_table_ids(self) -> List[str]:
        manifest = self.load_manifest()
        return [str(entry["tableId"]) for entry in manifest.get("tables", [])]

    def _manifest_entry(self, table_id: str) -> Dict[str, Any]:
        manifest = self.load_manifest()
        for entry in manifest.get("tables", []):
            if entry.get("tableId") == table_id:
                return entry
        raise KeyError(f"Unknown Vakya tableId: {table_id}")

    def get_table_status(self, table_id: str) -> VerificationStatus:
        table = self.load_raw_table(table_id)
        prov = parse_provenance(table["provenance"], table_id)
        return prov.verification_status

    def load_raw_table(self, table_id: str) -> Dict[str, Any]:
        entry = self._manifest_entry(table_id)
        table_path = (self.manifest_path.parent / entry["dataPath"]).resolve()
        with table_path.open("r", encoding="utf-8") as fh:
            table = json.load(fh)
        parse_provenance(table["provenance"], table_id)
        return table

    def require_verified_table(self, table_id: str) -> Dict[str, Any]:
        table = self.load_raw_table(table_id)
        prov = parse_provenance(table["provenance"], table_id)
        conf = prov.independent_transcription_confirmation
        if (
            prov.verification_status != VerificationStatus.INDEPENDENTLY_CONFIRMED
            or not conf.confirmed
            or not conf.checksum_passed
        ):
            raise PendingVerificationError(
                component="VakyaDataCore",
                reason=(
                    f"Table '{table_id}' is {prov.verification_status.value} "
                    f"(confirmed={conf.confirmed}, checksumPassed={conf.checksum_passed}). "
                    "Verified transcription from authentic primary source is required before Phase B."
                ),
            )
        return table
