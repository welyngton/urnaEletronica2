export type Perfil = "admin" | "mesario";
export type StatusEleicao = "RASCUNHO" | "ATIVA" | "ENCERRADA";
export type TipoVoto = "CANDIDATO" | "LEGENDA" | "BRANCO" | "NULO";

export interface UsuarioPublico {
  id: number;
  login: string;
  nome: string;
  perfil: Perfil;
  ativo: boolean;
}
export interface Sessao {
  token: string;
  usuario: UsuarioPublico;
}

export interface Coligacao {
  id: number;
  nome: string;
}
export interface Partido {
  numero: number;
  sigla: string;
  nome: string;
  coligacaoId: number | null;
  coligacaoNome?: string | null;
}
export interface Secao {
  zona: number;
  numero: number;
  local: string;
}

export interface Eleitor {
  id: number;
  titulo: string;
  nome: string;
  nascimento: string | null;
  cep: string | null;
  logradouro: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  zona: number;
  secao: number;
  ativo: boolean;
  /** dedos com biometria cadastrada */
  dedos: string[];
}
export interface EleitorInput extends Omit<Eleitor, "id" | "dedos"> {
  id?: number;
  /** biometrias a (re)gravar; dedos ausentes aqui e presentes no banco são removidos */
  biometrias: { dedo: string; template?: string }[];
}
export interface FiltroEleitor {
  texto?: string;
  zona?: number;
  secao?: number;
  limite?: number;
}

export interface EleicaoCargo {
  ordem: number;
  cargo: string;
  digitos: number;
  vagas: number;
  legenda: boolean;
}
export interface Eleicao {
  id: number;
  nome: string;
  tipo: string;
  turno: 1 | 2;
  status: StatusEleicao;
  criadaEm: string;
  iniciadaEm: string | null;
  encerradaEm: string | null;
  cargos: EleicaoCargo[];
}
export interface EleicaoInput {
  id?: number;
  nome: string;
  tipo: string;
  turno: 1 | 2;
  cargos: Omit<EleicaoCargo, "ordem">[];
}

export interface Candidato {
  id: number;
  eleicaoId: number;
  cargo: string;
  numero: string;
  nome: string;
  vice: string | null;
  partidoNumero: number;
  partidoSigla?: string;
  foto: string | null;
}
export type CandidatoInput = Omit<Candidato, "id" | "partidoSigla"> & { id?: number };
export interface FiltroCandidato {
  cargo?: string;
  partidoNumero?: number;
  texto?: string;
}

export interface UsuarioInput {
  id?: number;
  login: string;
  nome: string;
  perfil: Perfil;
  ativo: boolean;
  /** obrigatória na criação; em edição, vazia = manter */
  senha?: string;
}

// ---------- mesário ----------
export interface LiberacaoResumo {
  id: string;
  eleitorId: number;
  eleitorNome: string;
  metodo: "BIOMETRIA" | "MANUAL";
  criadaEm: string;
}
export interface EstadoMesario {
  eleicao: { id: number; nome: string; turno: number } | null;
  liberacao: LiberacaoResumo | null;
  secao: Secao | null;
  eleitoresNaSecao: number;
  compareceram: number;
  ultimos: { eleitorNome: string; metodo: string; data: string }[];
}
export type ResultadoIdentificacao =
  | { ok: true; eleitor: { id: number; nome: string; titulo: string; zona: number; secao: number; temBiometria: boolean; dedos: string[] } }
  | { ok: false; motivo: "NAO_ENCONTRADO" | "OUTRA_SECAO" | "JA_VOTOU" | "INATIVO" | "SEM_ELEICAO" | "URNA_OCUPADA"; mensagem: string; eleitorNome?: string; zonaSecao?: { zona: number; secao: number } };

// ---------- urna ----------
export interface EstadoUrna {
  eleicao: { id: number; nome: string; turno: number; cargos: EleicaoCargo[] } | null;
  liberacao: { id: string } | null;
  secao: Secao | null;
}
export interface ConsultaNumero {
  candidato: { nome: string; vice: string | null; partidoSigla: string; partidoNome: string; foto: string | null } | null;
  partido: { sigla: string; nome: string } | null;
}
export interface CandidatoUrna {
  numero: string;
  nome: string;
  vice: string | null;
  foto: string | null;
  partidoSigla: string;
  partidoNome: string;
}
export interface VotoEntrada {
  cargo: string;
  tipo: TipoVoto;
  numero?: string;
}

// ---------- apuração ----------
export interface LinhaCandidato {
  candidatoId: number;
  numero: string;
  nome: string;
  vice: string | null;
  partidoNumero: number;
  partidoSigla: string;
  votos: number;
  percentual: number;
  eleito: boolean;
  /** vai ao 2º turno */
  segundoTurno: boolean;
}
export interface LinhaPartido {
  partidoNumero: number;
  sigla: string;
  votosNominais: number;
  votosLegenda: number;
  total: number;
  cadeiras: number;
}
export interface ResultadoCargo {
  cargo: string;
  vagas: number;
  proporcional: boolean;
  votosTotais: number;
  nominais: number;
  legenda: number;
  brancos: number;
  nulos: number;
  validos: number;
  candidatos: LinhaCandidato[];
  partidos: LinhaPartido[];
  quocienteEleitoral: number | null;
  maioriaAbsoluta: boolean | null;
  observacao: string | null;
}
export interface Apuracao {
  eleicao: { id: number; nome: string; turno: number; status: StatusEleicao };
  filtro: { zona?: number; secao?: number };
  eleitoresAptos: number;
  compareceram: number;
  abstencoes: number;
  resultados: ResultadoCargo[];
}
export interface Boletim {
  eleicao: { id: number; nome: string; turno: number; status: StatusEleicao };
  secao: Secao;
  eleitoresAptos: number;
  compareceram: number;
  porBiometria: number;
  liberadosManualmente: number;
  resultados: ResultadoCargo[];
  ocorrencias: { tipo: string; detalhe: string | null; data: string }[];
  geradoEm: string;
}

export interface ResumoGeral {
  partidos: number;
  coligacoes: number;
  eleitores: number;
  secoes: number;
  candidatos: number;
  eleicaoAtiva: { id: number; nome: string; turno: number; compareceram: number; aptos: number; iniciadaEm: string | null } | null;
  eleicoes: number;
}

export type EventoSistema =
  | { tipo: "liberacao" | "cancelada" | "voto"; zona: number; secao: number }
  | { tipo: "eleicao" | "dados" };
