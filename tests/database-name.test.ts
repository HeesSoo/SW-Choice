import { describe, expect, it } from "vitest";
import { resolveDatabaseName } from "../lib/mongodb/database-name";

describe("MongoDB 환경별 데이터베이스 선택", () => {
  it("개발 환경에서는 개발 전용 이름을 사용한다", () => {
    expect(resolveDatabaseName({ NODE_ENV: "development", MONGODB_DB_NAME: "swchoice", MONGODB_DB_NAME_DEVELOPMENT: "swchoiceDev" })).toBe("swchoiceDev");
  });

  it("개발 전용 이름이 없으면 기본 이름에 Dev를 붙인다", () => {
    expect(resolveDatabaseName({ NODE_ENV: "development", MONGODB_DB_NAME: "swchoice" })).toBe("swchoiceDev");
  });

  it("운영 환경에서는 운영 전용 이름을 사용한다", () => {
    expect(resolveDatabaseName({ NODE_ENV: "production", MONGODB_DB_NAME: "legacy", MONGODB_DB_NAME_PRODUCTION: "swchoice" })).toBe("swchoice");
  });

  it("테스트를 포함한 비개발 환경은 기본 이름을 호환값으로 사용한다", () => {
    expect(resolveDatabaseName({ NODE_ENV: "test", MONGODB_DB_NAME: "swchoice" })).toBe("swchoice");
  });

  it("허용되지 않는 데이터베이스 이름을 거부한다", () => {
    expect(() => resolveDatabaseName({ NODE_ENV: "production", MONGODB_DB_NAME: "bad/name" })).toThrow("올바르지 않습니다");
  });
});
