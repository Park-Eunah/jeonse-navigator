# 전세보증금 반환 절차 내비게이터

전세 계약이 끝났는데 보증금을 돌려받지 못한 세입자에게, **지금 무엇부터 해야 하는지** 순서대로 알려 주는 웹 서비스입니다.

임대차계약서와 등기부등본 사진을 올리면 AI가 필요한 값을 읽습니다. 사용자가 그 값을 확인하면 할 일, 주의할 점, 필요한 서류를 법령과 판례 근거와 함께 안내합니다.

> **법률 자문이 아닙니다.** 이해를 돕기 위한 참고 자료이며, AI의 답은 틀릴 수 있습니다. 중요한 결정을 하기 전에는 법원이나 상담 기관, 변호사에게 확인하세요.

## 주요 기능

- **서류 읽기**: 계약서에서 만기일, 보증금, 집주인 이름, 특약을 읽고, 등기부등본에서 현재 남아 있는 권리를 읽습니다. 확실하지 않은 값은 짐작하지 않고 직접 입력하도록 표시합니다.
- **상황별 할 일 안내**: 내용증명, 임차권등기명령, 지급명령이나 민사조정, 소송, 강제집행 중 필요한 단계를 상황에 맞는 순서로 보여 줍니다.
- **근거 표시**: 안내 문장에 번호를 붙이고, 번호를 누르면 어떤 자료인지 보여 주며 원문으로 연결합니다.
- **이어서 질문하기**: 앞의 대화와 확인한 상황을 바탕으로 추가 질문에 답합니다.
- **상담 요약 PDF**: 상담을 끝내면 상황, 할 일, 질문과 답을 PDF로 정리합니다.

## 동작 방식

```
서류 사진 → 값 읽기 → 사용자가 확인하고 수정 → 단계별 자료 검색 → 할 일 안내 → 추가 질문 → 요약 PDF
```

1. 비전 모델이 사진의 글자를 옮겨 적고, 날짜와 금액은 코드가 다시 검사합니다.
2. 사용자가 확인한 값만 안내에 씁니다.
3. 절차의 단계마다 자료를 따로 검색하고, Reranker로 관련도가 높은 자료를 고릅니다.
4. 답변 모델이 고른 자료를 근거로 안내를 씁니다. 날짜와 금액은 AI가 아니라 코드가 계산합니다.

| 구분 | 사용한 것 |
|---|---|
| 화면 | React, Vite |
| 서버 | Python, FastAPI, LangChain |
| 답변 모델 | EXAONE-4.5-33B |
| 사진 읽기 모델 | Qwen3-VL-32B-Instruct |
| 검색 모델 | Qwen3-Embedding-8B, Qwen3-Reranker-8B |
| 저장 | SQLite(로컬), Postgres(배포) |
| 배포 | Vercel, Neon |

모델은 모두 퓨리오사(FuriosaAI) NPU 서버의 API로 부릅니다.

## 실행 방법

### 준비물

- Python 3.12
- Node.js 22.12 이상
- 퓨리오사 NPU API의 주소와 키. 없으면 화면은 열리지만 서류 읽기와 안내는 쓸 수 없습니다.

### 1. 코드 받기

```bash
git clone https://github.com/Park-Eunah/jeonse-navigator.git
cd jeonse-navigator
```

### 2. 서버 켜기

Windows (명령 프롬프트):

```bat
cd backend
python -m venv .venv
.venv\Scripts\activate.bat
pip install -r requirements.txt
copy .env.example .env
```

macOS, Linux:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

`backend/.env`에 [환경 변수](#환경-변수)를 적은 뒤 서버를 켭니다.

```bash
python -m uvicorn server:app --host 127.0.0.1 --port 8000
```

### 3. 화면 켜기

터미널을 하나 더 열고, 레포의 맨 위 폴더에서 실행합니다.

```bash
cd frontend
npm install
npm run dev
```

- 화면: http://localhost:5173
- API 시험 페이지: http://127.0.0.1:8000/docs

## 환경 변수

| 이름 | 필요 | 설명 |
|---|---|---|
| `RNGD_BASE_URL` | 필수 | 퓨리오사 NPU API의 주소 |
| `RNGD_API_KEY` | 필수 | 퓨리오사 NPU API의 키 |
| `DATABASE_URL` | 배포할 때 | Postgres 주소. 없으면 `backend/storage/`의 SQLite 파일에 저장합니다 |

`backend` 폴더에서 `python npu.py`를 실행하면 모델이 연결되는지 확인할 수 있습니다. `.env`에는 비밀 값이 들어가므로 Git에 올리지 마세요.

## 배포 (Vercel)

`vercel.json`에 화면과 서버를 한 주소로 띄우는 설정이 있습니다.

1. 이 레포를 포크한 뒤 Vercel에서 Import합니다.
2. 프로젝트의 Storage에서 Neon(Postgres)을 연결합니다. `DATABASE_URL`이 자동으로 들어갑니다.
3. Settings > Environment Variables에 `RNGD_BASE_URL`과 `RNGD_API_KEY`를 넣습니다.
4. 다시 배포하면 환경 변수가 적용됩니다.

## 폴더 구조

```
backend/
  server.py       서버 시작점
  main.py         API 주소와 입력값 검사
  vision.py       서류 사진 읽기
  rag.py          자료 검색과 답변 만들기
  procedure.py    절차의 단계와 순서
  storage.py      상담 저장
  report.py       요약 PDF
  npu.py          모델 연결
  data/           검색에 쓰는 자료와 벡터
  docs/API.md     API 설명
  tests/          자동 시험
frontend/
  src/pages/      화면
  src/api.js      서버를 부르는 함수
  src/styles.css  디자인
vercel.json       배포 설정
```

## 테스트

모델을 실제로 부르지 않으므로 키가 없어도 됩니다. `backend` 폴더에서 가상환경을 켠 채로 실행합니다.

```bash
pip install -r requirements-dev.txt
python -m pytest
```

## 자료 출처

`backend/data/chunks.jsonl`에 아래 자료를 나누어 담았습니다. 자료마다 시행일이나 작성 기준일이 있으므로, 최신 내용은 원문에서 확인하세요.

- [국가법령정보센터](https://www.law.go.kr): 주택임대차보호법, 민사소송법, 임차권등기명령 절차에 관한 규칙
- [찾기쉬운 생활법령정보](https://www.easylaw.go.kr): 주택임대차, 전세사기 피해자 지원
- [대법원](https://www.scourt.go.kr): 2024다326398 판결

## 개인정보와 한계

- 서류 사진은 저장하지 않지만, 글자를 읽기 위해 모델 서버로 보냅니다. 주민등록번호는 가리고 올리세요.
- 확인한 상황과 대화는 저장합니다. 첫 화면과 요약 화면에서 지울 수 있습니다.
- 로그인이 없고 브라우저마다 만든 임의의 번호로 상담을 구분합니다. 브라우저 기록을 지우거나 다른 기기로 열면 지난 상담이 보이지 않습니다.
- 학습용 프로젝트이므로 실제 개인정보는 넣지 않는 것이 좋습니다.
- 괄호 안의 용어 풀이와 물음표 설명은 이해를 돕기 위한 것이며, 법률 전문가의 확인을 받지 않았습니다.
