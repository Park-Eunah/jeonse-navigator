"""청크 74개에서 질문과 뜻이 비슷한 것을 찾는다.

[서비스에 맞춰 바꿈] 원래는 Chroma를 썼다. Chroma까지 설치하면 약 600MB라서 Vercel의 한도(500MB)를 넘는다.
그래서 Chroma에 있던 벡터를 파일(data/vectors.f32)로 꺼내 직접 비교한다. 찾는 결과는 같다.
자료나 임베딩 모델이 바뀌면 'python build_db.py'로 벡터를 다시 만든다.
"""

import json
import math
import sys
from array import array
from functools import cache
from operator import mul
from pathlib import Path

from langchain_core.documents import Document

import npu

BASE_DIR = Path(__file__).resolve().parent
CHUNKS_FILE = BASE_DIR / "data" / "chunks.jsonl"
VECTORS_FILE = BASE_DIR / "data" / "vectors.f32"  # 숫자(float32)를 청크 순서대로 이어 붙인 것


def load_chunks(path=CHUNKS_FILE):
    """청크 파일을 읽어 Document 목록으로 돌려준다."""
    documents = []
    for line in path.read_text(encoding="utf-8").splitlines():
        row = json.loads(line)
        metadata = {"id": row["id"], **row["metadata"]}
        documents.append(Document(page_content=row["text"], metadata=metadata))
    return documents


def normalize(vector):
    """길이를 1로 맞춘다. 그래야 곱해서 더한 값이 코사인 유사도가 된다."""
    length = math.sqrt(sum(map(mul, vector, vector))) or 1.0
    return array("f", (x / length for x in vector))


@cache
def load_db():
    """(청크, 벡터)의 목록을 돌려준다. 처음 쓸 때 한 번만 읽는다."""
    documents = load_chunks()
    numbers = array("f")
    numbers.frombytes(VECTORS_FILE.read_bytes())
    if sys.byteorder == "big":
        numbers.byteswap()
    size, rest = divmod(len(numbers), len(documents))
    if rest or not size:
        raise RuntimeError("청크와 벡터의 개수가 다름. build_db.py를 다시 실행해야 한다")
    return [(doc, normalize(numbers[i * size:(i + 1) * size])) for i, doc in enumerate(documents)]


class Db:
    """Chroma와 쓰는 방법이 같다."""

    def similarity_search_with_score(self, query, k):
        """가까운 순서로 (청크, 거리)를 k개 돌려준다. 거리는 1 - 코사인 유사도다."""
        vector = normalize(npu.embeddings.embed_query(query))
        rows = load_db()
        if len(vector) != len(rows[0][1]):
            raise RuntimeError("임베딩 모델이 벡터를 만들 때와 다름")
        found = [(doc, 1 - sum(map(mul, vector, v))) for doc, v in rows]
        return sorted(found, key=lambda pair: pair[1])[:k]


def open_db():
    """벡터 DB를 연다."""
    return Db()


def main():
    """청크를 모두 벡터로 바꿔 저장한다."""
    documents = load_chunks()
    numbers = array("f")
    for vector in npu.embeddings.embed_documents([d.page_content for d in documents]):
        numbers.extend(vector)
    if sys.byteorder == "big":
        numbers.byteswap()
    VECTORS_FILE.write_bytes(numbers.tobytes())
    print("벡터를 저장한 청크 수:", len(documents))


if __name__ == "__main__":
    main()
