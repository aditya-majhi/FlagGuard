export function assertLocalRequest(request: Request) {
  if (process.env.NODE_ENV === "production") throw new Error("LOCAL_ONLY");
  const host = new URL(request.url).hostname.toLowerCase();
  if (!["localhost", "127.0.0.1", "::1"].includes(host)) throw new Error("LOCAL_ONLY");
}
