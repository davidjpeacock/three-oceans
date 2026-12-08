import {
  useEffect,
  useState,
  type HTMLAttributes,
  type PointerEvent as ReactPointerEvent,
} from "react";

/**
 * Recharts keeps a touched tooltip active after the finger lifts. Control the
 * public Tooltip `active` prop from pointer and touch events so the tooltip is
 * present only while a non-mouse pointer is down. Document-level release
 * listeners also cover a lift outside the chart and browsers that only send
 * pointer events.
 */
export function useTouchTooltip() {
  const [usingTouch, setUsingTouch] = useState(false);
  const [touchActive, setTouchActive] = useState(false);

  useEffect(() => {
    if (!usingTouch) return;
    const end = () => setTouchActive(false);
    document.addEventListener("pointerup", end, true);
    document.addEventListener("pointercancel", end, true);
    document.addEventListener("touchend", end, true);
    document.addEventListener("touchcancel", end, true);
    return () => {
      document.removeEventListener("pointerup", end, true);
      document.removeEventListener("pointercancel", end, true);
      document.removeEventListener("touchend", end, true);
      document.removeEventListener("touchcancel", end, true);
    };
  }, [usingTouch]);

  const start = () => {
    setUsingTouch(true);
    setTouchActive(false);
  };
  const move = () => {
    setUsingTouch(true);
    setTouchActive(true);
  };
  const end = () => {
    setTouchActive(false);
  };

  const interactionProps: HTMLAttributes<HTMLDivElement> = {
    onTouchStart: start,
    onTouchMove: move,
    onTouchEnd: end,
    onTouchCancel: end,
    onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.pointerType !== "mouse") start();
    },
    onPointerMove: (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.pointerType === "mouse") {
        setUsingTouch(false);
        return;
      }
      if (event.buttons > 0) move();
    },
    onPointerUp: (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.pointerType !== "mouse") end();
    },
    onPointerCancel: (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.pointerType !== "mouse") end();
    },
  };

  return {
    activeProps: usingTouch ? { active: touchActive } : {},
    interactionProps,
  };
}
