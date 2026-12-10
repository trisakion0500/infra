# Qdrant 로컬 개발 환경

Docker Compose로 구성한 로컬 개발용 Qdrant 서버입니다.

## Qdrant가 뭔가요

Qdrant는 **벡터(vector) 검색 전용 데이터베이스**입니다. 텍스트/이미지 등을 임베딩 모델로 변환한 숫자 배열(벡터)을 저장해두고, "이 벡터와 가장 비슷한 벡터들을 찾아줘" 같은 유사도 검색을 빠르게 수행합니다. RAG(검색 증강 생성), 추천, 시맨틱 검색 같은 용도로 씁니다.

- Redis는 키-값/캐시, MySQL은 관계형 데이터를 담당한다면, Qdrant는 "의미가 비슷한 데이터 찾기"를 담당하는 역할입니다.
- 컬렉션(collection) 단위로 벡터를 저장합니다. RDB의 테이블과 비슷한 개념입니다.

## 구성

- **이미지**: `qdrant/qdrant:v1.11.0`
- **포트**: 호스트 `127.0.0.1:6333`(REST API + 웹 대시보드) / `127.0.0.1:6334`(gRPC API) ↔ 컨테이너 동일 포트. **이 PC에서만** 접속 가능합니다(같은 네트워크의 다른 PC에서는 접속 불가). 다른 Docker 컨테이너에서는 `host.docker.internal:6333`으로 접속합니다.
- **인증**: `.env`의 `QDRANT_API_KEY`로 API 키 인증 강제
- **데이터 저장**: `qdrant-data` named volume (컨테이너 재생성 후에도 유지)
- **healthcheck 없음**: 공식 이미지가 curl/wget이 없는 최소 구성이라 compose 표준 healthcheck를 구성할 수 없습니다. 아래 "동작 확인" 절차로 대신 확인합니다.

## 폴더 구조에 대해

이 레포(`infra`)는 여러 프로젝트가 공유하는 인프라 구성 요소를 모아두는 루트 폴더이고, `qdrant`는 그 아래의 하위 폴더입니다. `redis/`, `mysql/`과 동일하게 `docker-compose.yml`과 `.env`를 함께 관리하여, 각 프로젝트는 벡터 DB를 새로 띄울 필요 없이 `127.0.0.1:6333`으로 접속만 하면 됩니다.

## 사전 준비

- Docker / Docker Compose 설치 ([`setup/README.md`](../setup/README.md) 참고)
- `.env` 파일 (레포에 포함되어 있으며, 필요 시 `QDRANT_API_KEY` 값을 변경)

```env
QDRANT_HOST=127.0.0.1
QDRANT_PORT=6333
QDRANT_GRPC_PORT=6334
QDRANT_API_KEY=changeme
```

`docker-compose.yml`에 API 키를 직접 하드코딩하지 않고 `.env`로 분리해두었으므로, 이 값만 바꾸면 됩니다. `.env`는 git에 커밋하지 않는 것을 권장합니다(`.gitignore`에 추가). 실제 값 없이 구조만 보고 싶다면 `.env.sample`을 참고하세요.

## 단계별 실행 가이드

### 1. 폴더로 이동

```powershell
cd infra\qdrant
```

### 2. 파일 확인

```powershell
dir
type docker-compose.yml
type .env
```

### 3. 컨테이너 띄우기

```powershell
docker compose up -d
```

`-d`는 백그라운드(데몬) 실행입니다. 처음 실행하면 `qdrant/qdrant:v1.11.0` 이미지를 자동으로 다운로드합니다.

### 4. 상태 확인

```powershell
docker compose ps
```

healthcheck가 없으므로 `STATUS`는 `Up ...`으로만 표시됩니다(`healthy` 표시는 뜨지 않는 것이 정상입니다).

### 5. 로그로 정상 기동 확인

```powershell
docker compose logs qdrant
```

`Qdrant HTTP listening on 6333`, `Actix runtime found` 같은 줄이 보이면 정상입니다.

### 6. 접속 테스트 (동작 확인)

```powershell
curl.exe -H "api-key: changeme" http://127.0.0.1:6333/healthz
```

`healthz check passed` 같은 응답이 오면 성공입니다. (Windows 10/11에는 `curl.exe`가 기본 내장되어 있습니다. `api-key`는 `.env`의 `QDRANT_API_KEY` 값으로 바꿔서 입력하세요.)

<details>
<summary>옵션 설명</summary>

-   ```
    -H "api-key: changeme"    요청 헤더 추가. Qdrant는 QDRANT__SERVICE__API_KEY가 설정된 상태에서
                               이 헤더가 없거나 값이 틀리면 401 Unauthorized를 반환한다

    http://127.0.0.1:6333/healthz    /healthz는 Qdrant가 제공하는 liveness 체크용 엔드포인트.
                                      인증 없이도 응답하도록 열려있는 경우가 많지만,
                                      환경에 따라 요구할 수 있어 헤더를 함께 보내는 것을 권장
    ```

</details>

### 7. 웹 대시보드로 확인

브라우저에서 아래 주소로 접속하면 컬렉션 목록, 콘솔(REST API를 UI에서 직접 호출) 등을 확인할 수 있습니다.

```
http://127.0.0.1:6333/dashboard
```

**브라우저 주소창에 `http://127.0.0.1:6333/collections` 같은 API 주소를 그대로 열면** `Must provide an API key or an Authorization bearer token` 에러가 납니다. 브라우저는 `api-key` 헤더를 보내지 않기 때문입니다. API는 위의 `curl.exe -H "api-key: ..."`로 호출하고, 브라우저에서는 대시보드를 쓰세요.

API 키를 설정했다면 대시보드 접속 시 우측 상단 "Login" 또는 콘솔 요청 헤더에 API 키를 입력해야 데이터가 조회됩니다.

## docker compose 명령어 옵션 상세

### `docker compose up -d`

<details>
<summary>옵션 설명</summary>

-   ```
    up    docker-compose.yml에 정의된 서비스들을 생성하고 시작

    -d    --detach. 백그라운드로 실행.
          생략하면 터미널이 로그 출력에 붙잡히며, Ctrl+C 시 컨테이너도 함께 종료됨
    ```

    참고: 이미지가 로컬에 없으면 자동으로 pull하며, `docker-compose.yml`이 이전 실행과 달라졌다면 컨테이너를 자동으로 재생성합니다.

</details>

### `docker compose logs qdrant`

<details>
<summary>옵션 설명</summary>

-   ```
    logs        지정한 서비스의 표준출력/에러 로그를 출력

    qdrant      docker-compose.yml의 서비스 이름(services.qdrant).
                생략하면 모든 서비스의 로그를 함께 출력

    -f          --follow. 로그를 실시간으로 계속 스트리밍 (Ctrl+C로 종료)
    ```

</details>

## 자주 쓰는 명령어

```bash
# 실시간 로그 확인
docker compose logs -f qdrant

# 중지 (컨테이너만 멈춤, 데이터는 volume에 남음)
docker compose stop

# 재시작
docker compose start

# 컬렉션 목록 조회
curl.exe -H "api-key: changeme" http://127.0.0.1:6333/collections
```

## 컬렉션 만들어보기 (실습)

Qdrant는 컨테이너를 띄우는 것만으로는 아무 데이터도 없습니다. 아래는 4차원 벡터를 저장하는 `test` 컬렉션을 만들고 검색까지 해보는 최소 예제입니다.

```bash
# 1. 컬렉션 생성 (벡터 차원 4, 거리 계산은 코사인 유사도)
curl.exe -X PUT "http://127.0.0.1:6333/collections/test" ^
  -H "api-key: changeme" -H "Content-Type: application/json" ^
  -d "{\"vectors\": {\"size\": 4, \"distance\": \"Cosine\"}}"

# 2. 포인트(벡터 데이터) 추가
curl.exe -X PUT "http://127.0.0.1:6333/collections/test/points?wait=true" ^
  -H "api-key: changeme" -H "Content-Type: application/json" ^
  -d "{\"points\": [{\"id\": 1, \"vector\": [0.1, 0.2, 0.3, 0.4], \"payload\": {\"city\": \"Seoul\"}}]}"

# 3. 유사도 검색
curl.exe -X POST "http://127.0.0.1:6333/collections/test/points/search" ^
  -H "api-key: changeme" -H "Content-Type: application/json" ^
  -d "{\"vector\": [0.1, 0.2, 0.3, 0.4], \"limit\": 3}"
```

<details>
<summary>명령어 설명</summary>

-   ```
    size: 4           이 컬렉션에 저장할 벡터의 차원 수. 실제 서비스에서는 쓰는 임베딩 모델의
                       출력 차원(예: OpenAI text-embedding-3-small은 1536)에 맞춰야 함

    distance: Cosine   벡터 간 유사도를 계산하는 방식. Cosine(코사인 유사도) 외에
                       Euclid(유클리드 거리), Dot(내적)도 지원. 쓰는 임베딩 모델이 권장하는
                       방식을 따르는 것이 일반적(예: OpenAI 임베딩은 Cosine 권장)

    payload            벡터에 함께 저장하는 부가 정보(메타데이터). 검색 결과와 함께 반환되며,
                       필터링(예: city가 Seoul인 것만 검색)에도 사용 가능

    wait=true          포인트가 실제로 디스크에 반영된 후 응답을 반환. 생략하면 비동기로
                       처리되어, 추가 직후 바로 검색하면 아직 반영 안 됐을 수 있음
    ```

</details>

PowerShell에서 `curl.exe`로 여러 줄 명령을 이어 쓸 때는 백틱(`` ` ``)이 아니라 캐럿(`^`)을 쓰는 cmd 문법 예시입니다. PowerShell 콘솔에서 그대로 실행하려면 한 줄로 이어 붙이거나 백틱(`` ` ``)으로 바꿔서 입력하세요.

## 완전히 끄기 / 삭제하기

### 1. 컨테이너 + 네트워크만 삭제 (볼륨/데이터는 유지)

```bash
docker compose down
```

### 2. 컨테이너 + 볼륨(데이터)까지 완전 삭제

```bash
docker compose down -v
```

<details>
<summary>옵션 설명</summary>

-   ```
    -v    --volumes. docker-compose.yml에 정의된 named volume(qdrant-data)까지 함께 삭제.
          저장된 컬렉션/벡터 데이터가 전부 사라짐
    ```

</details>

### 3. 이미지까지 삭제 (디스크 완전 정리)

```bash
docker compose down -v --rmi all
```

## 애플리케이션 연결 정보

| 항목 | 값 |
|---|---|
| Host | `QDRANT_HOST` (기본 `127.0.0.1`) |
| REST Port | `QDRANT_PORT` (기본 `6333`) |
| gRPC Port | `QDRANT_GRPC_PORT` (기본 `6334`) |
| API Key | `QDRANT_API_KEY` |

각 프로젝트의 `.env`에는 아래처럼 추가하면 됩니다.

```env
QDRANT_HOST=127.0.0.1
QDRANT_PORT=6333
QDRANT_API_KEY=changeme
```

### Node.js(@qdrant/js-client-rest) 연동 예시

```bash
npm install @qdrant/js-client-rest
```

```js
const { QdrantClient } = require('@qdrant/js-client-rest');

const qdrant = new QdrantClient({
  host: '127.0.0.1',
  port: 6333,
  apiKey: process.env.QDRANT_API_KEY ?? 'changeme',
});

module.exports = qdrant;
```

### Python(qdrant-client) 연동 예시

```bash
pip install qdrant-client
```

```python
from qdrant_client import QdrantClient

qdrant = QdrantClient(
    host="127.0.0.1",
    port=6333,
    api_key="changeme",
)
```

## 주의사항

- `.env`의 `QDRANT_API_KEY`는 개발용 예시 값입니다. 운영 환경에서는 반드시 더 강한 값으로 교체하세요.
- `.env` 파일은 git에 커밋하지 않는 것을 권장합니다(`.gitignore`에 추가).
- 이미지 버전(`v1.11.0`)을 올리기 전에는 [Qdrant 공식 릴리스 노트](https://github.com/qdrant/qdrant/releases)에서 breaking change 여부를 확인하는 것을 권장합니다.
