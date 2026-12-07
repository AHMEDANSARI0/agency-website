import { useCallback, useState } from "react";

/** Undo/redo stack for the theme editor document (sections + site settings). */
export interface HistoryState<T> {
  past: T[];
  present: T;
  future: T[];
  /** Timestamp of the last committed change, used to merge typing bursts. */
  lastAt: number;
}

export const HISTORY_LIMIT = 60;
/** Edits closer together than this merge into one undo step (typing). */
export const HISTORY_MERGE_MS = 450;

export function createHistory<T>(present: T): HistoryState<T> {
  return { past: [], present, future: [], lastAt: 0 };
}

export function pushHistory<T>(
  state: HistoryState<T>,
  next: T,
  now: number = Date.now()
): HistoryState<T> {
  if (Object.is(next, state.present)) return state;
  const merge = state.past.length > 0 && now - state.lastAt < HISTORY_MERGE_MS;
  const past = merge ? state.past : [...state.past, state.present].slice(-HISTORY_LIMIT);
  return { past, present: next, future: [], lastAt: now };
}

export function undoHistory<T>(state: HistoryState<T>): HistoryState<T> {
  if (state.past.length === 0) return state;
  const previous = state.past[state.past.length - 1];
  return {
    past: state.past.slice(0, -1),
    present: previous,
    future: [state.present, ...state.future],
    lastAt: 0,
  };
}

export function redoHistory<T>(state: HistoryState<T>): HistoryState<T> {
  if (state.future.length === 0) return state;
  const [next, ...rest] = state.future;
  return {
    past: [...state.past, state.present],
    present: next,
    future: rest,
    lastAt: 0,
  };
}

export function useEditorHistory<T>(initial: T) {
  const [history, setHistory] = useState<HistoryState<T>>(() =>
    createHistory(initial)
  );

  const update = useCallback((updater: T | ((prev: T) => T)) => {
    setHistory((prev) => {
      const next =
        typeof updater === "function"
          ? (updater as (p: T) => T)(prev.present)
          : updater;
      return pushHistory(prev, next);
    });
  }, []);

  const undo = useCallback(() => setHistory(undoHistory), []);
  const redo = useCallback(() => setHistory(redoHistory), []);
  const reset = useCallback(
    (value: T) => setHistory(createHistory(value)),
    []
  );

  return {
    present: history.present,
    update,
    undo,
    redo,
    reset,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
  };
}
