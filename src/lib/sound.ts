// Alertas sonoras sin archivos de audio (Web Audio API).
// Los navegadores solo permiten sonido después de que el usuario toca la pantalla,
// por eso las vistas de mesero y cocina tienen un botón "Activar sonido".

let ctx: AudioContext | null = null;
const KEY = "dkatty-sonido";

export function soundEnabled(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function setSoundEnabled(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "1" : "0");
  } catch {
    /* sin almacenamiento: no pasa nada */
  }
  if (on) unlock();
}

function unlock() {
  if (typeof window === "undefined") return;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  ctx ??= new AC();
  if (ctx.state === "suspended") void ctx.resume();
}

export function beep(times = 2, freq = 880) {
  if (!soundEnabled()) return;
  unlock();
  if (!ctx) return;
  for (let i = 0; i < times; i++) {
    const start = ctx.currentTime + i * 0.28;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.4, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.24);
  }
  if ("vibrate" in navigator) navigator.vibrate?.([180, 80, 180]);
}
