import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { abrirSqliteNode } from "@urna/core/node";
import { criarApp } from "../src/app";

let ctx: Awaited<ReturnType<typeof criarApp>>;
let tokenAdmin = "";
let tokenMesario = "";

beforeAll(async () => {
  ctx = await criarApp({ db: abrirSqliteNode(":memory:").db, pastaWeb: "/nao-existe" });
  const l = async (login: string, senha: string) => (await ctx.app.inject({ method: "POST", url: "/api/login", payload: { login, senha } })).json();
  tokenAdmin = (await l("admin", "admin")).token;
  tokenMesario = (await l("mesario", "mesario")).token;
});
afterAll(() => ctx.app.close());

const rpc = (metodo: string, args: unknown[] = [], token?: string) =>
  ctx.app.inject({ method: "POST", url: `/api/rpc/${metodo}`, payload: { args }, headers: token ? { authorization: `Bearer ${token}` } : {} });

describe("API RPC", () => {
  it("login inválido retorna 401", async () => {
    const r = await ctx.app.inject({ method: "POST", url: "/api/login", payload: { login: "admin", senha: "x" } });
    expect(r.statusCode).toBe(401);
  });
  it("métodos admin exigem token de admin", async () => {
    expect((await rpc("listarPartidos")).statusCode).toBe(401);
    expect((await rpc("listarPartidos", [], tokenMesario)).statusCode).toBe(403);
    const ok = await rpc("listarPartidos", [], tokenAdmin);
    expect(ok.statusCode).toBe(200);
    expect(ok.json().resultado.length).toBeGreaterThan(3);
  });
  it("urna é pública; mesário acessa seu terminal", async () => {
    expect((await rpc("estadoUrna", [1, 1])).json().resultado.eleicao.nome).toContain("Municipal");
    expect((await rpc("estadoMesario", [1, 1], tokenMesario)).statusCode).toBe(200);
  });
  it("erros de negócio viram 400 com mensagem", async () => {
    const r = await rpc("salvarPartido", [{ numero: 5, sigla: "X", nome: "Y", coligacaoId: null, novo: true }], tokenAdmin);
    expect(r.statusCode).toBe(400);
    expect(r.json().erro).toMatch(/2 dígitos/);
  });
  it("método inexistente e prototype pollution são rejeitados", async () => {
    expect((await rpc("constructor", [], tokenAdmin)).statusCode).toBe(404);
    expect((await rpc("__proto__", [], tokenAdmin)).statusCode).toBe(404);
  });
  it("fluxo mesário→urna via HTTP", async () => {
    const el = (await rpc("listarEleitores", [{ zona: 1, secao: 2 }], tokenAdmin)).json().resultado[0];
    const am = (await rpc("amostraSimulada", [el.id, "D1", "boa"], tokenMesario)).json().resultado;
    expect((await rpc("verificarBiometria", [1, 2, el.id, am], tokenMesario)).json().resultado.ok).toBe(true);
    const lib = (await rpc("liberarEleitor", [1, 2, el.id, "BIOMETRIA"], tokenMesario)).json().resultado;
    const est = (await rpc("estadoUrna", [1, 2])).json().resultado;
    expect(est.liberacao.id).toBe(lib.id);
    const v = await rpc("registrarVoto", [lib.id, [{ cargo: "Vereador", tipo: "BRANCO" }, { cargo: "Prefeito", tipo: "NULO" }]]);
    expect(v.statusCode).toBe(200);
    expect((await rpc("estadoUrna", [1, 2])).json().resultado.liberacao).toBeNull();
  });
});
