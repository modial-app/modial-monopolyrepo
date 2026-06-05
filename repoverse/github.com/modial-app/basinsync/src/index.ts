import { node } from "@elysiajs/node";
import { Elysia } from "elysia";
import { graftStatus } from "./graft.js";

const port = Number(process.env.PORT ?? 3000);

new Elysia({ adapter: node() })
  .get("/", () => ({ ok: true, service: "basinsync" }))
  .get("/health", () => ({ status: "ok" }))
  .get("/graft/status", () => graftStatus())
  .listen(port);

console.log(`basinsync server listening on http://localhost:${port}`);
