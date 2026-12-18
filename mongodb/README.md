# MongoDB 로컬 개발 환경

Docker Compose로 구성한 로컬 개발용 MongoDB 서버입니다.

## MongoDB가 뭔가요

MongoDB는 **문서(document) 지향 NoSQL 데이터베이스**입니다. 테이블/행 대신 JSON과 비슷한 형태(BSON)의 "문서"를 "컬렉션" 단위로 저장하며, 스키마를 미리 엄격하게 정의하지 않아도 됩니다.

- MySQL이 정형화된 관계형 데이터를 담당한다면, MongoDB는 구조가 자주 바뀌거나 중첩된(nested) 데이터를 유연하게 담당하는 역할입니다.
- 컬렉션(collection) 단위로 문서를 저장합니다. RDB의 테이블과 비슷한 개념이고, 문서 하나가 RDB의 행(row) 하나와 비슷합니다.

## 구성

- **이미지**: `mongo:7.0`
- **포트**: 호스트 `127.0.0.1:27017` ↔ 컨테이너 `27017`. **이 PC에서만** 접속 가능합니다(같은 네트워크의 다른 PC에서는 접속 불가). 다른 Docker 컨테이너에서는 `host.docker.internal:27017`로 접속합니다.
- **인증**: `.env`의 `MONGO_ROOT_USERNAME` / `MONGO_ROOT_PASSWORD`로 관리자 계정 인증 강제
- **앱 계정**: `init/01-create-app-user.js`가 최초 기동 시 `MONGO_APP_DATABASE`(메인)와 `MONGO_APP_DATABASE_LOG`(로그) 두 데이터베이스에 **각각 독립적으로** non-root 계정을 생성한다(메인은 `MONGO_APP_USERNAME`/`MONGO_APP_PASSWORD`, 로그는 `MONGO_APP_USERNAME_LOG`/`MONGO_APP_PASSWORD_LOG` — 아이디/비밀번호가 서로 달라도 되고, 같게 두고 싶으면 두 값을 같게 채우면 된다). MongoDB 계정은 MySQL과 달리 특정 DB에 종속되어 만들어지므로(그 DB가 곧 `authSource`), 한 계정이 두 DB에 role만 걸치는 방식 대신 DB마다 계정을 따로 둬서 한쪽 DB(계정 포함)를 지우거나 재생성해도, 혹은 한쪽 계정 정보가 유출돼도 다른 쪽 접근에 영향이 없도록 했다.
- **LibreChat 계정**: `init/02-create-librechat-user.js`가 같은 방식으로 `MONGO_LIBRECHAT_DATABASE`(기본 `librechat`) DB에 LibreChat 전용 계정을 만든다. 자세한 내용은 아래 "LibreChat 전용 계정" 참고.
- **E2E 테스트 계정**: `init/03-create-app-e2e-user.js`가 같은 방식으로 `MONGO_APP_E2E_DATABASE`(메인)와 `MONGO_APP_E2E_DATABASE_LOG`(로그) DB에 테스트 전용 계정을 만든다. 자세한 내용은 아래 "E2E 테스트 전용 계정" 참고.
- **Replica Set**: single-node replica set(`rs0`)으로 초기화되어 있다. 노드가 1개뿐이어도 트랜잭션(multi-document transaction), change streams(컬렉션 변경 실시간 구독) 같은 기능을 쓰려면 replica set이어야 한다. `mongodb-init-replset` 컨테이너가 `mongodb`가 healthy해진 뒤 `rs.initiate()`를 1회 실행하고 종료된다(`docker compose ps`에 `Exited (0)`으로 보여도 정상).
- **keyFile**: auth(계정 인증)와 replica set을 같이 켜면 MongoDB가 멤버 간 내부 인증용 키파일을 요구한다(멤버가 1개뿐이어도 마찬가지). `mongodb-keyfile-init` 컨테이너가 `mongodb`보다 먼저 떠서 랜덤 키를 생성하고 `mongodb` 유저 소유·600 이하 권한으로 맞춘 뒤 종료된다(`Exited (0)` 정상). 이 컨테이너가 도는 이유는 Windows에서 바인드 마운트로는 Linux 파일 권한/소유권을 맞출 수 없기 때문 — 그래서 named volume(`mongodb-keyfile`) 안에서 만든다.
- **데이터 저장**: `mongodb-data` named volume (컨테이너 재생성 후에도 유지)

## 폴더 구조에 대해

이 레포(`infra`)는 여러 프로젝트가 공유하는 인프라 구성 요소를 모아두는 루트 폴더이고, `mongodb`는 그 아래의 하위 폴더입니다. `redis/`, `mysql/`, `qdrant/`와 동일하게 `docker-compose.yml`과 `.env`를 함께 관리하여, 각 프로젝트는 MongoDB를 새로 띄울 필요 없이 `127.0.0.1:27017`로 접속만 하면 됩니다.

## 사전 준비

- Docker / Docker Compose 설치 ([`setup/README.md`](../setup/README.md) 참고)
- `.env` 파일 (레포에 포함되어 있으며, 필요 시 계정/비밀번호 값을 변경)

```env
MONGO_HOST=127.0.0.1
MONGO_PORT=27017
MONGO_ROOT_USERNAME=admin
MONGO_ROOT_PASSWORD=changeme
MONGO_APP_DATABASE=app
MONGO_APP_DATABASE_LOG=app_log
MONGO_APP_USERNAME=app
MONGO_APP_PASSWORD=changeme
MONGO_APP_USERNAME_LOG=app_log
MONGO_APP_PASSWORD_LOG=changeme2
MONGO_APP_E2E_DATABASE=app_e2e
MONGO_APP_E2E_DATABASE_LOG=app_e2e_log
MONGO_APP_E2E_USERNAME=app_e2e
MONGO_APP_E2E_PASSWORD=changeme
MONGO_APP_E2E_USERNAME_LOG=app_e2e_log
MONGO_APP_E2E_PASSWORD_LOG=changeme2
MONGO_LIBRECHAT_DATABASE=librechat
MONGO_LIBRECHAT_USERNAME=librechat
MONGO_LIBRECHAT_PASSWORD=changeme3
```

`docker-compose.yml`에 계정 정보를 직접 하드코딩하지 않고 `.env`로 분리해두었으므로, 이 값만 바꾸면 됩니다. `.env`는 git에 커밋하지 않는 것을 권장합니다(`.gitignore`에 추가). 실제 값 없이 구조만 보고 싶다면 `.env.sample`을 참고하세요.

## 단계별 실행 가이드

### 1. 폴더로 이동

```powershell
cd infra\mongodb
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

`-d`는 백그라운드(데몬) 실행입니다. 처음 실행하면 `mongo:7.0` 이미지를 자동으로 다운로드합니다.

### 4. 상태 확인

```powershell
docker compose ps
```

`mongodb`의 `STATUS`에 `(healthy)`가 표시되면 정상입니다(최초 기동 후 healthcheck가 몇 차례 돌 때까지 잠깐 `starting`으로 보일 수 있습니다).

`mongodb-keyfile-init`과 `mongodb-init-replset`은 각각 keyFile 생성 / replica set 초기화만 1회 실행하고 종료되는 컨테이너라, `STATUS`가 `Exited (0)`으로 보이는 게 정상입니다(계속 떠있는 컨테이너가 아님). 로그로 초기화 결과를 확인할 수 있습니다.

```powershell
docker compose logs mongodb-init-replset
```

`[rs-init] rs0 초기화 완료 ...` 메시지가 보이면 성공입니다.

### 5. 접속 테스트 (동작 확인)

컨테이너 안에 내장된 `mongosh`(MongoDB 셸)로 접속해봅니다.

```powershell
docker compose exec mongodb mongosh -u admin -p changeme --eval "db.adminCommand('ping')"
```

`{ ok: 1 }` 같은 응답이 오면 성공입니다. (`-u`/`-p`는 `.env`의 `MONGO_ROOT_USERNAME`/`MONGO_ROOT_PASSWORD` 값으로 바꿔서 입력하세요.)

replica set이 제대로 초기화됐는지는 `rs.status()`로 확인합니다.

```powershell
docker compose exec mongodb mongosh -u admin -p changeme --eval "rs.status()"
```

`ok: 1`과 함께 `members` 배열에 노드 1개(`stateStr: 'PRIMARY'`)가 보이면 정상입니다. 아직 초기화 전이거나 `mongodb-init-replset`이 실패했다면 `NotYetInitialized` 에러가 납니다 — 이 경우 `docker compose logs mongodb-init-replset`으로 원인을 확인하세요.

<details>
<summary>옵션 설명</summary>

-   ```
    docker compose exec mongodb   실행 중인 mongodb 서비스 컨테이너 안에서 명령을 실행

    mongosh                       MongoDB 공식 셸(mongo 이미지에 내장되어 있어 별도 설치 불필요)

    -u / -p                       인증 계정/비밀번호. 관리자 계정은 기본적으로 admin 데이터베이스에
                                   속하므로 별도 --authenticationDatabase 지정 없이도 인증됨

    --eval "..."                  셸에 접속하지 않고 한 줄짜리 명령만 실행하고 종료
    ```

</details>

참고: `init/01-create-app-user.js`가 최초 기동 시 만들어둔 앱 전용 계정으로도 접속을 확인해볼 수 있습니다(아래는 `.env.sample` 기준 예시 값이며, 실제로는 각자의 `.env` 값으로 바꿔서 입력하세요).

```powershell
# root(admin) 계정 — authenticationDatabase 생략 시 기본값이 admin이라 admin 계정은 안 써도 됨
docker compose exec mongodb mongosh -u admin -p changeme --eval "db.adminCommand('ping')"

# root(admin) 계정으로 메인/로그 DB 조회 (root 역할은 모든 DB에 접근 가능)
docker compose exec mongodb mongosh app -u admin -p changeme --authenticationDatabase admin --eval "db.runCommand({ ping: 1 })"
docker compose exec mongodb mongosh app_log -u admin -p changeme --authenticationDatabase admin --eval "db.runCommand({ ping: 1 })"

# 앱 전용 계정 — 각 DB에 독립적으로 만들어져 있으므로 대상 DB와 authenticationDatabase가 같아야 함
# (메인/로그는 서로 다른 계정이므로 아이디/비밀번호도 다를 수 있음)
docker compose exec mongodb mongosh app -u app -p changeme --authenticationDatabase app --eval "db.adminCommand('ping')"
docker compose exec mongodb mongosh app_log -u app_log -p changeme2 --authenticationDatabase app_log --eval "db.adminCommand('ping')"
```

명령 형식은 `mongosh <A> -u <계정> -p <비밀번호> --authenticationDatabase <B> --eval "..."`이며, `A`와 `B`는 역할이 다릅니다.

| 자리 | 의미 |
|---|---|
| `A` (mongosh 바로 뒤 위치 인자) | 접속 후 **작업 대상으로 삼을 DB**. 셸의 `db` 변수가 이 DB를 가리키게 됨. 인증과는 무관하고, 그냥 "지금 뭘 조회/조작할지"만 정하는 값. 생략하면 기본값은 `test`. |
| `B` (`--authenticationDatabase`) | 로그인 시 `-u`/`-p` 계정의 자격증명을 대조할 DB(=authSource). 그 계정이 실제로 생성된 DB를 넣어야 인증이 성공함. 생략하면 기본값은 `admin`. |

- `admin`(root) 계정은 `admin` DB에만 존재하지만 root 역할 덕분에 모든 DB에 접근 가능 — 그래서 `B`는 항상 `admin` 고정, `A`만 원하는 DB로 바꾸면 됩니다.
- 앱 전용 계정은 메인/로그 DB 각각에 독립적으로 존재하므로, 그 DB에 접속하려면 `A`와 `B`를 같은 값으로 맞춰야 합니다.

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

### `docker compose logs mongodb`

<details>
<summary>옵션 설명</summary>

-   ```
    logs        지정한 서비스의 표준출력/에러 로그를 출력

    mongodb     docker-compose.yml의 서비스 이름(services.mongodb).
                생략하면 모든 서비스의 로그를 함께 출력

    -f          --follow. 로그를 실시간으로 계속 스트리밍 (Ctrl+C로 종료)
    ```

</details>

## 자주 쓰는 명령어

```bash
# 실시간 로그 확인
docker compose logs -f mongodb

# 중지 (컨테이너만 멈춤, 데이터는 volume에 남음)
docker compose stop

# 재시작
docker compose start

# mongosh 셸 접속 (대화형)
docker compose exec mongodb mongosh -u admin -p changeme
```

## 컬렉션 만들어보기 (실습)

MongoDB는 컨테이너를 띄우는 것만으로는 아무 데이터도 없습니다. `mongosh` 대화형 셸로 접속해서 컬렉션을 만들고 문서를 넣어봅니다.

```bash
docker compose exec mongodb mongosh -u admin -p changeme
```

셸 안에서:

```js
// 1. test 데이터베이스로 전환 (없으면 문서를 처음 넣는 순간 자동 생성됨)
use test

// 2. users 컬렉션에 문서 추가 (컬렉션도 마찬가지로 자동 생성됨)
db.users.insertOne({ name: "Seoul User", age: 30 })

// 3. 조회
db.users.find()
```

<details>
<summary>명령어 설명</summary>

-   ```
    use test           작업 대상 데이터베이스 전환. RDB의 USE와 비슷하지만,
                       실제로는 문서가 하나라도 들어가기 전까지 DB가 물리적으로 생성되지 않음

    insertOne({...})   문서 하나를 컬렉션에 삽입. 스키마를 미리 정의하지 않아도 되며,
                       문서마다 다른 필드 구성을 가질 수 있음

    find()             컬렉션의 문서를 조회. 인자로 { age: 30 } 같은 필터를 줄 수 있음
    ```

</details>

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
    -v    --volumes. docker-compose.yml에 정의된 named volume(mongodb-data)까지 함께 삭제.
          저장된 데이터베이스/컬렉션이 전부 사라짐
    ```

</details>

### 3. 이미지까지 삭제 (디스크 완전 정리)

```bash
docker compose down -v --rmi all
```

## LibreChat 전용 계정

LibreChat(`librechat/` 폴더)은 사용자/대화 기록을 MongoDB에 저장합니다. MongoDB를 하나 더 띄우지 않고 이 MongoDB를 같이 쓰되, **LibreChat 전용 DB(`librechat`)와 그 DB에만 권한이 있는 계정**을 따로 둡니다. 이렇게 하면 LibreChat이 다른 프로젝트의 DB를 건드릴 수 없고, 나중에 LibreChat을 지울 때 `librechat` DB만 지우면 됩니다.

### 처음 띄우는 경우 (볼륨이 비어있을 때)

`init/02-create-librechat-user.js`가 `.env`의 `MONGO_LIBRECHAT_*` 값을 읽어 자동으로 생성합니다. 따로 할 일이 없습니다.

### 이미 띄워 쓰고 있는 경우 (볼륨에 데이터가 있을 때)

`init/` 스크립트는 **볼륨이 비어있는 최초 기동 때만** 실행되므로, 기존 데이터를 유지한 채 계정을 추가하려면 관리자(root) 계정으로 직접 한 번 만들어야 합니다. `.env`에 `MONGO_LIBRECHAT_*` 값을 먼저 넣은 뒤, 같은 값으로 아래를 실행합니다(PowerShell).

```powershell
docker exec mongodb-local mongosh --quiet -u admin -p <ROOT_비밀번호> --authenticationDatabase admin --eval "db.getSiblingDB('librechat').createUser({user:'librechat', pwd:'<LIBRECHAT_비밀번호>', roles:[{role:'readWrite', db:'librechat'}]})"
```

`{ ok: 1 }`이 나오면 성공입니다. 이미 있는 계정이면 `User "librechat@librechat" already exists` 에러가 나는데, 이미 만들어져 있다는 뜻이므로 무시하면 됩니다.

<details>
<summary>명령어 설명</summary>

-   ```
    docker exec mongodb-local        실행 중인 mongodb-local 컨테이너 안에서 명령 실행
    mongosh --quiet                  MongoDB 셸 실행 (--quiet: 접속 안내 문구 생략)
    -u admin -p ...                  관리자 계정으로 로그인 (계정을 만들 권한은 관리자에게만 있음)
    --authenticationDatabase admin   관리자 계정은 admin DB에 만들어져 있으므로 admin에서 인증
    --eval "..."                     셸을 열지 않고 따옴표 안의 명령만 실행하고 종료

    db.getSiblingDB('librechat')     librechat DB로 전환 (DB는 없어도 됨 — 첫 데이터가 들어올 때 자동 생성)
    .createUser({...})               그 DB에 계정을 만든다. 계정이 librechat DB에 속하므로
                                     접속할 때 authSource도 librechat이 된다
    roles: [{role:'readWrite', db:'librechat'}]
                                     librechat DB에서만 읽기/쓰기 가능. 다른 DB는 접근 불가
    ```

</details>

### 확인

```powershell
# librechat 계정으로 자기 DB 접속 (ping 성공해야 함)
docker exec mongodb-local mongosh librechat --quiet -u librechat -p <LIBRECHAT_비밀번호> --authenticationDatabase librechat --eval "db.runCommand({ ping: 1 })"

# 다른 DB는 거부되어야 정상 (not authorized 에러가 나면 권한 분리가 잘 된 것)
docker exec mongodb-local mongosh enhance_or_bust --quiet -u librechat -p <LIBRECHAT_비밀번호> --authenticationDatabase librechat --eval "db.x.findOne()"
```

### LibreChat에서 접속할 때 주의 (`directConnection=true`)

LibreChat은 컨테이너 안에서 돌기 때문에 `127.0.0.1`이 아니라 `host.docker.internal`로 접속합니다. 그런데 이 MongoDB의 replica set 멤버 주소는 `127.0.0.1:27017`로 등록되어 있어서, 드라이버가 replica set 정보를 보고 `127.0.0.1:27017`로 다시 접속하려 하면 **LibreChat 컨테이너 자기 자신**을 가리키게 되어 연결이 실패합니다. `directConnection=true`를 붙이면 replica set 주소를 따라가지 않고 지정한 주소에만 직접 붙으므로 이 문제가 없습니다.

```
mongodb://librechat:<LIBRECHAT_비밀번호>@host.docker.internal:27017/librechat?authSource=librechat&directConnection=true
```

## E2E 테스트 전용 계정

E2E 테스트(앱을 처음부터 끝까지 실제처럼 돌려보는 자동 테스트)는 데이터를 마음대로 넣고 지웁니다. 개발용 DB에서 돌리면 쓰던 데이터가 사라질 수 있으므로, **테스트 전용 DB(메인/로그)와 그 DB에만 권한이 있는 계정**을 따로 둡니다.

`.env`의 `MONGO_APP_E2E_*` 값으로 만들어지며, DB 이름은 개발용(`MONGO_APP_DATABASE`, `MONGO_APP_DATABASE_LOG`)과 **반드시 다르게** 지정하세요.

### 처음 띄우는 경우 (볼륨이 비어있을 때)

`init/03-create-app-e2e-user.js`가 자동으로 생성합니다. 따로 할 일이 없습니다.

### 이미 띄워 쓰고 있는 경우 (볼륨에 데이터가 있을 때)

`init/` 스크립트가 자동 실행되지 않으므로 직접 한 번 실행합니다. `.env`에 `MONGO_APP_E2E_*` 값을 먼저 넣은 뒤 아래를 실행하세요(PowerShell). 기존 데이터는 그대로 유지됩니다.

```powershell
# 1. 컨테이너를 다시 만들어 .env의 새 값을 컨테이너에 전달 (--wait: healthy가 될 때까지 기다림)
docker compose up -d --wait mongodb

# 2. 계정 생성 스크립트를 관리자 계정으로 1회 실행
docker compose exec mongodb sh -c 'mongosh --quiet -u $MONGO_INITDB_ROOT_USERNAME -p $MONGO_INITDB_ROOT_PASSWORD --authenticationDatabase admin /docker-entrypoint-initdb.d/03-create-app-e2e-user.js'
```

`[init] ... 계정 생성 완료`가 나오면 성공입니다. `already exists` 에러는 이미 만들어져 있다는 뜻입니다.

<details>
<summary>명령어 설명</summary>

-   ```
    sh -c '...'                      컨테이너 안의 셸에서 따옴표 안의 명령을 실행.
                                     작은따옴표로 감싸야 $MONGO_... 를 PowerShell이 아니라
                                     컨테이너가 해석해서, 비밀번호를 직접 입력하지 않아도 됨
    /docker-entrypoint-initdb.d/...  init/ 폴더가 컨테이너 안에 연결된 위치
    ```

</details>

연결 문자열은 아래 "애플리케이션 연결 정보"와 같은 형식이며, `MONGO_APP_*` 대신 `MONGO_APP_E2E_*` 값을 넣으면 됩니다.

참고: `readWrite` 권한으로는 컬렉션 삭제(`drop()`)와 문서 삭제(`deleteMany()`)는 되지만, DB 통째 삭제(`dropDatabase()`)는 거부됩니다. 테스트 정리는 컬렉션 단위로 하세요.

## 애플리케이션 연결 정보

앱은 root가 아니라 아래 앱 전용 계정으로 접속하는 것을 권장합니다(mysql의 `MYSQL_USER`와 동일한 취지 — root는 관리용으로만 남겨둠).

| 항목 | 값 |
|---|---|
| Host | `MONGO_HOST` (기본 `127.0.0.1`) |
| Port | `MONGO_PORT` (기본 `27017`) |
| Database (메인) | `MONGO_APP_DATABASE` |
| Database (로그) | `MONGO_APP_DATABASE_LOG` |
| Username (메인) | `MONGO_APP_USERNAME` |
| Password (메인) | `MONGO_APP_PASSWORD` |
| Username (로그) | `MONGO_APP_USERNAME_LOG` |
| Password (로그) | `MONGO_APP_PASSWORD_LOG` |
| 연결 문자열 (메인) | `mongodb://<username>:<password>@127.0.0.1:27017/<database>?authSource=<database>&replicaSet=rs0` |
| 연결 문자열 (로그) | `mongodb://<username_log>:<password_log>@127.0.0.1:27017/<database_log>?authSource=<database_log>&replicaSet=rs0` |

두 DB 모두 계정이 각자에게 독립적으로 만들어져 있으므로, `authSource`는 항상 **지금 접속하려는 그 DB 자신**을 가리키면 됩니다(메인/로그를 서로 참조하지 않음). 메인/로그 계정은 아이디·비밀번호가 서로 달라도 되고(권장), 같게 쓰고 싶으면 `.env`에서 두 값을 같게 채우면 됩니다. `replicaSet=rs0`는 서버가 single-node replica set으로 떠 있기 때문에 필요합니다(트랜잭션/change streams를 쓰려면 필수, 단순 CRUD만 쓴다면 생략해도 동작은 합니다).

각 프로젝트의 `.env`에는 아래처럼 추가하면 됩니다.

```env
MONGO_HOST=127.0.0.1
MONGO_PORT=27017
MONGO_APP_DATABASE=app
MONGO_APP_DATABASE_LOG=app_log
MONGO_APP_USERNAME=app
MONGO_APP_PASSWORD=changeme
MONGO_APP_USERNAME_LOG=app_log
MONGO_APP_PASSWORD_LOG=changeme2
```

### Node.js(mongodb) 연동 예시

```bash
npm install mongodb
```

```js
const { MongoClient } = require('mongodb');

const { MONGO_APP_DATABASE, MONGO_APP_USERNAME, MONGO_APP_PASSWORD } = process.env;
const uri = `mongodb://${MONGO_APP_USERNAME}:${MONGO_APP_PASSWORD}@127.0.0.1:27017/${MONGO_APP_DATABASE}?authSource=${MONGO_APP_DATABASE}&replicaSet=rs0`;
const client = new MongoClient(uri);

// 로그 DB는 계정이 다르므로 별도 커넥션이 필요하면 MONGO_APP_USERNAME_LOG/MONGO_APP_PASSWORD_LOG로 동일하게 구성

module.exports = client;
```

### Python(pymongo) 연동 예시

```bash
pip install pymongo
```

```python
from pymongo import MongoClient

client = MongoClient(
    host="127.0.0.1",
    port=27017,
    username="app",
    password="changeme",
    authSource="app",
    replicaSet="rs0",
)

# 로그 DB는 계정이 다르므로 별도 커넥션이 필요하면 username/password/authSource를
# MONGO_APP_USERNAME_LOG/MONGO_APP_PASSWORD_LOG/MONGO_APP_DATABASE_LOG로 바꿔서 동일하게 구성
```

## 주의사항

- `.env`의 `MONGO_ROOT_PASSWORD`는 개발용 예시 값입니다. 운영 환경에서는 반드시 더 강한 값으로 교체하세요.
- `.env` 파일은 git에 커밋하지 않는 것을 권장합니다(`.gitignore`에 추가).
- 이미지 버전(`7.0`)을 올리기 전에는 [MongoDB 공식 릴리스 노트](https://www.mongodb.com/docs/manual/release-notes/)에서 breaking change 여부를 확인하는 것을 권장합니다.
- replica set 멤버 주소는 초기화 시점의 `MONGO_PORT` 값(`127.0.0.1:<포트>`)으로 고정 등록됩니다. 이후 `.env`의 `MONGO_PORT`를 바꾸면 등록된 주소와 실제 접속 포트가 달라져 연결이 끊길 수 있으니, 포트를 바꿨다면 `docker compose down -v`로 볼륨을 지우고 새로 초기화하세요.
