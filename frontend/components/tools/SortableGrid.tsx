"use client";

import { useEffect, useRef, useState } from "react";

interface SortableGridProps<T> {
  items: T[];
  getKey: (item: T) => string;
  onReorder: (items: T[]) => void;
  renderItem: (item: T, index: number, dragging: boolean) => React.ReactNode;
  className?: string;
}

/** How long a finger has to rest on a card before it can be dragged. */
const HOLD_MS = 300;
/** Mouse travel (px) before a press turns into a drag rather than a click. */
const MOUSE_SLOP = 6;
/** Finger travel (px) that means "scrolling", cancelling the hold. */
const TOUCH_SLOP = 10;

/**
 * A grid whose cards can be dragged into a new order. Mouse: press and
 * move. Touch: press and hold, then drag, so ordinary swipes still scroll
 * the page. Cards move live under the pointer; buttons inside cards keep
 * working as normal.
 */
export default function SortableGrid<T>({ items, getKey, onReorder, renderItem, className = "" }: SortableGridProps<T>) {
  const [dragKey, setDragKey] = useState<string | null>(null);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const suppressClick = useRef(false);
  const touchPress = useRef(false);
  const cleanup = useRef<(() => void) | null>(null);

  useEffect(() => () => cleanup.current?.(), []);

  const onPointerDown = (e: React.PointerEvent, key: string) => {
    if (e.button !== 0 || (e.target as Element).closest("button, a, input, select")) return;
    const touch = e.pointerType !== "mouse";
    const startX = e.clientX;
    const startY = e.clientY;
    let dragging = false;
    let hold: ReturnType<typeof setTimeout> | undefined;
    touchPress.current = touch;

    const start = () => {
      dragging = true;
      setDragKey(key);
      if (touch) navigator.vibrate?.(15);
    };

    const move = (ev: PointerEvent) => {
      const far = Math.hypot(ev.clientX - startX, ev.clientY - startY);
      if (!dragging) {
        if (touch) {
          if (far > TOUCH_SLOP) end();
          return;
        }
        if (far < MOUSE_SLOP) return;
        start();
      }
      // Scroll when dragging near the top or bottom of the window.
      if (ev.clientY < 70) window.scrollBy(0, -14);
      else if (ev.clientY > window.innerHeight - 70) window.scrollBy(0, 14);

      const target = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>("[data-sort-key]");
      const overKey = target?.dataset.sortKey;
      if (!overKey || overKey === key) return;
      const list = itemsRef.current;
      const from = list.findIndex((it) => getKey(it) === key);
      const to = list.findIndex((it) => getKey(it) === overKey);
      if (from < 0 || to < 0) return;
      const next = list.slice();
      next.splice(to, 0, ...next.splice(from, 1));
      itemsRef.current = next;
      onReorder(next);
    };

    // While a finger drags a card, the page must not scroll.
    const blockScroll = (ev: TouchEvent) => {
      if (dragging) ev.preventDefault();
    };

    const end = () => {
      clearTimeout(hold);
      if (dragging) {
        suppressClick.current = true;
        setTimeout(() => (suppressClick.current = false), 0);
      }
      dragging = false;
      touchPress.current = false;
      setDragKey(null);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      document.removeEventListener("touchmove", blockScroll);
      cleanup.current = null;
    };

    cleanup.current?.();
    cleanup.current = end;
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    document.addEventListener("touchmove", blockScroll, { passive: false });
    if (touch) hold = setTimeout(start, HOLD_MS);
  };

  return (
    <div className={className}>
      {items.map((item, index) => {
        const key = getKey(item);
        return (
          <div
            key={key}
            data-sort-key={key}
            onPointerDown={(e) => onPointerDown(e, key)}
            onClickCapture={(e) => {
              if (suppressClick.current) {
                e.stopPropagation();
                e.preventDefault();
              }
            }}
            onContextMenu={(e) => {
              // The long press that starts a drag must not open the phone's menu.
              if (touchPress.current) e.preventDefault();
            }}
            className={`select-none ${dragKey ? "cursor-grabbing" : "cursor-grab"}`}
            style={{ WebkitTouchCallout: "none" }}
          >
            {renderItem(item, index, dragKey === key)}
          </div>
        );
      })}
    </div>
  );
}
