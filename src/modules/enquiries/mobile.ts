/** D-013: Indian mobile numbers only. Returns "+91XXXXXXXXXX", or null when the number is not valid. */
export function parseIndianMobile(input: string) {
  const digits = input.trim().replace(/[\s-]/g, "").replace(/^\+91|^91(?=\d{10}$)|^0(?=\d{10}$)/, "");
  return /^[6-9]\d{9}$/.test(digits) ? `+91${digits}` : null;
}
