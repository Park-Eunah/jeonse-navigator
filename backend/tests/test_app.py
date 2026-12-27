"""실행: backend 폴더에서  python -m pytest"""

import json
import os
import re
import sqlite3
from datetime import date, datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from pypdf import PdfReader

from app import config, npu, store
from app.facts import Facts, format_won
from app.main import MAX_IMAGE_BYTES, app
from app.plan import build_plan
from app.sources import SOURCES

DATA_DIR = config.BACKEND_DIR.parent / "data"
TODAY = date(2026, 12, 24)
FACTS = {
    "notice": "yes",
    "contact": "no",
    "living": "yes",
    "end_date": "2026-11-30",
    "deposit": 210_000_000,
    "mortgage_date": "2023-05-10",
    "mortgage_amount": 96_000_000,
}
PNG = {"file": ("contract.png", b"fake", "image/png")}


# Postgres로도 시험하려면 비어 있는 시험용 DB 주소를 TEST_DATABASE_URL에 넣는다
TEST_DATABASE_URL = os.getenv("TEST_DATABASE_URL", "")


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("DB_PATH", str(tmp_path / "test.sqlite3"))
    monkeypatch.setenv("DATABASE_URL", TEST_DATABASE_URL)
    monkeypatch.setattr(config, "ON_VERCEL", False)
    monkeypatch.setattr(config, "is_configured", lambda: False)
    return TestClient(app)


@pytest.fixture
def connected(client, monkeypatch):
    monkeypatch.setattr(config, "is_configured", lambda: True)
    return client


def plan(**changes):
    return build_plan(Facts(**(FACTS | changes)), TODAY)


def create(client):
    return client.post("/api/consultations", json=FACTS).json()["id"]


@pytest.mark.parametrize("source_id", SOURCES)
def test_quotes_match_original_documents(source_id):
    source = SOURCES[source_id]
    path = DATA_DIR / source["file"]
    if path.suffix == ".pdf":
        text = "".join(page.extract_text() for page in PdfReader(path).pages)
    else:
        text = path.read_text(encoding="utf-8")
    squeeze = lambda value: re.sub(r"\s", "", value)
    assert squeeze(source["quote"]) in squeeze(text)


def test_main_plan():
    result = plan()
    assert result["alerts"] == []
    assert result["checked"][0]["value"] == "11월 30일, 24일 지남"
    assert [s["refs"] for s in result["steps"]] == [[1], [2, 3], [2], [5]]


@pytest.mark.parametrize(
    ("changes", "kinds"),
    [
        ({"notice": "no"}, ["renewed"]),
        ({"living": "no"}, ["moved"]),
        ({"notice": "no", "living": "no"}, ["renewed", "moved"]),
        ({"end_date": "2026-12-24"}, ["not_ended"]),
        ({"end_date": "2026-12-23"}, []),
    ],
)
def test_alerts_replace_steps(changes, kinds):
    result = plan(**changes)
    assert [a["kind"] for a in result["alerts"]] == kinds
    assert ("steps" in result) == (not kinds)


@pytest.mark.parametrize(
    ("mortgage", "report", "expected"),
    [
        ("2023-05-10", "2024-12-02", "근저당이 먼저"),
        ("2024-12-02", "2024-12-02", "근저당이 먼저"),
        ("2024-12-03", "2024-12-02", None),
        ("2023-05-10", None, "근저당이 있어요"),
    ],
)
def test_mortgage_caution(mortgage, report, expected):
    result = plan(mortgage_date=mortgage, report_date=report, movein_date="2024-12-01")
    bodies = [c["body"] for c in result["cautions"] if c["body"].startswith("근저당")]
    assert [b[: len(expected or "")] for b in bodies] == ([expected] if expected else [])


def test_format_won():
    assert format_won(210_000_000) == "2억 1,000만 원"
    assert format_won(100_000_000) == "1억 원"
    assert format_won(12_345) == "1만 2,345 원"
    assert format_won(0) == "0 원"


def test_consultation_flow_in_demo_mode(client):
    assert client.post("/api/documents/read", data={"kind": "contract"}, files=PNG).json()["unclear"]
    consultation_id = create(client)
    url = f"/api/consultations/{consultation_id}"

    reply = client.post(f"{url}/messages", json={"text": "다음 주에 먼저 이사 가도 되나요?"}).json()
    assert reply["conclusion"] == "아직은 안 돼요."
    assert client.post(f"{url}/messages", json={"text": "다른 질문"}).status_code == 503
    assert client.post(f"{url}/messages", json={"text": "  "}).status_code == 422
    assert client.get("/api/consultations").json()[0]["question_count"] == 1

    assert client.get(f"{url}/summary").json()["questions"][0]["answer"] == "아직은 안 돼요."
    assert client.get(f"{url}/summary.pdf").content.startswith(b"%PDF")

    changed = client.put(f"{url}/facts", json=FACTS | {"living": "no"}).json()
    assert changed["plan"]["alerts"][0]["kind"] == "moved"
    assert len(changed["messages"]) == 2

    assert client.delete(url).status_code == 204
    assert client.get(url).status_code == 404


def test_upload_rejects_non_images(client):
    files = {"file": ("a.pdf", b"%PDF", "application/pdf")}
    response = client.post("/api/documents/read", data={"kind": "contract"}, files=files)
    assert response.status_code == 415


def test_document_values_are_checked(connected, monkeypatch):
    answer = {"end_date": "2026-11-30", "deposit": "210,000,000원", "landlord": "김○○", "fixed_date": "2024-12-0?"}
    monkeypatch.setattr(npu, "read_image", lambda *_: f"```json\n{json.dumps(answer)}\n```")
    result = connected.post("/api/documents/read", data={"kind": "contract"}, files=PNG).json()
    assert result["fields"]["deposit"] == 210_000_000
    assert result["fields"]["fixed_date"] is None
    assert result["unclear"] == ["fixed_date"]


@pytest.mark.parametrize(
    ("source_ids", "conclusion"),
    [(["law-3-3-1", "made-up"], "신청하세요."), (["made-up"], "근거를 찾지 못해 답할 수 없어요.")],
)
def test_answers_need_real_sources(connected, monkeypatch, source_ids, conclusion):
    answer = {"answerable": True, "conclusion": "신청하세요.", "body": "", "source_ids": source_ids}
    monkeypatch.setattr(npu, "chat", lambda *_: json.dumps(answer))
    url = f"/api/consultations/{create(connected)}/messages"
    reply = connected.post(url, json={"text": "질문"}).json()
    assert reply["conclusion"] == conclusion


def test_failed_answer_is_not_saved(connected, monkeypatch):
    def fail(*_):
        raise TimeoutError

    monkeypatch.setattr(npu, "chat", fail)
    consultation_id = create(connected)
    url = f"/api/consultations/{consultation_id}"
    assert connected.post(f"{url}/messages", json={"text": "질문"}).status_code == 502
    assert connected.get(url).json()["messages"] == []


def test_other_browsers_cannot_see_my_consultation(client):
    url = f"/api/consultations/{create(client)}"
    other = TestClient(app)
    create(other)
    assert len(other.get("/api/consultations").json()) == 1
    assert other.get(url).status_code == 404
    assert other.put(f"{url}/facts", json=FACTS).status_code == 404
    assert other.post(f"{url}/messages", json={"text": "질문"}).status_code == 404
    assert other.get(f"{url}/summary").status_code == 404
    assert other.get(f"{url}/summary.pdf").status_code == 404
    assert other.delete(url).status_code == 404
    assert client.get(url).status_code == 200
    assert TestClient(app).get("/api/consultations").json() == []


def test_owner_cookie(client, monkeypatch):
    monkeypatch.setattr(config, "ON_VERCEL", True)
    if not TEST_DATABASE_URL:  # 배포한 곳에 DB가 없으면 저장하지 않고 알려준다
        assert client.post("/api/consultations", json=FACTS).status_code == 503
        assert client.get("/api/consultations").status_code == 503
        return
    cookie = client.post("/api/consultations", json=FACTS).headers["set-cookie"]
    assert "HttpOnly" in cookie and "Secure" in cookie


@pytest.mark.skipif(bool(TEST_DATABASE_URL), reason="SQLite 파일에만 해당")
def test_old_database_file_still_opens(client):
    with sqlite3.connect(os.environ["DB_PATH"]) as db:
        db.execute(store.SCHEMA.replace(",\n    owner TEXT", ""))
        db.execute("INSERT INTO consultations VALUES ('old', '1', '1', '{}', '[]')")
    assert client.get("/api/consultations").json() == []
    create(client)
    assert len(client.get("/api/consultations").json()) == 1


def test_large_photo_is_rejected(client):
    files = {"file": ("a.png", b"0" * (MAX_IMAGE_BYTES + 1), "image/png")}
    response = client.post("/api/documents/read", data={"kind": "contract"}, files=files)
    assert response.status_code == 413


def test_korean_date():
    utc = datetime.now(timezone.utc).replace(tzinfo=None)
    assert abs((config.now() - utc) - timedelta(hours=9)) < timedelta(minutes=1)
