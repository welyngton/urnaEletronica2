import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../../api";
import { Campo, Cartao, Pagina, Selo, Vazio } from "../../components/ui";
import { useAsync, useEventos } from "../../hooks";
import { ResultadoView } from "./ResultadoView";

export default function Apuracao() {
  const [params, setParams] = useSearchParams();
  const { dados: eleicoes } = useAsync(() => api.listarEleicoes(), []);
  const { dados: secoes } = useAsync(() => api.listarSecoes(), []);
  const [secaoF, setSecaoF] = useState("");
  const eleicaoId = Number(params.get("eleicao")) || eleicoes?.find((e) => e.status === "ATIVA")?.id || eleicoes?.[0]?.id || 0;
  const [zona, secao] = secaoF ? secaoF.split("-").map(Number) : [undefined, undefined];

  const { dados: ap, erro, recarregar } = useAsync(() => (eleicaoId ? api.apurar(eleicaoId, { zona, secao }) : Promise.resolve(null)), [eleicaoId, secaoF]);
  useEventos((e) => (e.tipo === "voto" || e.tipo === "dados" || e.tipo === "eleicao" ? void recarregar() : undefined));
  const pct = ap && ap.eleitoresAptos ? Math.round((ap.compareceram / ap.eleitoresAptos) * 1000) / 10 : 0;

  return (
    <Pagina titulo="Apuração" sub="Resultados atualizados em tempo real a cada voto registrado." acoes={<button className="btn" onClick={() => window.print()}>🖨 Imprimir</button>}>
      <Cartao className="no-print">
        <div className="grade grade-2">
          <Campo rotulo="Eleição">
            <select value={eleicaoId} onChange={(e) => setParams({ eleicao: e.target.value })}>
              {eleicoes?.map((e) => <option key={e.id} value={e.id}>{e.nome} ({e.status.toLowerCase()})</option>)}
            </select>
          </Campo>
          <Campo rotulo="Filtrar por seção">
            <select value={secaoF} onChange={(e) => setSecaoF(e.target.value)}>
              <option value="">Todas as seções</option>
              {secoes?.map((s) => <option key={`${s.zona}-${s.numero}`} value={`${s.zona}-${s.numero}`}>Zona {s.zona} · Seção {s.numero}</option>)}
            </select>
          </Campo>
        </div>
      </Cartao>
      {erro && <div className="aviso-bloco aviso-erro" style={{ marginTop: 16 }}>{erro}</div>}
      {!eleicoes?.length && <Vazio>Nenhuma eleição cadastrada.</Vazio>}
      {ap && (
        <>
          <div className="metricas" style={{ marginTop: 16 }}>
            <div className="metrica"><b>{ap.eleitoresAptos}</b><span>eleitores aptos</span></div>
            <div className="metrica"><b>{ap.compareceram}</b><span>compareceram ({pct}%)</span></div>
            <div className="metrica"><b>{ap.abstencoes}</b><span>abstenções</span></div>
            <div className="metrica"><b><Selo tom={ap.eleicao.status === "ATIVA" ? "ok" : "neutro"}>{ap.eleicao.status}</Selo></b><span>{ap.eleicao.nome} · {ap.eleicao.turno}º turno</span></div>
          </div>
          {ap.resultados.map((r) => <ResultadoView key={r.cargo} r={r} />)}
        </>
      )}
    </Pagina>
  );
}
