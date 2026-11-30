/** Interface mínima de banco SQLite síncrono. Implementada por node:sqlite (servidor) e sql.js (navegador). */
export type SqlValue = string | number | null | Uint8Array;
export type Row = Record<string, any>;

export interface SqlDb {
  all<T = Row>(sql: string, params?: SqlValue[]): T[];
  get<T = Row>(sql: string, params?: SqlValue[]): T | undefined;
  run(sql: string, params?: SqlValue[]): { changes: number; lastId: number };
  exec(sql: string): void;
  /** Executa fn dentro de uma transação (BEGIN/COMMIT/ROLLBACK). Aceita aninhamento via SAVEPOINT. */
  transaction<T>(fn: () => T): T;
}

/** Controle de transações compartilhado entre as implementações. */
export function criarTransacao(execRaw: (sql: string) => void) {
  let nivel = 0;
  return function transaction<T>(fn: () => T): T {
    const nome = `sp_${nivel}`;
    execRaw(nivel === 0 ? "BEGIN IMMEDIATE" : `SAVEPOINT ${nome}`);
    nivel++;
    try {
      const r = fn();
      nivel--;
      execRaw(nivel === 0 ? "COMMIT" : `RELEASE ${nome}`);
      return r;
    } catch (e) {
      nivel--;
      execRaw(nivel === 0 ? "ROLLBACK" : `ROLLBACK TO ${nome}; RELEASE ${nome}`);
      throw e;
    }
  };
}
