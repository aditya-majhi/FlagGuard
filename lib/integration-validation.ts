import dns from "node:dns/promises";
import net from "node:net";
import { Octokit } from "@octokit/rest";
import { z } from "zod";

function isPrivateIp(ip: string) {
  if (ip === "127.0.0.1" || ip === "::1") return false;
  if (net.isIPv4(ip)) { const [a, b] = ip.split(".").map(Number); return a === 10 || a === 127 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a === 169 && b === 254; }
  return ip.startsWith("fc") || ip.startsWith("fd") || ip.startsWith("fe80");
}

export async function validateFlagsmithBaseUrl(input: string) {
  const url = new URL(input);
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("Flagsmith URL must use http or https.");
  if (url.username || url.password) throw new Error("Flagsmith URL must not contain credentials.");
  const addresses = await dns.lookup(url.hostname, { all: true });
  const localAllowed = ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
  if (!localAllowed && addresses.some(address => isPrivateIp(address.address))) throw new Error("Flagsmith URL resolves to a private network address and was rejected.");
  const pathname = url.pathname.replace(/\/+$/, "");
  if (!pathname.endsWith("/api/v1")) url.pathname = `${pathname}/api/v1`;
  return url.toString().replace(/\/+$/, "");
}

export async function flagsmithRequest(baseUrl: string, apiKey: string, path: string) {
  const safeBase = await validateFlagsmithBaseUrl(baseUrl);
  const url = new URL(`${safeBase}${path.startsWith("/") ? path : `/${path}`}`);
  for (let redirects = 0; redirects < 3; redirects++) {
    const response = await fetch(url, { headers: { Authorization: `Api-Key ${apiKey}`, Accept: "application/json" }, redirect: "manual", signal: AbortSignal.timeout(10_000) });
    if (response.status >= 300 && response.status < 400) { const location = response.headers.get("location"); if (!location) throw new Error("Flagsmith returned an invalid redirect."); await validateFlagsmithBaseUrl(location); url.href = location; continue; }
    const text = await response.text();
    if (!response.ok) throw new Error(`Flagsmith validation failed (${response.status}): ${text.slice(0, 300)}`);
    try { return JSON.parse(text); } catch { throw new Error("Flagsmith returned HTML instead of JSON. Check the API base URL."); }
  }
  throw new Error("Too many Flagsmith redirects.");
}

export async function validateGitHubToken(token: string) {
  const client = new Octokit({ auth: token, request: { timeout: 10_000 } });
  const { data } = await client.rest.users.getAuthenticated();
  return z.object({ login: z.string() }).parse(data);
}
