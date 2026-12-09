# Ollama 로컬 개발 환경

Docker Compose로 구성한 로컬 개발용 Ollama 서버입니다. NVIDIA GPU를 사용합니다.

## Ollama가 뭔가요

Ollama는 **LLM(대규모 언어 모델)을 내 PC에서 실행해 주는 서버**입니다. `llama`, `qwen`, `gemma` 같은 공개 모델을 내려받아 GPU로 실행하고, 그 결과를 HTTP API(`127.0.0.1:11434`)로 제공합니다. 프로젝트에서는 OpenAI API를 부르듯이 이 주소로 요청을 보내면 됩니다.

- 채팅/텍스트 생성 모델뿐 아니라 **임베딩 모델**(예: `nomic-embed-text`)도 실행할 수 있습니다. 이렇게 만든 벡터를 [`qdrant/`](../qdrant/README.md)에 저장하면 외부 API 없이 RAG를 구성할 수 있습니다.
- 모델 파일은 크기가 수 GB씩 되므로 볼륨에 저장해 두고 재사용합니다.

## 구성

- **이미지**: `ollama/ollama:0.40.21`
- **포트**: 호스트 `127.0.0.1:11434` ↔ 컨테이너 `11434`
- **GPU**: NVIDIA GPU 전체를 컨테이너에 연결 (`deploy.resources.reservations.devices`)
- **인증 없음**: Ollama 자체에 인증 기능이 없습니다. 그래서 포트를 `127.0.0.1`에만 열어 **이 PC에서만** 접속할 수 있게 했습니다 (다른 구성 요소는 모든 네트워크에 열려 있는 것과 다른 점입니다).
- **데이터 저장**: `ollama-data` named volume에 모델 파일 저장 (컨테이너를 재생성해도 유지)
- **healthcheck**: 컨테이너 안에서 `ollama list`를 실행해 서버 응답 여부를 확인

## 사전 준비

- Docker / Docker Compose 설치 ([`setup/README.md`](../setup/README.md) 참고)
- **NVIDIA GPU + Windows용 NVIDIA 드라이버**. WSL2용 드라이버를 따로 설치할 필요는 없습니다. Windows 드라이버가 WSL2 안에도 GPU를 연결해 줍니다.
- Docker에서 GPU가 보이는지 먼저 확인합니다.

  ```powershell
  docker run --rm --gpus all nvidia/cuda:12.6.0-base-ubuntu22.04 nvidia-smi
  ```

  GPU 이름(예: `RTX 3060`)이 표에 나오면 준비가 끝난 것입니다. 에러가 나면 Docker Desktop과 NVIDIA 드라이버를 최신으로 업데이트하세요.

- `.env` 파일 만들기

  ```powershell
  copy .env.sample .env
  ```

  ```env
  OLLAMA_HOST=127.0.0.1
  OLLAMA_PORT=11434
  ```

## 단계별 실행 가이드

### 1. 폴더로 이동

```powershell
cd infra\ollama
```

### 2. 컨테이너 띄우기

```powershell
docker compose up -d
```

처음 실행하면 `ollama/ollama:0.40.21` 이미지(수 GB)를 내려받으므로 시간이 걸립니다.

### 3. 상태 확인

```powershell
docker compose ps
```

`STATUS`가 `Up ... (healthy)`이면 정상입니다.

### 4. GPU 사용 확인 (중요)

Ollama는 GPU를 찾지 못해도 **에러 없이 CPU로 실행됩니다**. 대신 매우 느려지기 때문에, 처음 한 번은 꼭 확인하세요.

```powershell
docker compose logs ollama | Select-String "inference compute"
```

`library=CUDA`, `description="NVIDIA GeForce RTX 3060"`, `total="12.0 GiB"` 같은 내용이 보이면 GPU를 인식한 것입니다. `library=cpu`만 보이면 GPU 연결이 안 된 것입니다. 이때는 위 "사전 준비"의 `nvidia-smi` 테스트부터 다시 확인하세요.

### 5. 모델 내려받기

컨테이너를 띄운 직후에는 모델이 하나도 없습니다. 컨테이너 안의 `ollama` 명령으로 모델을 받습니다.

```powershell
docker exec -it ollama-local ollama pull qwen2.5:7b
```

<details>
<summary>옵션 설명</summary>

-   ```
    docker exec        이미 실행 중인 컨테이너 안에서 명령을 실행
    -it                -i(입력 연결) + -t(터미널 할당). 다운로드 진행률 표시나 대화형 실행에 필요
    ollama-local       컨테이너 이름 (docker-compose.yml의 container_name)
    ollama pull <모델>  Ollama 공식 라이브러리(https://ollama.com/library)에서 모델을 내려받음
    qwen2.5:7b         <모델이름>:<크기/변형> 형식. 태그를 생략하면 :latest
    ```

</details>

**RTX 3060 12GB 기준 모델 크기 고르기**: 모델 전체가 GPU 메모리(VRAM)에 들어가야 빠릅니다. 기본 양자화(q4) 기준으로 **7B~8B 모델은 여유 있게, 14B 모델은 빠듯하게** 들어갑니다. 그보다 큰 모델은 일부가 CPU로 넘어가서 크게 느려집니다.

### 6. 동작 확인

```powershell
# 대화형으로 바로 실행해 보기 (/bye 로 종료)
docker exec -it ollama-local ollama run qwen2.5:7b

# 지금 메모리에 올라가 있는 모델과 GPU 사용 비율 확인
docker exec ollama-local ollama ps
```

`ollama ps`의 `PROCESSOR` 열이 `100% GPU`이면 모델 전체가 GPU에서 실행되고 있는 것입니다. `48%/52% CPU/GPU`처럼 나뉘어 나오면 VRAM이 모자라 일부가 CPU로 넘어간 것이니 더 작은 모델을 쓰세요.

HTTP API로도 확인할 수 있습니다.

```powershell
curl.exe http://127.0.0.1:11434/api/tags
```

내려받은 모델 목록이 JSON으로 오면 성공입니다.

## 자주 쓰는 명령어

```powershell
# 실시간 로그 확인
docker compose logs -f ollama

# 내려받은 모델 목록
docker exec ollama-local ollama list

# 모델 삭제 (디스크 정리)
docker exec ollama-local ollama rm qwen2.5:7b

# 중지 (컨테이너만 멈춤, 모델은 volume에 남음)
docker compose stop

# 재시작
docker compose start
```

## 완전히 끄기 / 삭제하기

```powershell
# 컨테이너 + 네트워크만 삭제 (모델은 볼륨에 유지)
docker compose down

# 볼륨(내려받은 모델 전부)까지 삭제. 모델을 다시 받아야 하니 주의
docker compose down -v
```

## 애플리케이션 연결 정보

| 항목 | 값 |
|---|---|
| Host | `OLLAMA_HOST` (기본 `127.0.0.1`) |
| Port | `OLLAMA_PORT` (기본 `11434`) |
| 인증 | 없음 |

```env
OLLAMA_BASE_URL=http://127.0.0.1:11434
```

### OpenAI 호환 API로 연결하기

Ollama는 OpenAI와 같은 형식의 API(`/v1/...`)도 제공합니다. 그래서 이미 OpenAI SDK를 쓰는 코드라면 주소만 바꿔도 동작합니다. `api_key`는 검사하지 않지만 SDK가 빈 값을 거부하기 때문에 아무 문자열이나 넣습니다.

```python
from openai import OpenAI

client = OpenAI(base_url="http://127.0.0.1:11434/v1", api_key="ollama")
res = client.chat.completions.create(
    model="qwen2.5:7b",
    messages=[{"role": "user", "content": "안녕?"}],
)
print(res.choices[0].message.content)
```

## 주의사항

- **Docker 컨테이너(다른 compose 프로젝트) 안의 앱에서 접속할 때는** `127.0.0.1`이 그 컨테이너 자신을 가리킵니다. 그래서 `http://host.docker.internal:11434`로 접속해야 합니다.
- 모델이 GPU 메모리에 올라가 있는 동안에는 VRAM을 차지합니다. 기본적으로 마지막 요청 후 5분이 지나면 메모리에서 내려갑니다. 게임처럼 GPU를 쓰는 다른 작업이 느려지면 `docker exec ollama-local ollama stop <모델>`로 바로 내릴 수 있습니다.
- 이미지 버전(`0.40.21`)을 올리기 전에는 [Ollama 릴리스 노트](https://github.com/ollama/ollama/releases)를 확인하는 것을 권장합니다.
