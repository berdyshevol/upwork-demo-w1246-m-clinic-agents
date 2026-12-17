"use client";
// Visitor state lives in the visitor's browser (localStorage), never on the server
// (docs/adr/0001). It holds only what this visitor did in the demo.
import { useCallback, useEffect, useState } from "react";

export function useLocalState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) setValue(JSON.parse(raw) as T);
    } catch {
      /* corrupted entry: keep the initial value */
    }
    setReady(true);
  }, [key]);
  const update = useCallback(
    (next: T | ((prev: T) => T)) => {
      setValue((prev) => {
        const v = typeof next === "function" ? (next as (p: T) => T)(prev) : next;
        try {
          window.localStorage.setItem(key, JSON.stringify(v));
        } catch {
          /* storage full or disabled: state still works for this page view */
        }
        return v;
      });
    },
    [key],
  );
  return [value, update, ready] as const;
}
