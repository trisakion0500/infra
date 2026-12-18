// mongo 이미지가 컨테이너 최초 기동(데이터 디렉토리가 비어있을 때) 시에만 1회 실행하는 초기화 스크립트.
// 01, 02 다음 순서(파일명 순)로 실행된다.
// E2E 테스트(앱을 처음부터 끝까지 실제처럼 돌려보는 자동 테스트) 전용 DB와 계정을 메인/로그용으로 각각 만든다.
// 01과 같은 방식으로 계정마다 자기 DB에만 readWrite 권한을 가지므로,
// 테스트가 데이터를 지우거나 덮어써도 개발용 DB(MONGO_APP_*)에는 영향을 줄 수 없다.
//
// 주의: 이미 데이터가 있는 볼륨으로 재기동할 때는 이 스크립트가 자동 실행되지 않는다.
// 이미 떠 있는 MongoDB에서 직접 실행하는 방법은 README의 "E2E 테스트 전용 계정" 항목을 참고.
const e2eDb = process.env.MONGO_APP_E2E_DATABASE;
const e2eLogDb = process.env.MONGO_APP_E2E_DATABASE_LOG;

db.getSiblingDB(e2eDb).createUser({
  user: process.env.MONGO_APP_E2E_USERNAME,
  pwd: process.env.MONGO_APP_E2E_PASSWORD,
  roles: [{ role: "readWrite", db: e2eDb }],
});

db.getSiblingDB(e2eLogDb).createUser({
  user: process.env.MONGO_APP_E2E_USERNAME_LOG,
  pwd: process.env.MONGO_APP_E2E_PASSWORD_LOG,
  roles: [{ role: "readWrite", db: e2eLogDb }],
});

print(`[init] ${e2eDb}(${process.env.MONGO_APP_E2E_USERNAME}), ${e2eLogDb}(${process.env.MONGO_APP_E2E_USERNAME_LOG}) 계정 생성 완료 (서로 독립)`);
