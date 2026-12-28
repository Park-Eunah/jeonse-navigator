"""팀원의 서버가 이 서비스에 맞춰 바꾼 부분(저장, 검색, 모델 연결 이름)까지 함께 잘 도는지 본다. 진짜 모델은 부르지 않는다."""

import io
import os
import re
import subprocess
import sys
from datetime import datetime, timedelta
from pathlib import Path
from types import SimpleNamespace

os.environ.setdefault("RNGD_BASE_URL", "http://127.0.0.1:9/v1")
os.environ.setdefault("RNGD_API_KEY", "test")

import pytest
from fastapi.testclient import TestClient
from pypdf import PdfReader

import build_db
import npu
import rag
import storage
from main import app

BACKEND = Path(__file__).resolve().parent.parent
# Postgres로도 시험하려면 비어 있는 시험용 DB 주소를 넣는다
TEST_DATABASE_URL = os.environ.get("TEST_DATABASE_URL", "")
SITUATION = {
    "end_date": "2026-11-30",
    "deposit": 230000000,
    "landlord_reachable": False,
    "still_living": True,
    "rights": "근저당권 채권최고액 96,000,000원",
}
ANSWER = """## 한 줄 답
- 임차권등기명령신청서에 서류를 첨부해 제출해야 합니다 [1]
## 언제
- 보증금을 돌려받지 못한 경우에 신청합니다 [1]
## 할 일
- 임차권등기명령을 신청하세요 [1]
- 내용증명을 보내세요 [1]
## 주의
- 등기를 마치기 전에 이사하면 대항력을 잃을 수 있습니다 [1]
## 모두 내는 서류
- 임대차계약증서 [1]"""


@pytest.fixture
def prompts(monkeypatch, tmp_path):
    """모델 대신 정해진 답을 주고, 모델에 보낸 글을 모아 돌려준다."""
    monkeypatch.setenv("DATABASE_URL", TEST_DATABASE_URL)
    monkeypatch.setattr(storage, "DB_PATH", tmp_path / "storage" / "conversations.db")
    if TEST_DATABASE_URL:
        with storage.connect() as db:
            db.execute("DELETE FROM sessions")
    sent = []
    rows = build_db.load_db()
    apply = next(v for doc, v in rows if "신청절차" in doc.metadata["section"])
    notice = next(v for doc, v in rows if "내용증명" in doc.metadata["section"])

    def answer(messages):
        text = "\n".join(m.content if hasattr(m, "content") else str(m) for m in messages)
        sent.append(text)
        return "하나" if "네 종류" in text else "임차권등기명령은 어디에 신청해요?" if "[앞 대화]" in text else ANSWER

    monkeypatch.setattr(rag, "fixed_scores", {})
    monkeypatch.setattr(npu, "embeddings", SimpleNamespace(embed_query=lambda q: list(notice if "내용증명" in q else apply)))
    monkeypatch.setattr(npu, "rerank_scores", lambda _, texts, top_n: [(i, 0.9) for i in range(len(texts))][:top_n])
    monkeypatch.setattr(npu, "make_llm", lambda *_, **__: SimpleNamespace(
        invoke=lambda messages: SimpleNamespace(content=answer(messages), response_metadata={"finish_reason": "stop"})))
    monkeypatch.setattr(npu, "generate_with_timing", lambda _, messages: {
        "answer": answer(messages), "ttft": 0.1, "answer_time": 0.2, "tokens": 10, "tokens_per_second": 50.0})
    return sent


@pytest.fixture
def client(prompts):
    return TestClient(app)


def guide(client, user="me", **more):
    return client.post("/guide", json={"situation": SITUATION, "confirmed": True, "user_id": user, **more})


def ask(client, question, **more):
    return client.post("/chat", json={"question": question, "user_id": "me", **more})


def test_search_finds_the_closest_chunk(prompts):
    found = build_db.open_db().similarity_search_with_score("질문", k=20)
    assert len(build_db.load_chunks()) == 74 and len(found) == 20
    assert "신청절차" in found[0][0].metadata["section"] and abs(found[0][1]) < 1e-5


def test_guide_then_chat_then_end(client, prompts):
    first = guide(client).json()
    session = first["session_id"]
    assert first["answer"]["steps"][0]["key"] == "notice" and first["sources"]
    assert "집주인과 연락이 안 된다" in "".join(prompts)
    prompts.clear()
    second = ask(client, "그건 어디에 내요?", session_id=session).json()
    assert second["session_id"] == session and second["answer"]["summary"]
    assert "집주인과 연락이 안 된다" in "".join(prompts)  # 앞에서 확인한 상황을 이어 쓴다

    assert client.get(f"/sessions/{session}/report?user_id=me").status_code == 409
    ended = client.post(f"/sessions/{session}/end?user_id=me").json()
    assert ended == client.post(f"/sessions/{session}/end?user_id=me").json()
    text = "".join(page.extract_text() for page in PdfReader(io.BytesIO(client.get(ended["report_url"]).content)).pages)
    text = re.sub(r"\s", "", text)
    assert "내용증명보내기" in text and "이용자:본인" in text
    assert ask(client, "또 물어볼게요", session_id=session).status_code == 409
    assert [m["question"] for m in client.get(f"/sessions/{session}?user_id=me").json()["messages"]] == [None, "그건 어디에 내요?"]


def test_pdf_does_not_show_user_id(client):
    session = guide(client, user="secret-name-tag").json()["session_id"]
    url = client.post(f"/sessions/{session}/end?user_id=secret-name-tag").json()["report_url"]
    text = "".join(page.extract_text() for page in PdfReader(io.BytesIO(client.get(url).content)).pages)
    assert "secret" not in text


def test_moving_puts_registration_first(client):
    moving = SITUATION | {"planning_to_move": True}
    assert guide(client, situation=moving).json()["answer"]["steps"][0]["key"] == "registration"


def test_situation_must_be_confirmed(client):
    assert guide(client, confirmed=False).status_code == 422


def test_old_situation_is_confirmed_again(client, prompts, monkeypatch):
    session = guide(client).json()["session_id"]
    later = datetime.now() + timedelta(hours=2)
    monkeypatch.setattr(storage, "datetime", SimpleNamespace(now=lambda: later, fromisoformat=datetime.fromisoformat))
    assert client.get(f"/sessions/{session}?user_id=me").json()["needs_confirm"]
    prompts.clear()
    reply = ask(client, "임차권등기명령은 어떻게 신청해요?", session_id=session).json()
    assert reply["situation_to_confirm"]["situation"] == SITUATION
    assert "집주인과 연락이 안 된다" not in "".join(prompts)
    ask(client, "임차권등기명령은 어떻게 신청해요?", session_id=session, situation=SITUATION, confirmed=True)
    assert not client.get(f"/sessions/{session}?user_id=me").json()["needs_confirm"]


def test_new_session_can_continue_the_last_one(client, prompts):
    ask(client, "임차권등기명령은 어떻게 신청해요?")
    prompts.clear()
    ask(client, "지난번에 이어서 뭘 해야 해요?")
    assert "[앞 대화]" in "".join(prompts)


def test_list_memory_and_delete(client):
    old, new = guide(client).json()["session_id"], ask(client, "임차권등기명령은 어떻게 신청해요?").json()["session_id"]
    other = guide(client, user="other").json()["session_id"]
    assert [s["session_id"] for s in client.get("/sessions?user_id=me").json()] == [new, old]
    memory = client.get("/users/me/memory").json()
    assert memory["session_id"] == new and memory["situation_to_confirm"]["situation"] == SITUATION
    assert client.get(f"/sessions/{other}?user_id=me").status_code == 404
    assert client.delete(f"/sessions/{other}?user_id=me").status_code == 404
    assert client.delete(f"/sessions/{old}?user_id=me").json() == {"deleted": 1}
    assert client.delete("/users/me").json() == {"deleted": 1}
    assert client.get("/sessions?user_id=me").json() == [] and len(client.get("/sessions?user_id=other").json()) == 1


def run_python(code, **env):
    clean = {k: v for k, v in os.environ.items() if not k.startswith(("RNGD_", "NPU_"))}
    done = subprocess.run([sys.executable, "-c", code], cwd=BACKEND, env=clean | env, capture_output=True, text=True)
    assert done.returncode == 0, done.stderr
    return done.stdout


def test_npu_names_also_work():
    code = "import npu; print(npu.BASE_URL, npu.API_KEY)"
    assert run_python(code, NPU_BASE_URL="http://x/v1", NPU_API_KEY="k", RNGD_BASE_URL="", RNGD_API_KEY="").split() == ["http://x/v1", "k"]


def test_without_key_the_site_explains():
    code = ("import dotenv; dotenv.load_dotenv = lambda *_: None\n"
            "from fastapi.testclient import TestClient; import server\n"
            "r = TestClient(server.app).get('/sessions'); print(r.status_code, '주소와 키' in r.json()['detail'])")
    assert run_python(code).split() == ["503", "True"]


def test_server_starts_even_if_values_are_wrong():
    code = ("from fastapi.testclient import TestClient; import server\n"
            "r = TestClient(server.app).post('/guide', json={}); print(r.status_code, r.json()['detail'])")
    assert run_python(code, RNGD_BASE_URL="http://127.0.0.1:9/v1\n", RNGD_API_KEY=" k ").startswith("422")
    assert "InvalidURL" in run_python(code, RNGD_BASE_URL="http://host:abc/v1", RNGD_API_KEY="k")
