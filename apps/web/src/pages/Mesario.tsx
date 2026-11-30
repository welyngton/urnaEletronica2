import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { formatarTitulo, nomeDedo, type EstadoMesario, type ResultadoIdentificacao } from "@urna/core";
import { api } from "../api";
import { Maos } from "../components/Maos";
import { MesarioSvg, type EstadoSensor } from "../components/MesarioSvg";
import { SeletorSecao, focoEmCampo, useSecaoTerminal, type SecaoAtiva } from "../components/terminal";
import { Campo, Modal, useAviso } from "../components/ui";
import { useAuth } from "../auth";
import { fmtHora, mensagemErro, useAsync, useEventos } from "../hooks";
import { somConfirma, somTecla } from "../sounds";

type Fase = "ocioso" | "biometria" | "semBiometria" | "liberado" | "concluido" | "mensagem";
type EleitorId = Extract<ResultadoIdentificacao, { ok: true }>["eleitor"];
const MAX_TENTATIVAS = 3;

const AZUL = "#1a3f8f";

function Bateria() {
  return (
    <svg viewBox="0 0 90 120" width="86" aria-hidden>
      <rect x="30" y="4" width="30" height="10" rx="3" fill="#2d6a35" />
      <rect x="8" y="12" width="74" height="104" rx="10" fill="#fff" stroke="#1f1f1f" strokeWidth="5" />
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x="16" y={20 + i * 23} width="58" height="18" rx="3" fill="#2fb44f" />
      ))}
      <path d="M50 30L34 66h14l-6 30 20-40H48z" fill="#16331c" stroke="#16331c" strokeWidth="1" />
    </svg>
  );
}

function Led({ ligado, cor, rotulo }: { ligado: boolean; cor: string; rotulo: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11, fontWeight: 700, letterSpacing: 0.5, color: "#444" }}>
      <span style={{ width: 14, height: 14, borderRadius: "50%", background: ligado ? cor : "#7b6a5f", boxShadow: ligado ? `0 0 8px ${cor}` : "inset 0 0 3px rgba(0,0,0,.6)", border: "1px solid #3a3a3a", flex: "none" }} />
      {rotulo}
    </div>
  );
}

const tecla: CSSProperties = {
  height: 54, borderRadius: 8, border: "1px solid #9aa3ab", background: "linear-gradient(#fdfdfd,#dfe3e6)", fontSize: 24, fontWeight: 600, color: "#222", cursor: "pointer", boxShadow: "0 2px 0 #9aa3ab",
};

interface TelaProps {
  fase: Fase;
  titulo: string;
  eleitor: EleitorId | null;
  mensagem: string | null;
  tentativas: number;
  aguarde: boolean;
  onTecla(t: string): void;
  desabilitado: boolean;
}

function TelaMesario({ fase, titulo, eleitor, mensagem, tentativas, aguarde, onTecla, desabilitado }: TelaProps) {
  let topo;
  if (fase === "biometria") {
    topo = (
      <>
        Solicite que o(a) eleitor(a)
        <div style={{ fontWeight: 700, fontSize: 22, margin: "2px 0" }}>{eleitor?.nome.toUpperCase()}</div>
        posicione POLEGAR ou INDICADOR no sensor
        <div style={{ fontSize: 14, marginTop: 3 }}>CORRIGE: cancelar</div>
        {mensagem && <div style={{ color: "#b00020", fontWeight: 700, fontSize: 15, marginTop: 4 }}>{mensagem}{tentativas > 0 && tentativas < MAX_TENTATIVAS ? ` (${tentativas}/${MAX_TENTATIVAS})` : ""}</div>}
      </>
    );
  } else if (fase === "semBiometria") {
    topo = (
      <>
        <div style={{ fontWeight: 700, fontSize: 22 }}>{eleitor?.nome.toUpperCase()}</div>
        <div style={{ margin: "4px 0", color: "#b00020", fontWeight: 700 }}>{mensagem ?? "Biometria não disponível."}</div>
        Confira o documento e tecle CONFIRMA para liberar manualmente
        <div style={{ fontSize: 14, marginTop: 3 }}>CORRIGE: cancelar</div>
      </>
    );
  } else if (fase === "liberado") {
    topo = (
      <>
        <div style={{ fontWeight: 700, fontSize: 26, color: "#12703a" }}>VOTO LIBERADO</div>
        <div style={{ fontWeight: 700 }}>{eleitor?.nome.toUpperCase()}</div>
        Aguardando o eleitor votar na urna
        <div style={{ fontSize: 14, marginTop: 3 }}>CORRIGE: cancelar liberação</div>
      </>
    );
  } else if (fase === "concluido") {
    topo = (
      <>
        <div style={{ fontWeight: 700, fontSize: 26, color: "#12703a" }}>VOTO REGISTRADO</div>
        {eleitor?.nome.toUpperCase()}
        <div style={{ fontSize: 14, marginTop: 3 }}>Libere o próximo eleitor</div>
      </>
    );
  } else if (fase === "mensagem") {
    topo = (
      <>
        <div style={{ fontWeight: 700, fontSize: 20, color: "#b00020" }}>{mensagem}</div>
        <div style={{ fontSize: 14, marginTop: 4 }}>Tecle CORRIGE para continuar</div>
      </>
    );
  } else {
    topo = (
      <>
        Digite o número do título de eleitor
        <div style={{ display: "flex", justifyContent: "center", gap: 10, marginTop: 6 }}>
          {[0, 1, 2].map((g) => (
            <div key={g} style={{ display: "flex", gap: 3 }}>
              {[0, 1, 2, 3].map((i) => (
                <span key={i} style={{ width: 26, height: 34, border: "2px solid #223", borderRadius: 3, background: "#fff", display: "grid", placeItems: "center", fontSize: 22, fontWeight: 700, color: "#111" }}>
                  {titulo[g * 4 + i] ?? ""}
                </span>
              ))}
            </div>
          ))}
        </div>
      </>
    );
  }

  const podeTeclar = fase === "ocioso" && !desabilitado;
  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", padding: "12px 16px", fontFamily: "Arial, Helvetica, sans-serif" }}>
      <div style={{ textAlign: "center", color: AZUL, fontSize: 19, lineHeight: 1.3, minHeight: 130 }}>{topo}</div>
      <div style={{ flex: 1, display: "grid", gridTemplateColumns: "100px 1fr 150px", alignItems: "center", gap: 6 }}>
        <div style={{ display: "grid", placeItems: "center" }}>
          <Bateria />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, maxWidth: 330, margin: "0 auto", width: "100%" }}>
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((n) => (
            <button key={n} type="button" style={{ ...tecla, opacity: podeTeclar ? 1 : 0.55 }} disabled={!podeTeclar} onClick={() => onTecla(n)}>
              {n}
            </button>
          ))}
          <button type="button" style={{ ...tecla, background: "linear-gradient(#ffb251,#ee7d1b)", border: "1px solid #a8570f", boxShadow: "0 2px 0 #a8570f", fontSize: 13, fontWeight: 700, color: "#2a1400" }} onClick={() => onTecla("CORRIGE")}>
            CORRIGE
          </button>
          <button type="button" style={{ ...tecla, opacity: podeTeclar ? 1 : 0.55 }} disabled={!podeTeclar} onClick={() => onTecla("0")}>
            0
          </button>
          <button
            type="button"
            style={{ ...tecla, background: "linear-gradient(#6fd486,#2f9a47)", border: "1px solid #1c7a35", boxShadow: "0 2px 0 #1c7a35", fontSize: 13, fontWeight: 700, color: "#04210f", opacity: fase === "biometria" || fase === "liberado" || fase === "concluido" ? 0.5 : 1 }}
            onClick={() => onTecla("CONFIRMA")}
          >
            CONFIRMA
          </button>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 14, paddingLeft: 18 }}>
          <Led ligado cor="#e8a317" rotulo="BATERIA INTERNA" />
          <Led ligado={aguarde} cor="#e8a317" rotulo="AGUARDE" />
          <Led ligado={fase === "liberado" || fase === "concluido"} cor="#2fd35f" rotulo="LIBERADO" />
        </div>
      </div>
    </div>
  );
}

export function Comprovante({ eleitorId }: { eleitorId: number | null }) {
  const { dados } = useAsync(() => (eleitorId ? api.obterComprovante(eleitorId) : Promise.resolve(null)), [eleitorId]);
  if (!dados) return null;
  return (
    <div className="imprimir-so" style={{ fontFamily: "monospace", maxWidth: 360, margin: "0 auto", padding: 20, border: "1px dashed #000" }}>
      <h2 style={{ textAlign: "center" }}>COMPROVANTE DE VOTAÇÃO</h2>
      <p>{dados.eleicao}</p>
      <p>Eleitor(a): {dados.eleitorNome}</p>
      <p>Título: {formatarTitulo(dados.titulo)}</p>
      <p>Zona {dados.zona} · Seção {dados.secao}</p>
      <p>Data/hora: {new Date(dados.data).toLocaleString("pt-BR")}</p>
      <p>Protocolo: {dados.protocolo}</p>
      <p style={{ fontSize: 11, marginTop: 12 }}>Documento de simulação, sem validade eleitoral. Não identifica o voto.</p>
    </div>
  );
}

interface Props {
  secao: SecaoAtiva | null;
  /** layout de coluna única (tela de demonstração) */
  compacto?: boolean;
}

export function Mesario({ secao, compacto }: Props) {
  const aviso = useAviso();
  const [fase, setFase] = useState<Fase>("ocioso");
  const [titulo, setTitulo] = useState("");
  const [eleitor, setEleitor] = useState<EleitorId | null>(null);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [tentativas, setTentativas] = useState(0);
  const [sensor, setSensor] = useState<EstadoSensor>("ocioso");
  const [ocupado, setOcupado] = useState(false);
  const [estado, setEstado] = useState<EstadoMesario | null>(null);
  const [manual, setManual] = useState(false);
  const [justificativa, setJustificativa] = useState("");
  const [conferiu, setConferiu] = useState(false);
  const [ultimoId, setUltimoId] = useState<number | null>(null);
  // simulação do eleitor
  const [pessoa, setPessoa] = useState<"eleitor" | "outra">("eleitor");
  const [dedo, setDedo] = useState("D1");
  const [qualidade, setQualidade] = useState<"boa" | "ruim">("boa");

  const faseRef = useRef(fase);
  faseRef.current = fase;
  const eleitorRef = useRef(eleitor);
  eleitorRef.current = eleitor;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const { dados: fila, recarregar: recarregarFila } = useAsync(() => (secao ? api.eleitoresDaSecao(secao.zona, secao.secao) : Promise.resolve([])), [secao?.zona, secao?.secao]);

  const reiniciar = useCallback(() => {
    clearTimeout(timer.current);
    setFase("ocioso");
    setTitulo("");
    setEleitor(null);
    setMensagem(null);
    setTentativas(0);
    setSensor("ocioso");
    setOcupado(false);
    setManual(false);
  }, []);

  const atualizar = useCallback(async () => {
    if (!secao) return;
    try {
      const e = await api.estadoMesario(secao.zona, secao.secao);
      setEstado(e);
      const f = faseRef.current;
      if (e.liberacao && f === "ocioso") {
        // retomada (ex.: página recarregada com liberação aberta)
        setEleitor({ id: e.liberacao.eleitorId, nome: e.liberacao.eleitorNome, titulo: "", zona: secao.zona, secao: secao.secao, temBiometria: true, dedos: [] });
        setFase("liberado");
      } else if (!e.liberacao && f === "liberado") {
        const id = eleitorRef.current?.id ?? null;
        const c = id ? await api.obterComprovante(id) : null;
        const recente = c && Date.now() - new Date(c.data).getTime() < 60_000;
        if (recente) {
          setUltimoId(id);
          setFase("concluido");
          setSensor("ocioso");
          somConfirma();
          timer.current = setTimeout(reiniciar, 5000);
        } else reiniciar();
      }
    } catch {
      /* ignora falhas transitórias */
    }
  }, [secao, reiniciar]);

  useEffect(() => {
    reiniciar();
    void atualizar();
    const t = setInterval(() => void atualizar(), 4000);
    return () => {
      clearInterval(t);
      clearTimeout(timer.current);
    };
  }, [atualizar, reiniciar]);
  useEventos((e) => {
    if (e.tipo === "dados" || e.tipo === "eleicao" || (secao && "zona" in e && e.zona === secao.zona && e.secao === secao.secao)) {
      void atualizar();
      void recarregarFila();
    }
  });

  const identificar = async () => {
    if (!secao || titulo.length < 12) {
      setMensagem("Título incompleto (12 dígitos).");
      setFase("mensagem");
      return;
    }
    setOcupado(true);
    try {
      const r = await api.identificarEleitor(secao.zona, secao.secao, titulo);
      if (!r.ok) {
        setMensagem(r.eleitorNome ? `${r.eleitorNome.toUpperCase()} — ${r.mensagem}` : r.mensagem);
        setFase("mensagem");
        return;
      }
      setEleitor(r.eleitor);
      setTentativas(0);
      setMensagem(null);
      const primeiro = r.eleitor.dedos[0];
      if (primeiro) setDedo(primeiro);
      if (r.eleitor.temBiometria) {
        setFase("biometria");
        setSensor("aguardando");
      } else {
        setMensagem("Eleitor sem biometria cadastrada.");
        setFase("semBiometria");
      }
    } catch (e) {
      setMensagem(mensagemErro(e));
      setFase("mensagem");
    } finally {
      setOcupado(false);
    }
  };

  const posicionarDedo = async () => {
    if (faseRef.current !== "biometria" || !secao || !eleitor || ocupado) return;
    setOcupado(true);
    setMensagem(null);
    setSensor("lendo");
    try {
      let amostra: string;
      if (pessoa === "outra") amostra = await api.amostraAleatoria();
      else {
        try {
          amostra = await api.amostraSimulada(eleitor.id, dedo, qualidade);
        } catch {
          amostra = await api.amostraAleatoria(); // dedo não cadastrado => não reconhecido
        }
      }
      await new Promise((r) => setTimeout(r, 900));
      const r = await api.verificarBiometria(secao.zona, secao.secao, eleitor.id, amostra);
      if (r.ok) {
        setSensor("ok");
        await api.liberarEleitor(secao.zona, secao.secao, eleitor.id, "BIOMETRIA");
        somConfirma();
        setFase("liberado");
        void atualizar();
      } else {
        setSensor("erro");
        const n = tentativas + 1;
        setTentativas(n);
        setMensagem("Digital não reconhecida");
        await new Promise((r) => setTimeout(r, 800));
        if (n >= MAX_TENTATIVAS) {
          setMensagem("Biometria não reconhecida após 3 tentativas.");
          setFase("semBiometria");
          setSensor("ocioso");
        } else setSensor("aguardando");
      }
    } catch (e) {
      aviso.erro(e);
      setSensor("aguardando");
    } finally {
      setOcupado(false);
    }
  };

  const liberarManual = async () => {
    if (!secao || !eleitor) return;
    try {
      await api.liberarEleitor(secao.zona, secao.secao, eleitor.id, "MANUAL", justificativa);
      setManual(false);
      setJustificativa("");
      setConferiu(false);
      setSensor("ocioso");
      somConfirma();
      setFase("liberado");
      void atualizar();
    } catch (e) {
      aviso.erro(e);
    }
  };

  const cancelarLiberacao = async () => {
    if (!estado?.liberacao) return reiniciar();
    if (!(await aviso.confirmar("Cancelar a liberação do eleitor? A urna voltará a aguardar.", { rotulo: "Cancelar liberação", perigo: true }))) return;
    try {
      await api.cancelarLiberacao(estado.liberacao.id);
      reiniciar();
      void atualizar();
    } catch (e) {
      aviso.erro(e);
    }
  };

  const aoTecla = (t: string) => {
    if (!secao) return;
    if (t === "CORRIGE") {
      somTecla();
      if (fase === "liberado") void cancelarLiberacao();
      else if (fase === "ocioso") setTitulo("");
      else reiniciar();
      return;
    }
    if (t === "CONFIRMA") {
      if (ocupado) return;
      somTecla();
      if (fase === "ocioso") void identificar();
      else if (fase === "semBiometria") setManual(true);
      else if (fase === "mensagem") reiniciar();
      return;
    }
    if (fase === "ocioso" && titulo.length < 12) {
      somTecla();
      setTitulo(titulo + t);
    }
  };

  // atalhos de teclado
  const aoTeclaRef = useRef(aoTecla);
  aoTeclaRef.current = aoTecla;
  const posicionarRef = useRef(posicionarDedo);
  posicionarRef.current = posicionarDedo;
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (focoEmCampo() || e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]")) return;
      // enquanto o eleitor vota, o teclado pertence à urna (evita cancelar a liberação sem querer)
      if (faseRef.current === "liberado" || faseRef.current === "concluido") return;
      if (/^[0-9]$/.test(e.key)) aoTeclaRef.current(e.key);
      else if (e.key === "Enter") aoTeclaRef.current("CONFIRMA");
      else if (e.key === "Backspace" || e.key === "Delete" || e.key === "Escape") aoTeclaRef.current("CORRIGE");
      else if (e.key.toLowerCase() === "f") void posicionarRef.current();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const semEleicao = estado && !estado.eleicao;
  const faseTela: Fase = semEleicao ? "mensagem" : fase;
  const msgTela = semEleicao ? "Não há eleição ativa." : mensagem;

  return (
    <div className="no-print">
      <div className={compacto ? undefined : "mesario-layout"} style={compacto ? { display: "grid", gap: 16 } : undefined}>
        <div>
          <MesarioSvg
            sensor={sensor}
            onSensor={posicionarDedo}
            tela={<TelaMesario fase={faseTela} titulo={titulo} eleitor={eleitor} mensagem={msgTela} tentativas={tentativas} aguarde={ocupado || fase === "biometria"} onTecla={aoTecla} desabilitado={!!semEleicao} />}
          />
          {fase === "concluido" && ultimoId && (
            <div className="linha" style={{ justifyContent: "center", marginTop: 10 }}>
              <button className="btn" onClick={() => window.print()}>🖨 Imprimir comprovante</button>
            </div>
          )}
        </div>

        <div style={{ display: "grid", gap: 14 }}>
          <div className="painel-escuro">
            <h2>Simulação: digital do eleitor</h2>
            <p style={{ margin: "0 0 10px", fontSize: 13, color: "#9fb2c6" }}>
              O navegador não lê digitais reais. Escolha quem e qual dedo vai ao sensor e clique no leitor do terminal (ou no botão abaixo / tecla F).
            </p>
            <div className="sim-grade">
              <Campo rotulo="Quem posiciona o dedo">
                <select value={pessoa} onChange={(e) => setPessoa(e.target.value as "eleitor" | "outra")}>
                  <option value="eleitor">O próprio eleitor</option>
                  <option value="outra">Outra pessoa (não cadastrada)</option>
                </select>
              </Campo>
              <Campo rotulo="Qualidade da leitura">
                <select value={qualidade} onChange={(e) => setQualidade(e.target.value as "boa" | "ruim")}>
                  <option value="boa">Dedo limpo e bem posicionado</option>
                  <option value="ruim">Dedo sujo / molhado</option>
                </select>
              </Campo>
            </div>
            <div style={{ margin: "10px 0 4px" }}>
              <Maos escuro selecionado={dedo} cadastrados={eleitor?.dedos ?? []} onSelecionar={setDedo} />
            </div>
            <p style={{ textAlign: "center", margin: "0 0 8px", fontSize: 13 }}>Dedo: <b>{nomeDedo(dedo)}</b></p>
            <button className="btn btn-primario" style={{ width: "100%", justifyContent: "center" }} disabled={fase !== "biometria" || ocupado} onClick={posicionarDedo}>
              ☝ Posicionar dedo no sensor
            </button>
          </div>

          <div className="painel-escuro">
            <h2>Simulação: fila de eleitores da seção</h2>
            <ul className="fila">
              {(fila ?? []).map((e) => (
                <li key={e.id}>
                  <button disabled={e.votou || fase !== "ocioso"} onClick={() => setTitulo(e.titulo)} title={e.votou ? "Já votou" : "Digitar o título deste eleitor"}>
                    <span>{e.votou ? "✓ " : ""}{e.nome}{e.dedos.length === 0 ? " (sem digital)" : ""}</span>
                    <span className="t">{formatarTitulo(e.titulo)}</span>
                  </button>
                </li>
              ))}
              {fila && fila.length === 0 && <li style={{ padding: 8, color: "#9fb2c6" }}>Nenhum eleitor nesta seção.</li>}
            </ul>
          </div>

          <div className="painel-escuro">
            <h2>Seção {secao ? `${secao.zona}/${secao.secao}` : "—"}</h2>
            {estado?.secao?.local && <p style={{ margin: "0 0 6px", fontSize: 13, color: "#9fb2c6" }}>{estado.secao.local}</p>}
            <p style={{ margin: 0 }}>
              Compareceram: <b>{estado?.compareceram ?? 0}</b> de <b>{estado?.eleitoresNaSecao ?? 0}</b>
            </p>
            <ul style={{ margin: "8px 0 0", paddingLeft: 18, fontSize: 13, color: "#c4d0dd" }}>
              {(estado?.ultimos ?? []).map((u, i) => (
                <li key={i}>{fmtHora(u.data)} — {u.eleitorNome} {u.metodo === "MANUAL" ? "(manual)" : ""}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <Modal
        titulo="Liberação manual do eleitor"
        aberto={manual}
        onFechar={() => setManual(false)}
        rodape={
          <>
            <button className="btn" onClick={() => setManual(false)}>Voltar</button>
            <button className="btn btn-ok" disabled={!conferiu || justificativa.trim().length < 5} onClick={liberarManual}>Liberar voto</button>
          </>
        }
      >
        <p style={{ marginTop: 0 }}>
          Eleitor(a): <b>{eleitor?.nome}</b>
        </p>
        <div className="grade">
          <label className="check">
            <input type="checkbox" checked={conferiu} onChange={(e) => setConferiu(e.target.checked)} /> Conferi documento oficial com foto
          </label>
          <Campo rotulo="Justificativa (ficará registrada no boletim)">
            <textarea rows={3} value={justificativa} onChange={(e) => setJustificativa(e.target.value)} placeholder="Ex.: digital não reconhecida após 3 tentativas" />
          </Campo>
        </div>
      </Modal>
    </div>
  );
}

export default function MesarioPagina() {
  const { secao, secoes, definir } = useSecaoTerminal("urna:terminal:mesario");
  const { sessao, sair } = useAuth();
  return (
    <div className="terminal-pagina">
      <header className="terminal-topo no-print">
        <Link to="/" className="btn btn-fantasma">← Início</Link>
        <strong>Terminal do mesário</strong>
        <span className="espaco" />
        <span style={{ fontSize: 13, color: "#9fb2c6" }}>Teclado: 0-9 · Enter = CONFIRMA · Esc/Backspace = CORRIGE · F = posicionar dedo</span>
        <SeletorSecao secoes={secoes} valor={secao} onChange={definir} />
        <span style={{ fontSize: 13 }}>{sessao?.usuario.nome}</span>
        <button className="btn btn-peq" onClick={sair}>Sair</button>
      </header>
      <main className="terminal-corpo">
        <Mesario secao={secao} />
      </main>
    </div>
  );
}
