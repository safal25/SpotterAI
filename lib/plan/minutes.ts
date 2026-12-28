const WARMUP_MIN = 5;
const SET_SEC = 40;
const SETUP_SEC = 60;
export const exerciseSeconds = (sets: number, restSec: number) => sets * (SET_SEC + restSec) + SETUP_SEC;
export const dayMinutes = (items: { sets: number; restSec: number }[]) =>
  WARMUP_MIN + Math.round(items.reduce((s, x) => s + exerciseSeconds(x.sets, x.restSec), 0) / 60);
