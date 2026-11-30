import initSqlJs from "sql.js";
import { adaptarSqlJs } from "../src/adapters/sqljs";
import { abrirSqliteNode } from "../src/adapters/node";
import { UrnaService } from "../src/service";
import type { EventoSistema } from "../src/types";

export type Motor = "node:sqlite" | "sql.js";

export async function criarServico(motor: Motor, demo = true) {
  const eventos: EventoSistema[] = [];
  let db;
  if (motor === "node:sqlite") db = abrirSqliteNode(":memory:").db;
  else {
    const SQL = await initSqlJs();
    db = adaptarSqlJs(new SQL.Database());
  }
  const svc = new UrnaService(db, { emitir: (e) => eventos.push(e), permitirSimulacao: true });
  await svc.inicializar({ demo });
  return { svc, db, eventos };
}
