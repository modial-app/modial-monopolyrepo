# basinsync

To test local changes to `orbitinghail/graft` in basinsync on macOS, run `pnpm graft:build:mac` from this directory, then start the Hono server with `pnpm dev` or `pnpm start`. The `/graft/status` route loads the rebuilt `../../orbitinghail/graft/target/debug/libgraft_ext.dylib` and verifies that Graft is usable through Node SQLite.
