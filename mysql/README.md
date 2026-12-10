# MySQL 로컬 개발 환경 (Docker)

Docker Compose로 구성한 로컬 개발용 MySQL 서버입니다.

## 왜 MySQL을 Docker로도 띄우는가

이 컴퓨터에는 이미 MySQL이 **네이티브로(직접 설치되어)** 떠 있고, 기본 포트 3306을 사용 중입니다. 이 `infra/mysql`은 그것과는 별개로, 여러 프로젝트가 공유하는 **또 하나의 Docker MySQL**입니다. 포트가 겹치지 않도록 호스트 쪽 포트만 `3307`로 바꿔서 씁니다.

- 네이티브 MySQL(3306): 기존에 쓰던 대로 그대로 사용
- Docker MySQL(호스트 3307 → 컨테이너 3306): 이 레포에서 관리하는 공유 인스턴스

## 구성

- **이미지**: `mysql:8.4`
- **포트**: 호스트 `127.0.0.1:3307` ↔ 컨테이너 `3306` (네이티브 MySQL의 3306과 충돌 방지). **이 PC에서만** 접속 가능합니다(같은 네트워크의 다른 PC에서는 접속 불가). 다른 Docker 컨테이너에서는 `host.docker.internal:3307`로 접속합니다.
- **계정**: `.env`의 `MYSQL_ROOT_PASSWORD`(root), `MYSQL_USER`/`MYSQL_PASSWORD`(일반 계정)
- **초기 데이터베이스**: `.env`의 `MYSQL_DATABASE`(`gm_platform` — 실제 서비스 데이터), `MYSQL_DATABASE_LOG`(`gm_platform_log` — 로그 데이터) — 둘 다 컨테이너 최초 기동 시 자동 생성되고, `MYSQL_USER` 계정이 두 DB 모두에 대한 전체 권한을 부여받음
- **문자셋**: `utf8mb4` / `utf8mb4_0900_ai_ci` (이모지 등 4바이트 문자까지 저장 가능한 문자셋)
- **데이터 저장**: `mysql-data` named volume (컨테이너 재생성 후에도 유지)

### 데이터베이스가 왜 2개인가 / 3개 이상 필요하면

실 데이터가 쌓이는 `gm_platform`과, 요청/이벤트 로그처럼 성격이 다른 데이터가 쌓이는 `gm_platform_log`를 분리해서 관리하기 위해 DB를 2개로 나눴습니다. 같은 DB에 로그 테이블이 섞여 있으면 백업/정리 주기(로그는 주기적으로 비우거나 짧게 보관하는 경우가 많음)나 접근 권한을 다르게 가져가기 까다로워지기 때문입니다.

`MYSQL_DATABASE`는 mysql 이미지가 자체적으로 지원하는 변수라 DB 1개 + 유저 그랜트까지 자동 처리되지만, 그 이상은 이미지 자체 기능만으로는 안 됩니다. 그래서 두 번째 DB부터는 `init/01-create-second-db.sh`라는 **초기화 스크립트**를 추가해서, 컨테이너가 최초로 뜰 때 이 스크립트가 `.env`의 `MYSQL_DATABASE_LOG` 값으로 DB를 만들고 같은 `MYSQL_USER`에게 권한을 부여하도록 했습니다.

DB를 하나 더 늘리고 싶다면(예: `gm_platform_stats`) `init/` 폴더에 `02-create-third-db.sh`처럼 파일을 하나 더 추가하면 됩니다(숫자 접두사 순서대로 실행됨).

**중요**: 이 초기화 스크립트들은 **데이터 볼륨(`mysql-data`)이 완전히 비어있는 최초 기동에만** 실행됩니다. 이미 한 번 `docker compose up`을 실행해서 볼륨이 만들어진 상태라면, `init/`에 파일을 새로 추가하거나 `.env`의 `MYSQL_DATABASE_LOG`를 바꿔도 반영되지 않습니다 — 반영하려면 `docker compose down -v`로 볼륨을 지우고 `up -d`로 다시 초기화해야 합니다(기존 데이터도 함께 사라지니 주의).

### 문자셋을 왜 이렇게 지정했는가

`MYSQL_DATABASE`(`gm_platform`)는 mysql 이미지가 자동으로 `CREATE DATABASE`를 실행해주는데, 이때 문자셋을 따로 지정할 방법이 없어서 **서버 자체의 기본 문자셋**을 바꾸는 방식을 썼습니다. `docker-compose.yml`의 `command`에 아래처럼 지정되어 있고, 이 값이 서버 기본값이 되어 `gm_platform`도 자동으로 이 문자셋으로 생성됩니다.

```yaml
command: --character-set-server=utf8mb4 --collation-server=utf8mb4_0900_ai_ci
```

`gm_platform_log`는 우리가 직접 `CREATE DATABASE` 문을 쓰는 `init/01-create-second-db.sh`에서 만들어지므로, 그 안에 `CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`를 명시적으로 붙였습니다.

이 설정도 다른 `.env`/`init` 값들과 마찬가지로 **최초 기동에만** 적용됩니다. 볼륨을 새로 초기화하지 않으면 문자셋을 바꿔도 반영되지 않습니다.

## 사전 준비

- Docker / Docker Compose 설치
- `.env` 파일 (레포에 포함되어 있으며, 필요 시 비밀번호 등 값 변경)

```env
MYSQL_HOST=127.0.0.1
MYSQL_PORT=3307
MYSQL_ROOT_PASSWORD=changeme
MYSQL_DATABASE=gm_platform
MYSQL_DATABASE_LOG=gm_platform_log
MYSQL_USER=devuser
MYSQL_PASSWORD=changeme
```

`docker-compose.yml`에 비밀번호를 직접 하드코딩하지 않고 `.env`로 분리해두었으므로, 이 값만 바꾸면 됩니다. `.env`는 git에 커밋하지 않는 것을 권장합니다(`.gitignore`에 추가되어 있음).

## 단계별 실행 가이드

### 1. 폴더로 이동

```powershell
cd infra\mysql
```

### 2. 컨테이너 띄우기

```powershell
docker compose up -d
```

`-d`는 백그라운드(데몬) 실행입니다. 처음 실행하면 `mysql:8.4` 이미지를 자동으로 다운로드하고, `MYSQL_DATABASE`/`MYSQL_USER` 등을 자동으로 초기화합니다. 이 초기화 작업 때문에 Redis보다 최초 기동 시간이 좀 더 걸립니다.

### 3. 상태 확인

```powershell
docker compose ps
```

`STATUS`에 `Up ... (healthy)`가 뜨면 정상입니다. 처음에는 `(health: starting)`으로 잠시 대기 상태를 거칩니다.

### 4. 로그로 정상 기동 확인

```powershell
docker compose logs mysql
```

`ready for connections` 문구가 보이면 정상입니다.

### 5. 접속 테스트

```powershell
docker exec -it mysql-local mysql -u root -pchangeme -e "SHOW DATABASES;"
```

`gm_platform`와 `gm_platform_log`가 목록에 보이면 성공입니다.

## 대화형 콘솔 접속

```bash
docker exec -it mysql-local mysql -u devuser -pchangeme gm_platform
```

접속하면 `mysql>` 프롬프트로 바뀌며, 이후 SQL을 자유롭게 입력할 수 있습니다.

```sql
mysql> SHOW TABLES;
mysql> CREATE TABLE test (id INT PRIMARY KEY);
mysql> exit
```

`exit` 또는 `Ctrl+D`로 콘솔을 빠져나가도 컨테이너는 계속 백그라운드에서 실행된 상태로 유지됩니다.

## 자주 쓰는 명령어

```bash
# 실시간 로그 확인
docker compose logs -f mysql

# 중지 (컨테이너만 멈춤, 데이터는 volume에 남음)
docker compose stop

# 재시작
docker compose start

# mysql 콘솔 접속
docker exec -it mysql-local mysql -u root -pchangeme
```

## 완전히 끄기 / 삭제하기

### 1. 컨테이너 + 네트워크만 삭제 (볼륨/데이터는 유지)

```bash
docker compose down
```

### 2. 컨테이너 + 볼륨(데이터)까지 완전 삭제

```bash
docker compose down -v
```

`-v`(`--volumes`)를 붙이면 `mysql-data` named volume까지 함께 삭제되어 저장된 데이터가 전부 사라집니다.

### 3. 이미지까지 삭제 (디스크 완전 정리)

```bash
docker compose down -v --rmi all
```

## 애플리케이션 연결 정보

| 항목 | 값 |
|---|---|
| Host | `MYSQL_HOST` (기본 `127.0.0.1`) |
| Port | `MYSQL_PORT` (기본 `3307`, **3306 아님에 주의**) |
| Database | `MYSQL_DATABASE`(gm_platform) 또는 `MYSQL_DATABASE_LOG`(gm_platform_log) |
| User | `MYSQL_USER` |
| Password | `MYSQL_PASSWORD` |

각 프로젝트의 `.env`에는 아래처럼 추가하면 됩니다. 네이티브로 설치된 MySQL과 접속 정보가 섞이지 않도록 포트(`3307`)를 꼭 확인하세요.

```env
MYSQL_HOST=127.0.0.1
MYSQL_PORT=3307
MYSQL_DATABASE=gm_platform
MYSQL_USER=devuser
MYSQL_PASSWORD=changeme
```

## 주의사항

- `.env`의 비밀번호들은 개발용 예시 값입니다. 운영 환경에서는 반드시 더 강한 값으로 교체하세요.
- `.env` 파일은 git에 커밋하지 않는 것을 권장합니다(`.gitignore`에 추가되어 있음).
- 최초 기동 이후 `.env`의 계정/DB 값을 바꿔도 이미 만들어진 볼륨에는 반영되지 않습니다. 반영하려면 `docker compose down -v`로 볼륨을 지우고 다시 `up -d` 해야 합니다(기존 데이터도 함께 사라지니 주의).
