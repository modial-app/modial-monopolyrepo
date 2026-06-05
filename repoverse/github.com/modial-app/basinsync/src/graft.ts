import { mkdirSync } from "node:fs";
import { DatabaseSync, type DatabaseSyncOptions } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

const defaultExtensionPath = resolve(
  __dirname,
  "../../../orbitinghail/graft/target/debug/libgraft_ext.dylib",
);

export type GraftRemote =
  | { type: "memory" }
  | { type: "fs"; root: string }
  | {
      type: "s3_compatible";
      bucket: string;
      prefix?: string;
      endpoint?: string;
      region?: string;
      access_key_id?: string;
      secret_access_key?: string;
      session_token?: string;
      disable_config_load?: boolean;
    };

export type GraftClientConfigInput = {
  extensionPath?: string;
  dataDir?: string;
  database?: string;
  remote?: GraftRemote;
};

export type GraftClientConfig = {
  extensionPath: string;
  dataDir: string;
  database: string;
  remote: GraftRemote;
};

export type GraftStatus = {
  ok: true;
  extensionPath: string;
  token: string;
  remote: GraftRemote;
  status: unknown[];
};

export type GraftClient = {
  config: GraftClientConfig;
  open(database?: string, options?: DatabaseSyncOptions): DatabaseSync;
  status(): GraftStatus;
};

const defaultConfig = {
  extensionPath: process.env.GRAFT_EXTENSION_PATH ?? defaultExtensionPath,
  dataDir: process.env.GRAFT_DATA_DIR ?? resolve(process.cwd(), ".graft/data"),
  database: "main",
  remote: {
    type: "s3_compatible",
    bucket: process.env.GRAFT_REMOTE_BUCKET ?? "basinsync-bucket",
    endpoint: process.env.GRAFT_REMOTE_ENDPOINT ?? "http://localhost:8333",
    access_key_id: process.env.AWS_ACCESS_KEY_ID ?? "anonymous",
    secret_access_key: process.env.AWS_SECRET_ACCESS_KEY ?? "insecure",
    region: process.env.AWS_REGION ?? "us-east-1",
    disable_config_load: true,
  },
} satisfies GraftClientConfigInput;

let loadedExtensionPath: string | null = null;
let registrationDb: DatabaseSync | null = null;

function normalizeConfig(config: GraftClientConfigInput = {}): GraftClientConfig {
  const merged = {
    ...defaultConfig,
    ...config,
    remote: config.remote ?? defaultConfig.remote,
  };

  if (merged.remote.type === "fs" && !merged.remote.root) {
    throw new Error("Graft filesystem remote requires a root");
  }

  return merged;
}

function databaseUri(token: string, database: string): string {
  if (database.startsWith("file:") || database.includes("/") || database.includes("?")) {
    throw new Error("Graft database names must be bare tags, not file paths or URIs");
  }

  return `file:${database}?vfs=graft&token=${token}`;
}

function ensureRegistrationDb(config: GraftClientConfig): DatabaseSync {
  if (loadedExtensionPath) {
    if (loadedExtensionPath !== config.extensionPath) {
      throw new Error("Graft is already loaded from a different extension path");
    }
    if (!registrationDb) {
      throw new Error("Graft registration database was unexpectedly closed");
    }
    return registrationDb;
  }

  const db = new DatabaseSync(":memory:", { allowExtension: true });
  db.loadExtension(config.extensionPath);
  loadedExtensionPath = config.extensionPath;
  registrationDb = db;
  return db;
}

function createToken(): string {
  return `graft_${randomUUID().replaceAll("-", "_")}`;
}

function registerConfig(config: GraftClientConfig): string {
  mkdirSync(config.dataDir, { recursive: true });

  const token = createToken();
  const configJson = JSON.stringify({
    data_dir: config.dataDir,
    remote: config.remote,
  });
  ensureRegistrationDb(config)
    .prepare("SELECT graft_register_config(?, ?)")
    .all(token, configJson);

  return token;
}

export function createGraftClient(config: GraftClientConfigInput = {}): GraftClient {
  const resolvedConfig = normalizeConfig(config);
  let token: string | null = null;

  function ensureToken(): string {
    token ??= registerConfig(resolvedConfig);
    return token;
  }

  return {
    config: resolvedConfig,

    open(database = resolvedConfig.database, options = {}) {
      return new DatabaseSync(databaseUri(ensureToken(), database), options);
    },

    status() {
      const db = this.open();
      try {
        const rows = db.prepare("PRAGMA graft_status").all();

        return {
          ok: true,
          extensionPath: resolvedConfig.extensionPath,
          token: ensureToken(),
          remote: resolvedConfig.remote,
          status: rows.map((row) => Object.values(row)[0]),
        };
      } finally {
        db.close();
      }
    },
  };
}

export const graft = createGraftClient();

export function graftStatus() {
  return graft.status();
}
