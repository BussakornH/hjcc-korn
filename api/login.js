"use strict";
const L = require("./_lib");

/* POST { u, p } -> 200 { u, role, token } | 401 bad | 429 locked.
   The account decides the access level. With no username the password is tried against administrator accounts only,
   so administrators who never needed a username can still sign in. */
module.exports = L.wrap(async (req, res) => {
  if (req.method !== "POST") return L.send(res, 405, { error: "method" });
  if (!L.sameOrigin(req)) return L.send(res, 403, { error: "origin" });
  const b = await L.readJson(req, 4096);
  const p = String(b.p || ""), u = String(b.u || "").trim().toLowerCase();
  if (!p || p.length > 200 || u.length > 40) return L.send(res, 400, { error: "bad" });
  const adminOnly = !u;

  const accounts = await L.db.accounts();
  const wanted = adminOnly ? null : accounts[u] || null;
  /* One bucket per account. A sign-in with no username shares the "*admin" bucket. A username sign-in is always limited by that username's own
     bucket, whatever the account's level: if an admin's name answered from the shared bucket instead, a locked "*admin" bucket would tell a
     stranger which usernames are administrators. Guesses at an admin's name are still ADDED to the shared bucket (extra). */
  const acctKey = adminOnly ? "acct:*admin" : "acct:" + u;
  const net = L.ipNet(L.clientIp(req)), ipKey = "ip:" + net;
  /* Wrong guesses are counted per address, per account from that address, and per account overall. The overall count only refuses
     addresses the account has never signed in from, so strangers cannot use it to keep the owner out. */
  const pairKey = acctKey + "|" + net;
  const extra = !adminOnly && wanted && L.normRole(wanted.role) === "admin" ? ["acct:*admin|" + net, "acct:*admin"] : [];

  /* Every attempt is counted BEFORE the password is checked, and handed back if it turns out not to be a wrong guess. */
  const keys = [ipKey, pairKey, acctKey], giveBack = () => Promise.all(keys.concat(extra).map((k) => L.db.give(k)));
  const [ipN, pairN, acctN] = await Promise.all(keys.concat(extra).map((k) => L.db.fail(k)));
  const overAll = acctN > L.LIMIT_ACCT_ALL && !(await L.isKnown(acctKey, net));
  if (ipN > L.LIMIT_IP || pairN > L.LIMIT_ACCT || overAll) {
    const lockedKey = ipN > L.LIMIT_IP ? ipKey : pairN > L.LIMIT_ACCT ? pairKey : acctKey;
    await giveBack();
    const retry = await L.db.ttl(lockedKey);
    return L.send(res, 429, { error: "locked", retry }, { "Retry-After": String(retry) });
  }

  let hit = null;
  const pool = adminOnly ? Object.entries(accounts).filter(([, a]) => L.normRole(a.role) === "admin") : wanted ? [[u, wanted]] : [];
  for (const [name, a] of pool) if (!hit && (await L.verifyPassword(p, a.hash))) hit = { u: name, role: L.normRole(a.role), hash: a.hash };
  if (!pool.length) await L.verifyPassword(p, await L.dummyHash()); /* an unknown name costs the same time as a real one */

  if (!hit) return L.send(res, 401, { error: "bad" });   /* the wrong guess stays counted */
  /* an account from before the Korean War version that has no place now (a delegate) gets the same answer as a wrong password */
  if (!L.ROLES.includes(hit.role)) { await L.verifyPassword(p, await L.dummyHash()); return L.send(res, 401, { error: "bad" }); }
  /* a right password is not a guess: the shared administrator counts (extra) get this attempt back too */
  await Promise.all([L.db.clear(ipKey), L.db.clear(pairKey), L.db.give(acctKey), L.addKnown(acctKey, net)].concat(extra.map((k) => L.db.give(k))));
  L.send(res, 200, { u: hit.u, role: hit.role, token: L.makeToken(hit.u, hit.role, hit.hash) });
});
