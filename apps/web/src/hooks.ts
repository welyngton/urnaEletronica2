import { useCallback, useEffect, useRef, useState } from "react";
import type { EventoSistema } from "@urna/core";
import { api } from "./api";

export function mensagemErro(e: unknown): string {
  return e instanceof Error ? e.message : "Erro inesperado.";
}

/** Carrega dados assíncronos e permite recarregar. */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [dados, setDados] = useState<T | undefined>();
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const seq = useRef(0);

  const recarregar = useCallback(async () => {
    const meu = ++seq.current;
    setCarregando(true);
    try {
      const r = await fnRef.current();
      if (meu === seq.current) {
        setDados(r);
        setErro(null);
      }
    } catch (e) {
      if (meu === seq.current) setErro(mensagemErro(e));
    } finally {
      if (meu === seq.current) setCarregando(false);
    }
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => void recarregar(), deps);
  return { dados, erro, carregando, recarregar, setDados };
}

/** Executa cb a cada evento em tempo real. */
export function useEventos(cb: (e: EventoSistema) => void) {
  const ref = useRef(cb);
  ref.current = cb;
  useEffect(() => api.assinar((e) => ref.current(e)), []);
}

export function useLocalStorage<T>(chave: string, inicial: T) {
  const [v, setV] = useState<T>(() => {
    try {
      const s = localStorage.getItem(chave);
      return s ? (JSON.parse(s) as T) : inicial;
    } catch {
      return inicial;
    }
  });
  const set = useCallback(
    (n: T) => {
      setV(n);
      try {
        localStorage.setItem(chave, JSON.stringify(n));
      } catch {
        /* ignore */
      }
    },
    [chave],
  );
  return [v, set] as const;
}

export const fmtData = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—");
export const fmtHora = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
