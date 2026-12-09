import {
  useEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type PointerEvent as ReactPointerEvent,
  type TouchEvent as ReactTouchEvent,
} from "react";

/**
 * Recharts keeps a touched tooltip active after the finger lifts, and does not
 * set an active point on touchstart. Control the public Tooltip `active` prop
 * from pointer and touch events so a held finger shows the tooltip, a glide
 * updates it, and lifting releases it. Touch and pen moves seed a mouse move
 * inside the plot so the tooltip also follows a drag that starts in an axis
 * margin. Document-level release listeners also cover a lift outside the chart
 * and browsers that only send pointer events.
 */
export function useTouchTooltip() {
  const [usingTouch, setUsingTouch] = useState(false);
  const [touchActive, setTouchActive] = useState(false);
  const usingTouchRef = useRef(false);
  const touchActiveRef = useRef(false);
  const sawTouchRef = useRef(false);

  const setTouchMode = (value: boolean) => {
    if (usingTouchRef.current === value) return;
    usingTouchRef.current = value;
    setUsingTouch(value);
  };
  const setActive = (value: boolean) => {
    if (touchActiveRef.current === value) return;
    touchActiveRef.current = value;
    setTouchActive(value);
  };

  const plotBounds = (node: EventTarget | null) => {
    if (!(node instanceof Element)) return null;
    const grid = node.querySelector(".recharts-cartesian-grid");
    return grid instanceof Element ? grid.getBoundingClientRect() : null;
  };

  const clampX = (x: number, node: EventTarget | null) => {
    const bounds = plotBounds(node);
    if (!bounds) return x;
    return Math.min(Math.max(x, bounds.left + 1), bounds.right - 1);
  };

  const seedMouseMove = (x: number, y: number, node: EventTarget | null) => {
    const clampedX = clampX(x, node);
    const target = document.elementFromPoint(clampedX, y);
    target?.dispatchEvent(
      new MouseEvent("mousemove", {
        bubbles: true,
        cancelable: true,
        clientX: clampedX,
        clientY: y,
      }),
    );
  };

  useEffect(() => {
    if (!usingTouch) return;
    const end = () => {
      sawTouchRef.current = false;
      if (!touchActiveRef.current) return;
      touchActiveRef.current = false;
      setTouchActive(false);
    };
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

  const startTouch = (event: ReactTouchEvent<HTMLDivElement>) => {
    sawTouchRef.current = true;
    setTouchMode(true);
    setActive(true);
    const touch = event.changedTouches[0];
    if (touch) seedMouseMove(touch.clientX, touch.clientY, event.currentTarget);
  };
  const moveTouch = (event: ReactTouchEvent<HTMLDivElement>) => {
    sawTouchRef.current = true;
    setTouchMode(true);
    setActive(true);
    const touch = event.changedTouches[0];
    if (touch) seedMouseMove(touch.clientX, touch.clientY, event.currentTarget);
  };
  const endTouch = () => {
    sawTouchRef.current = false;
    setActive(false);
  };

  const interactionProps: HTMLAttributes<HTMLDivElement> = {
    onTouchStart: startTouch,
    onTouchMove: moveTouch,
    onTouchEnd: endTouch,
    onTouchCancel: endTouch,
    onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.pointerType === "mouse") return;
      setTouchMode(true);
      setActive(true);
      if (event.pointerType !== "touch" || !sawTouchRef.current) {
        seedMouseMove(event.clientX, event.clientY, event.currentTarget);
      }
    },
    onPointerMove: (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.pointerType === "mouse") {
        setTouchMode(false);
        setActive(false);
        return;
      }
      if (event.buttons === 0) return;
      setTouchMode(true);
      setActive(true);
      if (event.pointerType !== "touch" || !sawTouchRef.current) {
        seedMouseMove(event.clientX, event.clientY, event.currentTarget);
      }
    },
    onPointerUp: (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.pointerType === "mouse") return;
      sawTouchRef.current = false;
      setActive(false);
    },
    onPointerCancel: (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.pointerType === "mouse") return;
      sawTouchRef.current = false;
      setActive(false);
    },
  };

  return {
    activeProps: usingTouch ? { active: touchActive } : {},
    interactionProps,
  };
}
