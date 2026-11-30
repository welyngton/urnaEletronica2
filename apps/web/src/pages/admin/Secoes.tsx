import { useState } from "react";
import type { Secao } from "@urna/core";
import { api } from "../../api";
import { Campo, Cartao, Modal, Pagina, Vazio, useAviso } from "../../components/ui";
import { useAsync } from "../../hooks";

export default function Secoes() {
  const aviso = useAviso();
  const { dados, recarregar } = useAsync(() => api.listarSecoes(), []);
  const [form, setForm] = useState<(Secao & { novo: boolean }) | null>(null);

  const salvar = async () => {
    if (!form) return;
    try {
      await api.salvarSecao(form);
      aviso.ok("Seção salva.");
      setForm(null);
      void recarregar();
    } catch (e) {
      aviso.erro(e);
    }
  };
  const excluir = async (s: Secao) => {
    if (!(await aviso.confirmar(`Excluir a zona ${s.zona}, seção ${s.numero}?`, { rotulo: "Excluir", perigo: true }))) return;
    try {
      await api.excluirSecao(s.zona, s.numero);
      void recarregar();
    } catch (e) {
      aviso.erro(e);
    }
  };

  return (
    <Pagina titulo="Zonas e seções" sub="Cada seção corresponde a uma urna e a um terminal de mesário." acoes={<button className="btn btn-primario" onClick={() => setForm({ zona: dados?.[0]?.zona ?? 1, numero: (dados?.filter((s) => s.zona === (dados?.[0]?.zona ?? 1)).length ?? 0) + 1, local: "", novo: true })}>+ Nova seção</button>}>
      <Cartao>
        {!dados?.length ? <Vazio>Nenhuma seção cadastrada.</Vazio> : (
          <table className="tabela">
            <thead><tr><th>Zona</th><th>Seção</th><th>Local de votação</th><th /></tr></thead>
            <tbody>
              {dados.map((s) => (
                <tr key={`${s.zona}-${s.numero}`}>
                  <td>{s.zona}</td><td>{s.numero}</td><td>{s.local || <span className="sub">—</span>}</td>
                  <td className="acoes-cel">
                    <button className="btn btn-peq" onClick={() => setForm({ ...s, novo: false })}>Editar</button>{" "}
                    <button className="btn btn-peq btn-fantasma" onClick={() => excluir(s)}>🗑</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Cartao>
      <Modal titulo={form?.novo ? "Nova seção" : "Editar seção"} aberto={!!form} onFechar={() => setForm(null)} rodape={<><button className="btn" onClick={() => setForm(null)}>Cancelar</button><button className="btn btn-primario" onClick={salvar}>Salvar</button></>}>
        {form && (
          <div className="grade">
            <div className="grade grade-2">
              <Campo rotulo="Zona"><input type="number" min={1} disabled={!form.novo} value={form.zona} onChange={(e) => setForm({ ...form, zona: Number(e.target.value) })} /></Campo>
              <Campo rotulo="Seção"><input type="number" min={1} disabled={!form.novo} value={form.numero} onChange={(e) => setForm({ ...form, numero: Number(e.target.value) })} /></Campo>
            </div>
            <Campo rotulo="Local de votação"><input type="text" value={form.local} onChange={(e) => setForm({ ...form, local: e.target.value })} /></Campo>
          </div>
        )}
      </Modal>
    </Pagina>
  );
}
