#!/bin/bash
# =============================================================================
# 컨테이너 최초 기동(볼륨이 완전히 비어있을 때) 시에만 mysql 이미지가 자동으로 실행하는 스크립트.
# mysql 이미지의 MYSQL_DATABASE 환경 변수는 DB 1개 생성 + 유저 그랜트까지만 지원하기 때문에,
# 두 번째 데이터베이스(MYSQL_DATABASE_LOG)는 여기서 직접 생성하고 권한을 부여한다.
#
# 이 파일 안의 ${...} 변수들은 docker-compose.yml의 environment에서 컨테이너로 주입된
# 실제 환경 변수 값으로, 실행 시점에 셸이 알아서 치환한다 (별도 설정 불필요).
#
# CHARACTER SET/COLLATE를 명시한 이유: docker-compose.yml의 command에서 서버 기본 문자셋을
# 이미 utf8mb4로 설정해뒀지만, 나중에 서버 기본값이 바뀌더라도 이 DB만큼은 항상 원하는
# 문자셋으로 생성되도록 CREATE DATABASE 문에도 직접 명시했다.
#
# 실행 순서 관련: /docker-entrypoint-initdb.d/ 안의 파일은 파일명 순서대로 전부 실행되므로,
# 이 스크립트 뒤에 처리할 게 더 있으면 02-xxx.sh, 03-xxx.sql 처럼 앞에 더 큰 번호를 붙여
# 같은 폴더(init/)에 추가하면 된다. 단, 이 초기화 로직 자체가 "볼륨이 비어있는 최초 기동"에만
# 도는 것이므로, 이미 한 번 떠 있던 컨테이너에 파일을 새로 추가해도 재시작만으로는 실행되지 않는다.
# =============================================================================
set -e

mysql -u root -p"${MYSQL_ROOT_PASSWORD}" <<-EOSQL
  CREATE DATABASE IF NOT EXISTS \`${MYSQL_DATABASE_LOG}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
  GRANT ALL PRIVILEGES ON \`${MYSQL_DATABASE_LOG}\`.* TO '${MYSQL_USER}'@'%';
  FLUSH PRIVILEGES;
EOSQL

echo "[init] 두 번째 데이터베이스(${MYSQL_DATABASE_LOG}) 생성 및 ${MYSQL_USER} 계정 권한 부여 완료"
