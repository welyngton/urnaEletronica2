import { Link } from "react-router-dom";
import { Urna } from "./Urna";
import { Mesario } from "./Mesario";
import { SeletorSecao, useSecaoTerminal } from "../components/terminal";

/** Mesário e urna lado a lado, conectados à mesma seção. */
export default function Demo() {
  const { secao, secoes, definir } = useSecaoTerminal("urna:terminal:demo");
  return (
    <div className="terminal-pagina">
      <header className="terminal-topo no-print">
        <Link to="/" className="btn btn-fantasma">← Início</Link>
        <strong>Demonstração: mesário + urna</strong>
        <span className="espaco" />
        <SeletorSecao secoes={secoes} valor={secao} onChange={definir} />
        <Link to="/admin/apuracao" className="btn btn-peq">Ver apuração</Link>
      </header>
      <main className="terminal-corpo" style={{ alignItems: "start" }}>
        <div className="demo-grid">
          <div>
            <div className="rotulo-dispositivo">Terminal do mesário</div>
            <Mesario secao={secao} compacto />
          </div>
          <div style={{ position: "sticky", top: 12 }}>
            <div className="rotulo-dispositivo">Urna eletrônica</div>
            <Urna secao={secao} embutida />
            <p style={{ textAlign: "center", fontSize: 13, color: "#8fa3b8" }}>O teclado (0-9, Enter, Esc, B) controla o mesário até a liberação e, depois, a urna.</p>
          </div>
        </div>
      </main>
    </div>
  );
}
