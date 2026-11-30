import { Link } from "react-router-dom";
import { MODO } from "../api";

export function FaixaModo() {
  if (MODO !== "simulation") return null;
  return (
    <div className="faixa-modo no-print">
      Modo simulação: os dados ficam apenas neste navegador (SQLite no IndexedDB). Abra mesário, urna e admin em abas diferentes — elas se sincronizam.
    </div>
  );
}

export default function Home() {
  return (
    <>
      <FaixaModo />
      <div className="home">
        <h1>Urna Eletrônica 2</h1>
        <p className="sub">Simulador de votação com urna, terminal do mesário (leitura de digital simulada) e painel administrativo.</p>
        <div className="home-cards">
          <Link className="home-card" to="/demo">
            <span className="icone">🖥️</span>
            <h2>Demonstração</h2>
            <p>Mesário e urna lado a lado, para acompanhar o fluxo completo de um voto.</p>
          </Link>
          <Link className="home-card" to="/mesario">
            <span className="icone">👆</span>
            <h2>Mesário</h2>
            <p>Identifica o eleitor pelo título, confere a digital e libera a urna. Login: mesario / mesario.</p>
          </Link>
          <Link className="home-card" to="/urna">
            <span className="icone">🗳️</span>
            <h2>Urna</h2>
            <p>Tela do eleitor: aguarda a liberação e coleta os votos. Não requer login.</p>
          </Link>
          <Link className="home-card" to="/admin">
            <span className="icone">⚙️</span>
            <h2>Administração</h2>
            <p>Eleições, candidatos, partidos, eleitores, seções, apuração e boletins. Login: admin / admin.</p>
          </Link>
        </div>
        <p className="sub">
          Fluxo sugerido: <b>1)</b> abra a <Link to="/demo">Demonstração</Link> · <b>2)</b> clique em um eleitor da fila (ou digite o título) e tecle CONFIRMA · <b>3)</b> clique no leitor de digital · <b>4)</b> vote na urna · <b>5)</b> veja o resultado na <Link to="/admin/apuracao">apuração</Link>.
        </p>
        <p className="sub">Projeto educacional: não possui validade eleitoral nem lê digitais reais.</p>
      </div>
    </>
  );
}
