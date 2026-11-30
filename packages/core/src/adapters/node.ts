import type { DatabaseSync as DatabaseSyncType } from "node:sqlite";
import { criarTransacao, type SqlDb, type SqlValue } from "../db";

/** Abre um banco SQLite com o módulo nativo node:sqlite (Node >= 22.13). Use ":memory:" para testes. */
export function abrirSqliteNode(arquivo: string): { db: SqlDb; fechar: () => void } {
  // getBuiltinModule evita que bundlers/vitest tentem resolver "node:sqlite" como pacote
  const { DatabaseSync } = (process as any).getBuiltinModule("node:sqlite") as typeof import("node:sqlite");
  const raw: DatabaseSyncType = new DatabaseSync(arquivo);
  raw.exec("PRAGMA journal_mode = WAL");
  raw.exec("PRAGMA foreign_keys = ON");
  const exec = (sql: string) => raw.exec(sql);
  const db: SqlDb = {
    all: <T>(sql: string, params: SqlValue[] = []) => raw.prepare(sql).all(...(params as any[])) as T[],
    get: <T>(sql: string, params: SqlValue[] = []) => raw.prepare(sql).get(...(params as any[])) as T | undefined,
    run(sql, params = []) {
      const r = raw.prepare(sql).run(...(params as any[]));
      return { changes: Number(r.changes), lastId: Number(r.lastInsertRowid) };
    },
    exec,
    transaction: criarTransacao(exec),
  };
  return { db, fechar: () => raw.close() };
}
