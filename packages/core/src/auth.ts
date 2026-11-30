/** Hash de senha com PBKDF2-SHA256 via WebCrypto (funciona igual no Node 22 e no navegador). */
const ITER = 120_000;

const hex = (b: ArrayBuffer | Uint8Array) => Array.from(new Uint8Array(b as ArrayBuffer), (x) => x.toString(16).padStart(2, "0")).join("");
const deHex = (h: string) => Uint8Array.from(h.match(/.{2}/g) ?? [], (x) => parseInt(x, 16));

async function derivar(senha: string, sal: Uint8Array, iter: number): Promise<string> {
  const chave = await crypto.subtle.importKey("raw", new TextEncoder().encode(senha), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: sal as BufferSource, iterations: iter }, chave, 256);
  return hex(bits);
}

export async function hashSenha(senha: string): Promise<string> {
  const sal = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${ITER}$${hex(sal)}$${await derivar(senha, sal, ITER)}`;
}

export async function verificarSenha(senha: string, armazenado: string): Promise<boolean> {
  const [alg, iter, sal, h] = armazenado.split("$");
  if (alg !== "pbkdf2") return false;
  const calc = await derivar(senha, deHex(sal), Number(iter));
  if (calc.length !== h.length) return false;
  let diff = 0;
  for (let i = 0; i < calc.length; i++) diff |= calc.charCodeAt(i) ^ h.charCodeAt(i);
  return diff === 0;
}
