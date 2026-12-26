import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  createWelcomeCamera,
  dragWelcomeCamera,
  welcomeFocus,
} from '../../apps/frontend/app/features/welcome/camera';
import { createTwoFingerGesture } from '../../apps/frontend/app/features/welcome/two-finger';

function point(pointerId: number, clientX: number, clientY = 200) {
  return { pointerId, clientX, clientY };
}

function setup() {
  const camera = createWelcomeCamera(0.5);
  const controls = new OrbitControls(camera);
  controls.target.copy(welcomeFocus);
  controls.zoomSpeed = 0.65;
  controls.update();
  const gesture = createTwoFingerGesture(camera, controls);
  gesture.start(point(1, 100));
  gesture.start(point(2, 200));
  return { camera, controls, gesture };
}

test('dragging down and right moves the camera forward and left without orbit or zoom', () => {
  const { camera, controls, gesture } = setup();
  const offset = camera.position.clone().sub(controls.target);
  const heading = offset.clone().setY(0).normalize().negate();
  const right = heading.clone().cross(camera.up);
  gesture.move(point(1, 105));
  gesture.move(point(2, 205));
  gesture.flush(800);
  assert.ok(controls.target.distanceTo(welcomeFocus) < 1e-8);
  gesture.move(point(1, 120, 240));
  gesture.move(point(2, 222, 240));
  gesture.flush(800);
  const delta = controls.target.clone().sub(welcomeFocus);
  assert.ok(Math.abs(delta.y) < 1e-8);
  assert.ok(delta.dot(heading) > 0);
  assert.ok(delta.dot(right) < 0);
  assert.ok(Math.abs(delta.dot(heading) / delta.dot(right) + 40 / 21) < 1e-8);
  assert.ok(
    camera.position.clone().sub(controls.target).distanceTo(offset) < 1e-8,
  );
});

test('asymmetric pinch preserves the orbit target and original zoom sensitivity', () => {
  const { controls, gesture } = setup();
  const before = controls.getDistance();
  gesture.move(point(1, 80));
  gesture.move(point(2, 230));
  gesture.flush(800);
  assert.ok(controls.target.distanceTo(welcomeFocus) < 1e-8);
  assert.ok(Math.abs(controls.getDistance() - before / 1.5 ** 0.65) < 1e-8);
});

test('a cancelled drag cannot move the next pair or leave it locked in pan mode', () => {
  const { controls, gesture } = setup();
  gesture.move(point(1, 130));
  gesture.move(point(2, 230));
  gesture.flush(800);
  const target = controls.target.clone();
  const distance = controls.getDistance();
  gesture.move(point(1, 170));
  gesture.end(1);
  gesture.flush(800);
  assert.equal(gesture.move(point(2, 210)), false);
  gesture.start(point(3, 110));
  gesture.move(point(3, 60));
  assert.equal(gesture.flush(800), true);
  gesture.flush(800);
  assert.ok(controls.getDistance() < distance);
  assert.ok(controls.target.distanceTo(target) < 1e-8);
});

test('pan scales with zoom and clamps at the WASD boundaries', () => {
  const { camera, controls } = setup();
  const target = controls.target;
  dragWelcomeCamera(camera, target, 30, 0, 800);
  const far = target.distanceTo(welcomeFocus);
  const start = target.clone();
  camera.position.lerp(target, 0.5);
  dragWelcomeCamera(camera, target, 30, 0, 800);
  assert.ok(Math.abs(target.distanceTo(start) - far / 2) < 1e-8);
  dragWelcomeCamera(camera, target, 1e6, 0, 800);
  assert.equal(target.x, -42);
  assert.equal(target.z, 42);
});

test('a horizontal drag can start one frame apart without triggering pinch', () => {
  const { controls, gesture } = setup();
  const distance = controls.getDistance();
  gesture.move(point(1, 120));
  gesture.flush(800);
  gesture.move(point(2, 220));
  gesture.flush(800);
  assert.ok(Math.abs(controls.getDistance() - distance) < 1e-8);
  assert.ok(controls.target.x < welcomeFocus.x);
});
