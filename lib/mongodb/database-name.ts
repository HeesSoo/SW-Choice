type DatabaseEnvironment = Record<string, string | undefined>;

function validDatabaseName(name: string) {
  return name.length > 0 && name.length < 64 && !/[\0/\\."$]/.test(name);
}

export function resolveDatabaseName(env: DatabaseEnvironment = process.env) {
  const baseName = env.MONGODB_DB_NAME?.trim();
  const isDevelopment = env.NODE_ENV === "development";
  const configuredName = isDevelopment
    ? env.MONGODB_DB_NAME_DEVELOPMENT?.trim()
    : env.MONGODB_DB_NAME_PRODUCTION?.trim();
  const name = configuredName || (isDevelopment && baseName ? `${baseName}Dev` : baseName);

  if (!name) {
    throw new Error(isDevelopment
      ? "MONGODB_DB_NAME_DEVELOPMENT 또는 MONGODB_DB_NAME 환경 변수가 필요합니다."
      : "MONGODB_DB_NAME_PRODUCTION 또는 MONGODB_DB_NAME 환경 변수가 필요합니다.");
  }
  if (!validDatabaseName(name)) throw new Error("MongoDB 데이터베이스 이름이 올바르지 않습니다.");
  return name;
}
