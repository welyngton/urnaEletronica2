import { DEDOS, nomeDedo } from "@urna/core";

interface Props {
  /** dedo atualmente selecionado */
  selecionado?: string | null;
  /** dedos com digital cadastrada (recebem um selo) */
  cadastrados?: string[];
  /** dedos que podem ser clicados (padrão: todos os 4) */
  habilitados?: string[];
  onSelecionar?: (dedo: string) => void;
  /** tom escuro (painel do mesário) */
  escuro?: boolean;
}

/** Posições dos 4 dedos selecionáveis em cada mão (mão direita à esquerda da imagem). */
function Mao({ lado, dedos, ...p }: Props & { lado: "D" | "E"; dedos: string[] }) {
  const espelho = lado === "E";
  const pele = p.escuro ? "#8d99a6" : "#e7c3a3";
  const peleDec = p.escuro ? "#7a8693" : "#dcb590";
  const dedoCfg = [
    // polegar (D1/E1) e indicador (D2/E2) clicáveis; demais são decorativos
    { id: `${lado}1`, x: 0, y: 0, w: 19, h: 46, rot: -32, cx: 27, cy: 108, sel: true },
    { id: `${lado}2`, x: 32, y: 34, w: 13, h: 56, sel: true },
    { id: "m", x: 47, y: 24, w: 13, h: 66 },
    { id: "a", x: 62, y: 32, w: 13, h: 58 },
    { id: "p", x: 77, y: 46, w: 12, h: 44 },
  ];
  return (
    <g transform={espelho ? "translate(124,0) scale(-1,1)" : undefined}>
      <rect x={28} y={78} width={64} height={62} rx={18} fill={pele} />
      {dedoCfg.map((d) => {
        const clic = d.sel && (p.habilitados ?? dedos).includes(d.id);
        const ativo = p.selecionado === d.id;
        const cad = p.cadastrados?.includes(d.id);
        const fill = ativo ? "#1f5fbf" : d.sel ? pele : peleDec;
        const shape =
          d.rot !== undefined ? (
            <rect x={d.cx! - d.w / 2} y={d.cy! - d.h / 2} width={d.w} height={d.h} rx={d.w / 2} fill={fill} transform={`rotate(${d.rot} ${d.cx} ${d.cy})`} />
          ) : (
            <rect x={d.x} y={d.y} width={d.w} height={d.h} rx={d.w / 2} fill={fill} />
          );
        const cx = d.rot !== undefined ? d.cx! - 6 : d.x + d.w / 2;
        const cy = d.rot !== undefined ? d.cy! - 18 : d.y + 8;
        if (!d.sel) return <g key={d.id}>{shape}</g>;
        return (
          <g
            key={d.id}
            className="dedo"
            role={clic ? "button" : undefined}
            tabIndex={clic ? 0 : undefined}
            aria-label={`${nomeDedo(d.id)}${cad ? " (digital cadastrada)" : ""}`}
            aria-pressed={clic ? ativo : undefined}
            style={{ cursor: clic ? "pointer" : "not-allowed", opacity: clic ? 1 : 0.45 }}
            onClick={() => clic && p.onSelecionar?.(d.id)}
            onKeyDown={(e) => clic && (e.key === "Enter" || e.key === " ") && (e.preventDefault(), p.onSelecionar?.(d.id))}
          >
            {shape}
            {cad && (
              <g transform={espelho ? `translate(${cx * 2 - 0},0) scale(-1,1)` : undefined}>
                <circle cx={cx} cy={cy} r={6.5} fill="#178a4a" stroke="#fff" strokeWidth={1.5} />
                <path d={`M${cx - 3} ${cy} l2 2.3 l4 -4.4`} fill="none" stroke="#fff" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
              </g>
            )}
          </g>
        );
      })}
    </g>
  );
}

export function Maos(props: Props) {
  const d = DEDOS.map((x) => x.id as string);
  return (
    <svg viewBox="0 0 264 150" role="group" aria-label="Seleção do dedo" style={{ width: "100%", maxWidth: 360, display: "block", margin: "0 auto" }}>
      <g>
        <Mao lado="D" dedos={d} {...props} />
      </g>
      <g transform="translate(140,0)">
        <Mao lado="E" dedos={d} {...props} />
      </g>
      <text x={62} y={149} textAnchor="middle" fontSize={9} fill={props.escuro ? "#9fb2c6" : "#5b6b7b"}>mão direita</text>
      <text x={202} y={149} textAnchor="middle" fontSize={9} fill={props.escuro ? "#9fb2c6" : "#5b6b7b"}>mão esquerda</text>
    </svg>
  );
}

/** Desenho de impressão digital (arcos concêntricos) para o sensor. */
export function Digital({ x, y, escala = 1, cor = "currentColor", opacidade = 1 }: { x: number; y: number; escala?: number; cor?: string; opacidade?: number }) {
  return (
    <g transform={`translate(${x},${y}) scale(${escala})`} fill="none" stroke={cor} strokeWidth={2.2} strokeLinecap="round" opacity={opacidade}>
      <path d="M-26 6c0-22 12-34 26-34s26 12 26 34" />
      <path d="M-19 10c0-16 8-25 19-25s19 9 19 25" />
      <path d="M-12 14c0-10 5-16 12-16s12 6 12 16" />
      <path d="M-5 18c0-5 2-8 5-8s5 3 5 8" />
      <path d="M-32 12c0-26 14-40 32-40s32 14 32 40" opacity={0.6} />
      <path d="M-26 30c-3 6-4 12-4 18M-14 34c-2 5-3 9-3 14M0 36v12M14 34c2 5 3 9 3 14M26 30c3 6 4 12 4 18" opacity={0.7} />
    </g>
  );
}
