// mongodb 컨테이너가 healthy(정상 기동) 상태가 된 뒤, mongodb-init-replset 컨테이너가 1회 실행하는 스크립트.
// --replSet 옵션은 컨테이너 최초 기동 시 자동으로 root 계정을 만들고 init/ 스크립트를 실행하는
// 단계에서는 (mongo 공식 이미지가) 일부러 빼고 실행되기 때문에, rs.initiate()를 대신 호출해줄
// 별도 스텝이 필요하다. rs.status()가 성공하면(이미 초기화됨) 아무것도 하지 않으므로,
// docker compose up을 반복 실행해도 안전하다(idempotent).
try {
  rs.status();
  print("[rs-init] 이미 초기화됨, 건너뜀");
} catch (e) {
  // 호스트 머신(127.0.0.1:MONGO_PORT)에서 실제로 접속 가능한 주소를 멤버로 등록해야
  // replicaSet 옵션을 쓰는 드라이버가 재접속(재검색) 시에도 정상적으로 연결을 유지한다.
  const host = `127.0.0.1:${process.env.MONGO_PORT}`;
  rs.initiate({ _id: "rs0", members: [{ _id: 0, host }] });
  print(`[rs-init] rs0 초기화 완료 (host: ${host})`);
}
