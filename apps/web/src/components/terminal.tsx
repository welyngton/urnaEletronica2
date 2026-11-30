import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import type { Secao } from "@urna/core";
import { api } from "../api";
import { useAsync, useEventos, useLocalStorage } from "../hooks";

export interface SecaoAtiva {
  zona: number;
  secao: number;
}

/** Seção (zona/seção) do terminal: vem da URL (?z=&s=), do navegador ou da primeira cadastrada. */
export function useSecaoTerminal(chave: string) {
  const [params, setParams] = useSearchParams();
  const [salva, salvar] = useLocalStorage<SecaoAtiva | null>(chave, null);
  const { dados: secoes, recarregar } = useAsync<Secao[]>(() => api.listarSecoes(), []);
  useEventos((e) => (e.tipo === "dados" ? void recarregar() : undefined));

  const ativa = useMemo<SecaoAtiva | null>(() => {
    const z = Number(params.get("z"));
    const s = Number(params.get("s"));
    if (z > 0 && s > 0) return { zona: z, secao: s };
    if (salva) return salva;
    return secoes?.[0] ? { zona: secoes[0].zona, secao: secoes[0].numero } : null;
  }, [params, salva, secoes]);

  const definir = (n: SecaoAtiva) => {
    salvar(n);
    if (params.has("z") || params.has("s")) setParams({ z: String(n.zona), s: String(n.secao) }, { replace: true });
  };
  return { secao: ativa, secoes: secoes ?? [], definir };
}

export function SeletorSecao({ secoes, valor, onChange }: { secoes: Secao[]; valor: SecaoAtiva | null; onChange(v: SecaoAtiva): void }) {
  if (!secoes.length) return <span>Nenhuma seção cadastrada</span>;
  const v = valor ? `${valor.zona}-${valor.secao}` : "";
  return (
    <label className="linha" style={{ gap: 6 }}>
      <span>Zona/Seção</span>
      <select
        value={v}
        onChange={(e) => {
          const [z, s] = e.target.value.split("-").map(Number);
          onChange({ zona: z, secao: s });
        }}
      >
        {secoes.map((s) => (
          <option key={`${s.zona}-${s.numero}`} value={`${s.zona}-${s.numero}`}>
            Zona {s.zona} · Seção {s.numero}
          </option>
        ))}
      </select>
    </label>
  );
}

/** true se o foco está em um campo de formulário (não interceptar atalhos). */
export function focoEmCampo(): boolean {
  const el = document.activeElement as HTMLElement | null;
  return !!el && ["INPUT", "SELECT", "TEXTAREA"].includes(el.tagName);
}
