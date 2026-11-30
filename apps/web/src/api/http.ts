import { ErroNegocio, METODOS, type EventoSistema, type Sessao } from "@urna/core";
import { gravarSessao, sessaoArmazenada, type ApiCliente } from "./tipos";

const BASE = (import.meta.env.VITE_API_URL ?? "") + "/api";

async function chamar<T>(url: string, corpo: unknown, token?: string): Promise<T> {
  let resp: Response;
  try {
    resp = await fetch(BASE + url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(corpo),
    });
  } catch {
    throw new ErroNegocio("Não foi possível conectar ao servidor.", "REDE");
  }
  const dados = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    if (resp.status === 401 && token) gravarSessao(null);
    throw new ErroNegocio(dados.erro ?? `Erro ${resp.status}`, dados.codigo ?? String(resp.status));
  }
  return dados as T;
}

/** Transporte HTTP: chama o servidor Node (Fastify) por RPC, com JWT e eventos via SSE. */
export function criarApiHttp(): ApiCliente {
  const ouvintes = new Set<(e: EventoSistema) => void>();
  let fonte: EventSource | null = null;

  const garantirSSE = () => {
    if (fonte) return;
    fonte = new EventSource(BASE + "/eventos");
    fonte.onmessage = (m) => {
      try {
        const e = JSON.parse(m.data) as EventoSistema;
        ouvintes.forEach((cb) => cb(e));
      } catch {
        /* ignora */
      }
    };
  };

  const base = {
    modo: "server" as const,
    async login(login: string, senha: string): Promise<Sessao> {
      const s = await chamar<Sessao>("/login", { login, senha });
      gravarSessao(s);
      return s;
    },
    logout: () => gravarSessao(null),
    sessao: sessaoArmazenada,
    assinar(cb: (e: EventoSistema) => void) {
      ouvintes.add(cb);
      garantirSSE();
      return () => {
        ouvintes.delete(cb);
        if (!ouvintes.size && fonte) {
          fonte.close();
          fonte = null;
        }
      };
    },
  };

  return new Proxy(base, {
    get(alvo, prop: string) {
      if (prop in alvo) return (alvo as any)[prop];
      if (!(prop in METODOS)) return undefined;
      return async (...args: unknown[]) => {
        const r = await chamar<{ resultado: unknown }>(`/rpc/${prop}`, { args }, sessaoArmazenada()?.token);
        return r.resultado;
      };
    },
  }) as unknown as ApiCliente;
}
