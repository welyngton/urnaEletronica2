/**
 * Biometria SIMULADA.
 * Um "template" é uma cadeia de 256 bits (64 hex). Uma "amostra" lida pelo sensor é o template
 * com alguns bits trocados (ruído). A comparação usa distância de Hamming.
 * Nada aqui lê digitais reais.
 */

export const DEDOS = [
  { id: "D1", nome: "Polegar direito" },
  { id: "D2", nome: "Indicador direito" },
  { id: "E1", nome: "Polegar esquerdo" },
  { id: "E2", nome: "Indicador esquerdo" },
] as const;
export type DedoId = (typeof DEDOS)[number]["id"];

export const nomeDedo = (id: string) => DEDOS.find((d) => d.id === id)?.nome ?? id;

const BITS = 256;
/** distância máxima aceita como "mesma digital" */
export const LIMIAR_HAMMING = 48;

function bytesAleatorios(n: number): Uint8Array {
  const b = new Uint8Array(n);
  globalThis.crypto.getRandomValues(b);
  return b;
}
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
const deHex = (h: string) => Uint8Array.from(h.match(/.{2}/g) ?? [], (x) => parseInt(x, 16));

export function gerarTemplate(): string {
  return hex(bytesAleatorios(BITS / 8));
}

export type QualidadeLeitura = "boa" | "ruim";

/** Simula a leitura de um dedo no sensor. Qualidade "ruim" = dedo sujo/molhado/mal posicionado. */
export function simularAmostra(template: string, qualidade: QualidadeLeitura = "boa"): string {
  const b = deHex(template);
  const ruido = qualidade === "boa" ? 4 + (bytesAleatorios(1)[0] % 20) : 70 + (bytesAleatorios(1)[0] % 40);
  const posicoes = new Set<number>();
  while (posicoes.size < ruido) posicoes.add(new Uint16Array(bytesAleatorios(2).buffer)[0] % BITS);
  for (const p of posicoes) b[p >> 3] ^= 1 << (p & 7);
  return hex(b);
}

export function distancia(a: string, b: string): number {
  const x = deHex(a);
  const y = deHex(b);
  let d = 0;
  for (let i = 0; i < x.length; i++) {
    let v = x[i] ^ y[i];
    while (v) {
      d += v & 1;
      v >>= 1;
    }
  }
  return d;
}

export function compararAmostra(template: string, amostra: string): { ok: boolean; distancia: number } {
  const d = distancia(template, amostra);
  return { ok: d <= LIMIAR_HAMMING, distancia: d };
}
