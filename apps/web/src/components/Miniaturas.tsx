import { MesarioSvg } from "./MesarioSvg";
import { UrnaSvg } from "./UrnaSvg";

/** Miniatura estática da urna (mesmo SVG do dispositivo real, sem interação). */
export function MiniUrna() {
  return (
    <div className="mini-disp" aria-hidden="true">
      <UrnaSvg
        habilitado={false}
        tela={
          <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", gap: 8 }}>
            <div style={{ fontSize: 34, fontWeight: 700 }}>AGUARDANDO ELEITOR</div>
            <div style={{ fontSize: 18 }}>Aguarde a liberação do mesário.</div>
          </div>
        }
      />
    </div>
  );
}

/** Miniatura estática do terminal do mesário (tela de identificação pelo título). */
export function MiniMesario() {
  const grupos = [4, 4, 4];
  return (
    <div className="mini-disp" aria-hidden="true">
      <MesarioSvg
        sensor="ocioso"
        tela={
          <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, height: 444, boxSizing: "border-box", fontFamily: "Arial, sans-serif" }}>
            <div style={{ fontSize: 26, color: "#1f3f8f" }}>Digite o número do título de eleitor</div>
            <div style={{ display: "flex", gap: 22 }}>
              {grupos.map((n, g) => (
                <div key={g} style={{ display: "flex", gap: 4 }}>
                  {Array.from({ length: n }).map((_, i) => (
                    <span key={i} style={{ width: 34, height: 44, border: "2px solid #222", background: "#fff" }} />
                  ))}
                </div>
              ))}
            </div>
          </div>
        }
      />
    </div>
  );
}

/** Miniatura do painel administrativo (esquemática, em SVG). */
export function MiniAdmin() {
  return (
    <div className="mini-disp" aria-hidden="true">
      <svg viewBox="0 0 400 240" className="svg-admin-mini">
        <rect x="4" y="4" width="392" height="232" rx="14" fill="#fff" stroke="#d5dbe3" strokeWidth="2" />
        <rect x="4" y="4" width="92" height="232" rx="14" fill="#1d2b3d" />
        {[34, 62, 90, 118, 146].map((y, i) => (
          <rect key={y} x="18" y={y} width={i === 0 ? 62 : 54} height="10" rx="5" fill={i === 0 ? "#4f8cff" : "#5d7089"} />
        ))}
        {[0, 1, 2].map((i) => (
          <g key={i}>
            <rect x={112 + i * 92} y="22" width="80" height="46" rx="8" fill="#eef3fb" stroke="#d5dbe3" />
            <rect x={122 + i * 92} y="34" width="34" height="8" rx="4" fill="#9db4d6" />
            <rect x={122 + i * 92} y="48" width="52" height="10" rx="5" fill="#4f8cff" />
          </g>
        ))}
        {[0, 1, 2, 3].map((i) => (
          <g key={i}>
            <rect x="112" y={90 + i * 34} width="272" height="26" rx="6" fill={i % 2 ? "#fff" : "#f4f6fa"} stroke="#e1e6ee" />
            <circle cx="128" cy={103 + i * 34} r="7" fill="#c9d6ea" />
            <rect x="144" y={98 + i * 34} width={110 - i * 12} height="8" rx="4" fill="#9db4d6" />
            <rect x="330" y={98 + i * 34} width={36 - i * 4} height="8" rx="4" fill="#4f8cff" />
          </g>
        ))}
      </svg>
    </div>
  );
}
