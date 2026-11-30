import type { EventoSistema, Sessao, UrnaApi } from "@urna/core";

export type Modo = "server" | "simulation";

export interface ApiCliente extends UrnaApi {
  modo: Modo;
  login(login: string, senha: string): Promise<Sessao>;
  logout(): void;
  sessao(): Sessao | null;
  /** Recebe eventos em tempo real (liberação, voto, etc.). Retorna função de cancelamento. */
  assinar(cb: (e: EventoSistema) => void): () => void;
  /** Apenas modo simulação: exportar/importar o arquivo .sqlite do navegador. */
  sim?: {
    exportarBanco(): Promise<Blob>;
    importarBanco(arquivo: File): Promise<void>;
  };
}

const CHAVE = "urna:sessao";
export const sessaoArmazenada = (): Sessao | null => {
  try {
    return JSON.parse(sessionStorage.getItem(CHAVE) ?? "null");
  } catch {
    return null;
  }
};
export const gravarSessao = (s: Sessao | null) => {
  try {
    if (s) sessionStorage.setItem(CHAVE, JSON.stringify(s));
    else sessionStorage.removeItem(CHAVE);
  } catch {
    /* armazenamento indisponível */
  }
};
