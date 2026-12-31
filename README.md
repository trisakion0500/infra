# infra

로컬 개발 환경에서 여러 프로젝트가 공유하는 인프라 구성 요소(Redis, DB 등)를 모아두는 루트 폴더입니다.

프로젝트마다 같은 서비스를 중복으로 설치/설정하지 않고, 이 레포에서 한 번 띄운 뒤 각 프로젝트의 `.env`에서 `127.0.0.1:<포트>`로 접속만 하면 되도록 구성합니다.

## 사전 준비

아래 구성 요소들은 모두 Docker Compose로 실행되므로, WSL2와 Docker Desktop이 먼저 설치되어 있어야 합니다. 설치부터 정상 동작 확인까지는 [`setup/README.md`](./setup/README.md)를 참고하세요.

## 구성 요소

| 폴더 | 설명 | 실행 방식 |
|---|---|---|
| [`redis/`](./redis/README.md) | 로컬 개발용 Redis 서버 (인증, AOF 영속성, noeviction 정책 포함) | Docker Compose |
| [`mysql/`](./mysql/README.md) | 로컬 개발용 MySQL 서버 (호스트 포트 3307 — 네이티브 MySQL의 3306과 충돌 방지) | Docker Compose |
| [`postgres/`](./postgres/README.md) | 로컬 개발용 PostgreSQL 18 서버 (관리자/앱 계정 분리, 메인·로그 DB 2개) | Docker Compose |
| [`qdrant/`](./qdrant/README.md) | 로컬 개발용 Qdrant 벡터(vector) 검색 DB (RAG/시맨틱 검색용) | Docker Compose |
| [`mongodb/`](./mongodb/README.md) | 로컬 개발용 MongoDB 서버 (문서 지향 NoSQL DB) | Docker Compose |
| [`ollama/`](./ollama/README.md) | 로컬 LLM 실행 서버 (NVIDIA GPU 사용, 127.0.0.1 전용) | Docker Compose |
| [`librechat/`](./librechat/README.md) | ChatGPT 형태의 웹 채팅 화면 (`mongodb/`, `ollama/` 재사용, 대화 검색·파일 RAG·웹 관리 화면 포함, 127.0.0.1 전용) | Docker Compose |

각 폴더의 `README.md`에 상세 실행 가이드가 있습니다.

모든 구성 요소는 포트를 `127.0.0.1`에만 엽니다. **이 PC에서만** 접속할 수 있고, 같은 와이파이/사내망의 다른 PC에서는 접속할 수 없습니다. 다른 Docker 컨테이너에서 접속할 때는 `host.docker.internal:<포트>`를 씁니다. 새 구성 요소를 추가할 때도 `"127.0.0.1:${PORT}:<컨테이너포트>"` 형식을 따르세요.

모든 컨테이너는 로그 크기를 제한합니다(`logging:` 설정, 파일당 10MB × 최대 3개 = 컨테이너당 약 30MB). Docker 기본값은 로그를 제한 없이 쌓아서 오래 켜 두면 디스크를 계속 차지하기 때문입니다. 새 구성 요소를 추가할 때도 같은 설정을 넣으세요.

**로그는 어디에 쌓이나요?**

- **컨테이너 로그**(`docker logs <이름>`으로 보는 출력): Docker 내부의 `/var/lib/docker/containers/<컨테이너ID>/<컨테이너ID>-json.log` 파일에 저장됩니다. 이 레포의 로그 크기 제한은 이 파일에만 적용됩니다.
- **볼륨 데이터**(DB 파일, 모델 파일 등): 역시 Docker 내부에 저장됩니다.
- Windows의 Docker Desktop(WSL2)에서는 위 두 가지가 모두 가상 디스크 파일 하나(`C:\Users\<사용자>\AppData\Local\Docker\wsl\disk\docker_data.vhdx`) 안에 들어 있습니다. 이 파일은 안에서 데이터를 지워도 **자동으로 줄어들지 않습니다.**
- **예외 - LibreChat 앱 로그**: LibreChat 자체가 쓰는 로그 파일은 `librechat-logs` 볼륨(컨테이너 안 `/app/logs`)에 따로 저장됩니다. 이 로그는 위의 `logging:` 크기 제한을 받지 않습니다.
- `logging:` 설정을 바꾼 뒤에는 `docker compose up -d`로 컨테이너를 다시 만들어야 적용됩니다. 이때 기존 `docker logs` 기록은 사라지지만 볼륨 데이터는 그대로 남습니다.

## 폴더 구조 원칙

- 폴더 하나 = 인프라 구성 요소 하나 (예: `redis/`, 추후 필요 시 `mongo/` 등)
- 각 구성 요소 폴더는 자체 `docker-compose.yml`, `.env`, `README.md`를 가집니다
- `.env`는 git에 커밋하지 않는 것을 원칙으로 합니다 (`.gitignore` 처리)

## 참고

- 로컬 머신에 직접 설치해서 쓰는 서비스는 이 레포의 대상이 아닙니다.
- 이 레포는 Docker로 띄우기로 한 서비스만 관리합니다.
- 다만 `mysql/`처럼, 이미 네이티브로 설치되어 쓰이는 서비스라도 여러 프로젝트가 공유할 별도 인스턴스가 필요하면 Docker로 추가할 수 있습니다. 이 경우 포트 충돌을 피하기 위해 호스트 포트를 기본값과 다르게 매핑합니다.
