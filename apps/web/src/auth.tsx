import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import type { Perfil, Sessao } from "@urna/core";
import { api } from "./api";

interface Ctx {
  sessao: Sessao | null;
  entrar(login: string, senha: string): Promise<Sessao>;
  sair(): void;
}
const AuthCtx = createContext<Ctx>(null as never);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sessao, setSessao] = useState<Sessao | null>(() => api.sessao());
  const entrar = useCallback(async (l: string, s: string) => {
    const r = await api.login(l, s);
    setSessao(r);
    return r;
  }, []);
  const sair = useCallback(() => {
    api.logout();
    setSessao(null);
  }, []);
  const v = useMemo(() => ({ sessao, entrar, sair }), [sessao, entrar, sair]);
  return <AuthCtx.Provider value={v}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);

/** Exige login; "mesario" aceita também admin. */
export function RequireAuth({ perfil, children }: { perfil: Perfil; children: ReactNode }) {
  const { sessao } = useAuth();
  const loc = useLocation();
  const ok = sessao && (perfil === "mesario" || sessao.usuario.perfil === "admin");
  if (!ok) return <Navigate to={`/login?perfil=${perfil}&volta=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  return <>{children}</>;
}
