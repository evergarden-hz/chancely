"use client";
import { useEffect } from "react";

/** Closes the header's <details> menus after a tap on an item inside them, or a tap anywhere outside. */
export function CloseMenus() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = e.target as Element | null;
      document.querySelectorAll<HTMLDetailsElement>("header details[open]").forEach((d) => {
        const inside = target && d.contains(target);
        const onSummary = target?.closest("summary")?.parentElement === d;
        if (!inside || (!onSummary && target?.closest("a, button"))) d.open = false;
      });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
  return null;
}
