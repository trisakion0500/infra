#!/bin/bash
# =============================================================================
# 컨테이너 최초 기동(볼륨이 완전히 비어있을 때) 시에만 postgres 이미지가 자동으로 실행하는 스크립트.
# postgres 이미지는 관리자 계정 하나만 만들어 주므로, 앱 계정(슈퍼유저 아님)과
# 앱 DB 2개(메인, 로그)는 여기서 직접 만든다. 두 DB 모두 앱 계정을 소유자(OWNER)로 한다.
#
# 값을 넣는 방식: 셸이 SQL 문자열에 값을 직접 끼워 넣지 않고, psql 변수(-v 이름=값)로 넘긴 뒤
# SQL 안에서 :"이름"(식별자: 계정/DB 이름), :'이름'(문자열: 비밀번호)으로 꺼내 쓴다.
# psql이 알맞게 따옴표 처리를 해 주므로 비밀번호나 이름에 ' " $ 같은 특수문자가 있어도 깨지지 않는다.
# 그래서 아래 heredoc은 'EOSQL'처럼 따옴표로 감싸서 셸이 안의 내용을 건드리지 않게 했다.
#
# ON_ERROR_STOP=1: SQL 하나라도 실패하면 거기서 멈추고 오류로 끝낸다(없으면 실패해도 다음 줄로 넘어감).
# 이 스크립트가 실패하면 컨테이너 초기화도 실패로 끝나서, 반쯤 만들어진 상태를 모르고 쓰는 일을 막는다.
#
# 줄바꿈 주의: 이 파일은 LF 줄바꿈이어야 한다(CRLF면 컨테이너 안 bash가 실행하지 못함).
# 레포 루트의 .gitattributes에서 *.sh를 LF로 고정해 두었다.
#
# 실행 순서 관련: /docker-entrypoint-initdb.d/ 안의 파일은 파일명 순서대로 전부 실행되므로,
# 이 스크립트 뒤에 처리할 게 더 있으면 02-xxx.sh, 03-xxx.sql 처럼 더 큰 번호를 붙여 init/에 추가한다.
# 단, 볼륨이 비어있는 최초 기동에만 돌기 때문에, 이미 띄운 뒤 추가한 파일은 재시작만으로는 실행되지 않는다.
# =============================================================================
set -e

psql -v ON_ERROR_STOP=1 \
  --username "$POSTGRES_USER" \
  --dbname postgres \
  -v app_user="$POSTGRES_APP_USER" \
  -v app_password="$POSTGRES_APP_PASSWORD" \
  -v app_db="$POSTGRES_DATABASE" \
  -v app_log_db="$POSTGRES_DATABASE_LOG" \
  <<'EOSQL'
-- 앱 계정: 로그인만 가능한 일반 계정(슈퍼유저, DB 생성, 계정 생성 권한 없음)
CREATE ROLE :"app_user" LOGIN PASSWORD :'app_password' NOSUPERUSER NOCREATEDB NOCREATEROLE;

-- 앱 DB 2개. 소유자를 앱 계정으로 해서, 그 DB 안에서는 앱 계정이 테이블을 만들고 지울 수 있다.
CREATE DATABASE :"app_db" OWNER :"app_user" ENCODING 'UTF8';
CREATE DATABASE :"app_log_db" OWNER :"app_user" ENCODING 'UTF8';
EOSQL

echo "[init] 앱 계정(${POSTGRES_APP_USER})과 DB(${POSTGRES_DATABASE}, ${POSTGRES_DATABASE_LOG}) 생성 완료"
