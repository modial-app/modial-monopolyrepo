import { mkdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

const defaultExtensionPath = resolve(
  __dirname,
  "../../../orbitinghail/graft/target/debug/libgraft_ext.dylib",
);

const extensionPath = process.env.GRAFT_EXTENSION_PATH ?? defaultExtensionPath;
const dataDir = process.env.GRAFT_DATA_DIR ?? resolve(process.cwd(), ".graft/data");

let graftLoaded = false;

function ensureGraftLoaded() {
  if (graftLoaded) {
    return;
  }

  process.env.GRAFT_DATA_DIR ??= dataDir;
  process.env.GRAFT_REMOTE__TYPE ??= "memory";
  mkdirSync(process.env.GRAFT_DATA_DIR, { recursive: true });

  const db = new DatabaseSync(":memory:", { allowExtension: true });
  try {
    db.loadExtension(extensionPath);
    graftLoaded = true;
  } finally {
    db.close();
  }
}

export function graftStatus() {
  ensureGraftLoaded();

  const db = new DatabaseSync("file:main?vfs=graft");
  try {
    const rows = db.prepare("PRAGMA graft_status").all();

    return {
      ok: true,
      extensionPath,
      status: rows.map((row) => Object.values(row)[0]),
    };
  } finally {
    db.close();
  }
}
