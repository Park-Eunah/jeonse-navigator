"""FastAPI 시작점. 화면(React)이 부르는 API 주소를 모아 둔다."""

import logging
import secrets
from typing import Annotated, Literal
from urllib.parse import quote

from fastapi import Cookie, Depends, FastAPI, File, Form, HTTPException, Request, Response, UploadFile
from fastapi.responses import JSONResponse
from pydantic import BaseModel, StringConstraints

from app import config, demo, documents, rag, store
from app.facts import Facts, describe
from app.pdf import make_pdf
from app.plan import build_plan, build_summary
from app.sources import cite

logger = logging.getLogger("uvicorn.error")
app = FastAPI(title="전세보증금 반환 절차 내비게이터")

IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}
MAX_IMAGE_BYTES = 4 * 1024 * 1024  # Vercel은 요청 하나를 4.5MB까지만 받는다. 큰 사진은 화면에서 줄여 보낸다.
OWNER_COOKIE = "owner"
OWNER_COOKIE_SECONDS = 60 * 60 * 24 * 180


def current_owner(owner: Annotated[str | None, Cookie()] = None) -> str:
    """로그인 대신 브라우저마다 다른 쿠키로 상담 주인을 구분한다. 아직 상담이 없으면 빈 글."""
    return owner or ""


Owner = Annotated[str, Depends(current_owner)]


class Question(BaseModel):
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)]


@app.exception_handler(store.NotConnected)
def storage_not_connected(request: Request, error: store.NotConnected) -> JSONResponse:
    return JSONResponse({"detail": "상담을 저장할 데이터베이스가 아직 연결되지 않았어요."}, 503)


def _load(consultation_id: str, owner: str) -> tuple[dict, Facts]:
    consultation = store.get(consultation_id, owner)
    if consultation is None:
        raise HTTPException(404, "상담을 찾지 못했어요.")
    return consultation, Facts(**consultation["facts"])


def _view(consultation_id: str, owner: str) -> dict:
    """화면에 필요한 상담 내용 전체."""
    consultation, facts = _load(consultation_id, owner)
    return {
        "id": consultation["id"],
        "facts": facts,
        "situation": describe(facts),
        "plan": build_plan(facts, config.now().date()),
        "messages": consultation["messages"],
    }


@app.get("/api/health")
def health() -> dict:
    """서버가 켜졌는지, .env를 채웠는지 알려준다. 모델을 실제로 부르지는 않는다."""
    return {"ok": True, "npu_configured": config.is_configured()}


@app.post("/api/documents/read")
def read_document(
    kind: Annotated[Literal["contract", "registry"], Form()],
    file: Annotated[UploadFile, File()],
) -> dict:
    """서류 사진 한 장을 읽는다. 사진은 저장하지 않는다."""
    if file.content_type not in IMAGE_TYPES:
        raise HTTPException(415, "JPG, PNG, WEBP 사진만 올릴 수 있어요.")
    image = file.file.read(MAX_IMAGE_BYTES + 1)
    if len(image) > MAX_IMAGE_BYTES:
        raise HTTPException(413, "사진은 4MB까지 올릴 수 있어요.")

    if not config.is_configured():
        return demo.DOCUMENTS[kind]
    try:
        return documents.read_document(kind, image, file.content_type)
    except Exception as error:
        logger.exception("서류 읽기 실패")
        raise HTTPException(502, "글자를 읽지 못했어요.") from error


@app.get("/api/consultations")
def list_consultations(owner: Owner) -> list[dict]:
    result = []
    for item in store.list_recent(owner):
        questions = [m["text"] for m in item["messages"] if m["role"] == "user"]
        result.append(
            {
                "id": item["id"],
                "title": questions[0] if questions else "할 일 확인",
                "updated_at": item["updated_at"],
                "question_count": len(questions),
            }
        )
    return result


@app.post("/api/consultations", status_code=201)
def create_consultation(facts: Facts, owner: Owner, response: Response) -> dict:
    owner = owner or secrets.token_urlsafe(32)
    consultation_id = store.create(owner, facts.model_dump(mode="json"))
    response.set_cookie(
        OWNER_COOKIE,
        owner,
        max_age=OWNER_COOKIE_SECONDS,
        httponly=True,
        secure=config.ON_VERCEL,
        samesite="lax",
    )
    return _view(consultation_id, owner)


@app.get("/api/consultations/{consultation_id}")
def get_consultation(consultation_id: str, owner: Owner) -> dict:
    return _view(consultation_id, owner)


@app.put("/api/consultations/{consultation_id}/facts")
def update_facts(consultation_id: str, facts: Facts, owner: Owner) -> dict:
    _load(consultation_id, owner)
    store.update_facts(consultation_id, facts.model_dump(mode="json"))
    return _view(consultation_id, owner)


@app.delete("/api/consultations/{consultation_id}", status_code=204)
def delete_consultation(consultation_id: str, owner: Owner) -> None:
    if not store.delete(consultation_id, owner):
        raise HTTPException(404, "상담을 찾지 못했어요.")


@app.post("/api/consultations/{consultation_id}/messages")
def ask(consultation_id: str, question: Question, owner: Owner) -> dict:
    """질문 하나에 답한다. 답변에 성공했을 때만 질문과 답을 함께 저장한다."""
    consultation, facts = _load(consultation_id, owner)

    if config.is_configured():
        try:
            answer = rag.answer(question.text, facts, consultation["messages"])
        except Exception as error:
            logger.exception("답변 생성 실패")
            raise HTTPException(502, "답변을 받지 못했어요.") from error
    else:
        answer = demo.find_answer(question.text)
        if answer is None:
            raise HTTPException(503, "지금은 예시 모드라서 예시 질문에만 답할 수 있어요.")

    reply = {
        "role": "assistant",
        "conclusion": answer["conclusion"],
        "body": answer["body"],
        "sources": cite(answer["source_ids"]),
    }
    store.add_messages(consultation_id, [{"role": "user", "text": question.text}, reply])
    return reply


@app.get("/api/consultations/{consultation_id}/summary")
def get_summary(consultation_id: str, owner: Owner) -> dict:
    consultation, facts = _load(consultation_id, owner)
    return build_summary(facts, consultation["messages"], config.now().date())


@app.get("/api/consultations/{consultation_id}/summary.pdf")
def get_summary_pdf(consultation_id: str, owner: Owner) -> Response:
    consultation, facts = _load(consultation_id, owner)
    summary = build_summary(facts, consultation["messages"], config.now().date())
    return Response(
        make_pdf(summary),
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename*=UTF-8''{quote('상담 요약.pdf')}"},
    )
