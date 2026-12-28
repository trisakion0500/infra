# LibreChat 로컬 개발 환경

Docker Compose로 구성한 로컬 개발용 LibreChat입니다. 이 레포의 MongoDB와 Ollama를 재사용합니다.

## LibreChat이 뭔가요

LibreChat은 **ChatGPT처럼 생긴 웹 채팅 화면**을 내 PC에 띄워 주는 오픈소스 프로그램입니다. 화면 자체는 모델을 갖고 있지 않고, 뒤에 연결한 모델 서버(여기서는 Ollama)에 질문을 넘기고 답을 받아 보여줍니다.

- 대화 기록, 사용자 계정은 MongoDB에 저장됩니다.
- Ollama 같은 로컬 모델뿐 아니라 Claude, GPT 같은 클라우드 모델도 API 키만 넣으면 같은 화면에서 쓸 수 있습니다.

## 구성

```
브라우저 (http://localhost:3080)          브라우저 (http://localhost:3090)
   │                                          │
   ▼                                          ▼
librechat-local (이 폴더) ◀──────────── librechat-admin-local (이 폴더, 웹 관리 화면)
   ├──▶ meilisearch:7700           ── librechat-meilisearch-local (이 폴더) : 대화 검색 색인
   ├──▶ rag_api:8000               ── librechat-rag-api-local (이 폴더)     : 파일 업로드 RAG
   │                                    ├──▶ vectordb:5432 ── librechat-vectordb-local (이 폴더) : 벡터 저장(pgvector)
   │                                    └──▶ host.docker.internal:11434 ── ollama-local : bge-m3로 임베딩
   ├──▶ host.docker.internal:27017 ── mongodb-local (mongodb/)  : 계정, 대화 기록 저장
   └──▶ host.docker.internal:11434 ── ollama-local  (ollama/)   : qwen3:8b로 답변 생성
```

- **이미지**: `registry.librechat.ai/librechat-ai/librechat:v0.8.9` (본체), `registry.librechat.ai/librechat-ai/librechat-admin-panel:1.1.0` (웹 관리 화면)
- **대화 검색**: Meilisearch(`getmeili/meilisearch:v1.35.1`). 포트를 내 PC에 열지 않고 LibreChat만 compose 내부 네트워크로 접속합니다(아래 "대화 검색" 참고).
- **파일 업로드 RAG**: rag_api(`librechat-rag-api-dev-lite:v0.9.1`) + pgvector(`pgvector/pgvector:0.8.0-pg15-trixie`). 임베딩은 Ollama의 `bge-m3`. 둘 다 포트를 열지 않습니다(아래 "파일 업로드 RAG" 참고).
- **웹 관리 화면**: `127.0.0.1:3090`. 사용자 만들기/역할 변경 등을 브라우저에서 합니다(아래 "사용자 관리" 참고). DB에 직접 붙지 않고 LibreChat 본체 API를 거쳐 동작합니다.
- **포트**: 호스트 `127.0.0.1:3080` ↔ 컨테이너 `3080`. 이 PC에서만 접속할 수 있습니다. 회원가입을 열어둔 상태로 외부에 노출되면 누구나 가입해서 내 GPU를 쓸 수 있기 때문입니다.
- **MongoDB**: 따로 띄우지 않고 [`mongodb/`](../mongodb/README.md)의 `librechat` 전용 DB/계정을 씁니다.
- **모델**: [`ollama/`](../ollama/README.md)의 `qwen3:8b`를 `librechat.yaml`에 등록해서 씁니다.
- **데이터 저장**: 업로드 파일, 이미지, 로그, 검색 색인, RAG 벡터 등은 named volume(`librechat-uploads`, `librechat-meili`, `librechat-pgdata` 등)에 저장됩니다. 대화 기록은 MongoDB에 있습니다.
- **healthcheck**: 컨테이너 안에서 `/health` 주소를 호출해 응답 여부를 확인합니다.

### 왜 `host.docker.internal`로 접속하나요

MongoDB, Ollama, LibreChat은 각자 다른 폴더의 compose로 떠 있습니다. compose마다 별도의 Docker 네트워크가 만들어지기 때문에 컨테이너 이름(`mongodb-local`)으로는 서로를 찾을 수 없습니다. 그래서 **내 PC에 열린 포트를 거쳐서** 접속합니다.

컨테이너 안에서 `127.0.0.1`(localhost)은 **컨테이너 자기 자신**을 뜻하므로, 내 PC를 가리키려면 `host.docker.internal`이라는 특별한 이름을 써야 합니다.

### 공식 구성과 다른 점

공식 `docker-compose.yml`은 MongoDB, Meilisearch(대화 검색), pgvector + rag_api(파일 업로드 RAG)까지 한꺼번에 띄웁니다. 여기서는 MongoDB만 빼고(이 레포의 `mongodb/`를 재사용) 나머지 **본체, 대화 검색, 파일 업로드 RAG, 웹 관리 화면**을 띄웁니다. 임베딩 모델도 이미지에 내장하지 않고 `ollama/`의 bge-m3를 씁니다.

## 사전 준비

1. **MongoDB가 떠 있고 `librechat` 계정이 있어야 합니다.** [`mongodb/README.md`](../mongodb/README.md)의 "LibreChat 전용 계정" 항목을 참고하세요.
2. **Ollama가 떠 있고 `qwen3:8b`가 받아져 있어야 합니다.** [`ollama/README.md`](../ollama/README.md)의 "채팅 모델 사용하기" 항목을 참고하세요.

   ```powershell
   docker ps --format "table {{.Names}}\t{{.Status}}"   # mongodb-local, ollama-local 이 Up 인지
   docker exec ollama-local ollama list                  # qwen3:8b 가 있는지
   ```

3. **`.env` 파일 만들기**

   ```powershell
   cd infra\librechat
   copy .env.sample .env
   ```

   그다음 `.env`를 열어 아래를 채웁니다.

   - `MONGO_URI`의 비밀번호(`changeme3` 자리)를 `mongodb/.env`의 `MONGO_LIBRECHAT_PASSWORD` 값으로 바꿉니다.
   - 보안 키 4개(`CREDS_KEY`, `CREDS_IV`, `JWT_SECRET`, `JWT_REFRESH_SECRET`)를 생성해서 넣습니다.

### 보안 키 만들기

PowerShell에서 아래를 실행하면 랜덤 값이 한 줄씩 나옵니다. 그대로 복사해서 `.env`에 붙여넣으면 됩니다.

```powershell
function New-Key($n) { $b = New-Object byte[] $n; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); -join ($b | ForEach-Object { $_.ToString('x2') }) }
"CREDS_KEY=$(New-Key 32)"
"CREDS_IV=$(New-Key 16)"
"JWT_SECRET=$(New-Key 32)"
"JWT_REFRESH_SECRET=$(New-Key 32)"
```

<details>
<summary>명령어 설명</summary>

-   ```
    function New-Key($n)     n바이트짜리 랜덤 값을 만드는 함수를 정의
    New-Object byte[] $n     n칸짜리 빈 바이트 배열
    RandomNumberGenerator    암호용 난수 생성기. Get-Random보다 예측하기 어려운 값을 만든다
    .GetBytes($b)            배열을 랜덤 값으로 채움
    ToString('x2')           각 바이트를 2글자 16진수(hex)로 바꿈 → 32바이트면 64글자

    CREDS_KEY  32바이트      사용자가 화면에서 입력한 API 키 등을 DB에 암호화해서 저장하는 키
    CREDS_IV   16바이트      위 암호화에 같이 쓰는 값 (LibreChat이 정확히 이 길이를 요구함)
    JWT_*      32바이트      로그인 토큰 서명용 키
    ```

</details>

> **주의**: `CREDS_KEY`, `CREDS_IV`는 한 번 정한 뒤 바꾸면, 이미 암호화해서 저장해 둔 값을 풀 수 없게 됩니다. 처음 값을 유지하세요. `JWT_*`는 바꿔도 모두 로그아웃될 뿐 데이터는 그대로입니다.

## 단계별 실행 가이드

### 1. 폴더로 이동

```powershell
cd infra\librechat
```

### 2. 설정 검사 (선택)

```powershell
docker compose config
```

`.env` 값이 채워진 최종 설정이 출력됩니다. 에러 없이 나오면 문법은 정상입니다.

### 3. 컨테이너 띄우기

```powershell
docker compose up -d
```

처음 실행하면 LibreChat 이미지(1GB 이상)를 내려받으므로 시간이 걸립니다.

### 4. 상태 확인

```powershell
docker compose ps
docker compose logs -f librechat
```

- `STATUS`가 `Up ... (healthy)`이면 정상입니다. 첫 기동은 1분 정도 `(health: starting)`일 수 있습니다.
- 로그에 `Server listening` 비슷한 문구가 보이면 준비된 것입니다. 로그 보기는 `Ctrl + C`로 빠져나옵니다(컨테이너는 계속 돕니다).
- `RAG API is running and reachable`이 보이면 파일 업로드 RAG 서버까지 연결된 것입니다. 반대로 `RAG API is either not running or not reachable` 경고가 나오면 `docker compose ps`로 `librechat-rag-api-local`이 healthy인지 확인하세요.
- MongoDB 접속 에러(`MongoServerError`, `ECONNREFUSED` 등)가 보이면 아래 "문제 해결"을 보세요.

### 5. 브라우저 접속 + 관리자 계정 만들기

1. 브라우저에서 `http://localhost:3080`을 엽니다. `http://127.0.0.1:3080`으로 열어도 됩니다(아래 "localhost와 127.0.0.1" 참고).
2. **Sign up**(회원가입)으로 내 계정을 만듭니다. 메일 서버가 없으므로 이메일 인증 없이 바로 로그인됩니다.
3. **처음 가입한 계정이 관리자(ADMIN)가 됩니다.**

### 6. 회원가입 막기 (중요)

내 계정을 만들었으면 다른 사람이 가입하지 못하게 막습니다.

1. `.env`에서 `ALLOW_REGISTRATION=true`를 `ALLOW_REGISTRATION=false`로 바꿉니다.
2. 컨테이너를 다시 만듭니다.

   ```powershell
   docker compose up -d
   ```

   `.env` 값은 컨테이너를 **만들 때** 들어가므로, `restart`로는 반영되지 않고 `up -d`로 재생성해야 합니다(compose가 바뀐 걸 알아채고 자동으로 재생성합니다).

3. 로그아웃 후 로그인 화면에 **Sign up** 링크가 사라졌으면 성공입니다.

### 7. Ollama 모델로 대화해 보기

1. 화면 위쪽 모델 선택에서 **Ollama → qwen3:8b**를 고릅니다.
2. "안녕, 자기소개 해줘"처럼 보내 봅니다.
3. 답변이 오면 성공입니다. 첫 답변은 모델을 GPU에 올리느라 몇 초 더 걸립니다.

qwen3는 답하기 전에 생각 과정(thinking)을 먼저 출력하므로, 답변 위에 생각하는 내용이 접힌 형태로 보일 수 있습니다. 정상입니다.

## 대화 검색 (Meilisearch)

왼쪽 사이드바 위쪽의 검색창에 단어를 입력하면, 예전 대화의 제목과 메시지 내용에서 찾아 줍니다. 오타가 조금 있어도 찾아 주고 대화가 많아져도 빠릅니다.

- **대화 원본은 MongoDB에 있습니다.** Meilisearch에는 검색용 색인(목차)만 만들어 둡니다.
- LibreChat은 시작할 때 MongoDB의 대화를 Meilisearch로 **동기화**합니다. 그래서 Meilisearch를 나중에 붙여도 그 전 대화까지 검색되고, 색인이 날아가도 재시작하면 다시 만들어집니다.
- 단어가 일치하는지 보는 **키워드 검색**입니다. 문서 내용을 이해해서 AI 답변에 넣어주는 RAG와는 다른 기능입니다.

동기화가 잘 됐는지는 LibreChat 로그로 확인합니다.

```powershell
docker compose logs librechat | Select-String "syncWithMeili|indexSync"
```

`[indexSync] Sync completed successfully`가 보이면 정상입니다.

Meilisearch는 `MEILI_ENV: production` 모드로 띄웁니다. 기본 모드(development)는 `.env`에 `MEILI_MASTER_KEY`를 빠뜨리면 **인증 없이** 그냥 떠 버리는데, production 모드는 키가 없거나 짧으면 아예 시작을 거부합니다. compose 쪽도 키가 비어 있으면 `MEILI_MASTER_KEY를 채워야 합니다` 메시지를 내고 실행을 멈춥니다. 키 없이 요청하면 `401 Unauthorized`가 나오는 게 정상입니다.

`docker-compose.yml`의 Meilisearch 헬스체크는 `localhost`가 아니라 `127.0.0.1`로 접속합니다. 이 이미지 안에서는 `localhost`가 IPv6(`::1`)로 먼저 연결되는데, Meilisearch는 IPv4에서만 듣고 있어서 `localhost`로 쓰면 헬스체크가 계속 실패합니다(그러면 LibreChat도 시작하지 않음).

## 파일 업로드 RAG

채팅창에 파일(txt, pdf, docx 등)을 올리고 "이 문서에서 ○○ 찾아줘"처럼 물으면, 문서 내용을 근거로 답합니다.

### 동작 순서

1. **파일 올리기**: LibreChat이 파일을 rag_api에 넘김 → rag_api가 1,500자 단위로 자르고 → 각 조각을 Ollama의 **bge-m3**로 벡터로 바꿔 → **pgvector**(vectordb)에 저장
2. **질문하기**: rag_api가 질문을 bge-m3로 벡터로 바꿔 → pgvector에서 가장 비슷한 조각들을 찾아 LibreChat에 돌려줌
3. **답변**: LibreChat이 찾은 조각을 질문과 함께 채팅 모델(qwen3:8b)에 넘겨 답을 만듦

즉 "찾아오기"는 rag_api + pgvector + bge-m3가, "답 쓰기"는 qwen3:8b가 맡습니다.

### 쓰는 법

1. 채팅 입력창의 **클립(첨부) 아이콘**을 누르고 **파일 검색용으로 업로드**(Upload for File Search) 쪽을 골라 파일을 올립니다.
2. 업로드가 끝나면 그 파일에 대해 질문합니다.

### 알아둘 점

- **Qdrant(`qdrant/`)와는 별개입니다.** LibreChat의 rag_api가 Qdrant를 지원하지 않아서 LibreChat 전용 pgvector를 따로 둡니다. 둘 다 bge-m3 벡터를 쓰지만 데이터는 섞이지 않습니다.
- **rag_api는 로그인한 사용자의 요청만 받습니다.** `.env`의 `JWT_SECRET`(LibreChat 로그인 토큰 서명 키)으로 요청을 검증합니다. 토큰 없이 요청하면 `401`이 나옵니다. 그래서 LibreChat과 rag_api는 반드시 같은 `JWT_SECRET`을 써야 합니다(compose가 같은 `.env` 값을 넘겨줌).
- **임베딩 모델을 바꾸면 기존 벡터를 못 씁니다.** 모델마다 벡터의 크기와 의미가 다르기 때문입니다. `RAG_EMBEDDINGS_MODEL`을 바꿀 때는 `librechat-pgdata` 볼륨을 지우고 파일을 다시 올려야 합니다.
- 파일을 처리하는 동안 bge-m3(약 0.7GB)가 GPU에 올라갑니다. qwen3:8b(약 5.6GB)와 같이 올라가도 12GB 안에 들어갑니다.
- **파일 검색용으로 올린 파일 삭제**에는 `librechat.yaml`의 `fileConfig` 두 값이 필요합니다. 둘 다 구버전 LibreChat과 섞여 쓸 때 데이터가 꼬이지 않게 하는 안전장치라 기본으로 꺼져 있고, 처음부터 v0.8.9 하나만 쓰는 이 구성에서는 켜 두면 됩니다.

  | 설정 | 없을 때 삭제 시 로그 에러 |
  |---|---|
  | `retainedFileCleanup: true` | `Retained file cleanup requires upgraded readers` |
  | `vectorOwnershipTrackingStart: "<설치 직전 시각(UTC)>"` | `Vector ownership predates the safe writer rollout` |

  켠 뒤에는 LibreChat을 v0.8.9보다 낮은 버전으로 되돌리지 마세요. 구버전에서 쓰던 데이터를 옮겨오는 경우에는 `vectorOwnershipTrackingStart`를 그대로 쓰면 안 됩니다(구버전이 올린 파일의 벡터 주인 기록이 불완전하기 때문).
- 이미지(-lite)에는 OCR이 없어서, 스캔한 PDF처럼 글자가 이미지로 된 파일은 내용을 읽지 못합니다.

### 동작 확인

```powershell
# LibreChat이 RAG 서버에 접속되는지 ("RAG API is running and reachable"이 보이면 정상)
docker compose logs librechat | Select-String "RAG API"

# rag_api가 Ollama 임베딩을 쓰도록 떴는지 ("OllamaEmbeddings"가 보이면 정상)
docker compose logs rag_api | Select-String "Initialized embeddings"

# 파일을 올린 직후 bge-m3가 GPU에 올라왔는지
docker exec ollama-local ollama ps
```

## 사용자 관리

회원가입을 막아 두었으므로 새 사용자는 관리자가 직접 만듭니다. 이렇게 만든 계정은 일반 사용자(`USER`)입니다(관리자는 처음 가입한 계정뿐).

### 방법 1. 웹 관리 화면 (http://localhost:3090)

1. 브라우저에서 `http://localhost:3090`을 엽니다.
2. LibreChat **관리자 계정**(처음 가입한 계정)의 이메일/비밀번호로 로그인합니다. 일반 사용자 계정으로는 들어갈 수 없습니다.
3. 사용자 메뉴에서 사용자를 만들거나 역할(관리자/일반)을 바꿀 수 있습니다. 그룹 관리, 역할별 설정 덮어쓰기 등도 여기서 합니다.

LibreChat 본체에서 관리자로 로그인하면 **Settings > General**에 관리 화면으로 가는 링크도 보입니다(`.env`의 `ADMIN_PANEL_URL`).

### 방법 2. 명령어

LibreChat 컨테이너 안에 사용자 관리 스크립트가 들어 있습니다.

```powershell
# 사용자 만들기 — Email, Name, Username, Password를 차례로 물어봄
# (Password를 비워두면 랜덤 비밀번호를 만들어 화면에 보여줌)
docker exec -it librechat-local npm run create-user

docker exec librechat-local npm run list-users          # 사용자 목록
docker exec -it librechat-local npm run delete-user     # 사용자 삭제
docker exec -it librechat-local npm run ban-user        # 사용자 이용 정지
docker exec librechat-local npm run user-stats          # 사용자별 대화/메시지 수
```

`-it`는 질문에 답을 입력해야 하는 명령에 붙입니다. 빠지면 입력을 받지 못해 멈춥니다. 이렇게 만든 계정은 이메일 인증이 끝난 상태라 바로 로그인할 수 있습니다.

### 비밀번호를 잊었을 때

`.env`에서 비밀번호 찾기 기능이 꺼져 있고(`ALLOW_PASSWORD_RESET=false`) 이메일 발송 설정도 없어서, 이메일로 재설정 링크를 받을 수 없습니다. 대신 컨테이너 안의 재설정 스크립트로 새 비밀번호를 정합니다. 관리자 계정도 같은 방법으로 바꿀 수 있고, 대화 기록 등 데이터는 그대로 남습니다.

```powershell
# 가입한 이메일이 기억나지 않으면 먼저 목록을 확인
docker exec librechat-local npm run list-users

# 이메일 → 새 비밀번호 → 비밀번호 확인 순서로 물어봄
docker exec -it librechat-local npm run reset-password
```

- **PowerShell이나 Windows Terminal 창에서 직접 실행하세요.** `-it`는 진짜 터미널 화면이 있어야 동작합니다. Claude Code 입력창의 `!` 실행이나 VS Code 작업(Task)처럼 입력을 주고받는 터미널이 없는 곳에서는 `cannot attach stdin to a TTY-enabled container because stdin is not a terminal` 오류가 납니다.
- 바꾼 뒤 `http://localhost:3080`과 관리 화면(`http://localhost:3090`) 모두 새 비밀번호로 로그인합니다.

## localhost와 127.0.0.1

`http://localhost:3080`과 `http://127.0.0.1:3080` **둘 다 접속됩니다.** `docker-compose.yml`에서 포트를 `127.0.0.1`에 열었고, `localhost`는 이 PC 안에서 `127.0.0.1`을 가리키는 이름이기 때문입니다.

알아둘 점:

- **로그인은 주소마다 따로입니다.** 브라우저는 로그인 쿠키를 주소(호스트 이름)별로 저장합니다. 그래서 `localhost`에서 로그인해도 `127.0.0.1`로 들어가면 다시 로그인해야 합니다. 계정과 대화는 같으니 어느 쪽으로 로그인해도 같은 내용이 보입니다.
- **`.env`의 `DOMAIN_CLIENT`/`DOMAIN_SERVER`는 `localhost`로 되어 있습니다.** 이 값은 LibreChat이 화면 이동이나 공유 링크를 만들 때 쓰는 주소라서, 링크는 `localhost` 주소로 만들어집니다. 접속 자체에는 영향이 없습니다.
- 두 주소 모두 로그인 유지와 채팅이 되는 것을 확인했습니다. 헷갈리지 않게 평소에는 한 주소(`localhost`)로 정해서 쓰는 것을 권장합니다.

## 생각 모드 / 빠른 모드

모델 선택 메뉴에 같은 `qwen3:8b`가 두 엔드포인트로 나옵니다.

| 엔드포인트 | 표시 이름 | 동작 | 이럴 때 |
|---|---|---|---|
| `Ollama` | Ollama 생각 | 답하기 전에 생각 과정(thinking)을 먼저 만듦 | 수학, 논리, 코드, 여러 단계 추론 |
| `Ollama-Fast` | Ollama 빠름 | 생각 없이 바로 답함 | 일상 대화, 번역, 요약, 간단한 질문 |

빠른 모드는 `librechat.yaml`의 `addParams`로 매 요청에 `reasoning_effort: "none"`을 덧붙여서 생각을 끕니다. Ollama의 OpenAI 호환 주소(`/v1`)에서는 `think: false`가 무시되고 이 값이어야 꺼집니다. 간단한 질문 기준으로 응답이 수십 배 빨라지지만, 어려운 질문은 실수가 늘어나니 생각 모드를 쓰세요.

## 모델 추가/변경

`librechat.yaml`의 `models.default` 목록이 화면에 보이는 모델입니다.

```yaml
      models:
        default: ["qwen3:8b", "gemma3:12b"]   # 예: 모델을 하나 더 받은 경우
```

1. Ollama에 모델을 먼저 받습니다. (`docker exec -it ollama-local ollama pull <모델>`)
2. `librechat.yaml`의 `default` 목록에 같은 이름을 추가합니다.
3. 재시작합니다. `librechat.yaml`은 파일을 연결(마운트)해 둔 것이라 `restart`로 충분합니다.

   ```powershell
   docker compose restart librechat
   ```

`fetch: true`로 바꾸면 Ollama에 설치된 모델을 자동으로 모두 가져옵니다. 하지만 채팅이 안 되는 임베딩 모델(`bge-m3`)까지 목록에 나오기 때문에 이 구성에서는 꺼 두었습니다.

## 자주 쓰는 명령어

```powershell
# 실시간 로그 확인 (Ctrl + C로 빠져나옴)
docker compose logs -f librechat

# 중지 (컨테이너만 멈춤, 데이터는 volume과 MongoDB에 남음)
docker compose stop

# 재시작 (librechat.yaml을 고쳤을 때)
docker compose restart librechat

# 재생성 (.env나 docker-compose.yml을 고쳤을 때)
docker compose up -d
```

## 완전히 끄기 / 삭제하기

### 1. 컨테이너 + 네트워크만 삭제 (데이터는 유지)

```powershell
docker compose down
```

### 2. 업로드 파일 등 volume까지 삭제

```powershell
docker compose down -v
```

`-v`는 이 폴더의 named volume(업로드 파일, 이미지, 로그, 검색 색인, RAG 벡터 DB)을 지웁니다. 검색 색인은 다음 기동 때 MongoDB에서 다시 만들어지지만, **RAG 벡터는 다시 만들어지지 않으므로 파일 검색에 쓰던 파일은 다시 올려야 합니다.** **계정과 대화 기록은 MongoDB에 있으므로 이 명령으로는 지워지지 않습니다.**

### 3. 계정/대화 기록까지 완전히 지우기

MongoDB의 `librechat` DB를 지웁니다. 되돌릴 수 없으니 주의하세요.

```powershell
docker exec mongodb-local mongosh librechat --quiet -u librechat -p <LIBRECHAT_비밀번호> --authenticationDatabase librechat --eval "db.getCollectionNames().forEach(c => db[c].drop())"
```

`librechat` 계정은 남아 있으므로, 다시 `docker compose up -d` 하면 빈 상태에서 새로 시작합니다(첫 가입자가 다시 관리자가 됨).

## 문제 해결

| 증상 | 원인 / 해결 |
|---|---|
| 로그에 `MongoServerError: Authentication failed` | `MONGO_URI`의 비밀번호가 `mongodb/.env`의 `MONGO_LIBRECHAT_PASSWORD`와 다르거나, `authSource=librechat`이 빠졌습니다 |
| 로그에 `ECONNREFUSED ...27017` 또는 MongoDB 연결 대기 | `mongodb-local`이 꺼져 있습니다. `mongodb/`에서 `docker compose up -d` |
| 로그에 `127.0.0.1:27017` 접속 실패 | `MONGO_URI`에 `directConnection=true`가 빠졌습니다 (위 `.env.sample` 설명 참고) |
| 화면에서 Ollama 모델이 안 보임 | `librechat.yaml` 문법 오류일 수 있습니다. `docker compose logs librechat`에서 config 관련 에러를 확인하세요 |
| Ollama로 보내면 연결 에러 | `ollama-local`이 꺼져 있거나, 컨테이너에서 Ollama에 닿지 않는 경우입니다. 아래 명령으로 확인하세요 |
| 브라우저에서 `localhost:3080`이 안 열림 | `docker compose ps`로 healthy인지, 로그에 에러가 없는지 확인하세요 |

LibreChat 컨테이너 안에서 MongoDB, Ollama 포트에 닿는지 직접 확인하는 방법입니다.

```powershell
# Ollama: 모델 목록 JSON이 나오면 정상
docker exec librechat-local node -e "fetch('http://host.docker.internal:11434/api/tags').then(r=>r.text()).then(console.log).catch(e=>console.error('실패:', e.message))"

# MongoDB 포트: "열림"이 나오면 정상
docker exec librechat-local node -e "require('net').connect(27017,'host.docker.internal').on('connect',function(){console.log('열림');this.end()}).on('error',e=>console.error('실패:', e.message))"
```

Ollama는 내 PC의 `127.0.0.1`에만 열려 있습니다. Docker Desktop은 보통 이 상태에서도 `host.docker.internal`로 접속을 이어주지만, 위 확인에서 Ollama만 실패한다면 알려주세요(공용 Docker 네트워크로 두 컨테이너를 연결하는 방법으로 바꿔야 합니다).

## 나중에 추가할 것

- **클라우드 모델 (Claude, GPT 등)**: 각 서비스의 API 키를 `.env`에 넣으면 같은 화면에서 쓸 수 있습니다.

## 접속 정보

| 항목 | 값 |
|---|---|
| 주소 | `http://localhost:3080` |
| 웹 관리 화면 | `http://localhost:3090` (관리자 계정으로 로그인) |
| 관리자 계정 | 처음 회원가입한 계정 |
| MongoDB DB | `librechat` (`mongodb/` 의 MongoDB) |
| 모델 서버 | Ollama (`http://host.docker.internal:11434/v1`) |
