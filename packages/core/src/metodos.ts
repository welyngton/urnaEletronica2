import type { UrnaService } from "./service";

export type PerfilExigido = "publico" | "mesario" | "admin";

/**
 * Mapa de permissões da API. "mesario" = mesário ou admin. "publico" = urna/dispositivos (sem login).
 * `escrita` indica se o método altera o banco (usado para persistir/sincronizar no modo simulação).
 */
export const METODOS = {
  // admin
  listarUsuarios: { perfil: "admin", escrita: false },
  salvarUsuario: { perfil: "admin", escrita: true },
  excluirUsuario: { perfil: "admin", escrita: true },
  listarColigacoes: { perfil: "admin", escrita: false },
  salvarColigacao: { perfil: "admin", escrita: true },
  excluirColigacao: { perfil: "admin", escrita: true },
  listarPartidos: { perfil: "admin", escrita: false },
  salvarPartido: { perfil: "admin", escrita: true },
  excluirPartido: { perfil: "admin", escrita: true },
  salvarSecao: { perfil: "admin", escrita: true },
  excluirSecao: { perfil: "admin", escrita: true },
  listarEleitores: { perfil: "admin", escrita: false },
  obterEleitor: { perfil: "admin", escrita: false },
  salvarEleitor: { perfil: "admin", escrita: true },
  excluirEleitor: { perfil: "admin", escrita: true },
  listarEleicoes: { perfil: "admin", escrita: false },
  obterEleicao: { perfil: "admin", escrita: false },
  salvarEleicao: { perfil: "admin", escrita: true },
  criarEleicaoDePreset: { perfil: "admin", escrita: true },
  ativarEleicao: { perfil: "admin", escrita: true },
  encerrarEleicao: { perfil: "admin", escrita: true },
  excluirEleicao: { perfil: "admin", escrita: true },
  listarCandidatos: { perfil: "admin", escrita: false },
  salvarCandidato: { perfil: "admin", escrita: true },
  excluirCandidato: { perfil: "admin", escrita: true },
  apurar: { perfil: "admin", escrita: false },
  boletim: { perfil: "admin", escrita: false },
  resumoGeral: { perfil: "admin", escrita: false },
  resetarDados: { perfil: "admin", escrita: true },
  // mesário
  listarSecoes: { perfil: "publico", escrita: false },
  estadoMesario: { perfil: "mesario", escrita: false },
  identificarEleitor: { perfil: "mesario", escrita: false },
  verificarBiometria: { perfil: "mesario", escrita: true },
  eleitoresDaSecao: { perfil: "mesario", escrita: false },
  amostraSimulada: { perfil: "mesario", escrita: false },
  amostraAleatoria: { perfil: "mesario", escrita: false },
  liberarEleitor: { perfil: "mesario", escrita: true },
  cancelarLiberacao: { perfil: "mesario", escrita: true },
  obterComprovante: { perfil: "mesario", escrita: false },
  // urna (dispositivo)
  estadoUrna: { perfil: "publico", escrita: false },
  consultarNumero: { perfil: "publico", escrita: false },
  candidatosDoCargo: { perfil: "publico", escrita: false },
  registrarVoto: { perfil: "publico", escrita: true },
} as const satisfies Record<string, { perfil: PerfilExigido; escrita: boolean }>;

export type NomeMetodo = keyof typeof METODOS;

type Svc = UrnaService;
/** Assinaturas da API (sempre assíncronas do ponto de vista do cliente). */
export type UrnaApi = {
  [K in NomeMetodo]: (...args: Parameters<Svc[K]>) => Promise<Awaited<ReturnType<Svc[K]>>>;
};

export function permitido(perfilExigido: PerfilExigido, perfilUsuario: "admin" | "mesario" | null): boolean {
  if (perfilExigido === "publico") return true;
  if (!perfilUsuario) return false;
  if (perfilExigido === "mesario") return true;
  return perfilUsuario === "admin";
}
