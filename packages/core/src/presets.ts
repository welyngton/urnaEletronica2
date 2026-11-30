export interface CargoConfig {
  cargo: string;
  digitos: number;
  vagas: number;
  /** permite voto de legenda (apenas cargos proporcionais) */
  legenda: boolean;
}

export interface PresetEleicao {
  chave: string;
  nome: string;
  turno: 1 | 2;
  cargos: CargoConfig[];
}

const VEREADOR: CargoConfig = { cargo: "Vereador", digitos: 5, vagas: 9, legenda: true };
const PREFEITO: CargoConfig = { cargo: "Prefeito", digitos: 2, vagas: 1, legenda: false };
const DEP_ESTADUAL: CargoConfig = { cargo: "Deputado Estadual", digitos: 5, vagas: 24, legenda: true };
const DEP_FEDERAL: CargoConfig = { cargo: "Deputado Federal", digitos: 4, vagas: 8, legenda: true };
const SENADOR: CargoConfig = { cargo: "Senador", digitos: 3, vagas: 1, legenda: false };
const GOVERNADOR: CargoConfig = { cargo: "Governador", digitos: 2, vagas: 1, legenda: false };
const PRESIDENTE: CargoConfig = { cargo: "Presidente", digitos: 2, vagas: 1, legenda: false };

/** Reproduzem os 6 tipos de eleição do sistema original (ordem de votação preservada). */
export const PRESETS: PresetEleicao[] = [
  { chave: "MUNICIPAL", nome: "Eleição municipal", turno: 1, cargos: [VEREADOR, PREFEITO] },
  { chave: "PREFEITO_2T", nome: "Prefeito — 2º turno", turno: 2, cargos: [PREFEITO] },
  { chave: "GERAL", nome: "Eleição geral (federal/estadual)", turno: 1, cargos: [DEP_ESTADUAL, DEP_FEDERAL, SENADOR, GOVERNADOR, PRESIDENTE] },
  { chave: "GOVERNADOR_2T", nome: "Governador — 2º turno", turno: 2, cargos: [GOVERNADOR] },
  { chave: "PRESIDENTE_2T", nome: "Presidente — 2º turno", turno: 2, cargos: [PRESIDENTE] },
  { chave: "PRESIDENTE_GOVERNADOR_2T", nome: "Governador e Presidente — 2º turno", turno: 2, cargos: [GOVERNADOR, PRESIDENTE] },
];

export function presetPorChave(chave: string): PresetEleicao | undefined {
  return PRESETS.find((p) => p.chave === chave);
}

/** Cargos majoritários que podem ter 2º turno. */
export const CARGOS_COM_2_TURNO = new Set(["Prefeito", "Governador", "Presidente"]);
