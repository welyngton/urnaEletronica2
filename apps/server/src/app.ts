import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import Fastify, { type FastifyReply } from "fastify";
import cors from "@fastify/cors";
import jwt from "@fastify/jwt";
import fastifyStatic from "@fastify/static";
import { ErroNegocio, METODOS, UrnaService, permitido, type EventoSistema, type NomeMetodo, type SqlDb } from "@urna/core";

export interface OpcoesApp {
  db: SqlDb;
  /** Pasta com o build do frontend (modo servidor). Se existir, é servida em "/". */
  pastaWeb?: string;
  permitirSimulacao?: boolean;
  demo?: boolean;
  corsOrigin?: string | boolean;
  logger?: boolean;
}

export async function criarApp(o: OpcoesApp) {
  const app = Fastify({ logger: o.logger ?? false, bodyLimit: 2 * 1024 * 1024 });
  const clientes = new Set<FastifyReply>();

  const emitir = (e: EventoSistema) => {
    const msg = `data: ${JSON.stringify(e)}\n\n`;
    for (const c of clientes) c.raw.write(msg);
  };

  const svc = new UrnaService(o.db, { emitir, permitirSimulacao: o.permitirSimulacao ?? true });
  await svc.inicializar({ demo: o.demo ?? true });

  // segredo do JWT persistido no banco (gerado uma vez)
  let segredo = o.db.get<{ valor: string }>("SELECT valor FROM meta WHERE chave='jwt_secret'")?.valor;
  if (!segredo) {
    segredo = randomBytes(32).toString("hex");
    o.db.run("INSERT INTO meta (chave, valor) VALUES ('jwt_secret', ?)", [segredo]);
  }

  await app.register(cors, { origin: o.corsOrigin ?? true });
  await app.register(jwt, { secret: segredo, sign: { expiresIn: "12h" } });

  app.setErrorHandler((err: any, _req, reply) => {
    if (err instanceof ErroNegocio) return reply.code(err.codigo === "AUTH" ? 401 : 400).send({ erro: err.message, codigo: err.codigo });
    if (err.validation || err.statusCode === 400) return reply.code(400).send({ erro: "Requisição inválida." });
    app.log.error(err);
    // regras de integridade do SQLite viram mensagens amigáveis
    if (/FOREIGN KEY|CHECK constraint|UNIQUE constraint/i.test(String(err?.message))) return reply.code(400).send({ erro: "Operação não permitida pelas regras de integridade dos dados." });
    return reply.code(500).send({ erro: "Erro interno do servidor." });
  });

  app.get("/api/saude", async () => ({ ok: true, modo: "servidor" }));

  // limitação simples de tentativas de login por IP
  const tentativas = new Map<string, { n: number; ate: number }>();
  app.post("/api/login", async (req, reply) => {
    const ip = req.ip;
    const t = tentativas.get(ip);
    if (t && t.n >= 8 && t.ate > Date.now()) return reply.code(429).send({ erro: "Muitas tentativas. Aguarde um minuto." });
    const { login, senha } = (req.body ?? {}) as { login?: string; senha?: string };
    try {
      const usuario = await svc.autenticar(String(login ?? ""), String(senha ?? ""));
      tentativas.delete(ip);
      const token = app.jwt.sign({ id: usuario.id, perfil: usuario.perfil, login: usuario.login });
      return { token, usuario };
    } catch (e) {
      const atual = t && t.ate > Date.now() ? t : { n: 0, ate: Date.now() + 60_000 };
      atual.n++;
      tentativas.set(ip, atual);
      throw e;
    }
  });

  app.post<{ Params: { metodo: string }; Body: { args?: unknown[] } }>("/api/rpc/:metodo", async (req, reply) => {
    const nome = req.params.metodo as NomeMetodo;
    const def = Object.prototype.hasOwnProperty.call(METODOS, nome) ? METODOS[nome] : undefined;
    if (!def) return reply.code(404).send({ erro: "Método desconhecido." });
    let perfil: "admin" | "mesario" | null = null;
    if (def.perfil !== "publico") {
      try {
        const p = (await req.jwtVerify()) as { perfil: "admin" | "mesario" };
        perfil = p.perfil;
      } catch {
        return reply.code(401).send({ erro: "Sessão expirada. Entre novamente.", codigo: "AUTH" });
      }
      if (!permitido(def.perfil, perfil)) return reply.code(403).send({ erro: "Sem permissão para esta operação." });
    }
    const args = Array.isArray(req.body?.args) ? req.body!.args! : [];
    const resultado = await (svc as any)[nome](...args);
    return { resultado: resultado ?? null };
  });

  // eventos em tempo real (Server-Sent Events)
  app.get("/api/eventos", (req, reply) => {
    reply.hijack();
    reply.raw.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
      "Access-Control-Allow-Origin": "*",
    });
    reply.raw.write(": conectado\n\n");
    clientes.add(reply);
    const ping = setInterval(() => reply.raw.write(": ping\n\n"), 25_000);
    req.raw.on("close", () => {
      clearInterval(ping);
      clientes.delete(reply);
    });
  });

  const pasta = o.pastaWeb ?? resolve(dirname(fileURLToPath(import.meta.url)), "../../web/dist");
  if (existsSync(pasta)) await app.register(fastifyStatic, { root: pasta });

  app.addHook("onClose", async () => {
    for (const c of clientes) c.raw.end();
  });

  return { app, svc };
}
