export function isOAuthLoginEnabledServer(): boolean {
  const serverFlag = process.env.ENABLE_OAUTH_LOGIN;
  const publicFlag = process.env.NEXT_PUBLIC_ENABLE_OAUTH_LOGIN;

  if (serverFlag === "true" || publicFlag === "true") {
    return true;
  }
  if (process.env.NODE_ENV !== "production") {
    return serverFlag !== "false" && publicFlag !== "false";
  }
  return false;
}

export function isOAuthLoginEnabledClient(): boolean {
  const publicFlag = process.env.NEXT_PUBLIC_ENABLE_OAUTH_LOGIN;

  if (publicFlag === "true") {
    return true;
  }
  if (process.env.NODE_ENV !== "production") {
    return publicFlag !== "false";
  }
  return false;
}
