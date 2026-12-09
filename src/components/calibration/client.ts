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

const RANGE = ":is(.calib, .calib-scope) input[type=range]";

/** Sets a slider's filled share, --p, which WebKit can't style from CSS alone. */
export function fillRange(input: HTMLInputElement) {
  const min = Number(input.min || 0);
  const max = Number(input.max || 100);
  input.style.setProperty("--p", String((Number(input.value) - min) / (max - min)));
}

document.addEventListener("input", e => {
  if (e.target instanceof HTMLInputElement && e.target.matches(RANGE)) fillRange(e.target);
});
document.addEventListener("astro:page-load", () =>
  document.querySelectorAll<HTMLInputElement>(RANGE).forEach(fillRange)
);

export function onPage(init: () => (() => void) | void) {
  document.addEventListener("astro:page-load", () => {
    const cleanup = init();
    if (cleanup)
      document.addEventListener("astro:before-swap", cleanup, { once: true });
  });
}
