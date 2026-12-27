"""질문에 근거와 함께 답한다.

아직 벡터 검색(Chroma)은 없다. search()가 sources.py의 근거 8개를 모두 돌려준다.
문서 6개를 나눠 Chroma에 넣은 뒤에는 search()만 바꾸면 된다.
"""

from app import npu
from app.facts import Facts, describe
from app.parsing import extract_json
from app.sources import SOURCES

NOT_FOUND = {
    "conclusion": "근거를 찾지 못해 답할 수 없어요.",
    "body": "제가 가진 문서는 보증금 반환 절차에 관한 법령과 판례, 안내 자료예요.",
    "source_ids": [],
}

SYSTEM_PROMPT = """너는 전세보증금을 돌려받지 못한 세입자에게 절차를 안내한다.
- 아래 [근거]에 있는 내용만으로 답한다. 근거에 없으면 answerable을 false로 한다.
- 조문이나 판례를 지어내지 않는다. 승소 가능성을 판단하지 않는다.
- 어려운 법률 용어는 풀어서 쓰고, 짧은 '~요' 말투로 답한다.
설명 없이 JSON 하나만 답한다.
{"answerable": true, "conclusion": "한 문장 결론", "body": "두세 문장 설명", "source_ids": ["사용한 근거 id"]}"""

HISTORY_MESSAGES = 6


def search(question: str) -> list[str]:
    """질문과 관련 있는 근거의 id 목록."""
    return list(SOURCES)


def _history(messages: list[dict]) -> list[dict]:
    history = []
    for message in messages[-HISTORY_MESSAGES:]:
        if message["role"] == "user":
            history.append({"role": "user", "content": message["text"]})
        else:
            text = f"{message['conclusion']} {message['body']}"
            history.append({"role": "assistant", "content": text})
    return history


def answer(question: str, facts: Facts, messages: list[dict]) -> dict:
    found = search(question)
    evidence = "\n".join(f"- id={i} | {SOURCES[i]['title']}: {SOURCES[i]['quote']}" for i in found)
    situation = ", ".join(f"{row['label']} {row['value']}" for row in describe(facts))

    result = extract_json(
        npu.chat(
            [
                {
                    "role": "system",
                    "content": f"{SYSTEM_PROMPT}\n\n[근거]\n{evidence}\n\n[세입자 상황]\n{situation}",
                },
                *_history(messages),
                {"role": "user", "content": question},
            ]
        )
    )

    cited = result.get("source_ids")
    # 모델이 없는 근거를 적으면 버린다
    source_ids = [i for i in found if isinstance(cited, list) and i in cited]
    conclusion = str(result.get("conclusion") or "").strip()
    if result.get("answerable") is not True or not source_ids or not conclusion:
        return NOT_FOUND
    return {
        "conclusion": conclusion,
        "body": str(result.get("body") or "").strip(),
        "source_ids": source_ids,
    }
