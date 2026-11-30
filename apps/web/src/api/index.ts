import { criarApiHttp } from "./http";
import { criarApiLocal } from "./local";
import type { ApiCliente } from "./tipos";

/** Modo definido em tempo de build: VITE_MODE=simulation (GitHub Pages) ou server (Node + SQLite). */
export const MODO = import.meta.env.VITE_MODE === "server" ? "server" : "simulation";
export const api: ApiCliente = MODO === "server" ? criarApiHttp() : criarApiLocal();
export type { ApiCliente } from "./tipos";
