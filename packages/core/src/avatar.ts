/** Avatar SVG (data URI) com as iniciais — usado como "foto" nos dados de demonstração. */
const CORES = ["#2f6f8f", "#8f4f2f", "#4f7f3f", "#7f3f7f", "#3f4f8f", "#8f3f4f", "#5f6f2f", "#2f7f6f"];

export function avatarDataUri(nome: string): string {
  const partes = nome.trim().split(/\s+/);
  const ini = ((partes[0]?.[0] ?? "?") + (partes.length > 1 ? partes[partes.length - 1][0] : "")).toUpperCase();
  let h = 0;
  for (const ch of nome) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const cor = CORES[h % CORES.length];
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 160">` +
    `<rect width="120" height="160" fill="#d9dde0"/>` +
    `<circle cx="60" cy="62" r="26" fill="${cor}" opacity=".85"/>` +
    `<path d="M10 160c0-34 22-52 50-52s50 18 50 52z" fill="${cor}" opacity=".85"/>` +
    `<text x="60" y="72" text-anchor="middle" font-family="Arial,sans-serif" font-size="26" font-weight="700" fill="#fff">${ini}</text>` +
    `</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
