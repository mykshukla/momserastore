/**
 * The visitor's IP address, for rate limits and login history. Only one header is trusted: the one
 * the hosting proxy sets itself (Railway sets X-Real-IP). X-Forwarded-For is never read, because a
 * visitor can send their own and dodge the limits. CLIENT_IP_HEADER changes the header if the
 * hosting changes (for example "cf-connecting-ip" behind Cloudflare).
 */
export function clientIpFrom(get: (name: string) => string | null, headerName = process.env.CLIENT_IP_HEADER || "x-real-ip") {
  const value = get(headerName.toLowerCase())?.split(",")[0]?.trim();
  return value ? value.slice(0, 100) : null;
}
