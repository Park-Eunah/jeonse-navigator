"""퓨리오사 NPU 모델 호출을 모아 둔 파일. 다른 코드는 여기 함수만 부른다."""

import base64

import httpx
from openai import OpenAI

from app import config

TIMEOUT_SECONDS = 120


def _client(kind: str) -> OpenAI:
    return OpenAI(
        base_url=config.base_url(kind),
        api_key=config.API_KEY,
        timeout=TIMEOUT_SECONDS,
        max_retries=1,
    )


def _complete(kind: str, messages: list[dict], max_tokens: int) -> str:
    response = _client(kind).chat.completions.create(
        model=config.model_name(kind),
        messages=messages,
        max_tokens=max_tokens,
        temperature=0,
    )
    choice = response.choices[0]
    if not choice.message.content:
        # 추론 모델은 생각하는 데 토큰을 다 쓰면 답이 비어서 온다.
        raise RuntimeError(f"답변이 비어 있어요 (finish_reason={choice.finish_reason})")
    return choice.message.content


def chat(messages: list[dict], max_tokens: int = 4096) -> str:
    """대화 메시지를 보내고 답변 글을 받는다."""
    return _complete("CHAT", messages, max_tokens)


def read_image(image: bytes, mime: str, prompt: str, max_tokens: int = 2048) -> str:
    """사진 한 장과 지시문을 보내고 읽은 내용을 받는다."""
    data = base64.b64encode(image).decode()
    content = [
        {"type": "image_url", "image_url": {"url": f"data:{mime};base64,{data}"}},
        {"type": "text", "text": prompt},
    ]
    return _complete("VISION", [{"role": "user", "content": content}], max_tokens)


def embed(texts: list[str]) -> list[list[float]]:
    """글 여러 개를 숫자 벡터로 바꾼다."""
    response = _client("EMBED").embeddings.create(
        model=config.model_name("EMBED"), input=texts, encoding_format="float"
    )
    return [item.embedding for item in response.data]


def rerank(query: str, documents: list[str], top_n: int) -> list[tuple[int, float]]:
    """질문과 관련 높은 순서로 (문서 번호, 점수)를 돌려준다."""
    response = httpx.post(
        f"{config.base_url('RERANK')}/rerank",
        headers={"Authorization": f"Bearer {config.API_KEY}"},
        json={
            "model": config.model_name("RERANK"),
            "query": query,
            "documents": documents,
            "top_n": top_n,
        },
        timeout=TIMEOUT_SECONDS,
    )
    response.raise_for_status()
    return [(item["index"], item["relevance_score"]) for item in response.json()["results"]]
