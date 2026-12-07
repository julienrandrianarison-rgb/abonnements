const enc = new TextEncoder();
async function hmac(data: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(process.env.AUTH_SECRET || "dev"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  return btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/[+/=]/g, "");
}
export async function creerSession(email: string) {
  const payload = `${email}|${Date.now() + 8 * 3600e3}`;
  return `${btoa(payload)}.${await hmac(payload)}`;
}
export async function verifierSession(token?: string) {
  if (!token) return false;
  const [b, sig] = token.split(".");
  try { const p = atob(b); return sig === (await hmac(p)) && Number(p.split("|")[1]) > Date.now(); } catch { return false; }
}
