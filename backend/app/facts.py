"""사용자가 확인한 상황(Facts)의 모양과, 화면에 보여 줄 글로 바꾸는 함수."""

from datetime import date
from typing import Annotated, Literal

from pydantic import BaseModel, Field

Won = Annotated[int, Field(ge=0, le=1_000_000_000_000)]


class Facts(BaseModel):
    # 2번 화면에서 고른 답
    notice: Literal["yes", "no", "unknown"]  # 만기 2개월 전까지 나가겠다고 알렸는지
    contact: Literal["yes", "no"]  # 집주인과 연락이 되는지
    living: Literal["yes", "no"]  # 아직 그 집에 사는지
    question: str = Field("", max_length=1000)

    # 3번 화면에서 확인한 값. 만기일과 보증금은 꼭 있어야 한다.
    end_date: date
    deposit: Won
    landlord: str = Field("", max_length=50)
    fixed_date: date | None = None  # 확정일자
    report_date: date | None = None  # 전입신고한 날
    movein_date: date | None = None  # 살기 시작한 날
    mortgage_date: date | None = None  # 근저당 설정일
    mortgage_amount: Won | None = None  # 채권최고액


def format_date(value: date) -> str:
    return f"{value.year}년 {value.month}월 {value.day}일"


def format_won(amount: int) -> str:
    """210000000 -> '2억 1,000만 원'"""
    eok, rest = divmod(amount, 100_000_000)
    man, won = divmod(rest, 10_000)
    parts = []
    if eok:
        parts.append(f"{eok:,}억")
    if man:
        parts.append(f"{man:,}만")
    if won or not parts:
        parts.append(f"{won:,}")
    return " ".join(parts) + " 원"


def has_mortgage(facts: Facts) -> bool:
    return bool(facts.mortgage_date or facts.mortgage_amount)


def describe(facts: Facts) -> list[dict]:
    """5번 화면 왼쪽 '내 상황' 목록."""
    rows = [
        ("만기일", format_date(facts.end_date)),
        ("보증금", format_won(facts.deposit)),
        ("거주", "살고 있음" if facts.living == "yes" else "이미 이사함"),
        ("집주인", "연락됨" if facts.contact == "yes" else "연락 안 됨"),
    ]
    if has_mortgage(facts):
        amount = facts.mortgage_amount
        rows.append(("근저당", format_won(amount) if amount else "있음"))
    return [{"label": label, "value": value} for label, value in rows]
