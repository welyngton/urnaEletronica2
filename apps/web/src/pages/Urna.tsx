import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { CandidatoUrna, ConsultaNumero, EstadoUrna, VotoEntrada } from "@urna/core";
import { api } from "../api";
import { UrnaSvg, type TeclaUrna } from "../components/UrnaSvg";
import { SeletorSecao, focoEmCampo, useSecaoTerminal, type SecaoAtiva } from "../components/terminal";
import { useEventos } from "../hooks";
import { somConfirma, somFim, somTecla } from "../sounds";

type Fase = "aguardando" | "votando" | "fim";

const CONSULTA_VAZIA: ConsultaNumero = { candidato: null, partido: null };

function Instrucoes() {
  return (
    <div style={{ borderTop: "2px solid #444", paddingTop: 6, fontSize: 15, lineHeight: 1.3 }}>
      <div>Aperte a tecla:</div>
      <div>
        <b>VERDE</b> para <b>CONFIRMAR</b> este voto
      </div>
      <div>
        <b>LARANJA</b> para <b>REINICIAR</b> este voto
      </div>
    </div>
  );
}

interface TelaVotandoProps {
  cargo: { cargo: string; digitos: number; legenda: boolean; vice?: boolean };
  digitos: string;
  consulta: ConsultaNumero;
  branco: boolean;
  erro: string | null;
  enviando: boolean;
}

function TelaVotando({ cargo, digitos, consulta, branco, erro, enviando }: TelaVotandoProps) {
  const completo = digitos.length === cargo.digitos;
  const cand = consulta.candidato;
  const mostrarPartido = !branco && consulta.partido && (cand || (cargo.legenda && digitos.length >= 2));
  const legenda = completo && !cand && cargo.legenda && !!consulta.partido;
  const nulo = completo && !cand && !legenda;
  const podeConfirmar = branco || completo;

  return (
    <>
      <div style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 150px", gap: 12, minHeight: 0 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
          <div style={{ fontSize: 15, fontWeight: 700, letterSpacing: 1 }}>SEU VOTO PARA</div>
          <div style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.1 }}>{cargo.cargo}</div>

          {branco ? (
            <div style={{ flex: 1, display: "grid", placeItems: "center", fontSize: 34, fontWeight: 700, textAlign: "center" }}>VOTO EM BRANCO</div>
          ) : (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4 }}>
                <span style={{ fontSize: 16 }}>Número:</span>
                <div style={{ display: "flex", gap: 5 }}>
                  {Array.from({ length: cargo.digitos }).map((_, i) => (
                    <span key={i} style={{ width: 34, height: 44, border: "2px solid #222", display: "grid", placeItems: "center", fontSize: 30, fontWeight: 700, background: "#fff" }}>
                      {digitos[i] ?? ""}
                    </span>
                  ))}
                </div>
              </div>
              {legenda && (
                <div style={{ fontWeight: 700, fontSize: 18, lineHeight: 1.2 }}>
                  CANDIDATO INEXISTENTE
                  <div style={{ fontSize: 22 }}>VOTO DE LEGENDA</div>
                </div>
              )}
              {nulo && (
                <div style={{ fontWeight: 700, fontSize: 18, lineHeight: 1.2 }}>
                  NÚMERO ERRADO
                  <div style={{ fontSize: 22 }}>VOTO NULO</div>
                </div>
              )}
              {cand && (
                <div style={{ fontSize: 17, lineHeight: 1.3, overflow: "hidden" }}>
                  <div>
                    Nome: <b>{cand.nome}</b>
                  </div>
                  {cand.vice && (
                    <div>
                      Vice-{cargo.cargo === "Presidente" ? "Presidente" : cargo.cargo === "Governador" ? "Governador" : "Prefeito"}: <b>{cand.vice}</b>
                    </div>
                  )}
                </div>
              )}
              {mostrarPartido && (
                <div style={{ fontSize: 17 }}>
                  Partido: <b>{consulta.partido!.sigla}</b>
                </div>
              )}
            </>
          )}
          {erro && <div style={{ color: "#b00020", fontWeight: 700, fontSize: 15 }}>{erro}</div>}
        </div>

        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-start", gap: 4 }}>
          {!branco && cand && (
            <>
              <div style={{ width: 118, height: 148, border: "2px solid #222", background: "#d9dde0", overflow: "hidden" }}>
                {cand.foto && <img src={cand.foto} alt={`Foto de ${cand.nome}`} style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
              </div>
              <div style={{ fontSize: 13 }}>{cargo.cargo}</div>
            </>
          )}
        </div>
      </div>
      {podeConfirmar && !enviando ? <Instrucoes /> : enviando ? <div style={{ fontSize: 15 }}>Registrando voto…</div> : <div style={{ height: 6 }} />}
    </>
  );
}

function TelaAguardando({ eleicao, secao }: { eleicao: string | null; secao: SecaoAtiva | null }) {
  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", gap: 8 }}>
      {eleicao ? (
        <>
          <div style={{ fontSize: 34, fontWeight: 700 }}>AGUARDANDO ELEITOR</div>
          <div style={{ fontSize: 18 }}>Aguarde a liberação do mesário.</div>
          <div style={{ fontSize: 14, color: "#555", marginTop: 10 }}>{eleicao}</div>
        </>
      ) : (
        <>
          <div style={{ fontSize: 30, fontWeight: 700 }}>SEM ELEIÇÃO ATIVA</div>
          <div style={{ fontSize: 16 }}>Inicie uma eleição na área administrativa.</div>
        </>
      )}
      {secao && <div style={{ fontSize: 13, color: "#666" }}>Zona {secao.zona} · Seção {secao.secao}</div>}
    </div>
  );
}

function TelaFim() {
  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
      <div style={{ fontSize: 150, fontWeight: 700, letterSpacing: 4, lineHeight: 1 }}>FIM</div>
      <div style={{ fontSize: 18, marginTop: 6 }}>VOTOU</div>
    </div>
  );
}

function iniciais(nome: string) {
  return nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");
}

/** Lista de apoio abaixo da urna: candidatos do cargo em votação (destaca os que combinam com o número digitado). */
function ListaCandidatos({ cargo, digitos, candidatos, votando }: { cargo?: { cargo: string; digitos: number; legenda: boolean }; digitos: string; candidatos: CandidatoUrna[]; votando: boolean }) {
  if (!votando || !cargo) {
    return (
      <section className="lista-cand vazia" aria-live="polite">
        <h3>Candidatos do voto atual</h3>
        <p>A lista aparece aqui quando o mesário libera a urna para o eleitor.</p>
      </section>
    );
  }
  return (
    <section className="lista-cand" aria-live="polite">
      <header>
        <h3>Candidatos a {cargo.cargo}</h3>
        <span>
          Número de {cargo.digitos} dígitos{cargo.legenda ? " · só os 2 primeiros = voto de legenda" : ""}
        </span>
      </header>
      {candidatos.length === 0 ? (
        <p className="lista-vazia">Nenhum candidato cadastrado para este cargo (vale branco ou nulo).</p>
      ) : (
        <ul>
          {candidatos.map((c) => {
            const combina = digitos.length > 0 && c.numero.startsWith(digitos);
            const apagado = digitos.length > 0 && !combina;
            const exato = digitos.length === cargo.digitos && c.numero === digitos;
            return (
              <li key={c.numero} className={`${combina ? "combina" : ""} ${apagado ? "apagado" : ""} ${exato ? "exato" : ""}`}>
                <span className="foto">{c.foto ? <img src={c.foto} alt="" /> : iniciais(c.nome)}</span>
                <span className="numero">
                  {c.numero.split("").map((d, i) => (
                    <b key={i} className={i < digitos.length && combina ? "ok" : ""}>
                      {d}
                    </b>
                  ))}
                </span>
                <span className="nome">
                  {c.nome}
                  {c.vice && <small>Vice: {c.vice}</small>}
                </span>
                <span className="partido" title={c.partidoNome}>
                  {c.partidoSigla}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** Lógica e tela da urna. `embutida` = sem cabeçalho (usado na tela de demonstração). */
export function Urna({ secao, embutida }: { secao: SecaoAtiva | null; embutida?: boolean }) {
  const [estado, setEstado] = useState<EstadoUrna | null>(null);
  const [fase, setFase] = useState<Fase>("aguardando");
  const [idx, setIdx] = useState(0);
  const [digitos, setDigitos] = useState("");
  const [branco, setBranco] = useState(false);
  const [consulta, setConsulta] = useState<ConsultaNumero>(CONSULTA_VAZIA);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const votos = useRef<VotoEntrada[]>([]);
  const liberacaoId = useRef<string | null>(null);
  const faseRef = useRef<Fase>(fase);
  faseRef.current = fase;

  const reiniciarVoto = useCallback(() => {
    setIdx(0);
    setDigitos("");
    setBranco(false);
    setConsulta(CONSULTA_VAZIA);
    setErro(null);
    setEnviando(false);
    votos.current = [];
  }, []);

  const atualizar = useCallback(async () => {
    if (!secao) return;
    try {
      const e = await api.estadoUrna(secao.zona, secao.secao);
      setEstado(e);
      const lib = e.liberacao?.id ?? null;
      if (faseRef.current === "aguardando" && lib) {
        liberacaoId.current = lib;
        reiniciarVoto();
        setFase("votando");
      } else if (faseRef.current === "votando" && lib !== liberacaoId.current) {
        // liberação cancelada pelo mesário
        liberacaoId.current = null;
        reiniciarVoto();
        setFase("aguardando");
      }
    } catch {
      /* mantém o estado anterior */
    }
  }, [secao, reiniciarVoto]);

  useEffect(() => {
    void atualizar();
    const t = setInterval(() => void atualizar(), 4000); // reserva caso um evento se perca
    return () => clearInterval(t);
  }, [atualizar]);
  useEventos((e) => {
    if (e.tipo === "dados" || e.tipo === "eleicao" || (secao && "zona" in e && e.zona === secao.zona && e.secao === secao.secao)) void atualizar();
  });

  const cargoAtual = estado?.eleicao?.cargos[idx];
  const eleicaoId = estado?.eleicao?.id;
  const [candidatos, setCandidatos] = useState<CandidatoUrna[]>([]);
  const cargoNome = cargoAtual?.cargo;
  useEffect(() => {
    if (fase !== "votando" || !eleicaoId || !cargoNome) {
      setCandidatos([]);
      return;
    }
    let vivo = true;
    api.candidatosDoCargo(eleicaoId, cargoNome).then((l) => vivo && setCandidatos(l)).catch(() => vivo && setCandidatos([]));
    return () => {
      vivo = false;
    };
  }, [fase, eleicaoId, cargoNome]);

  // consulta candidato/partido enquanto digita
  useEffect(() => {
    if (fase !== "votando" || !cargoAtual || !eleicaoId || digitos.length < 2) {
      setConsulta(CONSULTA_VAZIA);
      return;
    }
    let vivo = true;
    api.consultarNumero(eleicaoId, cargoAtual.cargo, digitos).then((c) => vivo && setConsulta(c)).catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [digitos, fase, cargoAtual, eleicaoId]);

  const finalizar = useCallback(async () => {
    if (!liberacaoId.current) return;
    setEnviando(true);
    setErro(null);
    try {
      await api.registrarVoto(liberacaoId.current, votos.current);
      liberacaoId.current = null;
      somFim();
      setFase("fim");
      setEnviando(false);
      setTimeout(() => {
        reiniciarVoto();
        setFase("aguardando");
        void atualizar();
      }, 5500);
    } catch (e) {
      setEnviando(false);
      setErro(e instanceof Error ? e.message : "Falha ao registrar o voto.");
    }
  }, [atualizar, reiniciarVoto]);

  const aoTecla = useCallback(
    (t: TeclaUrna) => {
      if (faseRef.current !== "votando" || !cargoAtual || enviando) return;
      setErro(null);
      if (t === "CORRIGE") {
        somTecla();
        setDigitos("");
        setBranco(false);
        return;
      }
      if (t === "BRANCO") {
        if (digitos.length > 0) return; // só vale com a tela de número vazia
        somTecla();
        setBranco(true);
        return;
      }
      if (t === "CONFIRMA") {
        const completo = digitos.length === cargoAtual.digitos;
        if (!branco && !completo) return;
        let voto: VotoEntrada;
        if (branco) voto = { cargo: cargoAtual.cargo, tipo: "BRANCO" };
        else if (consulta.candidato) voto = { cargo: cargoAtual.cargo, tipo: "CANDIDATO", numero: digitos };
        else if (cargoAtual.legenda && consulta.partido) voto = { cargo: cargoAtual.cargo, tipo: "LEGENDA", numero: digitos };
        else voto = { cargo: cargoAtual.cargo, tipo: "NULO" };
        votos.current = [...votos.current.filter((v) => v.cargo !== voto.cargo), voto];
        const ultimo = idx + 1 >= (estado?.eleicao?.cargos.length ?? 0);
        if (ultimo) {
          void finalizar();
        } else {
          somConfirma();
          setIdx(idx + 1);
          setDigitos("");
          setBranco(false);
          setConsulta(CONSULTA_VAZIA);
        }
        return;
      }
      // dígito
      if (branco || digitos.length >= cargoAtual.digitos) return;
      somTecla();
      setDigitos(digitos + t);
    },
    [cargoAtual, digitos, branco, consulta, idx, estado, enviando, finalizar],
  );

  // atalhos de teclado
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (focoEmCampo() || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^[0-9]$/.test(e.key)) aoTecla(e.key as TeclaUrna);
      else if (e.key === "Enter") aoTecla("CONFIRMA");
      else if (e.key === "Backspace" || e.key === "Delete" || e.key === "Escape") aoTecla("CORRIGE");
      else if (e.key.toLowerCase() === "b") aoTecla("BRANCO");
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [aoTecla]);

  let tela;
  if (fase === "fim") tela = <TelaFim />;
  else if (fase === "votando" && cargoAtual) tela = <TelaVotando cargo={cargoAtual} digitos={digitos} consulta={consulta} branco={branco} erro={erro} enviando={enviando} />;
  else tela = <TelaAguardando eleicao={estado?.eleicao?.nome ?? null} secao={secao} />;

  const largura = embutida ? "100%" : "min(100%, calc((100vh - 110px) * 1.389))";
  return (
    <div style={{ width: largura, margin: "0 auto" }}>
      <UrnaSvg tela={tela} habilitado={fase === "votando"} led={fase === "votando"} onTecla={aoTecla} />
      <ListaCandidatos cargo={cargoAtual} digitos={digitos} candidatos={candidatos} votando={fase === "votando"} />
    </div>
  );
}

export default function UrnaPagina() {
  const { secao, secoes, definir } = useSecaoTerminal("urna:terminal:urna");
  return (
    <div className="terminal-pagina">
      <header className="terminal-topo">
        <Link to="/" className="btn btn-fantasma">← Início</Link>
        <strong>Urna eletrônica</strong>
        <span className="espaco" />
        <span style={{ fontSize: 13, color: "#9fb2c6" }}>Teclado: 0-9 · Enter = CONFIRMA · Esc/Backspace = CORRIGE · B = BRANCO</span>
        <SeletorSecao secoes={secoes} valor={secao} onChange={definir} />
      </header>
      <main className="terminal-corpo">
        <Urna secao={secao} />
      </main>
    </div>
  );
}
