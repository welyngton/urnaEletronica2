import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { abrirSqliteNode } from "@urna/core/node";
import { criarApp } from "./app";

const porta = Number(process.env.PORT ?? 3333);
const arquivo = resolve(process.env.URNA_DB ?? "./data/urna.sqlite");
mkdirSync(dirname(arquivo), { recursive: true });

const { db, fechar } = abrirSqliteNode(arquivo);
const { app } = await criarApp({
  db,
  logger: true,
  demo: process.env.URNA_DEMO !== "0",
  permitirSimulacao: process.env.URNA_SIMULACAO !== "0",
  corsOrigin: process.env.CORS_ORIGIN ?? true,
});

await app.listen({ port: porta, host: process.env.HOST ?? "0.0.0.0" });
console.log(`\n  Urna Eletrônica 2 — servidor em http://localhost:${porta}\n  Banco: ${arquivo}\n  Logins de demonstração: admin/admin e mesario/mesario\n`);

for (const sinal of ["SIGINT", "SIGTERM"] as const) {
  process.on(sinal, async () => {
    await app.close();
    fechar();
    process.exit(0);
  });
}
