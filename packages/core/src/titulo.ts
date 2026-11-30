/** Título de eleitor: 8 dígitos sequenciais + 2 da UF + 2 dígitos verificadores. */

const soDigitos = (s: string) => s.replace(/\D/g, "");

function dv(base: number[], pesos: number[], uf: number): number {
  const soma = base.reduce((acc, d, i) => acc + d * pesos[i], 0);
  let r = soma % 11;
  if (r === 10) r = 0;
  if (r === 0 && (uf === 1 || uf === 2)) r = 1; // SP e MG
  return r;
}

export function calcularDigitosTitulo(base10: string): string {
  const d = base10.split("").map(Number);
  const uf = Number(base10.slice(8, 10));
  const dv1 = dv(d.slice(0, 8), [2, 3, 4, 5, 6, 7, 8, 9], uf);
  const dv2 = dv([d[8], d[9], dv1], [7, 8, 9], uf);
  return `${dv1}${dv2}`;
}

export function normalizarTitulo(t: string): string {
  return soDigitos(t);
}

export function tituloComFormato(t: string): boolean {
  return /^\d{12}$/.test(soDigitos(t));
}

export function tituloValido(t: string): boolean {
  const n = soDigitos(t);
  if (!/^\d{12}$/.test(n)) return false;
  const uf = Number(n.slice(8, 10));
  if (uf < 1 || uf > 28) return false;
  return calcularDigitosTitulo(n.slice(0, 10)) === n.slice(10);
}

/** Gera um título sintético válido (para dados de demonstração). */
export function gerarTitulo(sequencial: number, uf = 20): string {
  const base = String(sequencial).padStart(8, "0") + String(uf).padStart(2, "0");
  return base + calcularDigitosTitulo(base);
}

export function formatarTitulo(t: string): string {
  const n = soDigitos(t);
  return n.replace(/^(\d{4})(\d{4})(\d{4})$/, "$1 $2 $3");
}
