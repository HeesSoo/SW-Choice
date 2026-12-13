type DatabaseEnvironment = Record<string, string | undefined>;

function validDatabaseName(name: string) {
  return name.length > 0 && name.length < 64 && !/[\0/\\."$]/.test(name);
}

function withDevSuffix(name: string) {
  return name.endsWith("Dev") ? name : `${name}Dev`;
}

export function resolveDatabaseName(env: DatabaseEnvironment = process.env) {
  const baseName = env.MONGODB_DB_NAME?.trim();
  const developmentName = env.MONGODB_DB_NAME_DEVELOPMENT?.trim();
  const productionName = env.MONGODB_DB_NAME_PRODUCTION?.trim();
  // #61: Vercel은 Preview 배포도 NODE_ENV=production으로 돈다. Production이 아닌 Vercel 배포는
  // 개발 DB를 쓰고, 어떤 변수를 쓰든 이름이 Dev로 끝나게 해 운영 DB에 들어가지 않게 한다.
  const vercelEnv = env.VERCEL_ENV?.trim();
  const isVercelNonProduction = Boolean(vercelEnv) && vercelEnv !== "production";
  const isDevelopment = env.NODE_ENV === "development" || isVercelNonProduction;

  let name: string | undefined;
  if (isVercelNonProduction) {
    const source = developmentName || baseName || productionName;
    name = source ? withDevSuffix(source) : undefined;
  } else {
    const configuredName = isDevelopment ? developmentName : productionName;
    name = configuredName || (isDevelopment && baseName ? `${baseName}Dev` : baseName);
  }

  if (!name) {
    throw new Error(isDevelopment
      ? "MONGODB_DB_NAME_DEVELOPMENT 또는 MONGODB_DB_NAME 환경 변수가 필요합니다."
      : "MONGODB_DB_NAME_PRODUCTION 또는 MONGODB_DB_NAME 환경 변수가 필요합니다.");
  }
  if (!validDatabaseName(name)) throw new Error("MongoDB 데이터베이스 이름이 올바르지 않습니다.");
  return name;
}
