"""One-time migration of the previous process's memory-only audit history.

Run only against the old local backend before stopping it. Reusing the same
source identifier makes repeated snapshots idempotent. No timestamps or methods
are invented for old rows.
"""
import argparse
import hashlib
import json
from urllib.request import urlopen

from backend.audit_log.middleware import safe_ip
from backend.data_access.audit_log_repository import AuditLogRepository
from backend.database.connection import SessionLocal


def import_snapshot(source_id):
    with urlopen("http://127.0.0.1:8001/audit-logs", timeout=20) as response:
        data = json.load(response)
    if data.get("storage") or not isinstance(data.get("history"), list):
        raise RuntimeError("Source is not the legacy memory-only API")
    rows = []
    skipped = 0
    for index, item in enumerate(data["history"]):
        if not isinstance(item, dict):
            skipped += 1
            continue
        code = item.get("status_code")
        if not isinstance(code, int) or not 100 <= code <= 599:
            skipped += 1
            continue
        endpoint = item.get("endpoint")
        # Old app used route templates; discard any unexpected raw/query strings.
        if not isinstance(endpoint, str) or not endpoint.startswith("/") or "?" in endpoint or "#" in endpoint:
            endpoint = "[unmatched]"
        rows.append({
            "event_key": hashlib.sha256(f"{source_id}:{index}".encode()).hexdigest(),
            "ip_address": safe_ip(item.get("ip_address")),
            "endpoint": endpoint[:255],
            "status_code": code,
            "method": None, "recorded_at": None, "source": "legacy_memory",
        })
    inserted = AuditLogRepository(SessionLocal).import_legacy(rows)
    return {"snapshot_count": len(data["history"]), "inserted": inserted, "already_imported": len(rows) - inserted, "skipped": skipped}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--source-id", required=True, help="Unique stable identifier of the old server process")
    args = parser.parse_args()
    print(json.dumps(import_snapshot(args.source_id)))