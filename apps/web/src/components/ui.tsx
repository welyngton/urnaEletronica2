import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { mensagemErro } from "../hooks";

export function Pagina({ titulo, sub, acoes, children }: { titulo: string; sub?: ReactNode; acoes?: ReactNode; children: ReactNode }) {
  return (
    <section className="pagina">
      <header className="pagina-topo">
        <div>
          <h1>{titulo}</h1>
          {sub && <p className="sub">{sub}</p>}
        </div>
        {acoes && <div className="acoes">{acoes}</div>}
      </header>
      {children}
    </section>
  );
}

export function Cartao({ titulo, children, acoes, className = "" }: { titulo?: ReactNode; children: ReactNode; acoes?: ReactNode; className?: string }) {
  return (
    <div className={`cartao ${className}`}>
      {(titulo || acoes) && (
        <div className="cartao-topo">
          {titulo && <h2>{titulo}</h2>}
          {acoes}
        </div>
      )}
      {children}
    </div>
  );
}

export function Campo({ rotulo, dica, children, className = "" }: { rotulo: string; dica?: string; children: ReactNode; className?: string }) {
  return (
    <label className={`campo ${className}`}>
      <span className="rotulo">{rotulo}</span>
      {children}
      {dica && <span className="dica">{dica}</span>}
    </label>
  );
}

export function Selo({ tom = "neutro", children }: { tom?: "neutro" | "ok" | "aviso" | "erro" | "info"; children: ReactNode }) {
  return <span className={`selo selo-${tom}`}>{children}</span>;
}

export function Vazio({ children }: { children: ReactNode }) {
  return <div className="vazio">{children}</div>;
}

export function Modal({ titulo, aberto, onFechar, children, rodape, largo }: { titulo: string; aberto: boolean; onFechar: () => void; children: ReactNode; rodape?: ReactNode; largo?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (aberto && !d.open) d.showModal();
    if (!aberto && d.open) d.close();
  }, [aberto]);
  return (
    <dialog ref={ref} className={`modal ${largo ? "modal-largo" : ""}`} onClose={onFechar} onClick={(e) => e.target === ref.current && onFechar()}>
      {aberto && (
        <div className="modal-corpo">
          <header>
            <h2>{titulo}</h2>
            <button type="button" className="btn btn-fantasma" onClick={onFechar} aria-label="Fechar">
              ✕
            </button>
          </header>
          <div className="modal-conteudo">{children}</div>
          {rodape && <footer>{rodape}</footer>}
        </div>
      )}
    </dialog>
  );
}

// ---------- toasts e confirmação ----------
interface Toast {
  id: number;
  tom: "ok" | "erro" | "info";
  texto: string;
}
interface Aviso {
  ok(t: string): void;
  erro(e: unknown): void;
  confirmar(msg: string, opcoes?: { rotulo?: string; perigo?: boolean }): Promise<boolean>;
}
const AvisoCtx = createContext<Aviso>(null as never);
export const useAviso = () => useContext(AvisoCtx);

export function AvisoProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [conf, setConf] = useState<{ msg: string; rotulo: string; perigo: boolean; fim: (v: boolean) => void } | null>(null);
  const seq = useRef(0);

  const push = useCallback((tom: Toast["tom"], texto: string) => {
    const id = ++seq.current;
    setToasts((t) => [...t, { id, tom, texto }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tom === "erro" ? 6500 : 3200);
  }, []);

  const aviso: Aviso = {
    ok: (t) => push("ok", t),
    erro: (e) => push("erro", mensagemErro(e)),
    confirmar: (msg, o) => new Promise((res) => setConf({ msg, rotulo: o?.rotulo ?? "Confirmar", perigo: o?.perigo ?? false, fim: res })),
  };

  return (
    <AvisoCtx.Provider value={aviso}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.tom}`}>
            {t.texto}
          </div>
        ))}
      </div>
      <Modal
        titulo="Confirmação"
        aberto={!!conf}
        onFechar={() => {
          conf?.fim(false);
          setConf(null);
        }}
        rodape={
          <>
            <button className="btn" onClick={() => { conf?.fim(false); setConf(null); }}>Cancelar</button>
            <button className={`btn ${conf?.perigo ? "btn-perigo" : "btn-primario"}`} autoFocus onClick={() => { conf?.fim(true); setConf(null); }}>
              {conf?.rotulo}
            </button>
          </>
        }
      >
        <p>{conf?.msg}</p>
      </Modal>
    </AvisoCtx.Provider>
  );
}

/** Lê arquivo de imagem, redimensiona (máx. 240x320) e devolve data URL JPEG leve. */
export async function imagemParaDataUrl(arquivo: File, maxW = 240, maxH = 320): Promise<string> {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = await new Promise<HTMLImageElement>((ok, falha) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => falha(new Error("Arquivo de imagem inválido."));
      i.src = url;
    });
    const k = Math.min(1, maxW / img.width, maxH / img.height);
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * k);
    c.height = Math.round(img.height * k);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}
