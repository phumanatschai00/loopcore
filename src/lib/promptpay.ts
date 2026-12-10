/**
 * EMVCo Thai PromptPay QR Payload Generator (with strict 0-THB suppression).
 * Never generates a QR payload when amount <= 0 or promptPayId is missing/invalid.
 */

function tlv(tag: string, value: string): string {
  const len = String(value.length).padStart(2, "0");
  return `${tag}${len}${value}`;
}

function crc16Ccitt(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    crc ^= input.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function formatPromptPayTarget(rawId: string): { tag: string; value: string } | null {
  const digits = rawId.replace(/\D/g, "");
  if (digits.length === 10 && digits.startsWith("0")) {
    // Mobile number -> 0066 + 9 digits
    return { tag: "01", value: `0066${digits.slice(1)}` };
  }
  if (digits.length === 13) {
    // National ID or Tax ID
    return { tag: "02", value: digits };
  }
  if (digits.length === 15) {
    // e-Wallet ID
    return { tag: "03", value: digits };
  }
  return null;
}

export function canDisplayPromptPayQr(
  promptPayId: string | null | undefined,
  amount: number
): boolean {
  if (!Number.isFinite(amount) || amount <= 0) return false;
  if (!promptPayId || !promptPayId.trim()) return false;
  return formatPromptPayTarget(promptPayId) !== null;
}

export function buildPromptPayPayload(
  promptPayId: string | null | undefined,
  amount: number
): string | null {
  if (!canDisplayPromptPayQr(promptPayId, amount)) {
    return null;
  }

  const target = formatPromptPayTarget(promptPayId!);
  if (!target) return null;

  const merchantInfo = tlv("00", "A000000677010111") + tlv(target.tag, target.value);
  const formattedAmount = amount.toFixed(2);

  const payloadWithoutCrc =
    tlv("00", "01") + // Payload Format Indicator
    tlv("01", "12") + // Dynamic QR (per-order amount)
    tlv("29", merchantInfo) + // PromptPay Merchant Account Info
    tlv("53", "764") + // THB Currency
    tlv("54", formattedAmount) + // Transaction Amount
    tlv("58", "TH") + // Country Code
    "6304"; // CRC tag + length

  return payloadWithoutCrc + crc16Ccitt(payloadWithoutCrc);
}
