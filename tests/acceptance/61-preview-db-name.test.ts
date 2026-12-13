import { describe, expect, it } from "vitest";
import { resolveDatabaseName } from "../../lib/mongodb/database-name";

// #61: Vercel은 Preview 배포도 NODE_ENV=production으로 돈다. develop(Preview) 배포는 개발 DB를 써야 한다.
describe("#61 Vercel 배포 환경별 DB 이름", () => {
  it("1. Preview 배포는 개발 전용 이름을 쓴다", () => {
    expect(resolveDatabaseName({ NODE_ENV: "production", VERCEL_ENV: "preview", MONGODB_DB_NAME: "swchoice", MONGODB_DB_NAME_DEVELOPMENT: "swchoiceDev", MONGODB_DB_NAME_PRODUCTION: "swchoice" })).toBe("swchoiceDev");
  });

  it("2. Preview 배포에 개발 전용 이름이 없으면 기본 이름에 Dev를 붙인다", () => {
    expect(resolveDatabaseName({ NODE_ENV: "production", VERCEL_ENV: "preview", MONGODB_DB_NAME: "swchoice" })).toBe("swchoiceDev");
  });

  it("3. Preview 배포는 운영 전용 이름만 있어도 운영 DB를 고르지 않는다", () => {
    expect(() => resolveDatabaseName({ NODE_ENV: "production", VERCEL_ENV: "preview", MONGODB_DB_NAME_PRODUCTION: "swchoice" })).toThrow("MONGODB_DB_NAME_DEVELOPMENT");
  });

  it("4. Production 배포는 지금처럼 운영 이름을 쓴다", () => {
    expect(resolveDatabaseName({ NODE_ENV: "production", VERCEL_ENV: "production", MONGODB_DB_NAME: "legacy", MONGODB_DB_NAME_PRODUCTION: "swchoice" })).toBe("swchoice");
  });

  it("5. VERCEL_ENV가 없으면 지금 동작 그대로", () => {
    expect(resolveDatabaseName({ NODE_ENV: "production", MONGODB_DB_NAME_PRODUCTION: "swchoice" })).toBe("swchoice");
    expect(resolveDatabaseName({ NODE_ENV: "development", MONGODB_DB_NAME: "swchoice" })).toBe("swchoiceDev");
  });
});
