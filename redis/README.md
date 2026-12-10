# Redis 로컬 개발 환경

Docker Compose로 구성한 로컬 개발용 Redis 서버입니다.

## 구성

- **이미지**: `redis:7.4-alpine`
- **포트**: 호스트 `127.0.0.1:6380` ↔ 컨테이너 `6379` (로컬의 다른 Redis/서비스와 충돌 방지). **이 PC에서만** 접속 가능합니다(같은 네트워크의 다른 PC에서는 접속 불가). 다른 Docker 컨테이너에서는 `host.docker.internal:6380`으로 접속합니다.
- **인증**: `.env`의 `REDIS_PASSWORD`로 `requirepass` 설정
- **영속성**: AOF(Append Only File) 활성화
- **메모리 제한**: 최대 512MB, 초과 시 `noeviction` 정책으로 키를 지우지 않고 쓰기 명령을 `OOM command not allowed` 에러로 거부 (읽기는 가능)
- **데이터 저장**: `redis-data` named volume (컨테이너 재생성 후에도 유지)

### 왜 `noeviction`인가 (이전: `256mb` + `allkeys-lru`)

- **`allkeys-lru`의 문제**: 메모리가 가득 차면 Redis가 "오래 안 쓴 키"를 **아무 키나 조용히** 지웁니다. 캐시 전용이라면 괜찮지만, 이 Redis는 여러 프로젝트가 공유하므로 한 프로젝트가 메모리를 많이 쓰면 **다른 프로젝트의 세션·큐 같은 데이터까지 에러 없이 사라질** 수 있습니다. 이런 유실은 나중에 원인을 찾기가 매우 어렵습니다.
- **`noeviction`을 고른 이유**: 데이터를 지우는 대신 쓰기를 에러로 거부하므로, 문제가 생기면 **앱 로그에 바로 드러납니다.** 또 AOF로 데이터를 영속 저장하고 있으니, 데이터를 보존하는 쪽의 정책이 이 설정과도 맞습니다.
- **maxmemory를 512MB로 늘린 이유**: `noeviction`에서는 메모리가 가득 차면 쓰기가 막히므로, 개발 중에 그런 일이 쉽게 생기지 않도록 기존 256MB의 두 배로 여유를 두었습니다.
- **주의**: 앱에서는 `OOM command not allowed` 에러를 처리해야 합니다. 특정 프로젝트가 순수 캐시로만 쓴다면 키에 TTL(`EXPIRE`)을 걸어서 메모리가 계속 쌓이지 않게 하세요.

## 폴더 구조에 대해

Redis 설정을 둘 위치는 크게 두 가지 방식이 있습니다.

- **방식 A — 프로젝트 루트에 직접 두기**: 하나의 프로젝트에서만 Redis를 쓸 때
- **방식 B — 별도 인프라 폴더로 분리 (이 레포는 이 방식)**: 여러 프로젝트가 Redis 하나를 공유할 때. 프로젝트별로 Redis를 새로 설정할 필요 없이, 각 프로젝트의 `.env`에서 `127.0.0.1:6380`로 접속만 하면 됨

이 레포(`infra/redis`)는 방식 B에 해당하며, `docker-compose.yml`과 `.env`를 함께 관리합니다. `infra`는 여러 인프라 구성 요소(Redis, DB 등)를 모아두는 루트 폴더이고, `redis`는 그 아래의 하위 폴더입니다.

## 사전 준비

- Docker / Docker Compose 설치
- `.env` 파일 (레포에 포함되어 있으며, 필요 시 `REDIS_PASSWORD` 값을 변경)

```env
REDIS_HOST=127.0.0.1
REDIS_PORT=6380
REDIS_PASSWORD=changeme
```

`docker-compose.yml`에 비밀번호를 직접 하드코딩하지 않고 `.env`로 분리해두었으므로, 이 값만 바꾸면 됩니다. `.env`는 git에 커밋하지 않는 것을 권장합니다(`.gitignore`에 추가). 실제 값 없이 구조만 보고 싶다면 `.env.sample`을 참고하세요.

## 빠른 테스트용 대안: docker run

compose 없이 컨테이너 하나만 빠르게 띄워볼 때는 아래처럼도 가능합니다. 단, 컨테이너를 삭제하면 데이터도 함께 사라집니다(영속성 없음).

```bash
docker run -d --name redis-local -p 6379:6379 redis:7.4-alpine
```

<details>
<summary>옵션 설명</summary>

-   ```
    -d                  --detach. 컨테이너를 백그라운드(데몬)로 실행.
                        없으면 터미널이 컨테이너 로그에 붙잡혀(foreground) 종료 시 컨테이너도 같이 멈춤

    --name redis-local  컨테이너 이름을 redis-local로 고정.
                        생략하면 랜덤 이름이 부여되며, docker exec/docker logs 등에서
                        이름 대신 컨테이너 ID로 접근해야 함

    -p 6379:6379        --publish 호스트포트:컨테이너포트.
                        컨테이너의 6379 포트를 호스트의 6379 포트로 매핑 (앞이 호스트, 뒤가 컨테이너)

    redis:7.4-alpine    사용할 이미지와 태그.
                        alpine은 경량 리눅스 배포판 기반이라 이미지 크기가 작음
    ```

    **참고**: `docker-compose.yml`을 쓰지 않는 방식이므로 볼륨/재시작 정책/인증(`requirepass`)이 전혀 설정되지 않은 상태입니다. 컨테이너 삭제 시 데이터가 사라지고, 비밀번호 없이 누구나 접속 가능하니 짧은 테스트 용도로만 사용하세요.

</details>

아래부터는 이 레포의 `docker-compose.yml` 기준 정식 사용법입니다.

## 단계별 실행 가이드

### 1. 폴더로 이동

`infra`를 루트로 두고, 그 아래 `redis` 폴더로 이동합니다.

```powershell
cd infra\redis
```

### 2. 파일 확인

```powershell
dir
type docker-compose.yml
type .env
```

`docker-compose.yml`과 `.env` 두 파일이 있는지, 내용이 맞는지 확인합니다.

### 3. 컨테이너 띄우기

```powershell
docker compose up -d
```

`-d`는 백그라운드(데몬) 실행입니다. 처음 실행하면 `redis:7.4-alpine` 이미지를 자동으로 다운로드합니다.

### 4. 상태 확인

```powershell
docker compose ps
```

`STATUS`에 `Up ... (healthy)`가 뜨면 정상입니다.

### 5. 로그로 정상 기동 확인

```powershell
docker compose logs redis
```

`Ready to accept connections tcp` 줄이 보이면 정상입니다.

### 6. 접속 테스트

```powershell
docker exec -it redis-local redis-cli -a changeme ping
```

`PONG`이 나오면 성공입니다.

## docker compose 명령어 옵션 상세

### `docker compose up -d`

<details>
<summary>옵션 설명</summary>

-   ```
    up    docker-compose.yml에 정의된 서비스들을 생성하고 시작

    -d    --detach. 백그라운드로 실행.
          생략하면 터미널이 로그 출력에 붙잡히며, Ctrl+C 시 컨테이너도 함께 종료됨
    ```

    참고: 이미지가 로컬에 없으면 자동으로 pull하며, `docker-compose.yml`이 이전 실행과 달라졌다면 컨테이너를 자동으로 재생성합니다. 강제로 재생성하려면 `--force-recreate`, 이미지를 새로 빌드하려면 `--build` 옵션을 추가로 쓸 수 있습니다(이 레포는 커스텀 이미지가 없어 `--build`는 불필요).

</details>

### `docker compose ps`

<details>
<summary>옵션 설명</summary>

-   ```
    ps    이 docker-compose.yml 프로젝트에 속한 컨테이너 목록과 상태(STATUS), 포트 매핑을 표로 출력
    ```

    `STATUS`가 `Up X seconds (healthy)`면 정상, `(health: starting)`면 healthcheck 대기 중, `(unhealthy)`면 healthcheck가 계속 실패한 상태입니다.

</details>

### `docker compose logs redis`

<details>
<summary>옵션 설명</summary>

-   ```
    logs        지정한 서비스의 표준출력/에러 로그를 출력

    redis       docker-compose.yml의 서비스 이름(services.redis).
                생략하면 모든 서비스의 로그를 함께 출력

    -f          --follow. 로그를 실시간으로 계속 스트리밍 (Ctrl+C로 종료)

    --tail N    (선택) 최근 N줄만 출력. 예: docker compose logs --tail 50 redis
    ```

</details>

### `docker exec -it redis-local redis-cli -a changeme ping`

<details>
<summary>옵션 설명</summary>

-   ```
    exec                            실행 중인 컨테이너 내부에서 새 프로세스를 실행

    -it                             -i(interactive, 표준입력 유지) + -t(tty 할당).
                                    대화형 셸/CLI를 쓰려면 필수. 단발성 명령(예: ping)만 실행할 때는
                                    없어도 동작하지만, redis-cli 인터랙티브 모드로 들어가려면 반드시 필요

    redis-local                     대상 컨테이너 이름 (docker-compose.yml의 container_name)

    redis-cli -a changeme               컨테이너 내부에서 실행할 명령.
                                    -a는 --requirepass로 설정된 인증 비밀번호를 지정

    ping                            redis-cli의 서브커맨드. 인자 없이 실행하면 redis-cli 인터랙티브 셸로 진입
    ```

</details>

### 대화형 콘솔 접속

맨 끝의 `ping`을 빼면 명령을 하나 실행하고 끝나는 대신, 계속 명령을 입력할 수 있는 `redis-cli` 콘솔로 진입합니다.

```bash
docker exec -it redis-local redis-cli -a changeme
```

접속하면 프롬프트가 `127.0.0.1:6379>`로 바뀌며, 이후 Redis 명령을 자유롭게 입력할 수 있습니다.

```
127.0.0.1:6379> SET foo bar
OK
127.0.0.1:6379> GET foo
"bar"
127.0.0.1:6379> KEYS *
1) "foo"
127.0.0.1:6379> exit
```

`exit` 또는 `Ctrl+D`로 콘솔을 빠져나가면 컨테이너는 계속 백그라운드에서 실행된 상태로 유지됩니다.

## 자주 쓰는 명령어

```bash
# 실시간 로그 확인
docker compose logs -f redis

# 중지 (컨테이너만 멈춤, 데이터는 volume에 남음)
docker compose stop

# 재시작
docker compose start

# redis-cli 접속
docker exec -it redis-local redis-cli -a changeme
```

## 완전히 끄기 / 삭제하기

상황별로 어디까지 지울지에 따라 명령어가 다릅니다.

### 1. 컨테이너 + 네트워크만 삭제 (볼륨/데이터는 유지)

```bash
docker compose down
```

<details>
<summary>옵션 설명</summary>

-   ```
    down    up으로 생성한 컨테이너와 compose가 만든 네트워크를 중지 후 삭제.
            named volume(redis-data)과 이미지는 남겨둠
    ```

</details>

### 2. 컨테이너 + 볼륨(데이터)까지 완전 삭제

```bash
docker compose down -v
```

<details>
<summary>옵션 설명</summary>

-   ```
    -v    --volumes. docker-compose.yml에 정의된 named volume(redis-data)까지 함께 삭제.
          저장된 Redis 데이터가 전부 사라짐
    ```

</details>

### 3. 이미지까지 삭제 (디스크 완전 정리)

```bash
docker compose down -v --rmi all
```

<details>
<summary>옵션 설명</summary>

-   ```
    --rmi all    이 서비스가 사용한 이미지(redis:7.4-alpine)까지 삭제.
                 all 대신 local을 쓰면 커스텀 빌드 이미지만 지우고, 태그가 붙은 pull 이미지는 남김
                 (이 레포는 pull 이미지만 쓰므로 all을 써야 실제로 지워짐)
    ```

</details>

### 4. compose 없이 수동으로 하나씩 지우기

```bash
# 컨테이너 중지 및 삭제
docker stop redis-local
docker rm redis-local

# 볼륨 삭제 (이름은 docker volume ls로 먼저 확인)
docker volume ls | findstr redis
docker volume rm redis_redis-data

# 이미지 삭제
docker rmi redis:7.4-alpine
```

<details>
<summary>명령어 설명</summary>

-   ```
    docker stop redis-local              컨테이너에 SIGTERM을 보내 정상 종료 시도,
                                          10초(기본 timeout) 내 미종료 시 SIGKILL. 인자는 컨테이너 이름/ID

    docker rm redis-local                중지된 컨테이너를 삭제.
                                          실행 중인 컨테이너는 먼저 stop 필요(또는 -f로 강제 삭제)

    docker volume ls                     로컬에 있는 모든 볼륨 목록 출력

    docker volume rm redis_redis-data    지정한 볼륨 삭제.
                                          이 볼륨을 쓰는 컨테이너가 남아있으면 실패하므로 먼저 컨테이너를 지워야 함

    docker rmi redis:7.4-alpine          지정한 이미지 삭제.
                                          이 이미지로 만든 컨테이너가 남아있으면 실패
    ```

</details>

볼륨 이름은 compose 프로젝트 폴더명이 붙어서 `redis_redis-data`처럼 생성됩니다(폴더명이 `redis`인 경우).

### 5. 삭제 확인

```bash
docker ps -a                     # 컨테이너 남았는지 확인
docker volume ls                 # 볼륨 남았는지 확인
docker images | findstr redis    # 이미지 남았는지 확인
```

**정리**: 껐다가 다시 켜고 싶으면 `docker compose down` → `docker compose up -d`, 완전히 깨끗하게 리셋하고 싶으면 `docker compose down -v`를 쓰면 됩니다.

## GUI로 보고 싶을 때: RedisInsight (선택)

`docker-compose.yml`의 `services` 아래에 다음을 추가하면 웹 GUI로 데이터를 확인할 수 있습니다.

```yaml
  redisinsight:
    image: redis/redisinsight:latest
    ports:
      - "5540:5540"
    depends_on:
      - redis
```

이후 브라우저에서 `http://localhost:5540` 접속.

## 애플리케이션 연결 정보

| 항목 | 값 |
|---|---|
| Host | `REDIS_HOST` (기본 `127.0.0.1`) |
| Port | `REDIS_PORT` (기본 `6380`, **6379 아님에 주의**) |
| Password | `REDIS_PASSWORD` |

각 프로젝트의 `.env`에는 아래처럼 추가하면 됩니다.

```env
REDIS_HOST=127.0.0.1
REDIS_PORT=6380
REDIS_PASSWORD=changeme
```

### Node.js(ioredis) 연동 예시

```bash
npm install ioredis
```

```js
const Redis = require('ioredis');

const redis = new Redis({
  host: '127.0.0.1',
  port: 6380,
  password: process.env.REDIS_PASSWORD ?? 'changeme',
  maxRetriesPerRequest: 3,
});

module.exports = redis;
```

`maxRetriesPerRequest`, `enableReadyCheck` 등의 옵션을 명시적으로 설정해두면 컨테이너 재시작 타이밍에 발생하는 커넥션 에러를 방지하는 데 도움이 됩니다. 레이트리미터(Lua script 기반 토큰 버킷)나 nonce replay 방지 같은 용도로 쓸 경우 특히 재연결 동작을 신경 써두는 것이 좋습니다.

#### 커넥션 풀이 필요 없는 이유

MySQL과 달리 Redis는 별도의 커넥션 풀 없이 위처럼 `new Redis(...)` 인스턴스 하나를 앱 전역에서 공유해서 쓰면 됩니다.

- MySQL은 커넥션 하나가 쿼리 하나를 동기적으로 처리하기 때문에 동시성을 위해 풀이 필수
- ioredis 같은 Redis 클라이언트는 하나의 연결로 여러 명령을 **파이프라이닝**해서 동시에 처리할 수 있고, Redis 서버 자체의 처리량도 매우 높아 싱글 커넥션으로도 대부분의 부하를 감당함

단, 아래 두 경우는 예외로 별도 연결이 필요합니다.

- **Pub/Sub**: `subscribe()`를 호출한 연결은 이후 다른 일반 명령을 쓸 수 없으므로, pub/sub 전용 연결을 하나 더 생성
- **블로킹 명령** (`BLPOP`, `BRPOP`, `WAIT` 등): 응답이 올 때까지 해당 연결이 블로킹되므로 다른 명령과 같은 연결을 공유하면 안 됨

## 주의사항

- `.env`의 `REDIS_PASSWORD`는 개발용 예시 값입니다. 운영 환경에서는 반드시 더 강한 값으로 교체하세요.
- `.env` 파일은 git에 커밋하지 않는 것을 권장합니다(`.gitignore`에 추가).
