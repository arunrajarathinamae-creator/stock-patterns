import { useEffect, useState } from "react";
import type { Bar, Base } from "../types";

export interface CardData {
  bars: Bar[];
  bases: Base[];
  pivot: number | null;
}

const cache = new Map<string, CardData>();
const inflight = new Set<string>();
const listeners = new Map<string, Set<() => void>>();
let pending: string[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

function notify(isin: string) {
  listeners.get(isin)?.forEach((fn) => fn());
}

async function flush() {
  const isins = Array.from(new Set(pending));
  pending = [];
  timer = null;
  const todo = isins.filter((x) => !cache.has(x) && !inflight.has(x));
  if (!todo.length) return;
  todo.forEach((x) => inflight.add(x));
  try {
    const res = await fetch(`/api/cards?isins=${encodeURIComponent(todo.join(","))}&days=120`);
    if (!res.ok) throw new Error(String(res.status));
    const body = (await res.json()) as { ok: boolean; data: Record<string, CardData> };
    for (const [isin, d] of Object.entries(body.data ?? {})) {
      cache.set(isin, d);
      notify(isin);
    }
    for (const isin of todo) {
      if (!cache.has(isin)) cache.set(isin, { bars: [], bases: [], pivot: null });
      notify(isin);
    }
  } catch {
    for (const isin of todo) {
      if (!cache.has(isin)) cache.set(isin, { bars: [], bases: [], pivot: null });
      notify(isin);
    }
  } finally {
    todo.forEach((x) => inflight.delete(x));
  }
}

function request(isin: string) {
  if (cache.has(isin) || inflight.has(isin)) return;
  pending.push(isin);
  if (!timer) timer = setTimeout(flush, 30);
}

export function useCardData(isin: string, prefetched?: CardData): CardData | null {
  const [, force] = useState(0);
  useEffect(() => {
    if (prefetched) return;
    let set = listeners.get(isin);
    if (!set) {
      set = new Set();
      listeners.set(isin, set);
    }
    const fn = () => force((x) => x + 1);
    set.add(fn);
    request(isin);
    return () => {
      set!.delete(fn);
    };
  }, [isin, prefetched]);
  return prefetched ?? cache.get(isin) ?? null;
}
