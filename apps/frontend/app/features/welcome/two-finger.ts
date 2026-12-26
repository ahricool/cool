import { Vector2, type PerspectiveCamera } from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { dragWelcomeCamera } from './camera';

type Contact = Pick<PointerEvent, 'pointerId' | 'clientX' | 'clientY'>;

export function createTwoFingerGesture(
  camera: PerspectiveCamera,
  controls: OrbitControls,
) {
  // OrbitControls still tracks the pointers for a smooth return to one-finger rotation.
  controls.touches.TWO = null;
  const fingers = new Map<number, Vector2>();
  const previousA = new Vector2();
  const previousB = new Vector2();
  let pair: [Vector2, Vector2] | undefined;
  let mode: 'pan' | 'pinch' | undefined;
  let moved = false;
  let pendingPinch = false;

  function start(event: Contact) {
    fingers.set(event.pointerId, new Vector2(event.clientX, event.clientY));
    rebase();
  }

  function rebase() {
    pendingPinch = false;
    pair = undefined;
    mode = undefined;
    moved = false;
    if (fingers.size === 2) {
      const [a, b] = fingers.values();
      if (!a || !b) return;
      pair = [a, b];
      previousA.copy(a);
      previousB.copy(b);
    }
  }

  function move(event: Contact) {
    const point = fingers.get(event.pointerId);
    if (!point) return false;
    point.set(event.clientX, event.clientY);
    moved = !!pair;
    return moved;
  }

  // Sample both fingers together. A single pointermove in a parallel drag
  // temporarily changes the gap and would otherwise look like a pinch.
  function flush(height: number, ending = false) {
    if (!moved || !pair) return;
    moved = false;
    const [a, b] = pair;
    const ax = a.x - previousA.x,
      ay = a.y - previousA.y;
    const bx = b.x - previousB.x,
      by = b.y - previousB.y;
    const dx = (ax + bx) / 2,
      dy = (ay + by) / 2;
    const gap = Math.max(1, a.distanceTo(b));
    const oldGap = Math.max(1, previousA.distanceTo(previousB));
    if (!mode) {
      const travel = Math.hypot(dx, dy);
      const spread = Math.abs(gap - oldGap);
      if (travel >= 8 && ax * bx + ay * by > 0 && travel > spread) mode = 'pan';
      else if (spread >= 8 && spread > travel) {
        // Allow one frame for a trailing finger before committing to an
        // anchored pinch. Ask for that frame even under reduced motion.
        if (
          !ending &&
          !pendingPinch &&
          (a.equals(previousA) || b.equals(previousB))
        ) {
          pendingPinch = true;
          moved = true;
          return true;
        }
        mode = 'pinch';
      } else {
        pendingPinch = false;
        return;
      }
    }
    if (mode === 'pan') {
      if (dragWelcomeCamera(camera, controls.target, dx, dy, height))
        controls.update();
    } else {
      controls.dollyOut((gap / oldGap) ** controls.zoomSpeed);
    }
    previousA.copy(a);
    previousB.copy(b);
  }

  function end(id: number) {
    if (fingers.delete(id)) rebase();
  }

  return { start, move, flush, end };
}
