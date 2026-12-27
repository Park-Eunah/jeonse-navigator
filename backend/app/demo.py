"""API 키가 없을 때만 쓰는 예시 값. 화면에는 항상 '예시 모드'라고 표시된다."""

DOCUMENTS = {
    "contract": {
        "fields": {
            "end_date": "2026-11-30",
            "deposit": 210_000_000,
            "landlord": "김○○",
            "fixed_date": None,
        },
        "unclear": ["fixed_date"],
    },
    "registry": {
        "fields": {"mortgage_date": "2023-05-10", "mortgage_amount": 96_000_000},
        "unclear": [],
    },
}

ANSWERS = {
    "다음 주에 먼저 이사 가도 되나요": {
        "conclusion": "아직은 안 돼요.",
        "body": "임차권등기가 된 것을 등기부등본에서 확인하기 전에 이사하면 대항력을 잃을 수 있어요. "
        "먼저 임차권등기명령을 신청하세요.",
        "source_ids": ["law-3-3-1", "case-326398"],
    },
    "집주인 주소도 몰라요. 그럼 지급명령은 신청할 수 있어요": {
        "conclusion": "주소를 끝내 알 수 없으면 어려워요.",
        "body": "지급명령은 공시송달(법원 게시로 전달을 대신하는 방법)이 아닌 방법으로 보낼 수 있을 때만 "
        "가능해요. 주소를 먼저 확인하고, 안 되면 보증금반환소송을 검토하세요.",
        "source_ids": ["civil-462"],
    },
    "우리 동네 전세 시세는 내년에 얼마나 오를까요": {
        "conclusion": "근거를 찾지 못해 답할 수 없어요.",
        "body": "제가 가진 문서는 보증금 반환 절차에 관한 법령과 판례, 안내 자료예요.",
        "source_ids": [],
    },
}


def find_answer(question: str) -> dict | None:
    return ANSWERS.get(" ".join(question.split()).rstrip("?.! "))
