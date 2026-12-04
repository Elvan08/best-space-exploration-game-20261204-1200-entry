// The discovery log: every finding, in the order it happened, with the time it
// landed. The log is a panel the player reads while flying, and the end screen
// summarises it by kind — it is the record the mission is judged on.
import { KIND_LABEL } from './config.js';

export const LOG_MAX = 40;

/** Add one finding to the log. `kind` is the world's kind, `text` its story. */
export function addLog(state, kind, text) {
  state.log.push({ time: state.time, kind, text });
  if (state.log.length > LOG_MAX) state.log.shift();
}

/** The last `count` entries, newest last, for the HUD panel. */
export function recentLog(state, count) {
  return state.log.slice(-count);
}

/** Count findings by kind, for the end screen's summary. */
export function logSummary(state) {
  const counts = {};
  for (const entry of state.log) {
    counts[entry.kind] = (counts[entry.kind] ?? 0) + 1;
  }
  return Object.keys(KIND_LABEL)
    .filter((kind) => counts[kind] > 0)
    .map((kind) => ({ kind, label: KIND_LABEL[kind], count: counts[kind] }));
}

/** Mission clock as mm:ss. */
export function formatTime(seconds) {
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
