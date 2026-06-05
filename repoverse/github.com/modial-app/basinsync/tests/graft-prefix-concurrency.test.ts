import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { createGraftClient, type GraftClientConfigInput } from "../src/graft.js";

const tempDirs: string[] = [];

function makeTempDir(label: string): string {
  const dir = mkdtempSync(join(tmpdir(), `basinsync-${label}-`));
  tempDirs.push(dir);
  return dir;
}

afterAll(() => {
  for (const dir of tempDirs) {
    rmSync(dir, { force: true, recursive: true });
  }
});

type WorkerResult = {
  label: string;
  prefix: string;
  selectedPrefix: string;
  statusCount: number;
};

function configFor(label: string, prefix: string): GraftClientConfigInput {
  return {
    dataDir: makeTempDir(label),
    database: `${label}-main`,
    remote: {
      type: "s3_compatible",
      bucket: process.env.GRAFT_TEST_S3_BUCKET ?? "basinsync-bucket",
      prefix,
      endpoint:
        process.env.GRAFT_TEST_S3_ENDPOINT ??
        process.env.GRAFT_REMOTE_ENDPOINT ??
        "http://localhost:8333",
      access_key_id:
        process.env.GRAFT_TEST_S3_ACCESS_KEY_ID ??
        process.env.AWS_ACCESS_KEY_ID ??
        "anonymous",
      secret_access_key:
        process.env.GRAFT_TEST_S3_SECRET_ACCESS_KEY ??
        process.env.AWS_SECRET_ACCESS_KEY ??
        "insecure",
      region: process.env.GRAFT_TEST_S3_REGION ?? process.env.AWS_REGION ?? "us-east-1",
      disable_config_load: true,
    },
  };
}

function runGraftClient(label: string, prefix: string): WorkerResult {
  const config = configFor(label, prefix);
  const client = createGraftClient(config);
  const db = client.open();

  try {
    db.exec("CREATE TABLE IF NOT EXISTS markers (label TEXT PRIMARY KEY, prefix TEXT NOT NULL)");
    db.prepare("INSERT OR REPLACE INTO markers (label, prefix) VALUES (?, ?)").run(
      label,
      prefix,
    );
    const rows = db.prepare("SELECT prefix FROM markers WHERE label = ?").all(label);
    const status = db.prepare("PRAGMA graft_status").all();

    return {
      label,
      prefix,
      selectedPrefix: rows[0]?.prefix as string,
      statusCount: status.length,
    };
  } finally {
    db.close();
  }
}

describe("Graft S3 prefix isolation", () => {
  it("runs two Graft databases in the same process with different S3 bucket prefixes", async () => {
    const runId = `${Date.now()}-${process.pid}`;
    const [first, second] = await Promise.all([
      Promise.resolve().then(() => runGraftClient("first", `vitest/${runId}/first`)),
      Promise.resolve().then(() => runGraftClient("second", `vitest/${runId}/second`)),
    ]);

    expect(first).toMatchObject({
      label: "first",
      prefix: `vitest/${runId}/first`,
      selectedPrefix: `vitest/${runId}/first`,
    });
    expect(second).toMatchObject({
      label: "second",
      prefix: `vitest/${runId}/second`,
      selectedPrefix: `vitest/${runId}/second`,
    });
    expect(first.statusCount).toBeGreaterThan(0);
    expect(second.statusCount).toBeGreaterThan(0);
  });
});
