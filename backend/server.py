"""배포한 곳(Vercel)에서 서버를 켜는 파일. 팀원이 만든 main.py를 그대로 불러온다."""

import os
import time

from fastapi import FastAPI
from fastapi.responses import JSONResponse

# 배포한 서버의 시계는 세계 표준시라서, 만기 날짜 계산이 하루 어긋나지 않게 한국 시각으로 맞춘다
if hasattr(time, "tzset"):
    os.environ["TZ"] = "Asia/Seoul"
    time.tzset()


def load_app():
    """팀원의 서버를 불러온다. 주소와 키가 없으면 이유를 알려 주는 서버를 대신 돌려준다."""
    try:
        import main
        return main.app
    except SystemExit:  # 주소와 키가 없으면 npu.py가 멈춘다
        waiting = FastAPI()

    @waiting.api_route("/{path:path}", methods=["GET", "POST", "DELETE"])
    def not_ready(path: str):
        return JSONResponse({"detail": "퓨리오사 모델 서버의 주소와 키가 아직 없어서 안내할 수 없습니다."}, status_code=503)

    return waiting


# Vercel은 파일을 실행하기 전에 이 줄을 찾는다. try나 if 안에 넣으면 찾지 못해서 배포가 멈춘다
app = load_app()
