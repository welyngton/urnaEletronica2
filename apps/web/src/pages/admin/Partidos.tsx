import { useState } from "react";
import type { Coligacao, Partido } from "@urna/core";
import { api } from "../../api";
import { Campo, Cartao, Modal, Pagina, Vazio, useAviso } from "../../components/ui";
import { useAsync } from "../../hooks";

type FormPartido = Partido & { novo: boolean };

export default function Partidos() {
  const aviso = useAviso();
  const part = useAsync(() => api.listarPartidos(), []);
  const col = useAsync(() => api.listarColigacoes(), []);
  const [fp, setFp] = useState<FormPartido | null>(null);
  const [fc, setFc] = useState<{ id?: number; nome: string } | null>(null);

  const salvarPartido = async () => {
    if (!fp) return;
    try {
      await api.salvarPartido(fp);
      aviso.ok("Partido salvo.");
      setFp(null);
      void part.recarregar();
    } catch (e) {
      aviso.erro(e);
    }
  };
  const salvarColigacao = async () => {
    if (!fc) return;
    try {
      await api.salvarColigacao(fc);
      aviso.ok("Coligação salva.");
      setFc(null);
      void col.recarregar();
      void part.recarregar();
    } catch (e) {
      aviso.erro(e);
    }
  };
  const excluirPartido = async (p: Partido) => {
    if (!(await aviso.confirmar(`Excluir o partido ${p.sigla} (${p.numero})?`, { rotulo: "Excluir", perigo: true }))) return;
    try {
      await api.excluirPartido(p.numero);
      void part.recarregar();
    } catch (e) {
      aviso.erro(e);
    }
  };
  const excluirColigacao = async (c: Coligacao) => {
    if (!(await aviso.confirmar(`Excluir a coligação "${c.nome}"? Os partidos ficarão sem coligação.`, { rotulo: "Excluir", perigo: true }))) return;
    try {
      await api.excluirColigacao(c.id);
      void col.recarregar();
      void part.recarregar();
    } catch (e) {
      aviso.erro(e);
    }
  };

  return (
    <Pagina titulo="Partidos e coligações" sub="O número do partido (2 dígitos) é o prefixo do número dos candidatos.">
      <Cartao titulo="Partidos" acoes={<button className="btn btn-primario btn-peq" onClick={() => setFp({ numero: 0, sigla: "", nome: "", coligacaoId: null, novo: true })}>+ Novo partido</button>}>
        {!part.dados?.length ? <Vazio>Nenhum partido cadastrado.</Vazio> : (
          <div className="tabela-wrap">
            <table className="tabela">
              <thead><tr><th>Nº</th><th>Sigla</th><th>Nome</th><th>Coligação</th><th /></tr></thead>
              <tbody>
                {part.dados.map((p) => (
                  <tr key={p.numero}>
                    <td className="mono"><b>{p.numero}</b></td>
                    <td><b>{p.sigla}</b></td>
                    <td>{p.nome}</td>
                    <td>{p.coligacaoNome ?? <span className="sub">—</span>}</td>
                    <td className="acoes-cel">
                      <button className="btn btn-peq" onClick={() => setFp({ ...p, novo: false })}>Editar</button>{" "}
                      <button className="btn btn-peq btn-fantasma" onClick={() => excluirPartido(p)}>🗑</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Cartao>

      <Cartao titulo="Coligações" acoes={<button className="btn btn-primario btn-peq" onClick={() => setFc({ nome: "" })}>+ Nova coligação</button>}>
        {!col.dados?.length ? <Vazio>Nenhuma coligação cadastrada.</Vazio> : (
          <table className="tabela">
            <thead><tr><th>Nome</th><th>Partidos</th><th /></tr></thead>
            <tbody>
              {col.dados.map((c) => (
                <tr key={c.id}>
                  <td><b>{c.nome}</b></td>
                  <td>{part.dados?.filter((p) => p.coligacaoId === c.id).map((p) => p.sigla).join(", ") || "—"}</td>
                  <td className="acoes-cel">
                    <button className="btn btn-peq" onClick={() => setFc(c)}>Editar</button>{" "}
                    <button className="btn btn-peq btn-fantasma" onClick={() => excluirColigacao(c)}>🗑</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Cartao>

      <Modal titulo={fp?.novo ? "Novo partido" : "Editar partido"} aberto={!!fp} onFechar={() => setFp(null)} rodape={<><button className="btn" onClick={() => setFp(null)}>Cancelar</button><button className="btn btn-primario" onClick={salvarPartido}>Salvar</button></>}>
        {fp && (
          <div className="grade">
            <div className="grade grade-2">
              <Campo rotulo="Número (10 a 99)"><input type="number" min={10} max={99} disabled={!fp.novo} value={fp.numero || ""} onChange={(e) => setFp({ ...fp, numero: Number(e.target.value) })} /></Campo>
              <Campo rotulo="Sigla"><input type="text" maxLength={12} value={fp.sigla} onChange={(e) => setFp({ ...fp, sigla: e.target.value.toUpperCase() })} /></Campo>
            </div>
            <Campo rotulo="Nome"><input type="text" value={fp.nome} onChange={(e) => setFp({ ...fp, nome: e.target.value })} /></Campo>
            <Campo rotulo="Coligação">
              <select value={fp.coligacaoId ?? ""} onChange={(e) => setFp({ ...fp, coligacaoId: e.target.value ? Number(e.target.value) : null })}>
                <option value="">Nenhuma</option>
                {col.dados?.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </select>
            </Campo>
          </div>
        )}
      </Modal>
      <Modal titulo={fc?.id ? "Editar coligação" : "Nova coligação"} aberto={!!fc} onFechar={() => setFc(null)} rodape={<><button className="btn" onClick={() => setFc(null)}>Cancelar</button><button className="btn btn-primario" onClick={salvarColigacao}>Salvar</button></>}>
        {fc && <Campo rotulo="Nome"><input type="text" value={fc.nome} onChange={(e) => setFc({ ...fc, nome: e.target.value })} autoFocus /></Campo>}
      </Modal>
    </Pagina>
  );
}
