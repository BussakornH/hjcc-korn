/* Talking to the server. The session token lives in this tab only, unless "Keep me signed in" put it in localStorage. */
const TK = "kw-token";
export const token = () => { try { return sessionStorage.getItem(TK) || localStorage.getItem(TK) || ""; } catch (e) { return ""; } };
export function keep(t, long) {
  try { sessionStorage.removeItem(TK); localStorage.removeItem(TK); (long ? localStorage : sessionStorage).setItem(TK, t); } catch (e) { /* storage blocked */ }
}
export function signOut(ended) {
  try { sessionStorage.removeItem(TK); localStorage.removeItem(TK); if (ended) sessionStorage.setItem("kw-ended", "1"); } catch (e) { /* storage blocked */ }
  location.replace("/");
}
export async function call(method, url, body) {
  let r;
  try {
    /* a line that went dead without saying so must not hold the page up for minutes */
    r = await fetch(url, { signal: AbortSignal.timeout(method === "GET" ? 8000 : 20000), method, headers: { "Content-Type": "application/json", Authorization: "Bearer " + token() }, body: body === undefined ? undefined : JSON.stringify(body), cache: "no-store" });
  } catch (e) { return { status: 0, json: { error: "offline" } }; }
  let json = null; try { json = await r.json(); } catch (e) { /* empty answer */ }
  if (r.status === 401 && url !== "/api/login") signOut(true);
  return { status: r.status, json: json || (r.status >= 500 ? { error: "server" } : {}) };
}
/* who is signed in, or null when nobody is. undefined: the server could not say */
export async function me() { if (!token()) return null; const r = await call("GET", "/api/me"); return r.status === 200 ? r.json : r.status === 401 ? null : undefined; }
/* asks until the server answers: a server that is down for a moment signs nobody out. waiting() is called after each try that failed */
export async function meForSure(waiting) { for (;;) { const m = await me(); if (m !== undefined) return m; waiting(); await new Promise((r) => setTimeout(r, 3000)); } }
export const home = (role) => ({ viewer: "/viewer.html", delegate: "/delegate.html" })[role] || "/app.html#map";
