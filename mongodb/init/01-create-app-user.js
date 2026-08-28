// mongo 이미지가 컨테이너 최초 기동(데이터 디렉토리가 비어있을 때) 시에만 1회 실행하는 초기화 스크립트.
// root 계정과 별도로, 앱이 쓸 non-root 계정을 MONGO_APP_DATABASE(메인)와 MONGO_APP_DATABASE_LOG(로그)
// 두 데이터베이스에 "각각" 독립적으로 생성한다. 계정 하나가 두 DB에 걸쳐 role만 갖는 방식이 아니라,
// DB마다 자기 자신을 authSource로 갖는 별도 계정(아이디/비밀번호도 서로 다를 수 있음)을 두는 것 —
// 한쪽 DB(계정)를 지우거나 재생성해도, 혹은 한쪽 계정 정보가 유출돼도 다른 쪽에는 영향이 없도록 하기 위함이다.
const appDb = process.env.MONGO_APP_DATABASE;
const logDb = process.env.MONGO_APP_DATABASE_LOG;

db.getSiblingDB(appDb).createUser({
  user: process.env.MONGO_APP_USERNAME,
  pwd: process.env.MONGO_APP_PASSWORD,
  roles: [{ role: "readWrite", db: appDb }],
});

db.getSiblingDB(logDb).createUser({
  user: process.env.MONGO_APP_USERNAME_LOG,
  pwd: process.env.MONGO_APP_PASSWORD_LOG,
  roles: [{ role: "readWrite", db: logDb }],
});

print(`[init] ${appDb}(${process.env.MONGO_APP_USERNAME}), ${logDb}(${process.env.MONGO_APP_USERNAME_LOG}) 계정 생성 완료 (서로 독립)`);
