import type { Database } from "sql.js";
import { criarTransacao, type SqlDb, type SqlValue } from "../db";

/** Adaptador de sql.js (SQLite compilado para WebAssembly) para a interface SqlDb. */
export function adaptarSqlJs(db: Database): SqlDb {
  const exec = (sql: string) => db.exec(sql);
  const all = <T>(sql: string, params: SqlValue[] = []): T[] => {
    const stmt = db.prepare(sql);
    try {
      stmt.bind(params as any);
      const out: T[] = [];
      while (stmt.step()) out.push(stmt.getAsObject() as T);
      return out;
    } finally {
      stmt.free();
    }
  };
  return {
    all,
    get: <T>(sql: string, params?: SqlValue[]) => all<T>(sql, params)[0],
    run(sql, params = []) {
      db.run(sql, params as any);
      const changes = db.getRowsModified();
      const r = db.exec("SELECT last_insert_rowid() AS id");
      return { changes, lastId: Number(r[0]?.values[0]?.[0] ?? 0) };
    },
    exec,
    transaction: criarTransacao(exec),
  };
}
