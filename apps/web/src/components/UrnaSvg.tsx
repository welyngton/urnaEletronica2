import type { ReactNode } from "react";

export type TeclaUrna = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "BRANCO" | "CORRIGE" | "CONFIRMA";

/** Braille: cada célula é a lista dos pontos (1-6) levantados. */
type Celula = number[];
const SINAL_NUMERAL: Celula = [3, 4, 5, 6];
const LETRA: Record<string, Celula> = {
  a: [1], b: [1, 2], c: [1, 4], d: [1, 4, 5], e: [1, 5], f: [1, 2, 4], g: [1, 2, 4, 5], i: [2, 4], m: [1, 3, 4], n: [1, 3, 4, 5], o: [1, 3, 5], r: [1, 2, 3, 5],
};
/** dígitos 1-9 e 0 usam as letras a-j */
const BRAILLE_NUM: Record<string, Celula> = {
  "1": [1], "2": [1, 2], "3": [1, 4], "4": [1, 4, 5], "5": [1, 5], "6": [1, 2, 4], "7": [1, 2, 4, 5], "8": [1, 2, 5], "9": [2, 4], "0": [2, 4, 5],
};
const palavra = (p: string): Celula[] => [...p.toLowerCase()].map((c) => LETRA[c] ?? []);

function Braille({ x, y, celulas, cor, passo = 4.4, pitch = 10, r = 1.55 }: { x: number; y: number; celulas: Celula[]; cor: string; passo?: number; pitch?: number; r?: number }) {
  return (
    <g pointerEvents="none">
      {celulas.flatMap((c, i) =>
        c.map((d) => {
          const cx = x + i * pitch + (d > 3 ? passo : 0);
          const cy = y + ((d - 1) % 3) * passo;
          return (
            <g key={`${i}-${d}`}>
              <circle cx={cx + 0.5} cy={cy + 0.8} r={r} fill="#000" opacity={0.4} />
              <circle cx={cx} cy={cy} r={r} fill={cor} />
              <circle cx={cx - 0.4} cy={cy - 0.5} r={r * 0.45} fill="#fff" opacity={0.55} />
            </g>
          );
        }),
      )}
    </g>
  );
}

interface TeclaProps {
  x: number;
  y: number;
  w: number;
  h: number;
  rotulo: string;
  tipo: "num" | "branco" | "corrige" | "confirma";
  desab?: boolean;
  /** barrinha tátil sob o braille (tecla 5) */
  marcador?: boolean;
  onPress(): void;
}

const ESTILO = {
  num: { fill: "url(#gTeclaNum)", texto: "#f4f4f4", borda: "#000", braille: "#e6e6e6" },
  branco: { fill: "url(#gTeclaBranco)", texto: "#1a1a1a", borda: "#8d8d86", braille: "#4a4a46" },
  corrige: { fill: "url(#gTeclaCorrige)", texto: "#2a1400", borda: "#a8570f", braille: "#6a3306" },
  confirma: { fill: "url(#gTeclaConfirma)", texto: "#04210f", borda: "#1c7a35", braille: "#0b4220" },
} as const;

/** altura (em px do SVG) da lateral de cada tecla: quanto ela "afunda" ao ser apertada */
const PROFUNDIDADE = { num: 12, branco: 11, corrige: 11, confirma: 14 } as const;

function Tecla({ x, y, w, h, rotulo, tipo, desab, marcador, onPress }: TeclaProps) {
  const e = ESTILO[tipo];
  const num = tipo === "num";
  const tam = num ? 23 : tipo === "confirma" ? 23 : 15;
  const prof = PROFUNDIDADE[tipo];
  const disparar = () => !desab && onPress();
  const idLat = `gLat-${tipo}`;
  const palavraCels = num ? [] : palavra(rotulo);
  const larguraBraille = palavraCels.length * 10 - 10 + 4.4;
  return (
    <g
      className={`tecla ${desab ? "desab" : ""}`}
      role="button"
      tabIndex={desab ? -1 : 0}
      aria-label={`Tecla ${rotulo}`}
      aria-disabled={desab}
      style={{ ["--curso" as string]: `${prof - 1}px` }}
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
      {/* sombra projetada no painel (suave, para não se confundir com a tecla) */}
      <rect x={x} y={y + prof + 4} width={w} height={h} rx={10} fill="#000" opacity={num ? 0.16 : 0.24} filter="url(#fSombraTecla)" />
      {/* corpo: lateral alta da tecla (visível enquanto não está apertada) */}
      <g className="corpo">
        <rect x={x} y={y + prof} width={w} height={h} rx={9} fill={`url(#${idLat})`} />
        <rect x={x} y={y + prof} width={w} height={h} rx={9} fill="none" stroke={num ? "#000" : "#000"} strokeOpacity={0.6} strokeWidth={1.2} />
      </g>
      {/* topo: desce até o fundo ao apertar */}
      <g className="topo">
        <rect x={x} y={y} width={w} height={h} rx={9} fill={e.fill} stroke={e.borda} strokeWidth={1.4} />
        {/* contorno claro no alto da tecla: separa a face da lateral/sombra */}
        <rect x={x + 1.2} y={y + 1.2} width={w - 2.4} height={h - 2.4} rx={8} fill="none" stroke={num ? "url(#gRimNum)" : "#fff"} strokeOpacity={num ? 1 : 0.55} strokeWidth={num ? 1.6 : 1} />
        <rect x={x + 5} y={y + 3} width={w - 10} height={Math.max(6, h * 0.28)} rx={5} fill="#fff" opacity={num ? 0.1 : 0.3} />
        {num ? (
          <>
            <text x={x + 13} y={y + h / 2 + tam * 0.35} fontSize={tam} fontWeight={700} fontFamily="Arial, Helvetica, sans-serif" fill={e.texto}>
              {rotulo}
            </text>
            <Braille x={x + 41} y={y + (h - 8.8) / 2} celulas={[SINAL_NUMERAL, BRAILLE_NUM[rotulo]]} cor={e.braille} passo={4.4} pitch={12} />
            {marcador && <rect x={x + 39} y={y + h - 7} width={25} height={2} rx={1} fill={e.braille} />}
          </>
        ) : (
          <>
            <text x={x + w / 2} y={y + (tipo === "confirma" ? h / 2 - 2 : 14)} textAnchor="middle" fontSize={tam} fontWeight={800} fontFamily="Arial, Helvetica, sans-serif" fill={e.texto}>
              {rotulo}
            </text>
            <Braille x={x + w / 2 - larguraBraille / 2} y={y + h - (tipo === "confirma" ? 24 : 15)} celulas={palavraCels} cor={e.braille} passo={4.2} pitch={10} r={1.5} />
          </>
        )}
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
  const Y0 = 458;
  const DY = 54;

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
          <stop offset="0" stopColor="#585858" />
          <stop offset="1" stopColor="#222" />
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
        <linearGradient id="gRimNum" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#bdbdbd" />
          <stop offset="0.45" stopColor="#6e6e6e" />
          <stop offset="1" stopColor="#2e2e2e" />
        </linearGradient>
        <linearGradient id="gLat-num" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2b2b2b" />
          <stop offset="1" stopColor="#000" />
        </linearGradient>
        <linearGradient id="gLat-branco" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c9c7bf" />
          <stop offset="1" stopColor="#8f8d85" />
        </linearGradient>
        <linearGradient id="gLat-corrige" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d7690f" />
          <stop offset="1" stopColor="#8f4308" />
        </linearGradient>
        <linearGradient id="gLat-confirma" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#23883c" />
          <stop offset="1" stopColor="#115a25" />
        </linearGradient>
        <filter id="fSombraTecla" x="-20%" y="-20%" width="140%" height="160%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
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
      <path d="M80 26h840a40 40 0 0 1 40 40v10H40V66a40 40 0 0 1 40-40z" fill="url(#gTopo)" />
      <rect x={40} y={75} width={920} height={2} fill="#b5b3ab" opacity={0.7} />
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

      {/* teclado numérico */}
      <rect x={316} y={446} width={310} height={236} rx={16} fill="#d9d7d0" opacity={0.7} />
      {linhas.map((l, r) =>
        l.map((n, c) => (
          <Tecla key={n} x={X0 + c * DX} y={Y0 + r * DY} w={84} h={38} rotulo={n} tipo="num" desab={d} marcador={n === "5"} onPress={press(n as TeclaUrna)} />
        ))
      )}
      <Tecla x={X0 + DX} y={Y0 + 3 * DY} w={84} h={38} rotulo="0" tipo="num" desab={d} onPress={press("0")} />

      {/* teclas de ação */}
      <Tecla x={668} y={452} w={150} h={38} rotulo="BRANCO" tipo="branco" desab={d} onPress={press("BRANCO")} />
      <Tecla x={668} y={510} w={150} h={42} rotulo="CORRIGE" tipo="corrige" desab={d} onPress={press("CORRIGE")} />
      <Tecla x={668} y={572} w={150} h={92} rotulo="CONFIRMA" tipo="confirma" desab={d} onPress={press("CONFIRMA")} />

      {/* grade de som */}
      {Array.from({ length: 17 }).map((_, i) => (
        <rect key={i} x={230 + i * 31} y={684} width={18} height={4} rx={2} fill="#9a988f" />
      ))}
    </svg>
  );
}
