export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { validateKycCryptoAtStartup } = await import("./lib/kyc-crypto");
    validateKycCryptoAtStartup();
  }
}
