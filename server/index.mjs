import express from "express";
import { existsSync, realpathSync } from "node:fs";
import { extname, isAbsolute, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { openStore, ServiceError } from "./store.mjs";

import { createAuth } from "./auth.mjs";
import { installBilling } from "./billing.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const validId = (value) => typeof value === "string" && /^[A-Za-z0-9_-]{1,100}$/.test(value);

function invalid(message = "Los datos enviados no son válidos.") {
  throw new ServiceError(400, message);
}

function validateObject(body, keys) {
  if (!body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).some((key) => !keys.includes(key)) || !validId(body.requestId)) invalid();
}

function generationInput(body) {
  const limits = { mode: 6, style: 80, instruments: 180, voice: 40, idea: 500 };
  validateObject(body, ["requestId", "title", "prompt", "lyrics", "instrumental", ...Object.keys(limits)]);
  const options = {};
  for (const [key, length] of Object.entries(limits)) {
    if (body[key] === undefined) continue;
    if (typeof body[key] !== "string" || body[key].length > length) invalid();
    options[key] = body[key];
  }
  if (options.mode !== undefined && !["lyrics", "idea"].includes(options.mode)) invalid();
  if (typeof body.title !== "string" || !body.title.trim() || body.title.length > 100 ||
      typeof body.prompt !== "string" || !body.prompt.trim() || body.prompt.length > 500 ||
      (body.lyrics !== undefined && (typeof body.lyrics !== "string" || body.lyrics.length > 3000)) ||
      (body.instrumental !== undefined && typeof body.instrumental !== "boolean")) {
    invalid("Revisa el título, el estilo y la letra de la canción.");
  }
  return {
    title: body.title, prompt: body.prompt, lyrics: body.lyrics ?? "", instrumental: body.instrumental ?? false, ...options
  };
}

function localRequest(request, response, next) {
  response.set({
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
      "img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; object-src 'none'; " +
      "base-uri 'self'; frame-ancestors 'none'; form-action 'self'"
  });
  const host = request.headers.host?.toLowerCase();
  const port = request.socket.localPort;
  const allowed = host === "127.0.0.1:" + port || host === "localhost:" + port;
  const origin = request.headers.origin;
  const site = request.headers["sec-fetch-site"];
  // Links may open the studio shell from another site. Its API remains same-origin.
  const entry = request.method === "GET" && request.headers["sec-fetch-mode"] === "navigate" &&
    request.headers["sec-fetch-dest"] === "document" &&
    (["/", "/generator", "/libreria", "/pricing", "/payment", "/payment/success", "/auth/login",
      "/auth/register", "/auth/verify", "/auth/google/callback"].includes(request.path) ||
      /^\/songpage\/[a-zA-Z0-9_-]+$/.test(request.path));
  if (!allowed || (origin && origin !== "http://" + host) || (!entry && site && !["same-origin", "none"].includes(site))) {
    return response.status(403).json({ error: "Solo se permiten solicitudes desde la aplicación local." });
  }
  next();
}

function safeFile(directory, path) {
  if (!existsSync(directory)) return false;
  const candidate = resolve(directory, "." + path);
  if (!existsSync(candidate)) return false;
  const rel = relative(realpathSync(directory), realpathSync(candidate));
  return rel !== ".." && !rel.startsWith(".." + (process.platform === "win32" ? "\\" : "/")) && !isAbsolute(rel);
}

export function createApp({
  databasePath = resolve(root, ".local", "sonora.sqlite"),
  distDirectory = resolve(root, "dist"),
  now = Date.now
} = {}) {
  const memory = databasePath === ":memory:";
  const auth = createAuth(memory ? databasePath : databasePath + ".accounts.sqlite", now);
  const workspaces = new Map();

  function getStore(request) {
    const user = auth.identify(request);
    const expected = request.get("X-Studio-Account");
    if (!user || !validId(user.id) || (expected && user.id !== expected)) {
      throw new ServiceError(401, "La sesión cambió. Vuelve a iniciar sesión.");
    }
    // The original library is reserved for the guest profile. All other filenames use
    // opaque identifiers issued on the server, never user names or request parameters.
    if (!workspaces.has(user.id)) {
      const path = memory || user.id === "demo" ? databasePath : databasePath + "." + user.id + ".sqlite";
      workspaces.set(user.id, openStore(path, now));
    }
    return workspaces.get(user.id);
  }
  const app = express();
  app.disable("x-powered-by");
  app.use(localRequest);
  app.use("/api", (request, response, next) => {
    response.set("Cache-Control", "no-store");
    if (request.method === "POST" && !request.is("application/json")) {
      return response.status(400).json({ error: "Se requiere un cuerpo JSON." });
    }
    next();
  });
  app.use("/api", express.json({ limit: "16kb", strict: true }));

  app.use("/api/auth", auth.router);
  app.get("/api/song/get-songs", (request, response) => response.json(getStore(request).listSongs()));
  app.post("/api/song/generate-custom", (request, response) => {
    const store = getStore(request);
    const payload = generationInput(request.body);
    response.json(store.generate(request.body.requestId, payload));
  });
  installBilling(app, getStore);
  app.use("/api", (_request, response) => response.status(404).json({ error: "Ruta no encontrada." }));

  app.use((request, response, next) => {
    let path;
    try {
      path = decodeURIComponent(request.path);
    } catch {
      return response.status(400).json({ error: "Ruta inválida." });
    }
    if (path.includes("\\") || path.includes("\0") || path.split("/").some((segment) => segment.startsWith("."))) {
      return response.status(404).json({ error: "Archivo no encontrado." });
    }
    if (existsSync(resolve(distDirectory, "." + path)) && !safeFile(distDirectory, path)) {
      return response.status(404).json({ error: "Archivo no encontrado." });
    }
    next();
  });
  app.use(express.static(distDirectory, { index: false, dotfiles: "deny" }));
  app.get("*", (request, response, next) => {
    if (!extname(request.path) && request.accepts("html") && safeFile(distDirectory, "/index.html")) {
      return response.sendFile(resolve(distDirectory, "index.html"));
    }
    next();
  });
  app.use((_request, response) => response.status(404).json({ error: "Recurso no encontrado." }));
  app.use((error, _request, response, _next) => {
    if (error instanceof ServiceError) return response.status(error.status).json({ error: error.message });
    if (error.type === "entity.parse.failed" || error.type === "entity.too.large" || error instanceof URIError) {
      return response.status(400).json({ error: "El cuerpo JSON no es válido o supera el límite." });
    }
    return response.status(500).json({ error: "No se pudo completar la operación local." });
  });
  function close() {
    for (const store of workspaces.values()) store.close();
    workspaces.clear();
    auth.close();
  }
  return { app, close };
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const service = createApp();
  const server = service.app.listen(8781, "127.0.0.1", () => {
    console.log("Sonora Studio local: http://127.0.0.1:8781");
  });
  function stop() {
    server.close(() => service.close());
  }
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
}
