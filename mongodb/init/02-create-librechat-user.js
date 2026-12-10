// mongo 이미지가 컨테이너 최초 기동(데이터 디렉토리가 비어있을 때) 시에만 1회 실행하는 초기화 스크립트.
// 01-create-app-user.js 다음 순서(파일명 순)로 실행된다.
// LibreChat(librechat/ 폴더) 전용 DB와 계정을 만든다. 01과 같은 방식으로, 이 계정은 자기 DB에만
// readWrite 권한을 갖고 자기 DB를 authSource로 쓰는 독립 계정이다 —
// LibreChat이 다른 프로젝트의 DB를 건드리지 못하게 하고, 나중에 LibreChat을 지울 때 이 DB만 지우면 되도록 하기 위함이다.
//
// 주의: 이미 데이터가 있는 볼륨으로 재기동할 때는 이 스크립트가 실행되지 않는다.
// 이미 떠 있는 MongoDB에 계정을 추가하는 방법은 README의 "LibreChat 전용 계정" 항목을 참고.
const librechatDb = process.env.MONGO_LIBRECHAT_DATABASE;

db.getSiblingDB(librechatDb).createUser({
  user: process.env.MONGO_LIBRECHAT_USERNAME,
  pwd: process.env.MONGO_LIBRECHAT_PASSWORD,
  roles: [{ role: "readWrite", db: librechatDb }],
});

print(`[init] ${librechatDb}(${process.env.MONGO_LIBRECHAT_USERNAME}) 계정 생성 완료`);
