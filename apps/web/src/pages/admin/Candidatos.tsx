import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { avatarDataUri, type Candidato, type CandidatoInput } from "@urna/core";
import { api } from "../../api";
import { Campo, Cartao, Modal, Pagina, Selo, Vazio, imagemParaDataUrl, useAviso } from "../../components/ui";
import { useAsync } from "../../hooks";

export default function Candidatos() {
  const aviso = useAviso();
  const [params, setParams] = useSearchParams();
  const { dados: eleicoes } = useAsync(() => api.listarEleicoes(), []);
  const { dados: partidos } = useAsync(() => api.listarPartidos(), []);
  const [cargoF, setCargoF] = useState("");
  const [partidoF, setPartidoF] = useState(0);
  const [texto, setTexto] = useState("");
  const [form, setForm] = useState<CandidatoInput | null>(null);

  const eleicaoId = Number(params.get("eleicao")) || eleicoes?.find((e) => e.status === "RASCUNHO")?.id || eleicoes?.find((e) => e.status === "ATIVA")?.id || eleicoes?.[0]?.id || 0;
  const eleicao = eleicoes?.find((e) => e.id === eleicaoId);
  useEffect(() => setCargoF(""), [eleicaoId]);

  const { dados: lista, recarregar, carregando } = useAsync(
    () => (eleicaoId ? api.listarCandidatos(eleicaoId, { cargo: cargoF || undefined, partidoNumero: partidoF || undefined, texto }) : Promise.resolve([] as Candidato[])),
    [eleicaoId, cargoF, partidoF, texto],
  );
  const editavel = eleicao?.status === "RASCUNHO";
  const cfgCargo = eleicao?.cargos.find((c) => c.cargo === form?.cargo);

  const novo = () => eleicao && setForm({ eleicaoId: eleicao.id, cargo: eleicao.cargos[0]?.cargo ?? "", numero: "", nome: "", vice: null, partidoNumero: partidos?.[0]?.numero ?? 0, foto: null });
  const salvar = async () => {
    if (!form) return;
    try {
      await api.salvarCandidato(form);
      aviso.ok("Candidato salvo.");
      setForm(null);
      void recarregar();
    } catch (e) {
      aviso.erro(e);
    }
  };
  const excluir = async (c: Candidato) => {
    if (!(await aviso.confirmar(`Excluir o candidato ${c.nome} (${c.numero})?`, { rotulo: "Excluir", perigo: true }))) return;
    try {
      await api.excluirCandidato(c.id);
      aviso.ok("Candidato excluído.");
      void recarregar();
    } catch (e) {
      aviso.erro(e);
    }
  };
  const aoFoto = async (f?: File) => {
    if (!f || !form) return;
    try {
      setForm({ ...form, foto: await imagemParaDataUrl(f) });
    } catch (e) {
      aviso.erro(e);
    }
  };
  const mudarPartido = (n: number) => {
    if (!form) return;
    const numero = !form.numero || form.numero === String(form.partidoNumero) ? String(n) : form.numero;
    setForm({ ...form, partidoNumero: n, numero });
  };

  return (
    <Pagina titulo="Candidatos" sub="Candidatos pertencem a uma eleição e só podem ser alterados enquanto ela está em rascunho." acoes={<button className="btn btn-primario" disabled={!editavel} onClick={novo}>+ Novo candidato</button>}>
      <Cartao>
        <div className="grade grade-4" style={{ marginBottom: 12 }}>
          <Campo rotulo="Eleição">
            <select value={eleicaoId} onChange={(e) => setParams({ eleicao: e.target.value })}>
              {eleicoes?.map((e) => <option key={e.id} value={e.id}>{e.nome} ({e.status.toLowerCase()})</option>)}
            </select>
          </Campo>
          <Campo rotulo="Cargo">
            <select value={cargoF} onChange={(e) => setCargoF(e.target.value)}>
              <option value="">Todos</option>
              {eleicao?.cargos.map((c) => <option key={c.cargo}>{c.cargo}</option>)}
            </select>
          </Campo>
          <Campo rotulo="Partido">
            <select value={partidoF} onChange={(e) => setPartidoF(Number(e.target.value))}>
              <option value={0}>Todos</option>
              {partidos?.map((p) => <option key={p.numero} value={p.numero}>{p.numero} — {p.sigla}</option>)}
            </select>
          </Campo>
          <Campo rotulo="Buscar"><input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Nome ou número" /></Campo>
        </div>
        {eleicao && !editavel && <div className="aviso-bloco aviso-info" style={{ marginBottom: 12 }}>Esta eleição está {eleicao.status === "ATIVA" ? "ativa" : "encerrada"}: a lista é somente leitura.</div>}
        {!eleicoes?.length && <Vazio>Crie uma eleição primeiro.</Vazio>}
        {!!eleicoes?.length && !lista?.length && !carregando && <Vazio>Nenhum candidato encontrado.</Vazio>}
        {!!lista?.length && (
          <div className="tabela-wrap">
            <table className="tabela">
              <thead><tr><th /><th>Número</th><th>Nome</th><th>Cargo</th><th>Partido</th><th /></tr></thead>
              <tbody>
                {lista.map((c) => (
                  <tr key={c.id}>
                    <td style={{ width: 50 }}><img className="miniatura" src={c.foto ?? avatarDataUri(c.nome)} alt="" /></td>
                    <td className="mono"><b>{c.numero}</b></td>
                    <td>{c.nome}{c.vice && <div className="sub" style={{ fontSize: 12 }}>Vice: {c.vice}</div>}</td>
                    <td>{c.cargo}</td>
                    <td><Selo tom="info">{c.partidoSigla}</Selo></td>
                    <td className="acoes-cel">
                      <button className="btn btn-peq" disabled={!editavel} onClick={() => setForm({ id: c.id, eleicaoId: c.eleicaoId, cargo: c.cargo, numero: c.numero, nome: c.nome, vice: c.vice, partidoNumero: c.partidoNumero, foto: c.foto })}>Editar</button>{" "}
                      <button className="btn btn-peq btn-fantasma" disabled={!editavel} onClick={() => excluir(c)}>🗑</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Cartao>

      <Modal titulo={form?.id ? "Editar candidato" : "Novo candidato"} aberto={!!form} onFechar={() => setForm(null)} rodape={<><button className="btn" onClick={() => setForm(null)}>Cancelar</button><button className="btn btn-primario" onClick={salvar}>Salvar</button></>}>
        {form && (
          <div className="grade">
            <div className="grade grade-2">
              <Campo rotulo="Cargo">
                <select value={form.cargo} onChange={(e) => setForm({ ...form, cargo: e.target.value })}>
                  {eleicao?.cargos.map((c) => <option key={c.cargo}>{c.cargo}</option>)}
                </select>
              </Campo>
              <Campo rotulo="Partido">
                <select value={form.partidoNumero} onChange={(e) => mudarPartido(Number(e.target.value))}>
                  {partidos?.map((p) => <option key={p.numero} value={p.numero}>{p.numero} — {p.sigla}</option>)}
                </select>
              </Campo>
            </div>
            <Campo rotulo="Número" dica={cfgCargo ? `${cfgCargo.digitos} dígitos, começando com ${form.partidoNumero}` : undefined}>
              <input type="text" inputMode="numeric" className="mono" maxLength={cfgCargo?.digitos ?? 5} value={form.numero} onChange={(e) => setForm({ ...form, numero: e.target.value.replace(/\D/g, "") })} />
            </Campo>
            <Campo rotulo="Nome na urna"><input type="text" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} maxLength={60} /></Campo>
            {cfgCargo && cfgCargo.vagas === 1 && !cfgCargo.legenda && (
              <Campo rotulo="Vice (opcional)"><input type="text" value={form.vice ?? ""} onChange={(e) => setForm({ ...form, vice: e.target.value })} maxLength={60} /></Campo>
            )}
            <div className="linha">
              <img className="miniatura" style={{ width: 72, height: 96 }} src={form.foto ?? avatarDataUri(form.nome || "?")} alt="Foto" />
              <div className="grade" style={{ flex: 1 }}>
                <Campo rotulo="Foto" dica="Redimensionada automaticamente. Sem foto, a urna mostra um avatar.">
                  <input type="file" accept="image/*" onChange={(e) => void aoFoto(e.target.files?.[0])} />
                </Campo>
                {form.foto && <button className="btn btn-peq" onClick={() => setForm({ ...form, foto: null })}>Remover foto</button>}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </Pagina>
  );
}
