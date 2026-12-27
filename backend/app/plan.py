"""확인한 상황으로 4번 화면의 할 일, 주의할 일, 서류를 정한다.

순서가 틀리면 권리를 잃을 수 있어서 AI에게 맡기지 않고 정해진 규칙으로 만든다.
"""

from datetime import date

from app.facts import Facts, describe, format_date, format_won, has_mortgage
from app.sources import cite

# 화면의 근거 번호는 이 순서대로 1, 2, 3, ...
MAIN_SOURCES = ["law-3-3-1", "law-3-3-5", "case-326398", "rule-3", "guide-629"]

DOCUMENTS = [
    {"name": "임차권등기명령신청서", "note": ""},
    {"name": "등기사항증명서", "note": "집주인 이름으로 등기된 것"},
    {"name": "임대차계약서", "note": "확정일자가 찍힌 것"},
    {"name": "전입신고한 날을 보여주는 서류", "note": ""},
    {"name": "살기 시작한 날을 보여주는 서류", "note": ""},
]


def _numbers(ids: list[str]) -> list[int]:
    return [MAIN_SOURCES.index(i) + 1 for i in ids]


STEPS = [
    {
        "title": "임차권등기명령 신청하기",
        "body": "집이 있는 지역의 법원에 신청해요. 계약이 끝났고 보증금을 못 받았으니 신청할 수 있어요.",
        "refs": _numbers(["law-3-3-1"]),
    },
    {
        "title": "등기됐는지 확인하기",
        "body": "신청만으로는 부족해요. 등기부등본에 임차권이 적힌 것을 직접 확인하세요.",
        "refs": _numbers(["law-3-3-5", "case-326398"]),
    },
    {
        "title": "확인한 뒤에 이사하기",
        "body": "등기가 끝난 뒤에는 이사해도 이미 가진 권리가 유지돼요.",
        "refs": _numbers(["law-3-3-5"]),
    },
    {
        "title": "보증금 돌려달라고 청구하기",
        "body": "내용증명으로 독촉하고, 그래도 안 주면 지급명령이나 소송을 검토해요.",
        "refs": _numbers(["guide-629"]),
    },
]


def _alerts(facts: Facts, today: date) -> list[dict]:
    """위의 순서를 그대로 따르면 안 되는 상황."""
    alerts = []
    if facts.end_date >= today:
        alerts.append(
            {
                "kind": "not_ended",
                "title": "아직 계약이 끝나지 않았어요",
                "body": "임차권등기명령은 계약이 끝난 뒤에 신청할 수 있어요. 만기일이 맞는지 확인해 주세요.",
                "sources": cite(["law-3-3-1"]),
                "action": "edit_facts",
            }
        )
    if facts.notice == "no":
        alerts.append(
            {
                "kind": "renewed",
                "title": "계약이 끝났는지 먼저 확인하세요",
                "body": "만기 2개월 전까지 알리지 않았다면 같은 조건으로 연장됐을 수 있어요. "
                "이때는 해지를 알리고, 집주인이 받은 날부터 3개월이 지나야 계약이 끝나요.",
                "sources": cite(["law-6-1", "law-6-2"]),
                "action": "edit_answers",
            }
        )
    if facts.living == "no":
        alerts.append(
            {
                "kind": "moved",
                "title": "대항력을 잃었을 수 있어요",
                "body": "임차권등기 전에 이사했다면 빨리 전문가와 상담하세요. "
                "지금 등기해도 예전 대항력이 되살아나지는 않아요.",
                "sources": cite(["case-326398"]),
                "action": "ask",
            }
        )
    return alerts


def _mortgage_caution(facts: Facts) -> str | None:
    if not has_mortgage(facts):
        return None
    risk = "집이 경매로 넘어가면 보증금을 다 못 받을 수 있으니 전문가와 상담하세요."
    if not (facts.mortgage_date and facts.report_date and facts.movein_date):
        return f"근저당이 있어요. 전입신고보다 먼저 설정됐다면 {risk}"
    # 대항력은 이사와 전입신고를 모두 마친 다음 날 생기므로 같은 날 근저당이 앞선다.
    if facts.mortgage_date <= max(facts.report_date, facts.movein_date):
        return f"근저당이 먼저 설정돼 있어요. {risk}"
    return None


def _cautions(facts: Facts) -> list[dict]:
    cautions = [
        {
            "body": "등기를 확인하기 전에는 짐을 모두 빼거나 전입신고를 옮기지 마세요.",
            "refs": _numbers(["case-326398"]),
        }
    ]
    if facts.notice == "unknown":
        cautions.append(
            {
                "body": "나가겠다고 만기 2개월 전까지 알리지 않았다면 계약이 연장됐을 수 있어요. 먼저 확인하세요.",
                "refs": [],
            }
        )
    mortgage = _mortgage_caution(facts)
    if mortgage:
        cautions.append({"body": mortgage, "refs": []})
    return cautions


def _checked_facts(facts: Facts, today: date) -> list[dict]:
    days = (today - facts.end_date).days
    short = f"{facts.end_date.month}월 {facts.end_date.day}일"
    if days > 0:
        end = f"{short}, {days}일 지남"
    elif days == 0:
        end = f"{short}, 오늘"
    else:
        end = f"{short}, {-days}일 남음"
    return [{"label": "만기", "value": end}] + describe(facts)[1:4]


def build_plan(facts: Facts, today: date) -> dict:
    alerts = _alerts(facts, today)
    plan = {"alerts": alerts, "checked": _checked_facts(facts, today)}
    if alerts:
        return plan
    return plan | {
        "steps": STEPS,
        "cautions": _cautions(facts),
        "documents": DOCUMENTS,
        "documents_refs": _numbers(["rule-3"]),
        "sources": cite(MAIN_SOURCES),
    }


def build_summary(facts: Facts, messages: list[dict], today: date) -> dict:
    """6번 화면과 PDF에 들어갈 요약."""
    plan = build_plan(facts, today)

    situation = [
        f"만기 {format_date(facts.end_date)}",
        f"보증금 {format_won(facts.deposit)}",
        "거주 중" if facts.living == "yes" else "이미 이사함",
        "집주인 연락됨" if facts.contact == "yes" else "집주인 연락 안 됨",
    ]
    if has_mortgage(facts):
        amount = facts.mortgage_amount
        situation.append(f"근저당 {format_won(amount)}" if amount else "근저당 있음")

    if plan["alerts"]:
        todos = [f"{alert['title']}. {alert['body']}" for alert in plan["alerts"]]
        documents = ""
        sources = [s["title"] for alert in plan["alerts"] for s in alert["sources"]]
    else:
        claim = (
            "집주인 주소 확인, 안 되면 소송 검토"
            if facts.contact == "no"
            else "보증금 청구 (내용증명, 지급명령, 소송)"
        )
        todos = ["임차권등기명령 신청", "등기부등본에서 등기 확인", "확인한 뒤 이사", claim]
        documents = (
            "신청서, 등기사항증명서, 확정일자가 찍힌 계약서, 전입일과 거주 시작일을 보여주는 서류"
        )
        sources = [s["title"] for s in plan["sources"]]

    questions = []
    for asked, answered in zip(messages[::2], messages[1::2]):
        questions.append({"question": asked["text"], "answer": answered["conclusion"]})
        sources += [s["title"] for s in answered["sources"]]

    return {
        "date": format_date(today),
        "situation": ", ".join(situation),
        "todos": todos,
        "documents": documents,
        "questions": questions,
        "sources": list(dict.fromkeys(sources)),  # 순서를 지키며 중복 제거
    }
