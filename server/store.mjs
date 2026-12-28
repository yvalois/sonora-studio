import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";

export class ServiceError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const previews = [
  { key: "brisa", title: "Brisa del sur", tags: ["Latino", "Acústico"] },
  { key: "orbita", title: "Órbita", tags: ["Electrónica", "Sintetizador"] },
  { key: "azul", title: "Azul de madrugada", tags: ["Jazz", "Piano"] }
];

function selectPreview(prompt) {
  const normalized = prompt.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const preset = normalized.split(":", 1)[0].trim();
  if (preset === "latino acustico") return previews[0];
  if (preset === "electronico / synth") return previews[1];
  if (preset === "jazz / piano") return previews[2];
  if (/jazz|piano|saxo|swing/.test(normalized)) return previews[2];
  if (/electr|sint|synth|techno|house|ambient/.test(normalized)) return previews[1];
  return previews[0];
}

function songFromRow(row, now) {
  const finished = now >= row.ready_at;
  return {
    id: row.id,
    song_id: row.id,
    title: row.title,
    tags: JSON.parse(row.tags),
    status: finished ? "FINISHED" : "GENERATING",
    audio_url: finished ? "/audio/" + row.preview + ".mp3" : "",
    image_url: "/art/" + row.preview + ".svg",
    duration: 12,
    lyrics: row.lyrics,
    ...JSON.parse(row.options ?? "{}")
  };
}

export function openStore(databasePath, now = Date.now) {
  if (databasePath !== ":memory:") mkdirSync(dirname(databasePath), { recursive: true });
  const db = new DatabaseSync(databasePath);
  db.exec([
    "PRAGMA foreign_keys = ON;",
    "PRAGMA busy_timeout = 5000;",
    "CREATE TABLE IF NOT EXISTS account (id INTEGER PRIMARY KEY CHECK (id = 1), balance INTEGER NOT NULL CHECK (balance >= 0));",
    "CREATE TABLE IF NOT EXISTS songs (id TEXT PRIMARY KEY, title TEXT NOT NULL, tags TEXT NOT NULL, preview TEXT NOT NULL, lyrics TEXT NOT NULL, created_at INTEGER NOT NULL, ready_at INTEGER NOT NULL);",
    "CREATE TABLE IF NOT EXISTS song_options (song_id TEXT PRIMARY KEY REFERENCES songs(id), options TEXT NOT NULL);",
    "CREATE TABLE IF NOT EXISTS intents (request_id TEXT PRIMARY KEY, operation TEXT NOT NULL, payload TEXT NOT NULL, response TEXT NOT NULL);"
  ].join("\n"));

  function transaction(action) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = action();
      db.exec("COMMIT");
      return result;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  const insertSong = db.prepare(
    "INSERT INTO songs (id, title, tags, preview, lyrics, created_at, ready_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  );
  transaction(() => {
    db.exec("INSERT OR IGNORE INTO account (id, balance) VALUES (1, 5)");
    const seed = db.prepare(
      "INSERT OR IGNORE INTO songs (id, title, tags, preview, lyrics, created_at, ready_at) VALUES (?, ?, ?, ?, '', ?, ?)"
    );
    const timestamp = now();
    previews.forEach((preview, index) => {
      const created = timestamp - (index + 1) * 1000;
      seed.run("sample-" + preview.key, preview.title, JSON.stringify(preview.tags), preview.key, created, created);
    });
  });

  const balance = () => db.prepare("SELECT balance FROM account WHERE id = 1").get().balance;
  const readIntent = db.prepare("SELECT operation, payload, response FROM intents WHERE request_id = ?");
  const saveIntent = db.prepare("INSERT INTO intents (request_id, operation, payload, response) VALUES (?, ?, ?, ?)");
  const changeBalance = db.prepare("UPDATE account SET balance = balance + ? WHERE id = 1 AND balance + ? >= 0");

  function mutate(requestId, operation, payload, delta, createResult) {
    const serialized = JSON.stringify(payload);
    return transaction(() => {
      const previous = readIntent.get(requestId);
      if (previous) {
        if (previous.operation !== operation || previous.payload !== serialized) {
          throw new ServiceError(409, "Este identificador ya se utilizó con otros datos.");
        }
        return JSON.parse(previous.response);
      }
      if (changeBalance.run(delta, delta).changes !== 1) {
        throw new ServiceError(402, "No tienes créditos suficientes para crear una canción.");
      }
      const result = createResult(balance());
      saveIntent.run(requestId, operation, serialized, JSON.stringify(result));
      return result;
    });
  }

  function listSongs() {
    const timestamp = now();
    const rows = db.prepare(
      "SELECT songs.*, song_options.options FROM songs LEFT JOIN song_options ON songs.id = song_options.song_id " +
      "ORDER BY songs.created_at DESC, songs.rowid DESC"
    ).all();
    return { song: rows.map((row) => songFromRow(row, timestamp)), songsRemaining: balance() };
  }

  function generate(requestId, payload) {
    return mutate(requestId, "generate", payload, -1, (remaining) => {
      const { title, prompt, lyrics, ...options } = payload;
      const preview = selectPreview(prompt);
      const timestamp = now();
      const row = {
        options: JSON.stringify(options),
        id: randomUUID(), title: title.trim(), tags: JSON.stringify(preview.tags),
        preview: preview.key, lyrics: lyrics ?? "", created_at: timestamp, ready_at: timestamp + 1800
      };
      insertSong.run(row.id, row.title, row.tags, row.preview, row.lyrics, row.created_at, row.ready_at);
      db.prepare("INSERT INTO song_options VALUES (?, ?)").run(row.id, row.options);
      return { generatedSong: [songFromRow(row, timestamp)], songsRemaining: remaining };
    });
  }

  function receipt(requestId) {
    const prior = readIntent.get(requestId);
    if (prior?.operation !== "purchase") return null;
    return { payload: JSON.parse(prior.payload), response: JSON.parse(prior.response) };
  }

  function purchase(requestId, payload, credits = 5) {
    return mutate(requestId, "purchase", payload, credits, (remaining) => ({ songsRemaining: remaining }));
  }

  return { listSongs, generate, purchase, receipt, close: () => db.close() };
}
