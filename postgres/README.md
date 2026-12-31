# PostgreSQL 로컬 개발 환경 (Docker)

Docker Compose로 구성한 로컬 개발용 PostgreSQL 서버입니다.

## 구성

- **이미지**: `postgres:18.7-bookworm` (버전 고정)
- **포트**: 호스트 `127.0.0.1:5432` ↔ 컨테이너 `5432`. **이 PC에서만** 접속 가능합니다(같은 네트워크의 다른 PC에서는 접속 불가). 다른 Docker 컨테이너에서는 `host.docker.internal:5432`로 접속합니다. 내 PC에 5432를 쓰는 프로그램이 있으면 `.env`의 `POSTGRES_PORT`를 `5433` 등으로 바꿉니다.
- **계정**: 두 가지로 나눴습니다.
  - 관리자: `.env`의 `POSTGRES_ADMIN_USER`/`POSTGRES_ADMIN_PASSWORD`. 슈퍼유저(모든 권한)라서 계정/DB 관리할 때만 씁니다.
  - 앱 계정: `.env`의 `POSTGRES_APP_USER`/`POSTGRES_APP_PASSWORD`. 슈퍼유저가 **아닌** 일반 계정입니다. 프로젝트(앱)에서는 이 계정을 씁니다.
- **초기 데이터베이스**: `.env`의 `POSTGRES_DATABASE`(`app` — 실제 서비스 데이터), `POSTGRES_DATABASE_LOG`(`app_log` — 로그 데이터). 둘 다 최초 기동 시 `init/01-create-app-dbs.sh`가 만들고, **앱 계정이 소유자(OWNER)**입니다. 그래서 앱 계정은 두 DB 안에서 테이블 생성/삭제를 자유롭게 할 수 있습니다.
- **인코딩**: `UTF8` (한글, 이모지 저장 가능)
- **데이터 저장**: `postgres-data` named volume (컨테이너 재생성 후에도 유지)

### 데이터 폴더를 왜 `/var/lib/postgresql`에 마운트하는가

PostgreSQL 18 이미지부터 데이터 폴더가 `/var/lib/postgresql/data`에서 `/var/lib/postgresql/18/docker`로 바뀌었습니다(가운데 `18`이 메이저 버전). 인터넷의 예전 예제처럼 `/var/lib/postgresql/data`에 볼륨을 마운트하면, 실제 데이터는 볼륨 바깥에 쌓여서 **컨테이너를 다시 만들 때 데이터가 사라집니다.** 그래서 한 단계 위인 `/var/lib/postgresql` 전체를 마운트합니다.

### 최초 기동에만 적용되는 것들

`init/` 폴더의 스크립트와 `.env`의 계정/DB 값(이름, 비밀번호)은 **데이터 볼륨(`postgres-data`)이 완전히 비어있는 최초 기동에만** 적용됩니다. 이미 한 번 `docker compose up`을 실행해서 볼륨이 만들어진 상태라면, `.env`의 비밀번호나 DB 이름을 바꾸거나 `init/`에 파일을 추가해도 반영되지 않습니다.

- 데이터를 지워도 되면: `docker compose down -v`로 볼륨을 지우고 `up -d`로 다시 초기화합니다(기존 데이터도 함께 사라지니 주의).
- 데이터를 지키면서 비밀번호만 바꾸려면: 관리자로 접속해서 직접 바꾸고, `.env`도 같은 값으로 맞춰 둡니다.

```sql
ALTER ROLE app PASSWORD '새 비밀번호';
```

## 사전 준비

- Docker / Docker Compose 설치
- `.env` 파일 만들기. `.env`는 git에 커밋하지 않으므로(`.gitignore` 처리), 템플릿을 복사해서 만듭니다.

```powershell
cd infra\postgres
copy .env.sample .env
```

복사한 뒤 `.env`의 `changeme`를 각자 정한 비밀번호로 바꿉니다. 비밀번호를 정하기 귀찮으면 PowerShell에서 아래 명령으로 무작위 값을 만들 수 있습니다(실행할 때마다 다른 값이 나옴).

```powershell
-join ((1..32) | ForEach-Object { '{0:x}' -f (Get-Random -Maximum 16) })
```

## 단계별 실행 가이드

### 1. 폴더로 이동

```powershell
cd infra\postgres
```

### 2. 컨테이너 띄우기

```powershell
docker compose up -d
```

`-d`는 백그라운드(데몬) 실행입니다. 처음 실행하면 `postgres:18.7-bookworm` 이미지를 자동으로 다운로드하고, 관리자 계정 → 앱 계정 → DB 2개 순서로 초기화합니다.

### 3. 상태 확인

```powershell
docker compose ps
```

`STATUS`에 `Up ... (healthy)`가 뜨면 정상입니다. 처음에는 `(health: starting)`으로 잠시 대기 상태를 거칩니다.

healthy 확인은 `pg_isready -h 127.0.0.1`로 **TCP 접속**이 되는지 봅니다. 최초 초기화 중에는 init 스크립트를 돌리려고 임시 서버가 잠깐 뜨는데, 이 임시 서버는 TCP를 열지 않습니다. 그래서 초기화가 다 끝나고 진짜 서버가 뜬 뒤에만 healthy가 됩니다.

### 4. 로그로 정상 기동 확인

```powershell
docker compose logs postgres
```

`[init] 앱 계정(app)과 DB(app, app_log) 생성 완료`와 `database system is ready to accept connections` 문구가 보이면 정상입니다(최초 기동 때만 `[init]` 줄이 나옵니다).

## psql 접속 (대화형 콘솔)

`psql`은 PostgreSQL에 들어 있는 명령줄 접속 도구입니다. 내 PC에 따로 설치하지 않아도 컨테이너 안의 `psql`을 쓰면 됩니다.

```powershell
# 앱 계정으로 메인 DB 접속
docker exec -it postgres-local psql -h 127.0.0.1 -U app -d app

# 관리자로 접속
docker exec -it postgres-local psql -h 127.0.0.1 -U postgres -d postgres
```

- `-h 127.0.0.1`: TCP로 접속합니다. 이 명령은 **컨테이너 안에서** 실행되므로, 여기서 `127.0.0.1`은 컨테이너 자기 자신입니다.
- `-U`: 접속할 계정, `-d`: 접속할 DB입니다.
- **비밀번호를 묻지 않습니다.** postgres 공식 이미지는 컨테이너 안에서 소켓이나 `127.0.0.1`로 접속하면 비밀번호를 확인하지 않도록(`trust`) 설정되어 있습니다. 그래서 위 명령이 성공해도 **비밀번호가 맞다는 확인은 되지 않습니다.**

### 컨테이너 밖에서 접속할 때는 비밀번호가 필요합니다

내 PC의 프로젝트(`127.0.0.1:5432`)나 다른 Docker 컨테이너(`host.docker.internal:5432`)에서 접속하면, 서버 입장에서는 컨테이너 바깥 주소에서 온 접속입니다. 이때는 비밀번호를 확인합니다(`scram-sha-256`). 틀리면 `password authentication failed`로 거절됩니다.

이 설정은 컨테이너 안의 `pg_hba.conf`(접속 허용 규칙 파일)에 들어 있습니다. 직접 보려면 아래 명령을 씁니다.

```powershell
docker exec postgres-local sh -c 'cat "$PGDATA/pg_hba.conf"'
```

앱 계정 비밀번호가 맞는지 확인하려면, 같은 이미지로 임시 컨테이너를 띄워 **밖에서** 접속해 봅니다. 비밀번호를 물어보면 `.env`의 `POSTGRES_APP_PASSWORD`를 입력합니다. `--rm`이라 끝나면 임시 컨테이너는 자동으로 지워집니다.

```powershell
docker run --rm -it postgres:18.7-bookworm psql -h host.docker.internal -p 5432 -U app -d app
```
- `-it`: 키보드 입력을 받는 대화형 모드입니다. Claude Code의 `!` 입력이나 VS Code Task처럼 터미널이 아닌 곳에서는 동작하지 않으니, PowerShell 또는 Windows Terminal 창에서 실행하세요.

접속하면 `app=>` 프롬프트로 바뀌며, 이후 SQL을 자유롭게 입력할 수 있습니다. `\q` 또는 `Ctrl+D`로 빠져나가도 컨테이너는 계속 실행된 상태로 유지됩니다.

```sql
app=> CREATE TABLE test (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name text);
app=> INSERT INTO test (name) VALUES ('hello');
app=> SELECT * FROM test;
app=> DROP TABLE test;
app=> \q
```

## MySQL을 쓰던 사람이 헷갈리는 것

### DB와 스키마는 다른 것

- MySQL에서는 `DATABASE`와 `SCHEMA`가 같은 말입니다.
- PostgreSQL에서는 **DB 안에 스키마가 있고, 스키마 안에 테이블이 있습니다**(DB → 스키마 → 테이블). 따로 만들지 않으면 테이블은 `public` 스키마에 들어갑니다.
- 한 번 접속하면 **그 DB 안에서만** 작업합니다. MySQL처럼 `USE 다른DB;`나 `다른DB.테이블`로 넘나들 수 없습니다. `app`과 `app_log`를 오가려면 다시 접속합니다(psql에서는 `\c app_log`).

### 자주 쓰는 psql 명령 (`\`로 시작, 끝에 `;` 없음)

| psql | MySQL에서 비슷한 것 | 하는 일 |
|---|---|---|
| `\l` | `SHOW DATABASES;` | DB 목록 |
| `\c 이름` | `USE 이름;` | 다른 DB로 다시 접속 |
| `\dt` | `SHOW TABLES;` | 테이블 목록 |
| `\d 테이블` | `DESCRIBE 테이블;` | 테이블 구조(컬럼, 인덱스) |
| `\du` | `SELECT user FROM mysql.user;` | 계정 목록 |
| `\q` | `exit` | 종료 |

### AUTO_INCREMENT 대신 IDENTITY

```sql
-- MySQL
CREATE TABLE users (id BIGINT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(100));

-- PostgreSQL
CREATE TABLE users (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name varchar(100));
```

예전 예제에서 보이는 `SERIAL`도 비슷하게 동작하지만, 지금은 표준 문법인 `IDENTITY`를 권장합니다. 방금 넣은 행의 id가 필요하면 `INSERT ... RETURNING id;`를 씁니다(MySQL의 `LAST_INSERT_ID()` 대신).

### 대소문자와 따옴표

- 따옴표 없는 이름은 **소문자로 바뀝니다.** `CREATE TABLE UserInfo`는 실제로 `userinfo`가 됩니다.
- 큰따옴표 `"..."`로 감싼 이름은 대소문자를 그대로 지킵니다. 대신 그 뒤로 쓸 때마다 `"UserInfo"`처럼 큰따옴표를 붙여야 해서 불편합니다. 그래서 테이블/컬럼 이름은 **소문자와 밑줄(`user_info`)**로 쓰는 것이 편합니다.
- MySQL의 백틱(`` `이름` ``)은 PostgreSQL에서 쓰지 않습니다. 이름은 큰따옴표, **문자열 값은 작은따옴표** `'값'`입니다. `WHERE name = "kim"`은 "kim이라는 컬럼"으로 해석돼 오류가 납니다.
- 문자열 비교는 대소문자를 구분합니다(`'Kim' = 'kim'`은 거짓). 구분 없이 찾으려면 `ILIKE`나 `lower()`를 씁니다.

## 자주 쓰는 명령어

```powershell
# 실시간 로그 확인
docker compose logs -f postgres

# 중지 (컨테이너만 멈춤, 데이터는 volume에 남음)
docker compose stop

# 재시작
docker compose start

# psql 접속 (앱 계정)
docker exec -it postgres-local psql -h 127.0.0.1 -U app -d app
```

## 완전히 끄기 / 삭제하기

### 1. 컨테이너 + 네트워크만 삭제 (볼륨/데이터는 유지)

```powershell
docker compose down
```

다시 `docker compose up -d` 하면 데이터가 그대로 남아 있습니다.

### 2. 컨테이너 + 볼륨(데이터)까지 완전 삭제

```powershell
docker compose down -v
```

`-v`(`--volumes`)를 붙이면 `postgres-data` named volume까지 함께 삭제되어 저장된 데이터가 전부 사라집니다. 다음 `up -d`는 최초 기동으로 처리되어 `.env` 값과 `init/` 스크립트가 다시 적용됩니다.

### 3. 이미지까지 삭제 (디스크 완전 정리)

```powershell
docker compose down -v --rmi all
```

## 버전 올리기

- **마이너 버전**(예: `18.7` → `18.8`): `docker-compose.yml`의 `image:` 숫자만 바꾸고 `docker compose up -d` 하면 됩니다. 데이터 형식이 같아서 그대로 이어집니다.
- **메이저 버전**(예: `18` → `19`): 숫자만 바꾸면 **안 됩니다.** 메이저 버전마다 데이터 파일 형식이 달라서 새 버전이 기존 데이터를 읽지 못합니다. 데이터를 옮기는 작업이 필요합니다.
  - 가장 단순한 방법: 기존 버전에서 `pg_dumpall`로 전체를 SQL 파일로 내보내고 → 새 버전을 빈 볼륨으로 띄운 뒤 → 그 SQL을 넣습니다.
  - 데이터가 크면 `pg_upgrade`를 쓰는 방법도 있습니다. 볼륨을 `/var/lib/postgresql`에 마운트해 두었기 때문에 `18/`과 `19/` 폴더를 같은 볼륨 안에 나란히 둘 수 있습니다.
  - 어느 방법이든 시작 전에 백업부터 해 두세요.

## 애플리케이션 연결 정보

| 항목 | 값 |
|---|---|
| Host | `POSTGRES_HOST` (기본 `127.0.0.1`) |
| Port | `POSTGRES_PORT` (기본 `5432`) |
| Database | `POSTGRES_DATABASE`(app) 또는 `POSTGRES_DATABASE_LOG`(app_log) |
| User | `POSTGRES_APP_USER` (관리자 계정은 앱에서 쓰지 않기) |
| Password | `POSTGRES_APP_PASSWORD` |

각 프로젝트의 `.env`에는 아래처럼 추가하면 됩니다.

```env
DATABASE_URL=postgresql://app:비밀번호@127.0.0.1:5432/app
```

비밀번호에 `@`, `:`, `/`, `#` 같은 문자가 있으면 URL 형식에서는 퍼센트 인코딩(예: `@` → `%40`)해야 합니다.

## 주의사항

- `.env`의 비밀번호는 개발용 값입니다. 운영 환경에서는 반드시 더 강한 값으로 교체하세요.
- `.env` 파일은 git에 커밋하지 않습니다(`.gitignore`에 추가되어 있음).
- `init/` 안의 `.sh` 파일은 LF 줄바꿈이어야 합니다. CRLF면 컨테이너 안에서 실행되지 않습니다. 레포 루트의 `.gitattributes`가 `*.sh`를 LF로 고정합니다.
- 최초 기동 이후 `.env`의 계정/DB 값을 바꿔도 이미 만들어진 볼륨에는 반영되지 않습니다(위 "최초 기동에만 적용되는 것들" 참고).
