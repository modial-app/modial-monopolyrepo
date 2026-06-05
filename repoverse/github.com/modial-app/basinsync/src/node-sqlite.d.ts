declare module "node:sqlite" {
  export type DatabaseSyncOptions = {
    allowExtension?: boolean;
    enableDoubleQuotedStringLiterals?: boolean;
    enableForeignKeyConstraints?: boolean;
    readOnly?: boolean;
    timeout?: number;
  };

  export type StatementResultingChanges = {
    changes: number;
    lastInsertRowid: number | bigint;
  };

  export class StatementSync {
    all(...anonymousParameters: unknown[]): Record<string, unknown>[];
    run(...anonymousParameters: unknown[]): StatementResultingChanges;
  }

  export class DatabaseSync {
    constructor(location: string, options?: DatabaseSyncOptions);
    close(): void;
    exec(sql: string): void;
    loadExtension(path: string): void;
    prepare(sql: string): StatementSync;
  }
}
