import { useRef } from "react";
import { useNavigate } from "react-router-dom";
import { api, MODO } from "../../api";
import { Cartao, Pagina, useAviso } from "../../components/ui";

export default function Sistema() {
  const aviso = useAviso();
  const nav = useNavigate();
  const arquivo = useRef<HTMLInputElement>(null);

  const resetar = async (modo: "demo" | "vazio") => {
    const msg = modo === "demo"
      ? "Apagar TODOS os dados e recarregar os dados de demonstração? Os usuários voltam a admin/admin e mesario/mesario."
      : "Apagar TODOS os dados (eleições, candidatos, eleitores, votos e usuários)? Os usuários voltam a admin/admin e mesario/mesario.";
    if (!(await aviso.confirmar(msg, { rotulo: "Apagar tudo", perigo: true }))) return;
    try {
      await api.resetarDados(modo);
      aviso.ok("Banco restaurado. Entre novamente.");
      nav("/login?perfil=admin");
    } catch (e) {
      aviso.erro(e);
    }
  };
  const exportar = async () => {
    try {
      const blob = await api.sim!.exportarBanco();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `urna-simulacao-${new Date().toISOString().slice(0, 10)}.sqlite`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) {
      aviso.erro(e);
    }
  };
  const importar = async (f?: File) => {
    if (!f) return;
    if (!(await aviso.confirmar("Substituir o banco atual pelo arquivo selecionado?", { rotulo: "Importar", perigo: true }))) return;
    try {
      await api.sim!.importarBanco(f);
      aviso.ok("Banco importado. Entre novamente.");
      api.logout();
      nav("/login?perfil=admin");
    } catch (e) {
      aviso.erro(e);
    }
  };

  return (
    <Pagina titulo="Banco de dados" sub={MODO === "simulation" ? "Modo simulação: os dados ficam no IndexedDB deste navegador." : "Modo servidor: os dados ficam no arquivo SQLite do servidor."}>
      {MODO === "simulation" && (
        <Cartao titulo="Backup do banco (SQLite)">
          <p style={{ marginTop: 0 }}>Exporte o arquivo <code>.sqlite</code> para guardar ou abrir em qualquer ferramenta SQLite, e importe-o em outro navegador.</p>
          <div className="acoes">
            <button className="btn btn-primario" onClick={exportar}>⬇ Exportar .sqlite</button>
            <button className="btn" onClick={() => arquivo.current?.click()}>⬆ Importar .sqlite</button>
            <input ref={arquivo} type="file" accept=".sqlite,.db,application/vnd.sqlite3" hidden onChange={(e) => { void importar(e.target.files?.[0]); e.target.value = ""; }} />
          </div>
        </Cartao>
      )}
      <Cartao titulo="Restaurar">
        <p style={{ marginTop: 0 }}>Reinicia o banco. Útil para repetir a demonstração do zero.</p>
        <div className="acoes">
          <button className="btn btn-perigo" onClick={() => resetar("demo")}>Restaurar dados de demonstração</button>
          <button className="btn" onClick={() => resetar("vazio")}>Começar com banco vazio</button>
        </div>
      </Cartao>
    </Pagina>
  );
}
