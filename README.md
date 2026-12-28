# 전세보증금 반환 절차 내비게이터 (6팀)

- `backend/` : 팀원이 만든 FastAPI 서버 (파이썬). 서류를 읽고, 할 일을 안내하고, 질문에 답해요. API 설명은 `backend/docs/API.md`에 있어요.
- `frontend/` : React 화면 (자바스크립트). 사용자가 보는 부분이에요.

## 1. 처음 한 번만: 설치

준비물 두 가지를 설치하세요.

- Python 3.11 이상: https://www.python.org/downloads/ (설치 첫 화면에서 "Add python.exe to PATH" 체크)
- Node.js LTS (22.12 이상): https://nodejs.org/

시작 메뉴에서 **명령 프롬프트(cmd)** 를 열고 한 줄씩 실행하세요.

```
cd /d C:\EA\AI_Boot\npu\jeonse-navigator\backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
if not exist .env copy .env.example .env
cd /d C:\EA\AI_Boot\npu\jeonse-navigator\frontend
npm install
```

## 2. 서비스 켜기

명령 프롬프트를 **두 개** 열어 두고 각각 실행하세요. 끌 때는 Ctrl+C를 누르세요.

첫 번째 창 (서버):

```
cd /d C:\EA\AI_Boot\npu\jeonse-navigator\backend
.venv\Scripts\activate
python -m uvicorn server:app --host 127.0.0.1 --port 8000
```

두 번째 창 (화면):

```
cd /d C:\EA\AI_Boot\npu\jeonse-navigator\frontend
npm run dev
```

- 화면: http://localhost:5173
- API 시험 페이지: http://127.0.0.1:8000/docs

사진은 `예시데이터/` 폴더의 가짜 계약서와 가짜 등기부등본으로 시험하세요. 이 폴더는 내 PC에만 있고 GitHub에는 올라가지 않아요. 팀원에게는 파일을 따로 보내 주세요.

## 3. 퓨리오사 API 연결

주소와 키가 꼭 있어야 해요. 없으면 화면은 열리지만 안내 대신 "주소와 키가 아직 없다"는 글이 나와요.

`backend/.env`를 메모장으로 열어 `RNGD_BASE_URL=`과 `RNGD_API_KEY=` 뒤에 받은 주소와 키를 적고 저장한 뒤, 서버를 껐다 켜세요.
이름을 `NPU_BASE_URL`, `NPU_API_KEY`로 적어 두었다면 그대로 써도 돼요.
`.env`는 채팅이나 GitHub에 올리지 마세요.

모델이 되는지 먼저 시험할 수 있어요.

```
cd /d C:\EA\AI_Boot\npu\jeonse-navigator\backend
.venv\Scripts\activate
python npu.py
```

## 4. Vercel에 배포

GitHub 레포에 올린 코드를 Vercel이 가져가 화면과 서버를 한 주소로 띄워요. 설정은 `vercel.json`에 있어요.

1. https://vercel.com/signup 에서 **Hobby**(무료)를 고르고 **Continue with GitHub**로 가입하세요.
2. https://vercel.com/new 에서 이 레포를 찾아 **Import**를 누르세요. 레포가 안 보이면 GitHub 앱 설치 안내를 따라 이 레포를 허용하세요.
3. 설정은 바꾸지 말고 **Deploy**를 누르세요. 이때는 화면만 열리고 안내와 저장은 아직 안 돼요.
4. 프로젝트의 **Storage** 탭에서 **Neon**(Postgres)을 만들어 이 프로젝트에 연결하세요. 요금제는 **Free**, 지역은 **Singapore**로 고르세요. `DATABASE_URL`이 자동으로 들어가요.
5. **Settings > Environment Variables**에 `RNGD_BASE_URL`과 `RNGD_API_KEY`를 넣으세요. `backend/.env`는 내 PC에서만 쓰여요.
6. **Deployments** 탭에서 맨 위 배포의 **⋯ > Redeploy**를 누르세요. 환경 변수는 새로 배포해야 적용돼요.

그다음부터는 GitHub에 코드를 올릴 때마다 자동으로 다시 배포돼요.

## 5. 어디를 고치면 되나요

| 고칠 것 | 파일 |
|---|---|
| 화면별 내용 | `frontend/src/pages/` |
| 색, 글자 크기, 여백 | `frontend/src/styles.css` |
| 화면이 서버를 부르는 곳 | `frontend/src/api.js` |
| 서버 답변을 화면 모양으로 바꾸기 | `frontend/src/reply.js` |
| API 주소 | `backend/main.py` |
| 문서 검색과 답변 | `backend/rag.py` |
| 할 일 순서 | `backend/procedure.py` |
| 사진 읽기 | `backend/vision.py` |
| 요약 PDF | `backend/report.py` |
| 상담 저장 | `backend/storage.py` |

**팀원 코드의 새 버전을 받으면:** `main.py`, `rag.py`, `procedure.py`, `roles.py`, `terms.py`, `followup.py`, `vision.py`, `report.py`는 받은 그대로예요. 새 파일로 덮어쓰면 돼요. 아래 네 개는 Vercel에서 돌아가게 바꾼 것이니 덮어쓰지 마세요. 바꾼 곳에는 "서비스에 맞춰"라고 적어 두었어요.

- `storage.py`: Vercel에서는 파일이 남지 않아서, 배포한 곳에서는 Neon(Postgres)에 저장해요. 내 PC에서는 `backend/storage/`의 파일에 저장해요.
- `build_db.py`: Chroma를 넣으면 Vercel 크기 제한을 넘어서, 문서 조각 74개의 벡터를 `backend/data/vectors.f32`에 두고 직접 비교해요. 결과는 같아요.
- `local_models.py`: 1.1GB짜리 비상용 모델은 Vercel에 올릴 수 없어서 뺐어요.
- `npu.py`: `NPU_`로 시작하는 이름도 읽어요.

`server.py`는 배포한 곳에서 서버를 켜는 파일이에요.

로그인 대신 브라우저마다 임의의 번호를 만들어 자기 상담만 보여요. 브라우저 기록을 지우거나 다른 기기로 열면 지난 상담이 보이지 않아요. 수업용 서비스이니 실제 개인정보는 넣지 마세요.

고친 뒤 시험하기: `backend` 폴더에서 `pip install -r requirements-dev.txt`를 한 번 하고 `python -m pytest`
