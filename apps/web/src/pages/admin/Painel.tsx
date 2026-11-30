import { Link } from "react-router-dom";
import { api } from "../../api";
import { Cartao, Pagina, Selo, Vazio } from "../../components/ui";
import { fmtData, useAsync, useEventos } from "../../hooks";

export default function Painel() {
  const { dados: r, erro, recarregar } = useAsync(() => api.resumoGeral(), []);
  useEventos(() => void recarregar());
  if (erro) return <div className="aviso-bloco aviso-erro">{erro}</div>;
  if (!r) return <Vazio>Carregando…</Vazio>;
  const a = r.eleicaoAtiva;
  const pct = a && a.aptos ? Math.round((a.compareceram / a.aptos) * 100) : 0;
  return (
    <Pagina titulo="Painel" sub="Visão geral do sistema">
      <div className="metricas">
        <div className="metrica"><b>{r.eleicoes}</b><span>eleições</span></div>
        <div className="metrica"><b>{r.candidatos}</b><span>candidatos</span></div>
        <div className="metrica"><b>{r.partidos}</b><span>partidos</span></div>
        <div className="metrica"><b>{r.eleitores}</b><span>eleitores</span></div>
        <div className="metrica"><b>{r.secoes}</b><span>seções</span></div>
      </div>
      <Cartao titulo="Eleição em andamento" acoes={a ? <Selo tom="ok">ATIVA</Selo> : <Selo>nenhuma</Selo>}>
        {a ? (
          <>
            <h3 style={{ marginBottom: 4 }}>{a.nome} <span className="sub">· {a.turno}º turno</span></h3>
            <p className="sub" style={{ margin: "0 0 12px" }}>Iniciada em {fmtData(a.iniciadaEm)}</p>
            <div className="linha" style={{ marginBottom: 6 }}>
              <b>{a.compareceram}</b> de <b>{a.aptos}</b> eleitores compareceram ({pct}%)
            </div>
            <div className="barra barra-ok"><i style={{ width: `${pct}%` }} /></div>
            <div className="acoes" style={{ marginTop: 14 }}>
              <Link className="btn btn-primario" to="/admin/apuracao">Ver apuração parcial</Link>
              <Link className="btn" to="/demo">Abrir demonstração</Link>
              <Link className="btn" to="/admin/eleicoes">Gerenciar eleições</Link>
            </div>
          </>
        ) : (
          <>
            <p style={{ marginTop: 0 }}>Não há eleição ativa. Para começar:</p>
            <ol style={{ margin: "0 0 12px", paddingLeft: 20 }}>
              <li>Cadastre partidos, seções e eleitores (com a digital).</li>
              <li>Crie uma eleição e cadastre os candidatos.</li>
              <li>Inicie a eleição e use o mesário e a urna.</li>
            </ol>
            <Link className="btn btn-primario" to="/admin/eleicoes">Ir para eleições</Link>
          </>
        )}
      </Cartao>
    </Pagina>
  );
}
