import { NavLink, Route, Routes, Link, Navigate } from "react-router-dom";
import { MODO } from "../../api";
import { useAuth } from "../../auth";
import { FaixaModo } from "../Home";
import Painel from "./Painel";
import Eleicoes from "./Eleicoes";
import Candidatos from "./Candidatos";
import Partidos from "./Partidos";
import Eleitores from "./Eleitores";
import Secoes from "./Secoes";
import Usuarios from "./Usuarios";
import Apuracao from "./Apuracao";
import Boletim from "./Boletim";
import Sistema from "./Sistema";

const itens: { to: string; rotulo: string; icone: string; grupo?: string }[] = [
  { to: "", rotulo: "Painel", icone: "📊" },
  { to: "eleicoes", rotulo: "Eleições", icone: "🗳️", grupo: "Eleição" },
  { to: "candidatos", rotulo: "Candidatos", icone: "🧑‍💼" },
  { to: "apuracao", rotulo: "Apuração", icone: "📈" },
  { to: "boletim", rotulo: "Boletim de urna", icone: "🧾" },
  { to: "partidos", rotulo: "Partidos e coligações", icone: "🏷️", grupo: "Cadastros" },
  { to: "eleitores", rotulo: "Eleitores", icone: "👥" },
  { to: "secoes", rotulo: "Zonas e seções", icone: "🏫" },
  { to: "usuarios", rotulo: "Usuários", icone: "🔑", grupo: "Sistema" },
  { to: "sistema", rotulo: "Banco de dados", icone: "🛠️" },
];

export default function AdminLayout() {
  const { sessao, sair } = useAuth();
  return (
    <>
      <FaixaModo />
      <div className="admin">
        <aside className="sidebar">
          <Link to="/" className="marca">
            <span style={{ fontSize: 24 }}>🗳️</span>
            <span>
              Urna Eletrônica 2<small>{MODO === "simulation" ? "modo simulação" : "modo servidor"}</small>
            </span>
          </Link>
          {itens.map((i) => (
            <div key={i.to}>
              {i.grupo && <div className="grupo">{i.grupo}</div>}
              <NavLink to={`/admin/${i.to}`} end={i.to === ""} className={({ isActive }) => `nav ${isActive ? "ativo" : ""}`}>
                <span aria-hidden>{i.icone}</span>
                {i.rotulo}
              </NavLink>
            </div>
          ))}
          <div className="grupo">Terminais</div>
          <Link className="nav" to="/demo" style={{ color: "inherit", textDecoration: "none", padding: "8px 10px" }}>🖥️ Demonstração</Link>
          <Link className="nav" to="/mesario" target="_blank" style={{ color: "inherit", textDecoration: "none", padding: "8px 10px" }}>👆 Mesário ↗</Link>
          <Link className="nav" to="/urna" target="_blank" style={{ color: "inherit", textDecoration: "none", padding: "8px 10px" }}>🗳️ Urna ↗</Link>
          <div className="rodape">
            <div>{sessao?.usuario.nome}</div>
            <button className="btn btn-peq" style={{ marginTop: 6 }} onClick={sair}>Sair</button>
          </div>
        </aside>
        <main className="conteudo">
          <Routes>
            <Route index element={<Painel />} />
            <Route path="eleicoes" element={<Eleicoes />} />
            <Route path="candidatos" element={<Candidatos />} />
            <Route path="partidos" element={<Partidos />} />
            <Route path="eleitores" element={<Eleitores />} />
            <Route path="secoes" element={<Secoes />} />
            <Route path="usuarios" element={<Usuarios />} />
            <Route path="apuracao" element={<Apuracao />} />
            <Route path="boletim" element={<Boletim />} />
            <Route path="sistema" element={<Sistema />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </main>
      </div>
    </>
  );
}
