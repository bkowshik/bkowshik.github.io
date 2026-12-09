/** Client-side glue: the reader's guess shared between figures, and set-up that survives Astro's router. */

type Listener = (k: number | null) => void;

let guess: number | null = null;
const listeners = new Set<Listener>();

export function setGuess(k: number | null) {
  guess = k;
  listeners.forEach(f => f(k));
}

export function onGuess(f: Listener) {
  listeners.add(f);
  f(guess);
  return () => listeners.delete(f);
}

export function onPage(init: () => (() => void) | void) {
  document.addEventListener("astro:page-load", () => {
    const cleanup = init();
    if (cleanup)
      document.addEventListener("astro:before-swap", cleanup, { once: true });
  });
}
