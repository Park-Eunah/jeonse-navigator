"""backend/.env 파일(배포한 곳에서는 환경 변수)에서 설정을 읽는다."""

import os
from datetime import datetime, timedelta, timezone
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BACKEND_DIR / ".env")

ON_VERCEL = bool(os.getenv("VERCEL"))  # Vercel에서 돌 때 자동으로 들어 있는 값
KST = timezone(timedelta(hours=9))

API_KEY = os.getenv("NPU_API_KEY", "").strip()

DEFAULT_MODELS = {
    "CHAT": "furiosa-ai/EXAONE-4.5-33B-FP8",
    "VISION": "furiosa-ai/Qwen3-VL-32B-Instruct",
    "EMBED": "furiosa-ai/Qwen3-Embedding-8B",
    "RERANK": "furiosa-ai/Qwen3-Reranker-8B",
}


def now() -> datetime:
    """한국 시각. 배포한 서버의 시계는 세계 표준시라서 그대로 쓰면 날짜가 하루 어긋날 수 있다."""
    return datetime.now(KST).replace(tzinfo=None)


def model_name(kind: str) -> str:
    return os.getenv(f"{kind}_MODEL", "").strip() or DEFAULT_MODELS[kind]


def base_url(kind: str) -> str:
    url = os.getenv(f"{kind}_BASE_URL", "").strip() or os.getenv("NPU_BASE_URL", "").strip()
    return url.rstrip("/")


def is_configured() -> bool:
    return bool(API_KEY) and all(base_url(kind) for kind in DEFAULT_MODELS)
