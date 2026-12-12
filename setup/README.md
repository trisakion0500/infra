# 로컬 개발 환경 준비 (WSL2 + Docker)

이 레포(`infra`)의 `redis/`, `mysql/`, `qdrant/`, `mongodb/`, `ollama/`, `librechat/` 등을 실행하려면 Windows에 **WSL2**와 **Docker Desktop**이 설치되어 있어야 합니다. 이 폴더는 그 사전 준비 절차 - 설치부터 정상 동작 확인까지 - 를 정리한 가이드입니다.

다른 구성 요소 폴더(`redis/`, `mysql/`, `qdrant/`, `mongodb/`, `ollama/`, `librechat/`)와 달리 이 폴더는 **직접 띄우는 서비스가 없어서** `docker-compose.yml`, `.env`가 없습니다. 순수 설치 가이드 폴더입니다.

## 목차

1. [왜 WSL2 + Docker Desktop인가](#1-왜-wsl2--docker-desktop인가)
2. [WSL2 설치](#2-wsl2-설치)
3. [WSL2 동작 확인](#3-wsl2-동작-확인)
4. [Docker Desktop 설치](#4-docker-desktop-설치)
5. [Docker 동작 확인](#5-docker-동작-확인)
6. [Docker Compose 동작 확인 (이 레포로 실습)](#6-docker-compose-동작-확인-이-레포로-실습)
7. [WSL2와 Docker, 뭐가 다른가](#7-wsl2와-docker-뭐가-다른가)
8. [자주 겪는 문제](#8-자주-겪는-문제)

## 1. 왜 WSL2 + Docker Desktop인가

- Docker는 원래 리눅스 커널 기능(namespace, cgroups)을 기반으로 동작하는 기술이라, Windows에는 리눅스 커널이 없습니다.
- **WSL2**(Windows Subsystem for Linux 2)는 Windows 위에서 진짜 리눅스 커널을 가볍게 돌려주는 기능입니다. Docker Desktop은 이 WSL2가 제공하는 리눅스 커널 위에서 Docker 데몬과 컨테이너를 실행합니다. (예전에는 Hyper-V 기반 가상 머신 방식을 썼는데, WSL2 방식이 더 가볍고 빠릅니다.)
- 정리하면: **WSL2 = Docker가 돌아갈 리눅스 커널을 제공하는 토대**, **Docker Desktop = 그 위에서 이미지/컨테이너를 관리하는 도구**. 순서상 WSL2를 먼저 설치해야 합니다.

## 2. WSL2 설치

PowerShell을 **관리자 권한**으로 열고 진행합니다.

### 2-1. 현재 상태 확인

```powershell
wsl --status
```

WSL이 아예 설치되어 있지 않으면 "지원되지 않는 명령"이나 관련 오류가 나올 수 있습니다. 이미 설치되어 있다면 기본 배포판과 버전이 표시됩니다.

### 2-2. WSL 설치

```powershell
wsl --install
```

<details>
<summary>동작 설명</summary>

-   ```
    --install    WSL 기능 자체(가상화 플랫폼, WSL2 커널)를 활성화하고,
                 별도로 배포판을 지정하지 않으면 기본값인 Ubuntu까지 함께 설치
    ```

    완료 후 **재부팅이 필요**합니다. 재부팅하면 자동으로 Ubuntu 초기 설정(사용자 이름/비밀번호 생성)이 이어집니다.

</details>

### 2-3. 설치 상태 확인

```powershell
wsl -l -v
```

`-l`(--list) `-v`(--verbose)로 설치된 배포판 이름, 버전(1인지 2인지), 실행 상태(STATE)를 표로 보여줍니다. `VERSION` 열이 `2`인지 꼭 확인하세요 (1이면 `wsl --set-version <배포판> 2`로 전환).

### 2-4. 특정 버전의 배포판 설치 (선택)

기본 Ubuntu 대신 특정 버전을 쓰고 싶다면:

```powershell
wsl --list --online     # 설치 가능한 배포판 목록 확인
wsl --install -d Ubuntu-24.04
```

설치 중 리눅스 쪽 사용자 이름/비밀번호를 입력하라고 나오는데, 이게 WSL 안에서 쓸 기본 계정입니다. Windows 계정과는 별개입니다.

### 2-5. 진입/종료

```powershell
wsl -d Ubuntu-24.04   # 해당 배포판으로 진입 (배포판 하나만 있으면 -d 생략 가능: wsl)
exit                  # 셸만 종료 (백그라운드 프로세스는 유지될 수 있음)
wsl --shutdown        # 실행 중인 WSL 전체를 완전히 종료
```

## 3. WSL2 동작 확인

WSL 안에서 아래 명령들이 정상적으로 나오면 설치가 제대로 된 것입니다.

```powershell
wsl -l -v
```
- `STATE`가 `Running` 또는 `Stopped`로 표시되고(둘 다 정상), `VERSION`이 `2`인지 확인.

```bash
wsl -d Ubuntu-24.04
cat /etc/os-release   # 배포판 이름/버전 확인 (예: Ubuntu 24.04)
uname -r               # 커널 버전 확인. WSL2 커널이면 버전 문자열에 "-microsoft-standard-WSL2"가 붙어 있음
whoami                 # 2-4에서 만든 기본 사용자 계정 이름이 나오는지 확인
```

전부 정상이면 WSL2 자체는 준비 완료입니다. `exit`로 빠져나옵니다.

## 4. Docker Desktop 설치

1. [Docker Desktop for Windows](https://www.docker.com/products/docker-desktop/)를 다운로드해서 설치 프로그램을 실행합니다.
2. 설치 중 나오는 옵션에서 **"Use WSL 2 instead of Hyper-V"** 체크박스를 반드시 선택합니다. (최신 버전은 기본값으로 이미 체크되어 있는 경우가 많지만 꼭 확인)
3. 설치 후 재부팅이 필요할 수 있습니다.
4. Docker Desktop을 실행하고, 트레이 아이콘의 고래 모양이 "Docker Desktop is running" 상태가 될 때까지 기다립니다.
5. Docker Desktop 설정(Settings → Resources → WSL Integration)에서 사용할 WSL 배포판(예: Ubuntu-24.04)에 대한 통합이 켜져 있는지 확인합니다. 이게 켜져 있어야 WSL 셸 안에서도 `docker` 명령을 쓸 수 있습니다.

### 설치 확인

PowerShell 또는 WSL 셸에서:

```powershell
docker --version          # Docker 엔진 버전
docker compose version    # Docker Compose 신버전 (공백 있음, docker CLI의 서브커맨드)
docker-compose --version  # 구버전 호환용 (하이픈 있는 독립 실행 파일, 없어도 무방)
```

버전 정보가 정상적으로 출력되면 설치는 끝난 것입니다.

## 5. Docker 동작 확인

### 5-1. 이미지 pull + 컨테이너 실행 테스트

```powershell
docker run hello-world
```

<details>
<summary>동작 설명</summary>

-   ```
    run             이미지로 새 컨테이너를 만들어서 바로 실행
    hello-world     Docker Hub에 있는 아주 작은 테스트용 공식 이미지 이름
    ```

    처음 실행하면 로컬에 이미지가 없으므로 Docker Hub에서 자동으로 **pull**한 뒤 컨테이너를 실행합니다. "Hello from Docker!"로 시작하는 안내 메시지가 출력되면 다음이 모두 정상 동작한다는 뜻입니다: Docker 클라이언트 ↔ 데몬 통신, 이미지 pull, 컨테이너 생성/실행.

    hello-world는 메시지만 출력하고 바로 종료되는 컨테이너라 계속 떠 있지 않습니다.

</details>

### 5-2. 컨테이너/이미지 목록 확인

```powershell
docker ps        # 실행 중인 컨테이너 (hello-world는 이미 종료됐으므로 비어있는 게 정상)
docker ps -a     # 종료된 컨테이너까지 전체 (Exited (0)로 표시된 hello-world가 보여야 함)
docker images    # 로컬에 받아진 이미지 목록 (hello-world:latest가 보여야 함)
```

### 5-3. 대화형 셸로 컨테이너 진입 테스트

```powershell
docker run -it ubuntu bash
```

<details>
<summary>동작 설명</summary>

-   ```
    -it      -i(interactive, 표준입력 유지) + -t(tty 할당). 대화형 셸을 쓰려면 함께 필요
    ubuntu   ubuntu:latest 이미지 (로컬에 없으면 자동 pull)
    bash     컨테이너 시작 시 실행할 명령 (bash 셸 실행)
    ```

    실행하면 프롬프트가 `root@<컨테이너ID>:/#`로 바뀝니다. 리눅스 컨테이너 내부에 실제로 들어와 있는 것이며, `exit`으로 빠져나오면 컨테이너는 정지됩니다(삭제는 아님, `docker ps -a`에는 계속 보임).

</details>

여기까지 정상 동작하면 Docker 자체는 준비가 끝난 것입니다.

## 6. Docker Compose 동작 확인 (이 레포로 실습)

Docker 단독 명령이 아니라 `docker-compose.yml` 기반 실행까지 확인하려면, 이 레포의 `redis/`를 그대로 테스트용으로 쓰면 됩니다.

```powershell
cd ..\redis
docker compose up -d
docker compose ps
```

`STATUS`에 `Up ... (healthy)`가 뜨면 Docker Compose까지 정상 동작하는 것입니다. 상세 사용법은 [`redis/README.md`](../redis/README.md)를 참고하세요. 확인이 끝나면 필요에 따라 `docker compose down`으로 정리하거나 그대로 계속 사용하면 됩니다.

## 7. WSL2와 Docker, 뭐가 다른가

| | WSL2 | Docker |
|---|---|---|
| 정체 | Windows 위에서 리눅스 커널을 직접 돌리는 경량 가상화 계층 | 애플리케이션과 의존성을 격리된 컨테이너로 패키징/실행하는 컨테이너 플랫폼 |
| 단위 | 배포판(Ubuntu 등) 하나를 통째로 설치해서 리눅스 환경 자체를 사용 | 이미지 하나하나가 독립된 컨테이너로 실행됨 (컨테이너는 VM처럼 커널 전체를 갖지 않고 호스트 커널을 공유) |
| 관계 | Docker Desktop이 컨테이너를 돌릴 리눅스 커널을 제공하는 토대 | 그 위에서 이미지 빌드, 컨테이너 생성/실행/정리를 담당하는 도구 |

즉 WSL2가 없으면 Windows에서 Docker(WSL2 backend)가 돌아갈 리눅스 환경 자체가 없는 것이고, Docker는 그 환경 위에서 컨테이너를 다루는 상위 계층입니다.

## 8. 자주 겪는 문제

<details>
<summary>Docker Desktop이 "WSL2 installation is incomplete" 같은 에러를 낼 때</summary>

WSL2 커널 업데이트가 필요한 경우입니다. [WSL2 리눅스 커널 업데이트 패키지](https://learn.microsoft.com/windows/wsl/install-manual#step-4---download-the-linux-kernel-update-package)를 수동 설치하거나, PowerShell(관리자)에서 `wsl --update` 실행 후 Docker Desktop을 재시작하세요.

</details>

<details>
<summary>가상화(Virtualization)가 BIOS에서 꺼져 있다는 에러가 날 때</summary>

작업 관리자 → 성능 탭 → CPU에서 "가상화" 항목이 "사용"으로 되어 있는지 확인하세요. "사용 안 함"이면 PC 재부팅 후 BIOS/UEFI 설정에서 Intel VT-x / AMD-V 옵션을 켜야 합니다.

</details>

<details>
<summary>docker 명령이 WSL 셸 안에서는 안 먹힐 때</summary>

Docker Desktop → Settings → Resources → WSL Integration에서 해당 배포판(예: Ubuntu-24.04)의 통합 스위치가 켜져 있는지 확인하세요. 꺼져 있으면 PowerShell/CMD에서는 되지만 WSL 배포판 내부 셸에서는 `docker` 명령을 찾지 못합니다.

</details>

<details>
<summary>포트가 이미 사용 중이라는(bind: address already in use) 에러가 날 때</summary>

호스트 포트가 다른 프로세스(예: 네이티브로 설치된 MySQL의 3306)와 충돌하는 경우입니다. 이 레포의 `mysql/`이 호스트 포트를 3307로 다르게 매핑해둔 것도 이 문제를 피하기 위해서입니다. `.env`의 포트 값을 비어있는 다른 포트로 바꾸면 해결됩니다.

</details>

## 다음 단계

WSL2와 Docker가 모두 정상 동작하는 것을 확인했다면, 이 레포의 다른 구성 요소를 사용할 준비가 된 것입니다.

- [`redis/README.md`](../redis/README.md)
- [`mysql/README.md`](../mysql/README.md)
- [`qdrant/README.md`](../qdrant/README.md)
- [`mongodb/README.md`](../mongodb/README.md)
