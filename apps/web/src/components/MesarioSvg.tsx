import type { ReactNode } from "react";
import { Digital } from "./Maos";

export type EstadoSensor = "ocioso" | "aguardando" | "lendo" | "ok" | "erro";

interface Props {
  /** conteúdo HTML da tela sensível ao toque */
  tela: ReactNode;
  sensor: EstadoSensor;
  /** clique/toque no sensor = posicionar o dedo */
  onSensor?: () => void;
}

const COR_SENSOR: Record<EstadoSensor, { luz: string; brilho: number }> = {
  ocioso: { luz: "#4a1313", brilho: 0.25 },
  aguardando: { luz: "#ff2a2a", brilho: 1 },
  lendo: { luz: "#ffd84a", brilho: 1 },
  ok: { luz: "#3dff7a", brilho: 1 },
  erro: { luz: "#ff2a2a", brilho: 1 },
};

/**
 * Terminal do mesário (leitor biométrico + tela de toque), desenhado em SVG.
 * O leitor de digital fica no canto superior direito, com janela luminosa.
 */
export function MesarioSvg({ tela, sensor, onSensor }: Props) {
  const c = COR_SENSOR[sensor];
  const ativo = sensor !== "ocioso";
  return (
    <svg className="svg-urna" viewBox="0 0 1040 640" role="img" aria-label="Terminal do mesário">
      <defs>
        <linearGradient id="mCorpo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f3f3f0" />
          <stop offset="1" stopColor="#d3d2cc" />
        </linearGradient>
        <linearGradient id="mBisel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#25282b" />
          <stop offset="1" stopColor="#0a0b0c" />
        </linearGradient>
        <linearGradient id="mModulo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e5e5e1" />
          <stop offset="1" stopColor="#bdbcb5" />
        </linearGradient>
        <radialGradient id="mLuz" cx="0.5" cy="0.5" r="0.7">
          <stop offset="0" stopColor={c.luz} stopOpacity={c.brilho} />
          <stop offset="0.55" stopColor={c.luz} stopOpacity={c.brilho * 0.45} />
          <stop offset="1" stopColor="#0a0a0b" stopOpacity={1} />
        </radialGradient>
        <linearGradient id="mReflexo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.14" />
          <stop offset="0.4" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id="mClipTela">
          <rect x={86} y={96} width={668} height={444} rx={6} />
        </clipPath>
        <filter id="mBrilho" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
      </defs>

      <ellipse cx={500} cy={618} rx={430} ry={10} fill="#000" opacity={0.28} />

      {/* cabo */}
      <path d="M984 360c40 0 36 70 4 90s-20 80 40 100" fill="none" stroke="#0e0f10" strokeWidth={14} strokeLinecap="round" />
      <path d="M984 360c40 0 36 70 4 90s-20 80 40 100" fill="none" stroke="#2c2f33" strokeWidth={3} strokeLinecap="round" opacity={0.7} />

      {/* corpo */}
      <rect x={24} y={34} width={960} height={560} rx={36} fill="url(#mCorpo)" stroke="#b2b0a8" strokeWidth={2} />

      {/* moldura da tela */}
      <rect x={58} y={70} width={724} height={496} rx={20} fill="url(#mBisel)" />
      <rect x={72} y={84} width={696} height={468} rx={12} fill="#040505" />
      <g clipPath="url(#mClipTela)">
        <rect x={86} y={96} width={668} height={444} fill="#f5f6f1" />
        <foreignObject x={86} y={96} width={668} height={444}>
          <div className="tela-mesario">{tela}</div>
        </foreignObject>
        <rect x={86} y={96} width={668} height={444} fill="url(#mReflexo)" pointerEvents="none" />
      </g>

      {/* módulo do leitor biométrico */}
      <rect x={804} y={64} width={150} height={168} rx={26} fill="url(#mModulo)" stroke="#a9a7a0" strokeWidth={2} />
      <rect x={820} y={80} width={118} height={136} rx={20} fill="#0c0c0d" stroke="#2b2b2d" strokeWidth={3} />
      <g
        role="button"
        tabIndex={0}
        aria-label="Leitor biométrico: clique para posicionar o dedo selecionado"
        style={{ cursor: onSensor ? "pointer" : "default" }}
        onClick={() => onSensor?.()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSensor?.();
          }
        }}
      >
        <rect x={828} y={88} width={102} height={120} rx={15} fill="url(#mLuz)" />
        {ativo && <rect x={828} y={88} width={102} height={120} rx={15} fill={c.luz} opacity={0.35} filter="url(#mBrilho)" className={sensor === "aguardando" ? "sensor-pulso" : undefined} />}
        <Digital x={879} y={148} escala={0.95} cor={sensor === "ocioso" ? "#6a2222" : "#ffffff"} opacidade={sensor === "ocioso" ? 0.5 : 0.8} />
        {sensor === "lendo" && <rect x={832} y={92} width={94} height={5} rx={2} fill="#fff" opacity={0.9} className="sensor-varredura" />}
      </g>

      {/* alto-falante e detalhes */}
      {Array.from({ length: 6 }).map((_, i) => (
        <rect key={i} x={826 + i * 18} y={262} width={10} height={4} rx={2} fill="#9c9a92" />
      ))}
      <circle cx={880} cy={330} r={4} fill="#8c8a82" />
      <rect x={822} y={470} width={116} height={64} rx={10} fill="#dedcd5" stroke="#b2b0a8" />
      <text x={880} y={508} textAnchor="middle" fontSize={11} letterSpacing={2} fill="#7b7a73" fontFamily="Arial, sans-serif">MESÁRIO</text>
      <style>{`
        .sensor-pulso { animation: pulsoSensor 1.1s ease-in-out infinite; }
        .sensor-varredura { animation: varrerSensor 0.7s linear infinite; }
        @keyframes pulsoSensor { 0%,100% { opacity: .15 } 50% { opacity: .6 } }
        @keyframes varrerSensor { from { transform: translateY(0) } to { transform: translateY(110px) } }
      `}</style>
    </svg>
  );
}
