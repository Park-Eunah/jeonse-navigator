"""서류 사진에서 만기일, 보증금, 근저당 같은 값을 읽는다."""

from datetime import date

from app import npu
from app.parsing import extract_json

RULES = """
설명 없이 JSON 하나만 답해.
- 날짜는 "YYYY-MM-DD", 금액은 원 단위 숫자로 적어.
- 사진에 없는 값은 null로 적어. 짐작해서 채우지 마.
- 글자가 흐려서 확실하지 않은 값은 null로 적고, 그 이름을 "unclear" 목록에 넣어.
""".strip()

PROMPTS = {
    "contract": f"""이 사진은 한국의 주택 임대차 계약서야. 아래 값을 읽어 줘.
- end_date: 임대차 기간이 끝나는 날
- deposit: 보증금
- landlord: 임대인 이름
- fixed_date: 확정일자
{RULES}
예: {{"end_date": null, "deposit": null, "landlord": null, "fixed_date": null, "unclear": []}}""",
    "registry": f"""이 사진은 한국의 등기사항증명서(등기부등본)야. 을구에서 말소되지 않은 근저당권을 읽어 줘.
근저당이 여러 개면 가장 먼저 설정된 것의 날짜와, 모든 채권최고액의 합계를 적어.
- mortgage_date: 근저당권 설정 등기를 접수한 날
- mortgage_amount: 채권최고액
{RULES}
예: {{"mortgage_date": null, "mortgage_amount": null, "unclear": []}}""",
}

FIELD_TYPES = {
    "contract": {"end_date": date, "deposit": int, "landlord": str, "fixed_date": date},
    "registry": {"mortgage_date": date, "mortgage_amount": int},
}


def _clean(value: object, kind: type) -> object:
    """형식이 맞지 않으면 ValueError를 낸다."""
    if kind is date:
        return date.fromisoformat(str(value)).isoformat()
    if kind is int:
        number = int(str(value).replace(",", "").removesuffix("원").strip())
        if number < 0:
            raise ValueError("금액이 0보다 작아요")
        return number
    return str(value).strip()[:50]


def read_document(kind: str, image: bytes, mime: str) -> dict:
    answer = extract_json(npu.read_image(image, mime, PROMPTS[kind]))
    reported = answer.get("unclear")
    unclear = set(reported) if isinstance(reported, list) else set()

    fields = {}
    for name, field_type in FIELD_TYPES[kind].items():
        value = answer.get(name)
        fields[name] = None
        if value in (None, ""):
            continue
        try:
            fields[name] = _clean(value, field_type)
        except ValueError:
            unclear.add(name)  # 읽긴 했지만 형식이 이상하면 사용자에게 확인을 맡긴다

    if kind == "contract" and not any(fields.values()):
        raise ValueError("계약서에서 읽은 값이 없어요")
    return {"fields": fields, "unclear": [name for name in fields if name in unclear]}
