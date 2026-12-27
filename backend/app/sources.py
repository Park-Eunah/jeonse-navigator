"""화면과 답변에 보여 줄 근거 목록. 인용문은 data/ 문서의 원문 그대로다(tests에서 대조)."""

LAW = "주택임대차보호법_20260102시행.txt"
RULE = "임차권등기명령절차규칙_20230719시행.txt"
CIVIL = "민사소송법_20261002시행.txt"
CASE = "대법원_2024다326398_판결문.pdf"
GUIDE = "생활법령_주택임대차_20261130기준.pdf"

LAW_URL = "https://www.law.go.kr/법령/주택임대차보호법"
RULE_URL = "https://www.law.go.kr/법령/임차권등기명령절차에관한규칙"
CIVIL_URL = "https://www.law.go.kr/법령/민사소송법"
CASE_URL = "https://www.scourt.go.kr/sjudge/1744937599039_095319.pdf"
GUIDE_URL = "https://www.easylaw.go.kr/CSP/csp1/lifeLawDetail/getLifeLawDetail.do?csmfldSeq=629"

SOURCES = {
    "law-3-3-1": {
        "title": "주택임대차보호법 제3조의3 제1항",
        "date": "2026년 1월 2일 시행",
        "quote": "임대차가 끝난 후 보증금이 반환되지 아니한 경우 임차인은 임차주택의 소재지를 관할하는 지방법원ㆍ지방법원지원 또는 시ㆍ군 법원에 임차권등기명령을 신청할 수 있다.",
        "url": LAW_URL,
        "file": LAW,
    },
    "law-3-3-5": {
        "title": "주택임대차보호법 제3조의3 제5항",
        "date": "2026년 1월 2일 시행",
        "quote": "임차권등기 이후에는 제3조제1항ㆍ제2항 또는 제3항의 대항요건을 상실하더라도 이미 취득한 대항력이나 우선변제권을 상실하지 아니한다.",
        "url": LAW_URL,
        "file": LAW,
    },
    "case-326398": {
        "title": "대법원 2024다326398 판결",
        "date": "2025년 4월 15일 선고",
        "quote": "대항력이 상실된 이후에 임차권등기가 마쳐졌더라도 이로써 소멸하였던 대항력이 당초에 소급하여 회복되는 것이 아니라 그 등기가 마쳐진 때부터 그와는 동일성이 없는 새로운 대항력이 발생한다",
        "url": CASE_URL,
        "file": CASE,
    },
    "rule-3": {
        "title": "임차권등기명령 절차에 관한 규칙 제3조",
        "date": "2023년 7월 19일 시행",
        "quote": "임차권등기명령신청서에는 다음 각호의 서류를 첨부하여야 한다.",
        "url": RULE_URL,
        "file": RULE,
    },
    "guide-629": {
        "title": "찾기쉬운 생활법령, 주택임대차",
        "date": "2026년 11월 30일 기준",
        "quote": "보증금을 돌려주지 않을 경우에는 민사조정, 지급명령 등의 재판 외의 민사분쟁 해결 제도나 보증금반환청구소송을 제기하는 등 법적 절차를 취할 수밖에 없습니다.",
        "url": GUIDE_URL,
        "file": GUIDE,
    },
    "civil-462": {
        "title": "민사소송법 제462조",
        "date": "2026년 10월 2일 시행",
        "quote": "다만, 대한민국에서 공시송달 외의 방법으로 송달할 수 있는 경우에 한한다.",
        "url": CIVIL_URL,
        "file": CIVIL,
    },
    "law-6-1": {
        "title": "주택임대차보호법 제6조 제1항",
        "date": "2026년 1월 2일 시행",
        "quote": "그 기간이 끝난 때에 전 임대차와 동일한 조건으로 다시 임대차한 것으로 본다.",
        "url": LAW_URL,
        "file": LAW,
    },
    "law-6-2": {
        "title": "주택임대차보호법 제6조의2",
        "date": "2026년 1월 2일 시행",
        "quote": "제1항에 따른 해지는 임대인이 그 통지를 받은 날부터 3개월이 지나면 그 효력이 발생한다.",
        "url": LAW_URL,
        "file": LAW,
    },
}


def cite(ids: list[str]) -> list[dict]:
    """근거 id 목록을 화면에 보낼 모양으로 바꾼다."""
    keys = ("title", "date", "quote", "url")
    return [{"id": i, **{k: SOURCES[i][k] for k in keys}} for i in ids]
