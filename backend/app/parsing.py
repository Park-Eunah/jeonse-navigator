"""모델이 돌려준 글에서 JSON만 꺼낸다."""

import json


def extract_json(text: str) -> dict:
    """앞뒤 설명이나 ```json 표시가 섞여 있어도 마지막 JSON 객체를 찾는다."""
    decoder = json.JSONDecoder()
    found = None
    position = text.find("{")
    while position != -1:
        try:
            value, end = decoder.raw_decode(text, position)
        except json.JSONDecodeError:
            end = position + 1
        else:
            if isinstance(value, dict):
                found = value
        position = text.find("{", end)
    if found is None:
        raise ValueError("모델 답변에서 JSON을 찾지 못했어요")
    return found
