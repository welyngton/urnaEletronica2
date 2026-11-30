import type { ReactNode } from "react";

export type TeclaUrna = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "BRANCO" | "CORRIGE" | "CONFIRMA";

interface TeclaProps {
  x: number;
  y: number;
  w: number;
  h: number;
  rotulo: string;
  tipo: "num" | "branco" | "corrige" | "confirma";
  desab?: boolean;
  braille?: number;
  marcador?: boolean;
  onPress(): void;
}

const ESTILO = {
  num: { fill: "url(#gTeclaNum)", texto: "#f4f4f4", borda: "#050505", lateral: "#000" },
  branco: { fill: "url(#gTeclaBranco)", texto: "#1a1a1a", borda: "#8d8d86", lateral: "#a9a9a1" },
  corrige: { fill: "url(#gTeclaCorrige)", texto: "#2a1400", borda: "#a8570f", lateral: "#a8570f" },
  confirma: { fill: "url(#gTeclaConfirma)", texto: "#04210f", borda: "#1c7a35", lateral: "#1c7a35" },
} as const;

function Tecla({ x, y, w, h, rotulo, tipo, desab, braille = 0, marcador, onPress }: TeclaProps) {
  const e = ESTILO[tipo];
  const tam = tipo === "num" ? 26 : tipo === "confirma" ? 22 : 17;
  const disparar = () => !desab && onPress();
  return (
    <g
      className={`tecla ${desab ? "desab" : ""}`}
      role="button"
      tabIndex={desab ? -1 : 0}
      aria-label={tipo === "num" ? `Tecla ${rotulo}` : `Tecla ${rotulo}`}
      aria-disabled={desab}
      onPointerDown={(ev) => {
        ev.preventDefault();
        disparar();
      }}
      onKeyDown={(ev) => {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          disparar();
        }
      }}
    >
      {/* base (sombra e lateral da tecla) */}
      <rect className="corpo" x={x} y={y + 5} width={w} height={h} rx={8} fill={e.lateral} />
      <g className="topo">
        <rect x={x} y={y} width={w} height={h} rx={8} fill={e.fill} stroke={e.borda} strokeWidth={1.5} />
        <rect x={x + 3} y={y + 2} width={w - 6} height={h * 0.38} rx={6} fill="#fff" opacity={tipo === "num" ? 0.08 : 0.28} />
        <text x={x + w / 2} y={y + h / 2 + tam * 0.35 - (braille ? 3 : 0)} textAnchor="middle" fontSize={tam} fontWeight={700} fontFamily="Arial, Helvetica, sans-serif" fill={e.texto}>
          {rotulo}
        </text>
        {marcador && <circle cx={x + w / 2} cy={y + h - 7} r={2.4} fill="#cfcfcf" />}
        {braille > 0 &&
          Array.from({ length: braille }).map((_, i) => (
            <circle key={i} cx={x + w / 2 - ((braille - 1) * 6) / 2 + i * 6} cy={y + h - 8} r={1.9} fill={e.texto} opacity={0.75} />
          ))}
      </g>
    </g>
  );
}

interface Props {
  /** conteúdo HTML da tela (renderizado dentro de um foreignObject) */
  tela: ReactNode;
  /** tela ligada com conteúdo iluminado (false = apagada) */
  telaAtiva?: boolean;
  /** teclas aceitam toque */
  habilitado?: boolean;
  /** LED indicador (verde) ao lado da tela */
  led?: boolean;
  onTecla?: (t: TeclaUrna) => void;
}

/**
 * Urna eletrônica desenhada em SVG (layout funcional do modelo atual: tela inclinada,
 * teclado numérico 3×4 e teclas BRANCO / CORRIGE / CONFIRMA). Sem imagens externas.
 */
export function UrnaSvg({ tela, telaAtiva = true, habilitado = true, led = false, onTecla }: Props) {
  const press = (t: TeclaUrna) => () => onTecla?.(t);
  const d = !habilitado;
  const linhas: [string, string, string][] = [
    ["1", "2", "3"],
    ["4", "5", "6"],
    ["7", "8", "9"],
  ];
  const X0 = 338;
  const DX = 98;
  const Y0 = 468;
  const DY = 52;

  return (
    <svg className="svg-urna" viewBox="0 0 1000 720" role="img" aria-label="Urna eletrônica">
      <defs>
        <linearGradient id="gCorpo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6f5f1" />
          <stop offset="0.55" stopColor="#e6e4de" />
          <stop offset="1" stopColor="#cdcbc4" />
        </linearGradient>
        <linearGradient id="gTopo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#ecebe6" />
        </linearGradient>
        <linearGradient id="gBisel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a2d30" />
          <stop offset="1" stopColor="#0b0c0d" />
        </linearGradient>
        <linearGradient id="gTeclaNum" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4a4a4a" />
          <stop offset="1" stopColor="#161616" />
        </linearGradient>
        <linearGradient id="gTeclaBranco" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#dedcd5" />
        </linearGradient>
        <linearGradient id="gTeclaCorrige" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffb251" />
          <stop offset="1" stopColor="#ee7d1b" />
        </linearGradient>
        <linearGradient id="gTeclaConfirma" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6fd486" />
          <stop offset="1" stopColor="#2f9a47" />
        </linearGradient>
        <linearGradient id="gReflexo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.16" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id="clipTela">
          <rect x={150} y={108} width={700} height={298} rx={6} />
        </clipPath>
      </defs>

      {/* sombra de apoio */}
      <ellipse cx={500} cy={706} rx={430} ry={11} fill="#000" opacity={0.28} />

      {/* corpo */}
      <rect x={40} y={26} width={920} height={668} rx={40} fill="url(#gCorpo)" stroke="#b5b3ab" strokeWidth={2} />
      {/* face superior inclinada */}
      <path d="M62 32h876a30 30 0 0 1 30 30v14H32V62a30 30 0 0 1 30-30z" fill="url(#gTopo)" opacity={0.95} />
      <rect x={40} y={440} width={920} height={3} fill="#b5b3ab" opacity={0.6} />

      {/* lacres (marcadores verde-azulados) */}
      <rect x={100} y={74} width={32} height={9} rx={2} fill="#2aa198" />
      <rect x={868} y={74} width={32} height={9} rx={2} fill="#2aa198" />

      {/* moldura da tela */}
      <rect x={118} y={86} width={764} height={342} rx={16} fill="url(#gBisel)" />
      <rect x={118} y={86} width={764} height={342} rx={16} fill="none" stroke="#000" strokeWidth={2} />
      <rect x={140} y={98} width={720} height={318} rx={10} fill="#050606" />
      {/* LED */}
      <circle cx={858} cy={92} r={3.4} fill={led ? "#46f07a" : "#1d3a29"} />
      {led && <circle cx={858} cy={92} r={8} fill="#46f07a" opacity={0.25} />}

      {/* tela */}
      <g clipPath="url(#clipTela)">
        <rect x={150} y={108} width={700} height={298} fill={telaAtiva ? "#f4f4ee" : "#0b0d0e"} />
        {telaAtiva && (
          <foreignObject x={150} y={108} width={700} height={298}>
            <div className="tela-urna">{tela}</div>
          </foreignObject>
        )}
        <rect x={150} y={108} width={700} height={298} fill="url(#gReflexo)" pointerEvents="none" />
      </g>

      {/* compartimento lateral esquerdo (mídia/impressora) */}
      <rect x={72} y={470} width={190} height={196} rx={14} fill="#dcdad3" stroke="#b5b3ab" />
      <rect x={92} y={492} width={150} height={12} rx={4} fill="#b9b7b0" />
      <rect x={92} y={520} width={150} height={12} rx={4} fill="#c5c3bc" />
      <rect x={140} y={575} width={54} height={14} rx={3} fill="#2aa198" opacity={0.9} />
      <text x={167} y={624} textAnchor="middle" fontSize={13} fill="#7b7a73" fontFamily="Arial, sans-serif" letterSpacing={2}>
        SIMULADOR
      </text>

      {/* teclado numérico */}
      <rect x={316} y={452} width={310} height={222} rx={16} fill="#d9d7d0" opacity={0.7} />
      {linhas.map((l, r) =>
        l.map((n, c) => (
          <Tecla key={n} x={X0 + c * DX} y={Y0 + r * DY} w={84} h={42} rotulo={n} tipo="num" desab={d} marcador={n === "5"} onPress={press(n as TeclaUrna)} />
        ))
      )}
      <Tecla x={X0 + DX} y={Y0 + 3 * DY} w={84} h={42} rotulo="0" tipo="num" desab={d} onPress={press("0")} />

      {/* teclas de ação */}
      <Tecla x={668} y={Y0} w={150} h={38} rotulo="BRANCO" tipo="branco" desab={d} braille={1} onPress={press("BRANCO")} />
      <Tecla x={668} y={Y0 + 56} w={150} h={46} rotulo="CORRIGE" tipo="corrige" desab={d} braille={2} onPress={press("CORRIGE")} />
      <Tecla x={668} y={Y0 + 120} w={150} h={84} rotulo="CONFIRMA" tipo="confirma" desab={d} braille={3} onPress={press("CONFIRMA")} />

      {/* grade de som */}
      {Array.from({ length: 17 }).map((_, i) => (
        <rect key={i} x={230 + i * 31} y={684} width={18} height={4} rx={2} fill="#9a988f" />
      ))}
    </svg>
  );
}
