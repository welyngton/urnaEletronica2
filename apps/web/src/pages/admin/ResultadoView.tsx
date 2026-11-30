import type { ResultadoCargo } from "@urna/core";
import { Cartao, Selo } from "../../components/ui";

const n = (v: number) => v.toLocaleString("pt-BR");

export function ResultadoView({ r, mostrarZeros = true }: { r: ResultadoCargo; mostrarZeros?: boolean }) {
  const lista = mostrarZeros ? r.candidatos : r.candidatos.filter((c) => c.votos > 0);
  const maior = Math.max(1, ...r.candidatos.map((c) => c.votos));
  return (
    <Cartao titulo={<>{r.cargo} <span className="sub" style={{ fontWeight: 400 }}>· {r.vagas} {r.vagas === 1 ? "vaga" : "vagas"}</span></>} acoes={r.proporcional ? <Selo tom="info">proporcional</Selo> : <Selo>majoritário</Selo>}>
      <div className="resumo-voto">
        <span>Votos válidos: <b>{n(r.validos)}</b></span>
        <span>Nominais: <b>{n(r.nominais)}</b></span>
        {r.proporcional && <span>Legenda: <b>{n(r.legenda)}</b></span>}
        <span>Brancos: <b>{n(r.brancos)}</b></span>
        <span>Nulos: <b>{n(r.nulos)}</b></span>
        {r.quocienteEleitoral != null && <span>Quociente eleitoral: <b>{n(r.quocienteEleitoral)}</b></span>}
      </div>
      {r.observacao && <div className="aviso-bloco aviso-info" style={{ marginBottom: 10, fontSize: 13 }}>{r.observacao}</div>}
      {r.proporcional && r.partidos.length > 0 && (
        <div className="tabela-wrap" style={{ marginBottom: 12 }}>
          <table className="tabela">
            <thead><tr><th>Partido</th><th className="num">Nominais</th><th className="num">Legenda</th><th className="num">Total</th><th className="num">Cadeiras</th></tr></thead>
            <tbody>
              {r.partidos.map((p) => (
                <tr key={p.partidoNumero}><td><b>{p.sigla}</b></td><td className="num">{n(p.votosNominais)}</td><td className="num">{n(p.votosLegenda)}</td><td className="num">{n(p.total)}</td><td className="num"><b>{p.cadeiras}</b></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {lista.length === 0 && <p className="sub">Sem candidatos.</p>}
      {lista.map((c) => (
        <div key={c.candidatoId} className={`cand-linha ${c.eleito ? "eleito" : ""}`}>
          <span className="num-cand mono">{c.numero}</span>
          <div style={{ minWidth: 0 }}>
            <div className="nome">{c.nome} <Selo tom="info">{c.partidoSigla}</Selo> {c.eleito && <Selo tom="ok">ELEITO</Selo>} {c.segundoTurno && <Selo tom="aviso">2º TURNO</Selo>}</div>
            <div className="barra" style={{ marginTop: 5 }}><i style={{ width: `${(c.votos / maior) * 100}%`, background: c.eleito ? "var(--ok)" : undefined }} /></div>
          </div>
          <div style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}><b>{n(c.votos)}</b><div className="sub" style={{ fontSize: 12 }}>{c.percentual.toLocaleString("pt-BR")}%</div></div>
        </div>
      ))}
    </Cartao>
  );
}
