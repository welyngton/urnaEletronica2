import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { MODO } from "../api";
import { useAuth } from "../auth";
import { Campo } from "../components/ui";
import { mensagemErro } from "../hooks";
import { FaixaModo } from "./Home";

export default function Login() {
  const [p] = useSearchParams();
  const perfil = p.get("perfil") === "mesario" ? "mesario" : "admin";
  const [login, setLogin] = useState(perfil);
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const { entrar } = useAuth();
  const nav = useNavigate();

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    setErro(null);
    try {
      const s = await entrar(login, senha);
      const volta = p.get("volta");
      nav(volta && volta.startsWith("/") ? volta : s.usuario.perfil === "admin" ? "/admin" : "/mesario", { replace: true });
    } catch (e) {
      setErro(mensagemErro(e));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <>
      <FaixaModo />
      <div className="login-wrap">
        <form className="cartao login-cartao" onSubmit={enviar}>
          <h1 style={{ marginBottom: 4 }}>Entrar</h1>
          <p className="sub" style={{ marginBottom: 16 }}>{perfil === "admin" ? "Área administrativa" : "Terminal do mesário"}</p>
          <div className="grade">
            <Campo rotulo="Login">
              <input type="text" value={login} onChange={(e) => setLogin(e.target.value)} autoComplete="username" autoFocus />
            </Campo>
            <Campo rotulo="Senha">
              <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" />
            </Campo>
            {erro && <div className="aviso-bloco aviso-erro" role="alert">{erro}</div>}
            <button className="btn btn-primario" style={{ justifyContent: "center" }} disabled={enviando || !login || !senha}>
              {enviando ? "Entrando…" : "Entrar"}
            </button>
            {MODO === "simulation" && <p className="sub" style={{ margin: 0, fontSize: 13 }}>Demonstração: login <b>{perfil}</b>, senha <b>{perfil}</b>.</p>}
            <Link to="/" style={{ textAlign: "center", fontSize: 14 }}>← Voltar ao início</Link>
          </div>
        </form>
      </div>
    </>
  );
}
