# 전세보증금 반환 절차 내비게이터 (6팀)

- `data/` : RAG에 쓰는 문서 6개
- `backend/` : FastAPI 서버 (파이썬). 서류를 읽고, 할 일을 정하고, 답을 만들어요.
- `frontend/` : React 화면 (자바스크립트). 사용자가 보는 부분이에요.

## 1. 처음 한 번만: 설치

준비물 두 가지를 설치하세요.

- Python 3.11 이상: https://www.python.org/downloads/ (설치 첫 화면에서 "Add python.exe to PATH" 체크)
- Node.js LTS (22.12 이상): https://nodejs.org/

시작 메뉴에서 **명령 프롬프트(cmd)** 를 열고 한 줄씩 실행하세요.

```
cd /d C:\EA\AI_Boot\npu\law\backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
cd /d C:\EA\AI_Boot\npu\law\frontend
npm install
```

## 2. 서비스 켜기

명령 프롬프트를 **두 개** 열어 두고 각각 실행하세요. 끌 때는 Ctrl+C를 누르세요.

첫 번째 창 (서버):

```
cd /d C:\EA\AI_Boot\npu\law\backend
.venv\Scripts\activate
fastapi dev app/main.py
```

두 번째 창 (화면):

```
cd /d C:\EA\AI_Boot\npu\law\frontend
npm run dev
```

- 화면: http://localhost:5173
- API 시험 페이지: http://127.0.0.1:8000/docs

사진은 `backend/samples/`의 가짜 계약서와 가짜 등기부등본으로 시험하세요.

## 3. 퓨리오사 API 연결

키가 없으면 "예시 모드"로 켜져요. 서류를 올려도 정해진 예시 값이 나오고, 채팅은 예시 질문 3개에만 답해요.

`backend/.env`를 메모장으로 열어 `NPU_BASE_URL=`과 `NPU_API_KEY=` 뒤에 받은 주소와 키를 적고 저장한 뒤, 서버를 껐다 켜세요.
`.env`는 채팅이나 GitHub에 올리지 마세요.

모델 네 가지가 되는지 먼저 시험할 수 있어요.

```
cd /d C:\EA\AI_Boot\npu\law\backend
.venv\Scripts\activate
python check_models.py
```

## 4. Vercel에 배포

GitHub 레포에 올린 코드를 Vercel이 가져가 화면과 서버를 한 주소로 띄워요. 설정은 `vercel.json`에 있어요.

1. https://vercel.com/signup 에서 **Hobby**(무료)를 고르고 **Continue with GitHub**로 가입하세요.
2. https://vercel.com/new 에서 이 레포를 찾아 **Import**를 누르세요. 레포가 안 보이면 GitHub 앱 설치 안내를 따라 이 레포를 허용하세요.
3. 설정은 바꾸지 말고 **Deploy**를 누르세요. 이때는 화면만 열리고 상담 저장은 아직 안 돼요.
4. 프로젝트의 **Storage** 탭에서 **Neon**(Postgres)을 만들어 이 프로젝트에 연결하세요. 요금제는 **Free**, 지역은 **Singapore**로 고르세요. `DATABASE_URL`이 자동으로 들어가요.
5. **Deployments** 탭에서 맨 위 배포의 **⋯ > Redeploy**를 누르세요. 환경 변수는 새로 배포해야 적용돼요.

그다음부터는 GitHub에 코드를 올릴 때마다 자동으로 다시 배포돼요.

퓨리오사 주소와 키를 받으면 **Settings > Environment Variables**에 `NPU_BASE_URL`과 `NPU_API_KEY`를 넣고 다시 배포하세요. `backend/.env`는 내 PC에서만 쓰여요.

## 5. 어디를 고치면 되나요

| 고칠 것 | 파일 |
|---|---|
| 화면별 내용 | `frontend/src/pages/` |
| 색, 글자 크기, 여백 | `frontend/src/styles.css` |
| 할 일, 주의할 일, 예외 상황 규칙 | `backend/app/plan.py` |
| 근거 문장 | `backend/app/sources.py` |
| 문서 검색과 답변 | `backend/app/rag.py` |
| 사진에서 읽을 값 | `backend/app/documents.py` |

**아직 없는 것:** 문서 6개를 Chroma에서 찾는 검색. 지금은 `rag.py`의 `search()`가 미리 골라 둔 근거 8개를 모두 모델에 줘요. 검색을 만들면 이 함수를 바꾸세요.

상담은 내 PC에서는 `backend/consultations.sqlite3`에, 배포한 곳에서는 Neon(Postgres)에 저장돼요. 로그인 대신 브라우저마다 다른 쿠키로 구분해서 자기 상담만 보여요. 쿠키를 지우거나 다른 기기로 열면 지난 상담이 보이지 않아요. 수업용 서비스이니 실제 개인정보는 넣지 마세요.

고친 뒤 시험하기: `backend` 폴더에서 `pip install -r requirements-dev.txt`를 한 번 하고 `python -m pytest`
