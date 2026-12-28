import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { promisify } from "node:util";
import express from "express";

const derive = promisify(scrypt);
const sessionLifetime = 24 * 60 * 60 * 1000;
const challengeLifetime = 10 * 60 * 1000;
const cookieName = "sonora_session";
const cookieOptions = { httpOnly: true, sameSite: "strict", path: "/" };
const demo = { id: "demo", name: "Estudio de muestra", email: "demo@sonora.example" };
const googleAccounts = {
  studio: { name: "Luna Estudio", email: "luna.google@sonora.example" },
  composer: { name: "Sol Compositor", email: "sol.google@sonora.example" }
};

const token = () => randomBytes(32).toString("base64url");
const digest = value => createHash("sha256").update(value).digest("hex");
const publicUser = row => ({ id: row.id, name: row.name, email: row.email });
const fail = (res, status, error) => res.status(status).json({ error });

export function createAuth(databasePath, now = Date.now) {
  if (databasePath !== ":memory:") mkdirSync(dirname(databasePath), { recursive: true });
  const db = new DatabaseSync(databasePath);
  db.exec(`
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
      salt TEXT, password_hash TEXT
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS challenges (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL, salt TEXT NOT NULL,
      password_hash TEXT NOT NULL, code_hash TEXT NOT NULL, expires INTEGER NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS google_tickets (
      token_hash TEXT PRIMARY KEY, account TEXT NOT NULL, expires INTEGER NOT NULL
    );
  `);
  const router = express.Router();
  const userByEmail = db.prepare("SELECT * FROM users WHERE email = ?");
  const userById = db.prepare("SELECT * FROM users WHERE id = ?");
  const challengeById = db.prepare("SELECT * FROM challenges WHERE id = ?");
  const cookieToken = req => {
    const entry = (req.headers.cookie || "").split(";").map(part => part.trim())
      .find(part => part.startsWith(cookieName + "="));
    const value = entry?.slice(cookieName.length + 1);
    return value && /^[A-Za-z0-9_-]{43}$/.test(value) ? value : null;
  };

  function identify(req) {
    const value = cookieToken(req);
    if (!value) return null;
    const session = db.prepare("SELECT user_id FROM sessions WHERE token_hash = ? AND expires > ?")
      .get(digest(value), now());
    if (!session) return null;
    if (session.user_id === demo.id) return { ...demo };
    const user = userById.get(session.user_id);
    return user ? publicUser(user) : null;
  }

  function revoke(req) {
    const value = cookieToken(req);
    if (value) db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(digest(value));
  }

  function establish(req, res, user) {
    revoke(req);
    const value = token();
    const expires = now() + sessionLifetime;
    db.prepare("DELETE FROM sessions WHERE expires <= ?").run(now());
    db.prepare("INSERT INTO sessions VALUES (?, ?, ?)").run(digest(value), user.id, expires);
    res.cookie(cookieName, value, { ...cookieOptions, maxAge: sessionLifetime });
    return res.json({ user: publicUser(user) });
  }

  router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (req.method === "POST") {
      const origin = req.get("origin");
      if (req.get("sec-fetch-site") === "cross-site") return fail(res, 403, "Origen no permitido.");
      if (origin) {
        try {
          if (new URL(origin).host !== req.get("host")) return fail(res, 403, "Origen no permitido.");
        } catch { return fail(res, 403, "Origen no permitido."); }
      }
      if (!req.is("application/json")) return fail(res, 415, "Se requiere JSON.");
    }
    next();
  });

  const handler = fn => (req, res, next) => Promise.resolve().then(() => fn(req, res)).catch(next);
  router.get("/session", (req, res) => res.json({ user: identify(req) }));
  router.post("/demo", handler((req, res) => establish(req, res, demo)));
  router.post("/logout", handler((req, res) => {
    revoke(req);
    res.clearCookie(cookieName, cookieOptions);
    return res.json({ user: null });
  }));

  function makeCode() {
    return String(randomInt(100000, 1000000));
  }
  function sendChallenge(res, row, status = 200) {
    let code;
    do { code = makeCode(); } while (row.code_hash && digest(row.id + code) === row.code_hash);
    db.prepare("UPDATE challenges SET code_hash = ?, expires = ?, attempts = 0 WHERE id = ?")
      .run(digest(row.id + code), now() + challengeLifetime, row.id);
    return res.status(status).json({ challengeId: row.id, email: row.email, localCode: code });
  }

  router.post("/register", handler(async (req, res) => {
    const { name, email, password, terms } = req.body || {};
    const cleanName = typeof name === "string" ? name.trim() : "";
    const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
    if (cleanName.length < 2 || cleanName.length > 80 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.length > 254 ||
        typeof password !== "string" || password.length < 8 || password.length > 128 || terms !== true) {
      return fail(res, 400, "Revisa tus datos y acepta los términos locales.");
    }
    if (cleanEmail.endsWith("@sonora.example") || userByEmail.get(cleanEmail)) {
      return fail(res, 409, "Este correo ya está registrado o está reservado.");
    }
    const salt = randomBytes(16).toString("hex");
    const passwordHash = (await derive(password, salt, 64)).toString("hex");
    const id = token();
    db.prepare("DELETE FROM challenges WHERE expires <= ? OR email = ?").run(now(), cleanEmail);
    db.prepare("INSERT INTO challenges (id, name, email, salt, password_hash, code_hash, expires) VALUES (?, ?, ?, ?, ?, '', 0)")
      .run(id, cleanName, cleanEmail, salt, passwordHash);
    return sendChallenge(res, { id, email: cleanEmail }, 201);
  }));

  router.post("/resend", handler((req, res) => {
    const id = typeof req.body?.challengeId === "string" ? req.body.challengeId : "";
    const row = challengeById.get(id);
    if (!row) return fail(res, 400, "La solicitud ya no está disponible. Regístrate de nuevo.");
    return sendChallenge(res, row);
  }));

  router.post("/verify", handler((req, res) => {
    const { challengeId, code } = req.body || {};
    if (typeof challengeId !== "string" || typeof code !== "string" || !/^\d{6}$/.test(code)) {
      return fail(res, 400, "Introduce el código de seis dígitos.");
    }
    const row = challengeById.get(challengeId);
    if (!row || row.expires <= now() || row.attempts >= 5) {
      return fail(res, 400, "El código caducó. Solicita uno nuevo.");
    }
    if (digest(row.id + code) !== row.code_hash) {
      db.prepare("UPDATE challenges SET attempts = attempts + 1 WHERE id = ?").run(row.id);
      return fail(res, 400, "El código no es correcto.");
    }
    if (userByEmail.get(row.email)) return fail(res, 409, "Este correo ya está registrado.");
    const user = { id: token(), name: row.name, email: row.email };
    db.prepare("INSERT INTO users VALUES (?, ?, ?, ?, ?)").run(user.id, user.name, user.email, row.salt, row.password_hash);
    db.prepare("DELETE FROM challenges WHERE id = ?").run(row.id);
    return establish(req, res, user);
  }));

  router.post("/login", handler(async (req, res) => {
    const { email, password } = req.body || {};
    if (typeof email !== "string" || email.length > 254 || typeof password !== "string" || password.length > 128) {
      return fail(res, 401, "Correo o contraseña incorrectos.");
    }
    const user = userByEmail.get(email.trim().toLowerCase());
    const hash = await derive(password, user?.salt || "00000000000000000000000000000000", 64);
    const expected = user?.password_hash ? Buffer.from(user.password_hash, "hex") : Buffer.alloc(64);
    if (!timingSafeEqual(hash, expected) || !user?.password_hash) {
      return fail(res, 401, "Correo o contraseña incorrectos.");
    }
    return establish(req, res, user);
  }));

  router.post("/google/start", handler((req, res) => {
    const account = req.body?.account;
    if (typeof account !== "string" || !Object.hasOwn(googleAccounts, account)) {
      return fail(res, 400, "Selecciona una cuenta simulada.");
    }
    const ticket = token();
    db.prepare("DELETE FROM google_tickets WHERE expires <= ?").run(now());
    db.prepare("INSERT INTO google_tickets VALUES (?, ?, ?)").run(digest(ticket), account, now() + challengeLifetime);
    return res.json({ ticket });
  }));

  router.post("/google/callback", handler((req, res) => {
    const ticket = req.body?.ticket;
    if (typeof ticket !== "string") return fail(res, 400, "La solicitud simulada no es válida.");
    const row = db.prepare("SELECT * FROM google_tickets WHERE token_hash = ? AND expires > ?").get(digest(ticket), now());
    if (!row || !Object.hasOwn(googleAccounts, row.account)) return fail(res, 400, "La solicitud simulada caducó.");
    db.prepare("DELETE FROM google_tickets WHERE token_hash = ?").run(digest(ticket));
    const profile = googleAccounts[row.account];
    let user = userByEmail.get(profile.email);
    if (!user) {
      user = { id: token(), ...profile };
      db.prepare("INSERT INTO users (id, name, email) VALUES (?, ?, ?)").run(user.id, user.name, user.email);
    }
    return establish(req, res, user);
  }));

  return { router, identify, close: () => db.close() };
}
