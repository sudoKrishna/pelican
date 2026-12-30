export type ExerciseSession = {
  totalMs: number;
  remainingMs: number;
  running: boolean;
  started: boolean;
  round: number;
};
export type SessionAction =
  { type: "toggle" } | { type: "pause" } | { type: "tick"; deltaMs: number };
export function createExerciseSession(seconds: number): ExerciseSession {
  const totalMs = seconds * 1000;
  return {
    totalMs,
    remainingMs: totalMs,
    running: false,
    started: false,
    round: 0,
  };
}
export function exerciseSessionReducer(
  state: ExerciseSession,
  action: SessionAction,
): ExerciseSession {
  if (action.type === "pause")
    return state.running ? { ...state, running: false } : state;
  if (action.type === "toggle") {
    if (state.running) return { ...state, running: false };
    const newRound = !state.started || state.remainingMs === 0;
    return {
      ...state,
      started: true,
      running: true,
      remainingMs: state.remainingMs === 0 ? state.totalMs : state.remainingMs,
      round: newRound ? state.round + 1 : state.round,
    };
  }
  if (!state.running || !Number.isFinite(action.deltaMs) || action.deltaMs <= 0)
    return state;
  const remainingMs = Math.max(0, state.remainingMs - action.deltaMs);
  return { ...state, remainingMs, running: remainingMs > 0 };
}
