import { useState } from "react";
import { DEDOS, formatarTitulo, gerarTemplate, gerarTitulo, nomeDedo, tituloValido, type Eleitor, type EleitorInput } from "@urna/core";
import { api } from "../../api";
import { Maos } from "../../components/Maos";
import { Campo, Cartao, Modal, Pagina, Selo, Vazio, useAviso } from "../../components/ui";
import { useAsync } from "../../hooks";

type Bio = Record<string, { template?: string }>;
interface Form extends Omit<EleitorInput, "biometrias"> {
  bio: Bio;
}

const vazio = (zona = 1, secao = 1): Form => ({ titulo: "", nome: "", nascimento: null, cep: null, logradouro: null, bairro: null, cidade: null, uf: null, zona, secao, ativo: true, bio: {} });

async function buscarCep(cep: string) {
  const r = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
  if (!r.ok) throw new Error("CEP não encontrado.");
  const d = await r.json();
  if (d.erro) throw new Error("CEP não encontrado.");
  return d as { logradouro: string; bairro: string; localidade: string; uf: string };
}

export default function Eleitores() {
  const aviso = useAviso();
  const { dados: secoes } = useAsync(() => api.listarSecoes(), []);
  const [texto, setTexto] = useState("");
  const [secaoF, setSecaoF] = useState("");
  const [zf, sf] = secaoF ? secaoF.split("-").map(Number) : [undefined, undefined];
  const { dados, recarregar, carregando } = useAsync(() => api.listarEleitores({ texto, zona: zf, secao: sf }), [texto, secaoF]);
  const [form, setForm] = useState<Form | null>(null);
  const [id, setId] = useState<number | undefined>();
  const [dedo, setDedo] = useState("D1");
  const [coletando, setColetando] = useState(false);
  const [cepBusca, setCepBusca] = useState(false);

  const abrir = (e?: Eleitor) => {
    if (!e) {
      setId(undefined);
      setForm(vazio(secoes?.[0]?.zona ?? 1, secoes?.[0]?.numero ?? 1));
    } else {
      setId(e.id);
      setForm({ ...e, bio: Object.fromEntries(e.dedos.map((d) => [d, {}])) });
    }
    setDedo("D1");
  };

  const salvar = async () => {
    if (!form) return;
    const { bio, ...resto } = form;
    const input: EleitorInput = { ...resto, id, biometrias: Object.entries(bio).map(([d, v]) => ({ dedo: d, template: v.template })) };
    try {
      await api.salvarEleitor(input);
      aviso.ok("Eleitor salvo.");
      setForm(null);
      void recarregar();
    } catch (e) {
      aviso.erro(e);
    }
  };
  const excluir = async (e: Eleitor) => {
    if (!(await aviso.confirmar(`Excluir o eleitor ${e.nome}?`, { rotulo: "Excluir", perigo: true }))) return;
    try {
      await api.excluirEleitor(e.id);
      void recarregar();
    } catch (x) {
      aviso.erro(x);
    }
  };
  const coletar = async () => {
    if (!form) return;
    setColetando(true);
    await new Promise((r) => setTimeout(r, 1100)); // simula a coleta no leitor
    setForm({ ...form, bio: { ...form.bio, [dedo]: { template: gerarTemplate() } } });
    setColetando(false);
  };
  const remover = () => {
    if (!form) return;
    const { [dedo]: _x, ...resto } = form.bio;
    setForm({ ...form, bio: resto });
  };
  const cep = async () => {
    if (!form) return;
    const n = (form.cep ?? "").replace(/\D/g, "");
    if (n.length !== 8) return aviso.erro(new Error("Informe um CEP com 8 dígitos."));
    setCepBusca(true);
    try {
      const d = await buscarCep(n);
      setForm({ ...form, logradouro: d.logradouro, bairro: d.bairro, cidade: d.localidade, uf: d.uf });
    } catch (e) {
      aviso.erro(e instanceof TypeError ? new Error("Não foi possível consultar o CEP (sem conexão).") : e);
    } finally {
      setCepBusca(false);
    }
  };

  const tituloOk = form ? tituloValido(form.titulo) : true;
  const set = (p: Partial<Form>) => setForm((f) => (f ? { ...f, ...p } : f));

  return (
    <Pagina titulo="Eleitores" sub="Cadastro de eleitores, seção de votação e digital (simulada)." acoes={<button className="btn btn-primario" onClick={() => abrir()}>+ Novo eleitor</button>}>
      <Cartao>
        <div className="grade grade-3" style={{ marginBottom: 12 }}>
          <Campo rotulo="Buscar" className="span-2"><input type="search" placeholder="Nome ou título" value={texto} onChange={(e) => setTexto(e.target.value)} /></Campo>
          <Campo rotulo="Seção">
            <select value={secaoF} onChange={(e) => setSecaoF(e.target.value)}>
              <option value="">Todas</option>
              {secoes?.map((s) => <option key={`${s.zona}-${s.numero}`} value={`${s.zona}-${s.numero}`}>Zona {s.zona} · Seção {s.numero}</option>)}
            </select>
          </Campo>
        </div>
        {!dados?.length && !carregando && <Vazio>Nenhum eleitor encontrado.</Vazio>}
        {!!dados?.length && (
          <div className="tabela-wrap">
            <table className="tabela">
              <thead><tr><th>Nome</th><th>Título</th><th>Zona/Seção</th><th>Digitais</th><th>Situação</th><th /></tr></thead>
              <tbody>
                {dados.map((e) => (
                  <tr key={e.id}>
                    <td><b>{e.nome}</b></td>
                    <td className="mono">{formatarTitulo(e.titulo)}</td>
                    <td>{e.zona} / {e.secao}</td>
                    <td>{e.dedos.length ? e.dedos.map((d) => <Selo key={d} tom="ok">{d}</Selo>) : <Selo tom="aviso">sem digital</Selo>}</td>
                    <td>{e.ativo ? <Selo tom="ok">ativo</Selo> : <Selo>inativo</Selo>}</td>
                    <td className="acoes-cel">
                      <button className="btn btn-peq" onClick={() => abrir(e)}>Editar</button>{" "}
                      <button className="btn btn-peq btn-fantasma" onClick={() => excluir(e)}>🗑</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {dados && dados.length >= 500 && <p className="sub">Mostrando os primeiros 500 resultados. Refine a busca.</p>}
      </Cartao>

      <Modal titulo={id ? "Editar eleitor" : "Novo eleitor"} aberto={!!form} onFechar={() => setForm(null)} largo rodape={<><button className="btn" onClick={() => setForm(null)}>Cancelar</button><button className="btn btn-primario" onClick={salvar}>Salvar</button></>}>
        {form && (
          <div className="grade">
            <div className="grade grade-2">
              <Campo rotulo="Nome completo" className="span-2"><input type="text" value={form.nome} onChange={(e) => set({ nome: e.target.value })} autoFocus /></Campo>
              <Campo rotulo="Título de eleitor" dica={form.titulo && !tituloOk ? "⚠ Dígitos verificadores não conferem (permitido para testes)." : "12 dígitos"}>
                <div className="linha" style={{ flexWrap: "nowrap" }}>
                  <input type="text" inputMode="numeric" className="mono" maxLength={14} value={form.titulo} onChange={(e) => set({ titulo: e.target.value.replace(/[^\d ]/g, "") })} />
                  <button type="button" className="btn btn-peq" title="Gerar um título válido para testes" onClick={() => set({ titulo: gerarTitulo(10_000_000 + Math.floor(Math.random() * 80_000_000)) })}>Gerar</button>
                </div>
              </Campo>
              <Campo rotulo="Data de nascimento"><input type="date" value={form.nascimento ?? ""} onChange={(e) => set({ nascimento: e.target.value || null })} /></Campo>
              <Campo rotulo="Zona"><input type="number" min={1} list="lista-zonas" value={form.zona} onChange={(e) => set({ zona: Number(e.target.value) })} /></Campo>
              <Campo rotulo="Seção" dica="Se a seção não existir, será criada."><input type="number" min={1} list="lista-secoes" value={form.secao} onChange={(e) => set({ secao: Number(e.target.value) })} /></Campo>
              <datalist id="lista-zonas">{[...new Set(secoes?.map((s) => s.zona))].map((z) => <option key={z} value={z} />)}</datalist>
              <datalist id="lista-secoes">{secoes?.filter((s) => s.zona === form.zona).map((s) => <option key={s.numero} value={s.numero} />)}</datalist>
            </div>

            <div className="grade grade-3">
              <Campo rotulo="CEP">
                <div className="linha" style={{ flexWrap: "nowrap" }}>
                  <input type="text" inputMode="numeric" maxLength={9} value={form.cep ?? ""} onChange={(e) => set({ cep: e.target.value })} />
                  <button type="button" className="btn btn-peq" disabled={cepBusca} onClick={cep}>{cepBusca ? "…" : "Buscar"}</button>
                </div>
              </Campo>
              <Campo rotulo="Logradouro" className="span-2"><input type="text" value={form.logradouro ?? ""} onChange={(e) => set({ logradouro: e.target.value })} /></Campo>
              <Campo rotulo="Bairro"><input type="text" value={form.bairro ?? ""} onChange={(e) => set({ bairro: e.target.value })} /></Campo>
              <Campo rotulo="Cidade"><input type="text" value={form.cidade ?? ""} onChange={(e) => set({ cidade: e.target.value })} /></Campo>
              <Campo rotulo="UF"><input type="text" maxLength={2} value={form.uf ?? ""} onChange={(e) => set({ uf: e.target.value.toUpperCase() })} /></Campo>
            </div>

            <label className="check"><input type="checkbox" checked={form.ativo} onChange={(e) => set({ ativo: e.target.checked })} /> Inscrição ativa (pode votar)</label>

            <Cartao titulo="Digitais (coleta simulada)">
              <div className="grade grade-2" style={{ alignItems: "center" }}>
                <Maos selecionado={dedo} cadastrados={Object.keys(form.bio)} onSelecionar={setDedo} />
                <div className="grade">
                  <p style={{ margin: 0 }}>Dedo selecionado: <b>{nomeDedo(dedo)}</b> {form.bio[dedo] ? <Selo tom="ok">cadastrado{form.bio[dedo].template ? " (novo)" : ""}</Selo> : <Selo tom="aviso">sem digital</Selo>}</p>
                  <button type="button" className="btn btn-primario" disabled={coletando} onClick={coletar}>{coletando ? "Coletando… mantenha o dedo no leitor" : form.bio[dedo] ? "Recoletar digital" : "Coletar digital"}</button>
                  <button type="button" className="btn" disabled={!form.bio[dedo]} onClick={remover}>Remover digital deste dedo</button>
                  <p className="sub" style={{ fontSize: 12, margin: 0 }}>Recomenda-se cadastrar ao menos {DEDOS.length / 2} dedos. A coleta é simulada: gera um modelo aleatório, sem ler digitais reais.</p>
                </div>
              </div>
            </Cartao>
          </div>
        )}
      </Modal>
    </Pagina>
  );
}
