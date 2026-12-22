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
    r = await fetch(url, { method, headers: { "Content-Type": "application/json", Authorization: "Bearer " + token() }, body: body === undefined ? undefined : JSON.stringify(body), cache: "no-store" });
  } catch (e) { return { status: 0, json: { error: "offline" } }; }
  let json = null; try { json = await r.json(); } catch (e) { /* empty answer */ }
  if (r.status === 401 && url !== "/api/login") signOut(true);
  return { status: r.status, json: json || {} };
}
/* who is signed in, or null */
export async function me() { if (!token()) return null; const r = await call("GET", "/api/me"); return r.status === 200 ? r.json : null; }
export const home = (role) => (role === "viewer" ? "/viewer.html" : "/app.html#map");
