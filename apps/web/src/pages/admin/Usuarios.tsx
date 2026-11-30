import { useState } from "react";
import type { UsuarioInput } from "@urna/core";
import { api } from "../../api";
import { useAuth } from "../../auth";
import { Campo, Cartao, Modal, Pagina, Selo, useAviso } from "../../components/ui";
import { useAsync } from "../../hooks";

export default function Usuarios() {
  const aviso = useAviso();
  const { sessao } = useAuth();
  const { dados, recarregar } = useAsync(() => api.listarUsuarios(), []);
  const [form, setForm] = useState<UsuarioInput | null>(null);

  const salvar = async () => {
    if (!form) return;
    try {
      await api.salvarUsuario(form);
      aviso.ok("Usuário salvo.");
      setForm(null);
      void recarregar();
    } catch (e) {
      aviso.erro(e);
    }
  };
  const excluir = async (id: number, nome: string) => {
    if (!(await aviso.confirmar(`Excluir o usuário ${nome}?`, { rotulo: "Excluir", perigo: true }))) return;
    try {
      await api.excluirUsuario(id);
      void recarregar();
    } catch (e) {
      aviso.erro(e);
    }
  };

  return (
    <Pagina titulo="Usuários" sub="Administradores gerenciam o sistema; mesários operam o terminal de identificação." acoes={<button className="btn btn-primario" onClick={() => setForm({ login: "", nome: "", perfil: "mesario", ativo: true, senha: "" })}>+ Novo usuário</button>}>
      <Cartao>
        <table className="tabela">
          <thead><tr><th>Nome</th><th>Login</th><th>Perfil</th><th>Situação</th><th /></tr></thead>
          <tbody>
            {dados?.map((u) => (
              <tr key={u.id}>
                <td><b>{u.nome}</b></td><td className="mono">{u.login}</td>
                <td>{u.perfil === "admin" ? <Selo tom="info">administrador</Selo> : <Selo>mesário</Selo>}</td>
                <td>{u.ativo ? <Selo tom="ok">ativo</Selo> : <Selo tom="erro">inativo</Selo>}</td>
                <td className="acoes-cel">
                  <button className="btn btn-peq" onClick={() => setForm({ ...u, senha: "" })}>Editar</button>{" "}
                  <button className="btn btn-peq btn-fantasma" disabled={u.id === sessao?.usuario.id} onClick={() => excluir(u.id, u.nome)}>🗑</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Cartao>
      <Modal titulo={form?.id ? "Editar usuário" : "Novo usuário"} aberto={!!form} onFechar={() => setForm(null)} rodape={<><button className="btn" onClick={() => setForm(null)}>Cancelar</button><button className="btn btn-primario" onClick={salvar}>Salvar</button></>}>
        {form && (
          <div className="grade">
            <Campo rotulo="Nome"><input type="text" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} autoFocus /></Campo>
            <div className="grade grade-2">
              <Campo rotulo="Login"><input type="text" value={form.login} onChange={(e) => setForm({ ...form, login: e.target.value })} autoComplete="off" /></Campo>
              <Campo rotulo="Perfil">
                <select value={form.perfil} onChange={(e) => setForm({ ...form, perfil: e.target.value as UsuarioInput["perfil"] })}>
                  <option value="mesario">Mesário</option>
                  <option value="admin">Administrador</option>
                </select>
              </Campo>
            </div>
            <Campo rotulo={form.id ? "Nova senha (deixe em branco para manter)" : "Senha"}><input type="password" value={form.senha ?? ""} onChange={(e) => setForm({ ...form, senha: e.target.value })} autoComplete="new-password" /></Campo>
            <label className="check"><input type="checkbox" checked={form.ativo} onChange={(e) => setForm({ ...form, ativo: e.target.checked })} /> Usuário ativo</label>
          </div>
        )}
      </Modal>
    </Pagina>
  );
}
