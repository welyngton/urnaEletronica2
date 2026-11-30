import { useEffect, useState } from "react";
import { api } from "../../api";
import { Campo, Cartao, Pagina, Vazio } from "../../components/ui";
import { fmtData, useAsync } from "../../hooks";

const rotuloOcorrencia: Record<string, string> = {
  BIOMETRIA_NAO_RECONHECIDA: "Digital não reconhecida",
  LIBERACAO_MANUAL: "Liberação manual",
  LIBERACAO_CANCELADA: "Liberação cancelada pelo mesário",
};

export default function Boletim() {
  const { dados: eleicoes } = useAsync(() => api.listarEleicoes(), []);
  const { dados: secoes } = useAsync(() => api.listarSecoes(), []);
  const [eleicaoId, setEleicaoId] = useState(0);
  const [chave, setChave] = useState("");
  useEffect(() => {
    if (!eleicaoId && eleicoes?.length) setEleicaoId((eleicoes.find((e) => e.status === "ATIVA") ?? eleicoes[0]).id);
  }, [eleicoes, eleicaoId]);
  useEffect(() => {
    if (!chave && secoes?.length) setChave(`${secoes[0].zona}-${secoes[0].numero}`);
  }, [secoes, chave]);
  const [zona, secao] = chave ? chave.split("-").map(Number) : [0, 0];
  const { dados: b, erro, recarregar } = useAsync(() => (eleicaoId && zona ? api.boletim(eleicaoId, zona, secao) : Promise.resolve(null)), [eleicaoId, chave]);

  return (
    <Pagina titulo="Boletim de urna" sub="Resumo por seção, com comparecimento, resultados e ocorrências." acoes={<><button className="btn" onClick={() => void recarregar()}>↻ Atualizar</button><button className="btn btn-primario" disabled={!b} onClick={() => window.print()}>🖨 Imprimir</button></>}>
      <Cartao className="no-print">
        <div className="grade grade-2">
          <Campo rotulo="Eleição">
            <select value={eleicaoId} onChange={(e) => setEleicaoId(Number(e.target.value))}>
              {eleicoes?.map((e) => <option key={e.id} value={e.id}>{e.nome} ({e.status.toLowerCase()})</option>)}
            </select>
          </Campo>
          <Campo rotulo="Seção">
            <select value={chave} onChange={(e) => setChave(e.target.value)}>
              {secoes?.map((s) => <option key={`${s.zona}-${s.numero}`} value={`${s.zona}-${s.numero}`}>Zona {s.zona} · Seção {s.numero}</option>)}
            </select>
          </Campo>
        </div>
      </Cartao>
      {erro && <div className="aviso-bloco aviso-erro" style={{ marginTop: 16 }}>{erro}</div>}
      {!b && !erro && <Vazio>Selecione uma eleição e uma seção.</Vazio>}
      {b && (
        <Cartao className="boletim" titulo={`BOLETIM DE URNA — Zona ${b.secao.zona} · Seção ${b.secao.numero}`}>
          <p style={{ margin: "0 0 4px" }}><b>{b.eleicao.nome}</b> · {b.eleicao.turno}º turno · situação: {b.eleicao.status}</p>
          {b.secao.local && <p className="sub" style={{ margin: "0 0 10px" }}>{b.secao.local}</p>}
          <table className="tabela" style={{ marginBottom: 14 }}>
            <tbody>
              <tr><td>Eleitores aptos</td><td className="num"><b>{b.eleitoresAptos}</b></td></tr>
              <tr><td>Comparecimento</td><td className="num"><b>{b.compareceram}</b></td></tr>
              <tr><td>— identificados por biometria</td><td className="num">{b.porBiometria}</td></tr>
              <tr><td>— liberados manualmente</td><td className="num">{b.liberadosManualmente}</td></tr>
            </tbody>
          </table>
          {b.resultados.map((r) => (
            <div key={r.cargo} style={{ marginBottom: 14, breakInside: "avoid" }}>
              <h3 style={{ margin: "0 0 6px" }}>{r.cargo}</h3>
              <table className="tabela">
                <thead><tr><th>Nº</th><th>Candidato</th><th>Partido</th><th className="num">Votos</th></tr></thead>
                <tbody>
                  {r.candidatos.filter((c) => c.votos > 0).map((c) => <tr key={c.candidatoId}><td className="mono">{c.numero}</td><td>{c.nome}</td><td>{c.partidoSigla}</td><td className="num">{c.votos}</td></tr>)}
                  {r.proporcional && <tr><td colSpan={3}>Votos de legenda</td><td className="num">{r.legenda}</td></tr>}
                  <tr><td colSpan={3}>Brancos</td><td className="num">{r.brancos}</td></tr>
                  <tr><td colSpan={3}>Nulos</td><td className="num">{r.nulos}</td></tr>
                  <tr><td colSpan={3}><b>Total de votos</b></td><td className="num"><b>{r.votosTotais}</b></td></tr>
                </tbody>
              </table>
            </div>
          ))}
          <h3 style={{ margin: "0 0 6px" }}>Ocorrências</h3>
          {b.ocorrencias.length ? (
            <ul style={{ margin: 0, paddingLeft: 18 }}>{b.ocorrencias.map((o, i) => <li key={i}>{fmtData(o.data)} — {rotuloOcorrencia[o.tipo] ?? o.tipo}{o.detalhe ? `: ${o.detalhe}` : ""}</li>)}</ul>
          ) : <p className="sub" style={{ margin: 0 }}>Nenhuma ocorrência registrada.</p>}
          <p className="sub" style={{ fontSize: 12, marginTop: 14 }}>Gerado em {fmtData(b.geradoEm)} · Documento de simulação, sem validade eleitoral.</p>
        </Cartao>
      )}
    </Pagina>
  );
}
