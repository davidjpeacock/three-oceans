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
 * updates it, and lifting releases it. Document-level release listeners also
 * cover a lift outside the chart and browsers that only send pointer events.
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

  const seedMouseMove = (x: number, y: number) => {
    const target = document.elementFromPoint(x, y);
    target?.dispatchEvent(
      new MouseEvent("mousemove", {
        bubbles: true,
        cancelable: true,
        clientX: x,
        clientY: y,
      }),
    );
  };

  const seedTouchMove = (touch: {
    readonly identifier: number;
    readonly clientX: number;
    readonly clientY: number;
  }) => {
    if (typeof Touch === "undefined" || typeof TouchEvent === "undefined") {
      return;
    }
    const target = document.elementFromPoint(touch.clientX, touch.clientY);
    if (!target) return;
    const seeded = new Touch({
      identifier: touch.identifier,
      target,
      clientX: touch.clientX,
      clientY: touch.clientY,
      screenX: touch.clientX,
      screenY: touch.clientY,
      pageX: touch.clientX,
      pageY: touch.clientY,
      radiusX: 1,
      radiusY: 1,
      force: 1,
    });
    target.dispatchEvent(
      new TouchEvent("touchmove", {
        bubbles: true,
        cancelable: true,
        touches: [seeded],
        targetTouches: [seeded],
        changedTouches: [seeded],
      }),
    );
  };

  useEffect(() => {
    if (!usingTouch) return;
    const end = () => {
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
    if (touch) seedTouchMove(touch);
  };
  const moveTouch = () => {
    sawTouchRef.current = true;
    setTouchMode(true);
    setActive(true);
  };
  const endTouch = () => setActive(false);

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
        seedMouseMove(event.clientX, event.clientY);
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
        seedMouseMove(event.clientX, event.clientY);
      }
    },
    onPointerUp: (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.pointerType !== "mouse") setActive(false);
    },
    onPointerCancel: (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.pointerType !== "mouse") setActive(false);
    },
  };

  return {
    activeProps: usingTouch ? { active: touchActive } : {},
    interactionProps,
  };
}
