import { validateLocal } from "./local";
import { defaults } from "./play";
import { starter } from "./data";
export const prefs = {
  volume: 45,
  light: false,
  confirm: false,
  decks: [starter, [...starter], [...starter]],
  fav: [] as number[],
  names: {} as Record<string, string>,
  config: defaults,
};
export type Prefs = typeof prefs;
const blockedWrites = new Set<string>();
export function storageWarning(message: string) {
  window.dispatchEvent(new CustomEvent("sk-storage", { detail: message }));
}
function backup(name: string, raw: string) {
  try {
    const key = "sk1:recovery:" + name;
    if (localStorage.getItem(key) !== raw) {
      if (localStorage.getItem(key) !== null) {
        localStorage.setItem(
          key + ":" + Date.now(),
          localStorage.getItem(key)!,
        );
      }
      localStorage.setItem(key, raw);
    }
    storageWarning(
      "一部の保存データを読み込めません。元のデータは端末内に退避しました。",
    );
  } catch {
    blockedWrites.add(name);
    storageWarning(
      "保存データを復旧できません。元のデータを保護するため上書きを止めました。",
    );
  }
}
export function read<T>(name: string, fallback: T): T {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem("sk1:" + name);
    if (!raw) return fallback;
    const original = JSON.parse(raw);
    const clean = validateLocal(name, original);
    if (
      name.startsWith("records") &&
      Array.isArray(clean) &&
      clean.length !== original.length
    )
      backup(name, raw);
    return (clean ?? fallback) as T;
  } catch {
    if (raw) backup(name, raw);
    return fallback;
  }
}
export function write(name: string, data: unknown): boolean {
  try {
    if (blockedWrites.has(name)) return false;
    localStorage.setItem("sk1:" + name, JSON.stringify(data));
    return true;
  } catch {
    storageWarning(
      "端末への保存に失敗しました。空き容量とブラウザの保存設定をご確認ください。",
    );
    return false;
  }
}
let audio: AudioContext | undefined;
export function play(volume: number, magic = false) {
  if (!volume || !window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    const ctx = audio;
    void ctx.resume().catch(() => {});
    for (const [i, hz] of (magic
      ? [440, 660, 880, 1320]
      : [690, 320]
    ).entries()) {
      const o = ctx.createOscillator(),
        gain = ctx.createGain(),
        t = ctx.currentTime + i * (magic ? 0.075 : 0.006);
      o.frequency.value = hz;
      o.type = magic ? "sine" : "triangle";
      gain.gain.setValueAtTime(volume * 0.0018, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + (magic ? 0.45 : 0.09));
      o.connect(gain).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.5);
    }
  } catch {
    /* Audio is optional on restricted browsers. */
  }
}
