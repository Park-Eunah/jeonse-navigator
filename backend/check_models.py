"""받은 API에서 모델 네 가지가 되는지 한 번씩 불러 본다.

실행: backend 폴더에서  python check_models.py
"""

import sys
import time

from app import config, npu

SAMPLE_IMAGE = config.BACKEND_DIR / "samples" / "fake_contract.png"


def check_chat() -> str:
    return npu.chat([{"role": "user", "content": "임차권등기명령이 무엇인지 한 문장으로 설명해 줘."}])


def check_embed() -> str:
    vectors = npu.embed(["보증금을 못 받았어요", "임차권등기명령 신청"])
    return f"벡터 {len(vectors)}개, 길이 {len(vectors[0])}"


def check_rerank() -> str:
    documents = ["오늘 날씨는 맑습니다.", "임차인은 임차권등기명령을 신청할 수 있다."]
    results = npu.rerank("보증금을 못 받으면 무엇을 신청하나요?", documents, top_n=2)
    best = results[0][0]
    note = "정상" if best == 1 else "순서가 이상해요"
    return f"1등 문서: {documents[best]} ({note}), 점수 {results}"


def check_vision() -> str:
    answer = npu.read_image(SAMPLE_IMAGE.read_bytes(), "image/png", "이 계약서의 보증금과 임대차 종료일만 적어 줘.")
    return f"{answer}\n  (정답: 210,000,000원, 2026년 11월 30일)"


CHECKS = [
    ("CHAT", "답변 생성", check_chat),
    ("EMBED", "임베딩", check_embed),
    ("RERANK", "재정렬", check_rerank),
    ("VISION", "사진 읽기", check_vision),
]


def main() -> int:
    if not config.is_configured():
        print("backend/.env 파일에 NPU_BASE_URL과 NPU_API_KEY를 먼저 채워 주세요.")
        return 1

    failed = 0
    for kind, label, check in CHECKS:
        print(f"\n[{label}] {config.model_name(kind)}")
        start = time.perf_counter()
        try:
            result = check()
        except Exception as error:  # 하나가 실패해도 나머지를 계속 시험한다
            failed += 1
            print(f"  실패: {type(error).__name__}: {error}")
        else:
            print(f"  성공 ({time.perf_counter() - start:.1f}초)\n  {result}")

    print(f"\n결과: {len(CHECKS)}개 중 {len(CHECKS) - failed}개 성공")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.stdout.reconfigure(errors="replace")  # 명령 프롬프트가 못 그리는 글자 때문에 멈추지 않게
    sys.exit(main())
