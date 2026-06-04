import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { graftStatus } from "./graft.js";

const app = new Hono();

app.get("/", (c) => c.json({ ok: true, service: "basinsync" }));
app.get("/health", (c) => c.json({ status: "ok" }));
app.get("/graft/status", () => Response.json(graftStatus()));

const port = Number(process.env.PORT ?? 3000);

serve({
  fetch: app.fetch,
  port,
});

console.log(`basinsync server listening on http://localhost:${port}`);
