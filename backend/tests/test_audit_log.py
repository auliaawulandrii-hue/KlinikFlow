from abc import ABC
from collections import Counter, defaultdict
from datetime import datetime, timezone
from types import SimpleNamespace
from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.audit_log.middleware import audit_middleware
from backend.audit_log.service import AuditService, AuditStorageUnavailable
from backend.audit_log.tracker import LogEntry, ILogTracker, MemoryLogTracker
from backend.main import app
from backend.presentation.auth_dependencies import get_current_user


def new_log(code=200, endpoint="/health", ip="127.0.0.1"):
    return LogEntry(ip, endpoint, code)


def test_immutable_and_collections():
    entry = new_log()
    assert entry._fields == ("ip_address", "endpoint", "status_code")
    with pytest.raises(AttributeError):
        entry.status_code = 404
    assert issubclass(ILogTracker, ABC)
    with pytest.raises(TypeError):
        ILogTracker()
    tracker = MemoryLogTracker()
    for item in [entry, new_log(404, "[unmatched]"), new_log(500, "/error", "::1")]:
        tracker.record_log(item)
    assert isinstance(tracker.status_frequency, Counter)
    assert isinstance(tracker.endpoints_by_status, defaultdict)
    assert isinstance(tracker.unique_ips, set)
    assert tracker.get_frequency_by_status() == {200:1,404:1,500:1}
    assert tracker.get_summary()["unique_ip_count"] == 2


def test_memory_tracker_concurrent_requests():
    tracker = MemoryLogTracker()
    with ThreadPoolExecutor(max_workers=4) as pool:
        list(pool.map(tracker.record_log, [new_log()] * 100))
    assert tracker.get_summary()["total_requests"] == 100
    assert tracker.get_frequency_by_status()[200] == 100


def test_repository_persistence_after_new_service(isolated_audit_repository):
    service = AuditService(isolated_audit_repository)
    service.record(new_log(), "GET")
    service.record(new_log(404, "[unmatched]"), "GET")
    service.record(new_log(500, "/error", "::1"), "GET")
    fresh = AuditService(isolated_audit_repository)
    summary = fresh.summary(limit=2,offset=0)
    assert summary["total_requests"] == 3
    assert summary["status_frequency"] == {200:1,404:1,500:1}
    assert summary["endpoints_by_status"] == {200:["/health"],404:["[unmatched]"],500:["/error"]}
    assert summary["memory_total_requests"] == 0
    assert summary["unique_ip_count"] == 2
    assert len(summary["history"]) == 2
    assert summary["history"][0]["recorded_at"] is not None
    assert summary["history"][0]["method"] == "GET"
    assert len(fresh.summary(limit=2,offset=2)["history"]) == 1


def test_http_middleware_success_not_found_and_server_error(isolated_audit_repository):
    demo = FastAPI()
    demo.state.audit_service = AuditService(isolated_audit_repository)
    demo.middleware("http")(audit_middleware)

    @demo.get("/items/{item_id}")
    def items(item_id: int):
        return {"ok": True}

    @demo.get("/failure")
    def failure():
        raise RuntimeError("private exception")

    with TestClient(demo,raise_server_exceptions=False) as client:
        assert client.get("/items/123?token=never-store-this",headers={"Authorization":"Bearer private-token"}).status_code == 200
        assert client.get("/missing?password=never-store-this").status_code == 404
        assert client.get("/failure").status_code == 500
    result=demo.state.audit_service.summary()
    assert result["status_frequency"] == {200:1,404:1,500:1}
    assert result["endpoints_by_status"][200] == ["/items/{item_id}"]
    assert result["endpoints_by_status"][404] == ["[unmatched]"]
    assert "never-store-this" not in repr(result)
    assert "private-token" not in repr(result)
    assert "private exception" not in repr(result)


def test_legacy_import_retains_unknown_metadata_and_is_idempotent(isolated_audit_repository):
    row={"event_key":"a"*64,"ip_address":"127.0.0.1","endpoint":"/health","status_code":200,
         "method":None,"recorded_at":None,"source":"legacy_memory"}
    assert isolated_audit_repository.import_legacy([row]) == 1
    assert isolated_audit_repository.import_legacy([row]) == 0
    summary=isolated_audit_repository.summary()
    assert summary["total_requests"] == 1
    history=summary["history"][0]
    assert history["recorded_at"] is None and history["method"] is None
    assert history["ingested_at"] is not None
    assert history["source"] == "legacy_memory"


def test_pending_retry_does_not_change_target_response(isolated_audit_repository):
    class FailingRepository:
        unavailable=True
        def save(self,row):
            if self.unavailable: raise RuntimeError("offline")
            isolated_audit_repository.save(row)
        def summary(self,**kw): return isolated_audit_repository.summary(**kw)
        def report_entries(self): return isolated_audit_repository.report_entries()

    repo=FailingRepository()
    demo=FastAPI()
    demo.state.audit_service=AuditService(repo)
    demo.middleware("http")(audit_middleware)
    @demo.get("/health")
    def health(): return {"ok":True}
    with TestClient(demo) as client:
        assert client.get("/health").status_code == 200
        assert demo.state.audit_service.summary()["pending_count"] == 1
        repo.unavailable=False
        assert client.get("/health").status_code == 200
    summary=demo.state.audit_service.summary()
    assert summary["pending_count"] == 0
    assert summary["total_requests"] == 2
    assert summary["memory_total_requests"] == 2


def test_duplicate_event_key_does_not_duplicate(isolated_audit_repository):
    row={"event_key":"b"*32,"ip_address":"127.0.0.1","endpoint":"/health","status_code":200,
         "method":"GET","recorded_at":datetime.now(timezone.utc),"source":"http"}
    isolated_audit_repository.save(row)
    isolated_audit_repository.save(row)
    assert isolated_audit_repository.summary()["total_requests"] == 1


def test_read_failure_becomes_safe_domain_error():
    class Offline:
        def summary(self,**kw): raise RuntimeError("private connection detail")
        def report_entries(self): raise RuntimeError("private connection detail")
    service=AuditService(Offline())
    with pytest.raises(AuditStorageUnavailable): service.summary()
    with pytest.raises(AuditStorageUnavailable): service.report_entries()


def test_audit_admin_only_and_reports_retain_authenticated_roles(isolated_audit_repository):
    service=app.state.audit_service
    service.record(new_log(), "GET")
    with TestClient(app) as client:
        assert client.get("/audit-logs").status_code == 401
        assert client.get("/reports").status_code == 401
        try:
            app.dependency_overrides[get_current_user]=lambda:SimpleNamespace(role="staff",is_active=True)
            assert client.get("/audit-logs").status_code == 403
            assert client.get("/reports?kind=status").status_code == 200
            app.dependency_overrides[get_current_user]=lambda:SimpleNamespace(role="admin",is_active=True)
            response=client.get("/audit-logs?limit=2&offset=0")
            assert response.status_code == 200
            data=response.json()
            assert data["total_requests"] >= 5
            assert len(data["history"]) == 2
            assert client.get("/audit-logs?limit=0").status_code == 422
            report=client.get("/reports?kind=status").json()
            assert report["total_requests"] >= data["total_requests"]
            export=client.get("/reports/export?kind=status")
            assert export.status_code==200 and "total_requests" in export.text
        finally:
            app.dependency_overrides.pop(get_current_user,None)
