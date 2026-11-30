import initSqlJs, { type Database, type SqlJsStatic } from "sql.js";
import wasmUrl from "sql.js/dist/sql-wasm.wasm?url";
import { ErroNegocio, METODOS, UrnaService, permitido, type EventoSistema, type NomeMetodo, type Sessao, type SqlDb } from "@urna/core";
import { adaptarSqlJs } from "@urna/core/sqljs";
import { gravarSessao, sessaoArmazenada, type ApiCliente } from "./tipos";

/**
 * MODO SIMULAÇÃO — tudo roda no navegador:
 *  - o mesmo UrnaService do servidor, sobre SQLite compilado em WebAssembly (sql.js);
 *  - o arquivo .sqlite é persistido no IndexedDB;
 *  - várias abas (mesário, urna, admin) compartilham o banco: cada operação adquire um Web Lock,
 *    recarrega o banco do IndexedDB se outra aba o alterou, executa e persiste;
 *  - eventos em tempo real viajam por BroadcastChannel.
 */
const IDB_NOME = "urna-simulacao";
const IDB_STORE = "kv";
const IDB_CHAVE = "sqlite";
const LS_VERSAO = "urna:sim:versao";
const CANAL = "urna-sim-eventos";

function abrirIdb(): Promise<IDBDatabase> {
  return new Promise((ok, falha) => {
    const r = indexedDB.open(IDB_NOME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(IDB_STORE);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => falha(r.error);
  });
}
async function idbLer(): Promise<Uint8Array | null> {
  const db = await abrirIdb();
  return new Promise((ok, falha) => {
    const q = db.transaction(IDB_STORE).objectStore(IDB_STORE).get(IDB_CHAVE);
    q.onsuccess = () => ok((q.result as Uint8Array) ?? null);
    q.onerror = () => falha(q.error);
  });
}
async function idbGravar(bytes: Uint8Array | null): Promise<void> {
  const db = await abrirIdb();
  return new Promise((ok, falha) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    if (bytes) tx.objectStore(IDB_STORE).put(bytes, IDB_CHAVE);
    else tx.objectStore(IDB_STORE).delete(IDB_CHAVE);
    tx.oncomplete = () => ok();
    tx.onerror = () => falha(tx.error);
  });
}

/** Fallback sem Web Locks (navegadores muito antigos): serializa dentro da própria aba. */
let filaLocal: Promise<unknown> = Promise.resolve();
async function comTrava<T>(fn: () => Promise<T>): Promise<T> {
  if (typeof navigator !== "undefined" && "locks" in navigator) return navigator.locks.request("urna-sim", fn) as Promise<T>;
  const p = filaLocal.then(fn, fn);
  filaLocal = p.catch(() => undefined);
  return p;
}

class Runtime {
  private SQL!: SqlJsStatic;
  private raw!: Database;
  private versao = "";
  private pronto?: Promise<void>;
  private eventosPendentes: EventoSistema[] = [];
  readonly ouvintes = new Set<(e: EventoSistema) => void>();
  private canal = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(CANAL) : null;
  svc!: UrnaService;

  /** Delegação para sempre usar o Database atual (ele é recriado ao sincronizar com outra aba). */
  private adaptador!: SqlDb;
  private dbProxy: SqlDb = {
    all: (s, p) => this.adaptador.all(s, p),
    get: (s, p) => this.adaptador.get(s, p),
    run: (s, p) => this.adaptador.run(s, p),
    exec: (s) => this.adaptador.exec(s),
    transaction: (fn) => this.adaptador.transaction(fn),
  };

  constructor() {
    if (this.canal) this.canal.onmessage = (m) => this.ouvintes.forEach((cb) => cb(m.data as EventoSistema));
  }

  iniciar(): Promise<void> {
    this.pronto ??= comTrava(async () => {
      this.SQL = await initSqlJs({ locateFile: () => wasmUrl });
      const bytes = await idbLer();
      this.abrir(bytes);
      this.svc = new UrnaService(this.dbProxy, { permitirSimulacao: true, emitir: (e) => this.eventosPendentes.push(e) });
      await this.svc.inicializar({ demo: true });
      if (!bytes) await this.persistir();
      this.versao = localStorage.getItem(LS_VERSAO) ?? "";
    });
    return this.pronto;
  }

  private abrir(bytes: Uint8Array | null) {
    this.raw?.close();
    this.raw = bytes ? new this.SQL.Database(bytes) : new this.SQL.Database();
    this.raw.run("PRAGMA foreign_keys = ON");
    this.adaptador = adaptarSqlJs(this.raw);
  }

  private async sincronizar() {
    const v = localStorage.getItem(LS_VERSAO) ?? "";
    if (v !== this.versao) {
      this.abrir(await idbLer());
      this.versao = v;
    }
  }

  private async persistir() {
    const bytes = this.raw.export(); // export() reabre o banco e perde PRAGMAs
    this.raw.run("PRAGMA foreign_keys = ON");
    await idbGravar(bytes);
    this.versao = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(LS_VERSAO, this.versao);
  }

  async executar<T>(nome: NomeMetodo | "autenticar", args: unknown[], escrita: boolean): Promise<T> {
    await this.iniciar();
    return comTrava(async () => {
      await this.sincronizar();
      this.eventosPendentes = [];
      try {
        const r = await (this.svc as any)[nome](...args);
        if (escrita) await this.persistir();
        for (const e of this.eventosPendentes) {
          this.canal?.postMessage(e);
          this.ouvintes.forEach((cb) => cb(e));
        }
        return r as T;
      } catch (e: any) {
        if (e instanceof ErroNegocio) throw e;
        if (/FOREIGN KEY|CHECK constraint|UNIQUE constraint/i.test(String(e?.message))) throw new ErroNegocio("Operação não permitida pelas regras de integridade dos dados.");
        throw e;
      } finally {
        this.eventosPendentes = [];
      }
    });
  }

  async exportar(): Promise<Blob> {
    await this.iniciar();
    return comTrava(async () => {
      await this.sincronizar();
      return new Blob([this.raw.export() as BlobPart], { type: "application/vnd.sqlite3" });
    });
  }

  async importar(arquivo: File): Promise<void> {
    await this.iniciar();
    const bytes = new Uint8Array(await arquivo.arrayBuffer());
    // valida o arquivo antes de substituir o banco atual
    const teste = new this.SQL.Database(bytes);
    try {
      const r = teste.exec("SELECT COUNT(*) FROM sqlite_master WHERE name IN ('eleicao','eleitor','voto','usuario')");
      if (Number(r[0]?.values[0]?.[0]) < 4) throw new ErroNegocio("Arquivo inválido: não parece um banco da Urna Eletrônica.");
    } catch (e) {
      if (e instanceof ErroNegocio) throw e;
      throw new ErroNegocio("Arquivo inválido: não é um banco SQLite.");
    } finally {
      teste.close();
    }
    await comTrava(async () => {
      this.abrir(bytes);
      await this.persistir();
    });
    const e: EventoSistema = { tipo: "dados" };
    this.canal?.postMessage(e);
    this.ouvintes.forEach((cb) => cb(e));
  }
}

/** Transporte local: mesma API do servidor, mas sobre o SQLite do navegador. */
export function criarApiLocal(): ApiCliente {
  const rt = new Runtime();

  const base = {
    modo: "simulation" as const,
    async login(login: string, senha: string): Promise<Sessao> {
      const usuario = await rt.executar<Sessao["usuario"]>("autenticar", [login, senha], false);
      const s: Sessao = { token: crypto.randomUUID(), usuario };
      gravarSessao(s);
      return s;
    },
    logout: () => gravarSessao(null),
    sessao: sessaoArmazenada,
    assinar(cb: (e: EventoSistema) => void) {
      rt.ouvintes.add(cb);
      return () => rt.ouvintes.delete(cb);
    },
    sim: { exportarBanco: () => rt.exportar(), importarBanco: (f: File) => rt.importar(f) },
  };

  return new Proxy(base, {
    get(alvo, prop: string) {
      if (prop in alvo) return (alvo as any)[prop];
      if (!(prop in METODOS)) return undefined;
      const def = METODOS[prop as NomeMetodo];
      return async (...args: unknown[]) => {
        // as mesmas regras de perfil do servidor (aqui apenas para manter o comportamento idêntico)
        if (!permitido(def.perfil, sessaoArmazenada()?.usuario.perfil ?? null)) throw new ErroNegocio("Sessão expirada. Entre novamente.", "AUTH");
        const r = await rt.executar(prop as NomeMetodo, args, def.escrita);
        if (prop === "resetarDados") gravarSessao(null);
        return r ?? null;
      };
    },
  }) as unknown as ApiCliente;
}
