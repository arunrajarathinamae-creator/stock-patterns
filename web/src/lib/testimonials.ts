import { useCallback, useEffect, useState } from "react";

export interface Testimonial {
  id: string;
  name: string;
  text: string;
  createdAt: string;
}

const KEY = "btTestimonials";
const EVENT = "bt:testimonials";

function read(): Testimonial[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (x): x is Testimonial =>
          !!x &&
          typeof x === "object" &&
          typeof (x as Testimonial).id === "string" &&
          typeof (x as Testimonial).name === "string" &&
          typeof (x as Testimonial).text === "string" &&
          typeof (x as Testimonial).createdAt === "string",
      )
      .slice(0, 8);
  } catch {
    return [];
  }
}

function write(items: Testimonial[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    /* storage can be unavailable in private mode */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function useTestimonials() {
  const [items, setItems] = useState<Testimonial[]>(read);

  useEffect(() => {
    const sync = () => setItems(read());
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const add = useCallback((name: string, text: string) => {
    const cleanText = text.trim().slice(0, 320);
    if (cleanText.length < 4) return null;
    const item: Testimonial = {
      id:
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `note-${Date.now()}`,
      name: name.trim().slice(0, 40) || "A visitor",
      text: cleanText,
      createdAt: new Date().toISOString(),
    };
    write([item, ...read()].slice(0, 8));
    return item;
  }, []);

  const remove = useCallback((id: string) => {
    write(read().filter((x) => x.id !== id));
  }, []);

  return { items, add, remove };
}
