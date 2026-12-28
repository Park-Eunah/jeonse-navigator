"""비상용 모델 자리.

임베딩이나 Reranker가 끊겼을 때 쓸 작은 모델은 약 1.1GB라서 배포한 곳에 올릴 수 없다. 그래서 자리만 두었다. 임베딩이 안 되면 오류를 내고, Reranker가 안 되면 rag.py가 벡터 검색 순서를 그대로 쓴다.
"""

MIN_SCORE = 0.03
MIN_SCORE_WITH_SITUATION = 0.07


def read_fixed_scores():
    """미리 매겨 둔 비상용 점수. 비상용 모델이 없으므로 비어 있다."""
    return {}


def call(name, main, backup, errors):
    """(결과, 비상용을 썼는지)를 돌려준다."""
    return main(), False
