const base = import.meta.env.BASE_URL;
const cache = new Map<string, HTMLAudioElement>();

function tocar(nome: string) {
  try {
    let a = cache.get(nome);
    if (!a) {
      a = new Audio(`${base}sounds/${nome}.mp3`);
      a.preload = "auto";
      cache.set(nome, a);
    }
    a.currentTime = 0;
    void a.play().catch(() => undefined);
  } catch {
    /* sem áudio */
  }
}

export const somTecla = () => tocar("Click");
export const somConfirma = () => tocar("Confirma");
export const somFim = () => tocar("UrnaFim");
