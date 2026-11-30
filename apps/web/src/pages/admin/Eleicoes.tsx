import { useState } from "react";
import { Link } from "react-router-dom";
import { PRESETS, type Eleicao, type EleicaoInput } from "@urna/core";
import { api } from "../../api";
import { Campo, Cartao, Modal, Pagina, Selo, Vazio, useAviso } from "../../components/ui";
import { fmtData, useAsync, useEventos } from "../../hooks";

const tomStatus = { RASCUNHO: "neutro", ATIVA: "ok", ENCERRADA: "info" } as const;

function Editor({ inicial, onFechar, onSalvo }: { inicial: EleicaoInput | null; onFechar: () => void; onSalvo: () => void }) {
  const aviso = useAviso();
  const [e, setE] = useState<EleicaoInput | null>(inicial);
  const [salvando, setSalvando] = useState(false);
  if (inicial && e?.id !== inicial.id && e === null) setE(inicial);
  const set = (p: Partial<EleicaoInput>) => setE((x) => (x ? { ...x, ...p } : x));
  const setCargo = (i: number, p: Partial<EleicaoInput["cargos"][number]>) => e && set({ cargos: e.cargos.map((c, j) => (j === i ? { ...c, ...p } : c)) });
  const mover = (i: number, d: -1 | 1) => {
    if (!e) return;
    const j = i + d;
    if (j < 0 || j >= e.cargos.length) return;
    const c = [...e.cargos];
    [c[i], c[j]] = [c[j], c[i]];
    set({ cargos: c });
  };
  const salvar = async () => {
    if (!e) return;
    setSalvando(true);
    try {
      await api.salvarEleicao({ ...e, tipo: e.id ? e.tipo : e.tipo || "PERSONALIZADA" });
      aviso.ok("Eleição salva.");
      onSalvo();
    } catch (x) {
      aviso.erro(x);
    } finally {
      setSalvando(false);
    }
  };
  return (
    <Modal titulo={e?.id ? "Editar eleição" : "Nova eleição"} aberto={!!inicial} onFechar={onFechar} largo
      rodape={<><button className="btn" onClick={onFechar}>Cancelar</button><button className="btn btn-primario" disabled={salvando} onClick={salvar}>Salvar</button></>}>
      {e && (
        <div className="grade">
          <div className="grade grade-2">
            <Campo rotulo="Nome da eleição"><input type="text" value={e.nome} onChange={(x) => set({ nome: x.target.value })} /></Campo>
            <Campo rotulo="Turno">
              <select value={e.turno} onChange={(x) => set({ turno: Number(x.target.value) as 1 | 2 })}>
                <option value={1}>1º turno</option>
                <option value={2}>2º turno</option>
              </select>
            </Campo>
          </div>
          <div>
            <div className="cartao-topo"><h2>Cargos (na ordem de votação)</h2>
              <button className="btn btn-peq" onClick={() => set({ cargos: [...e.cargos, { cargo: "", digitos: 2, vagas: 1, legenda: false }] })}>+ Cargo</button>
            </div>
            <div className="tabela-wrap">
              <table className="tabela">
                <thead><tr><th>Cargo</th><th>Dígitos</th><th>Vagas</th><th>Legenda</th><th /></tr></thead>
                <tbody>
                  {e.cargos.map((c, i) => (
                    <tr key={i}>
                      <td><input type="text" value={c.cargo} onChange={(x) => setCargo(i, { cargo: x.target.value })} placeholder="Ex.: Vereador" /></td>
                      <td style={{ width: 90 }}><input type="number" min={2} max={5} value={c.digitos} onChange={(x) => setCargo(i, { digitos: Number(x.target.value) })} /></td>
                      <td style={{ width: 90 }}><input type="number" min={1} value={c.vagas} onChange={(x) => setCargo(i, { vagas: Number(x.target.value) })} /></td>
                      <td style={{ width: 80 }}><input type="checkbox" checked={c.legenda} onChange={(x) => setCargo(i, { legenda: x.target.checked })} title="Permite voto de legenda (cargos proporcionais)" /></td>
                      <td className="acoes-cel">
                        <button className="btn btn-peq btn-fantasma" onClick={() => mover(i, -1)} aria-label="Subir">↑</button>
                        <button className="btn btn-peq btn-fantasma" onClick={() => mover(i, 1)} aria-label="Descer">↓</button>
                        <button className="btn btn-peq btn-fantasma" onClick={() => set({ cargos: e.cargos.filter((_, j) => j !== i) })} aria-label="Remover">✕</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="sub" style={{ fontSize: 13 }}>Cargos proporcionais (vereador, deputados) usam voto de legenda e distribuição por quociente eleitoral; os demais são majoritários.</p>
          </div>
        </div>
      )}
    </Modal>
  );
}

export default function Eleicoes() {
  const aviso = useAviso();
  const { dados, recarregar, carregando } = useAsync(() => api.listarEleicoes(), []);
  useEventos((x) => (x.tipo === "eleicao" || x.tipo === "dados" ? void recarregar() : undefined));
  const [editando, setEditando] = useState<EleicaoInput | null>(null);
  const [novo, setNovo] = useState(false);
  const [preset, setPreset] = useState("MUNICIPAL");
  const [nomeNovo, setNomeNovo] = useState("");

  const acao = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      aviso.ok(ok);
      await recarregar();
    } catch (e) {
      aviso.erro(e);
    }
  };
  const editar = (e: Eleicao) => setEditando({ id: e.id, nome: e.nome, tipo: e.tipo, turno: e.turno, cargos: e.cargos.map(({ ordem: _o, ...c }) => c) });

  const criar = async () => {
    try {
      if (preset === "PERSONALIZADA") {
        setNovo(false);
        setEditando({ nome: nomeNovo || "Nova eleição", tipo: "PERSONALIZADA", turno: 1, cargos: [{ cargo: "", digitos: 2, vagas: 1, legenda: false }] });
        return;
      }
      const e = await api.criarEleicaoDePreset(preset, nomeNovo || undefined);
      setNovo(false);
      setNomeNovo("");
      aviso.ok("Eleição criada em rascunho. Cadastre os candidatos.");
      await recarregar();
      editar(e);
    } catch (e) {
      aviso.erro(e);
    }
  };

  return (
    <Pagina titulo="Eleições" sub="Crie a eleição, cadastre os candidatos e inicie. Apenas uma eleição pode estar ativa por vez." acoes={<button className="btn btn-primario" onClick={() => setNovo(true)}>+ Nova eleição</button>}>
      <Cartao>
        {!dados?.length && !carregando && <Vazio>Nenhuma eleição cadastrada.</Vazio>}
        {!!dados?.length && (
          <div className="tabela-wrap">
            <table className="tabela">
              <thead><tr><th>Eleição</th><th>Turno</th><th>Cargos</th><th>Status</th><th>Período</th><th /></tr></thead>
              <tbody>
                {dados.map((e) => (
                  <tr key={e.id}>
                    <td><b>{e.nome}</b></td>
                    <td>{e.turno}º</td>
                    <td>{e.cargos.map((c) => c.cargo).join(" → ")}</td>
                    <td><Selo tom={tomStatus[e.status]}>{e.status}</Selo></td>
                    <td style={{ fontSize: 13 }}>{fmtData(e.iniciadaEm)}{e.encerradaEm ? ` – ${fmtData(e.encerradaEm)}` : ""}</td>
                    <td className="acoes-cel">
                      {e.status === "RASCUNHO" && (
                        <>
                          <button className="btn btn-peq" onClick={() => editar(e)}>Editar</button>{" "}
                          <Link className="btn btn-peq" to={`/admin/candidatos?eleicao=${e.id}`}>Candidatos</Link>{" "}
                          <button className="btn btn-peq btn-ok" onClick={() => acao(() => api.ativarEleicao(e.id), "Eleição iniciada.")}>Iniciar</button>{" "}
                        </>
                      )}
                      {e.status === "ATIVA" && (
                        <>
                          <Link className="btn btn-peq" to={`/admin/apuracao?eleicao=${e.id}`}>Apuração</Link>{" "}
                          <button className="btn btn-peq btn-perigo" onClick={async () => (await aviso.confirmar("Encerrar a eleição? Nenhum novo voto será aceito.", { rotulo: "Encerrar", perigo: true })) && acao(() => api.encerrarEleicao(e.id), "Eleição encerrada.")}>Encerrar</button>{" "}
                        </>
                      )}
                      {e.status === "ENCERRADA" && <><Link className="btn btn-peq" to={`/admin/apuracao?eleicao=${e.id}`}>Apuração</Link>{" "}</>}
                      {e.status !== "ATIVA" && (
                        <button className="btn btn-peq btn-fantasma" onClick={async () => (await aviso.confirmar(`Excluir "${e.nome}"${e.status === "ENCERRADA" ? " e todos os votos apurados" : ""}?`, { rotulo: "Excluir", perigo: true })) && acao(() => api.excluirEleicao(e.id), "Eleição excluída.")}>🗑</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Cartao>

      <Modal titulo="Nova eleição" aberto={novo} onFechar={() => setNovo(false)} rodape={<><button className="btn" onClick={() => setNovo(false)}>Cancelar</button><button className="btn btn-primario" onClick={criar}>Continuar</button></>}>
        <div className="grade">
          <Campo rotulo="Modelo" dica="Os modelos reproduzem os tipos do sistema original; depois você pode ajustar cargos, dígitos e vagas.">
            <select value={preset} onChange={(e) => setPreset(e.target.value)}>
              {PRESETS.map((p) => <option key={p.chave} value={p.chave}>{p.nome} — {p.cargos.map((c) => c.cargo).join(", ")}</option>)}
              <option value="PERSONALIZADA">Personalizada (montar cargos)</option>
            </select>
          </Campo>
          <Campo rotulo="Nome (opcional)"><input type="text" value={nomeNovo} onChange={(e) => setNomeNovo(e.target.value)} placeholder={PRESETS.find((p) => p.chave === preset)?.nome ?? "Nova eleição"} /></Campo>
        </div>
      </Modal>
      <Editor inicial={editando} onFechar={() => setEditando(null)} onSalvo={() => { setEditando(null); void recarregar(); }} key={editando?.id ?? "novo"} />
    </Pagina>
  );
}
