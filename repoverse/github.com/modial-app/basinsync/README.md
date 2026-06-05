# basinsync

This service is written in TypeScript and compiled with `tsgo` via `@typescript/native-preview`.

To test local changes to `orbitinghail/graft` in basinsync on macOS, run `pnpm graft:build:mac` from this directory, then start the Elysia server with `pnpm dev` or `pnpm start`. The `/graft/status` route loads the rebuilt `../../orbitinghail/graft/target/debug/libgraft_ext.dylib` and verifies that Graft is usable through Node SQLite.

Graft clients are configured in code with `createGraftClient({ ... })`. The TypeScript wrapper loads the SQLite extension, registers the client's config with the extension's `graft_register_config` SQL function, and opens `node:sqlite` with only the database tag and opaque `token` in the SQLite URI.

Run `pnpm test` to compile with `tsgo` and execute the Vitest integration tests. The Graft S3 prefix test defaults to the local Seaweed endpoint and bucket, and can be pointed elsewhere with `GRAFT_TEST_S3_ENDPOINT`, `GRAFT_TEST_S3_BUCKET`, `GRAFT_TEST_S3_ACCESS_KEY_ID`, `GRAFT_TEST_S3_SECRET_ACCESS_KEY`, and `GRAFT_TEST_S3_REGION`.
