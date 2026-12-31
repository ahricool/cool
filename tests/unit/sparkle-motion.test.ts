import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Quaternion, Vector3 } from 'three';
import {
  ankleHeight,
  blinkAt,
  createBlink,
  footPath,
  gestureAt,
  legSolver,
  relaxedMouthOffset,
  stepLength,
  tailDrop,
  tailSway,
} from '../../apps/frontend/app/features/welcome/sparkle-motion';

test('the heel, sole and toe stay grounded in turn as weight transfers', () => {
  const flat = footPath(Math.PI, 1, 1);
  assert.ok(footPath(Math.PI / 2, 1, 1).pitch < 0);
  assert.ok(footPath(1.5 * Math.PI, 1, 1).pitch > 0);
  for (let i = 0; i <= 60; i++) {
    const offset = i / 60 - 0.5;
    const foot = footPath(Math.PI * (1 + offset), 1, 1);
    const pivot = foot.pitch > 0 ? 0.122 : -0.036;
    const contact = new Vector3(0, -ankleHeight, pivot)
      .applyAxisAngle(new Vector3(1, 0, 0), foot.pitch)
      .applyAxisAngle(new Vector3(0, 1, 0), foot.yaw)
      .add(
        new Vector3(
          foot.x,
          ankleHeight + foot.lift,
          foot.z + stepLength * offset,
        ),
      );
    const expected = new Vector3(
      flat.x + pivot * Math.sin(flat.yaw),
      0,
      flat.z + pivot * Math.cos(flat.yaw),
    );
    assert.ok(contact.distanceTo(expected) < 1e-8);
  }
  const passing = footPath(0, 1, 1);
  assert.ok(passing.lift > 0.025 && passing.lift < 0.05);
  assert.equal(footPath(0, 0, 1).lift, 0);
});

test('the final supporting foot holds its position while the body slows', () => {
  for (const side of [-1, 1]) {
    const rest = footPath(0, 0, side);
    for (let i = 0; i <= 20; i++) {
      const remaining = 0.12 * (1 - i / 20);
      const phase = Math.PI * (0.5 + (0.19 - remaining) / stepLength);
      const foot = footPath(phase, 1 - i / 20, side, remaining);
      assert.ok(Math.abs(foot.z - remaining - rest.z) < 1e-8);
      assert.ok(Math.abs(foot.x - rest.x) < 1e-8);
      assert.ok(Math.abs(foot.yaw - rest.yaw) < 1e-8);
    }
  }
});

test('steps land close to centre with mirrored toe-in and clear the other shoe in passing', () => {
  const planted = footPath(Math.PI, 1, 1);
  const passing = footPath(0, 1, -1);
  assert.ok(planted.x < footPath(0, 0, 1).x / 2);
  assert.ok(-passing.x > planted.x);
  assert.ok(passing.yaw > 0 && passing.yaw < -planted.yaw);
  for (let i = 0; i <= 60; i++) {
    const phase = (i * Math.PI) / 30;
    const left = footPath(phase, 1, 1);
    const right = footPath(phase, 1, -1);
    assert.equal(left.x, -right.x);
    assert.equal(left.yaw, -right.yaw);
    // Even the tip of the turned-in shoe stays on its own side.
    assert.ok(left.x + 0.14 * Math.sin(left.yaw) > 0);
  }
});

test('the planted ankle reaches a higher tread without inheriting hip rotation', () => {
  const hip = new Vector3(0, 0.72, 0),
    knee = new Vector3(0, 0.415, 0),
    ankle = new Vector3(0, 0.08, 0);
  const solve = legSolver(hip, knee, ankle);
  const pelvis = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.13);
  const sole = new Quaternion();
  for (const rise of [0, 0.14, -0.14]) {
    const goal = ankle.clone().add(new Vector3(0.01, rise, 0.09));
    // Allow room for the stride by dropping the pelvis slightly.
    const origin = hip.clone().add(new Vector3(0, -0.023, 0));
    const angles = solve(origin, goal, pelvis, sole);
    const rotation = pelvis.clone().multiply(angles.upper);
    const actual = knee.clone().sub(hip).applyQuaternion(rotation).add(origin);
    assert.ok(actual.z > 0);
    actual.add(
      ankle.clone().sub(knee).applyQuaternion(rotation.multiply(angles.lower)),
    );
    if (rise < 0) {
      // A step below extension must never stretch the shin or reverse the knee.
      assert.ok(
        Math.abs(actual.distanceTo(origin) - hip.distanceTo(ankle)) < 2e-5,
      );
      assert.ok(actual.y > goal.y);
    } else assert.ok(actual.distanceTo(goal) < 1e-6);
    assert.ok(rotation.multiply(angles.foot).angleTo(sole) < 1e-6);
  }
});

test('gestures ease in and out and can be interrupted by a new destination', () => {
  const neutral = gestureAt('rest', 1.4);
  for (const name of ['laugh', 'petal'] as const) {
    const values = (seconds: number, weight = 1) =>
      Object.values(gestureAt(name, seconds, weight));
    assert.ok(values(0).every((v) => v === 0));
    assert.equal(gestureAt(name, 1.4)[name], 1);
    assert.ok(values(3).every((v) => v === 0));
    assert.ok(values(1.4, 0).every((v) => v === 0));
    assert.equal(neutral[name], 0);
  }
});

test('resting lips are level and the correction stays around the mouth', () => {
  // Sample the centre and both corners of the lip seam in sparkle.glb.
  const centre = 14.9708 + relaxedMouthOffset(0, 14.9708, 0.9353);
  for (const side of [-1, 1]) {
    const corner = 14.9934 + relaxedMouthOffset(side * 0.1306, 14.9934, 0.8962);
    assert.ok(Math.abs(centre - corner) < 0.002);
    assert.ok(relaxedMouthOffset(side * 0.3, 14.985, 0.9) === 0);
  }
  assert.ok(relaxedMouthOffset(0, 15.2, 1) === 0);
  assert.ok(relaxedMouthOffset(0, 14.985, 0.4) === 0);
});

test('only laughing releases the resting expression and interruptions fade it out', () => {
  for (const gesture of ['rest', 'petal'] as const) {
    assert.equal(gestureAt(gesture, 1.4).smile, 0);
  }
  assert.equal(gestureAt('laugh', 1.4).smile, 1);
  assert.equal(gestureAt('laugh', 1.4, 0.5).smile, 0.5);
  assert.equal(gestureAt('laugh', 1.4, 0).smile, 0);
  assert.equal(gestureAt('laugh', 2.5).smile, 0);
});

test('blinks close faster than they reopen, with at most one repeat', () => {
  assert.equal(blinkAt(0), 0);
  assert.equal(blinkAt(0.1), 1);
  assert.ok(blinkAt(0.05) > 1 - blinkAt(0.17));
  assert.equal(blinkAt(0.27), 0);
  for (const fps of [24, 30, 60, 120]) {
    const blink = createBlink(() => 0);
    let previous = 0,
      closures = 0;
    for (let i = 0; i < fps * 3; i++) {
      const value = blink(1 / fps);
      assert.ok(value >= 0 && value <= 1);
      assert.equal(blink(0), value);
      if (previous < 0.98 && value >= 0.98) closures++;
      previous = value;
    }
    assert.equal(closures, 2);
  }
});

test('forearm and fingers follow the shoulder and relax before it settles', () => {
  for (const gesture of ['laugh', 'petal'] as const) {
    for (const seconds of [0.7, 2.5]) {
      const action = gestureAt(gesture, seconds);
      assert.ok(action[gesture] > action.forearm);
      assert.ok(action.forearm > action.hand && action.hand > 0);
    }
    assert.equal(gestureAt(gesture, 1.4).hand, 1);
    assert.ok(Object.values(gestureAt(gesture, 3)).every((v) => v === 0));
  }
});

test('twin tails hang below fixed ribbons without hooking the tips inward', () => {
  assert.equal(tailDrop(0.12), 0);
  const middle = tailDrop(0.65);
  assert.ok(middle > 0.3 && middle < 0.4);
  assert.ok(tailDrop(1) < 0 && tailDrop(1) > -middle / 2);
  for (let i = 1; i <= 13; i++) {
    assert.ok(Math.abs(tailDrop(i / 13) - tailDrop((i - 1) / 13)) < 0.19);
  }
});

const idle = { time: 0, x: 0, z: 0, yaw: 0, walk: 0, stride: 0 };

test('idle tails move gently with the same breeze in either facing direction', () => {
  let min = 0;
  let max = 0;
  for (let i = 0; i <= 26 * 30; i++) {
    const pose = { ...idle, time: i / 30 };
    const front = tailSway(pose, 0);
    const back = tailSway({ ...pose, yaw: Math.PI }, 0);
    assert.ok(Math.hypot(front.trail, front.drift) < 0.18);
    assert.ok(Math.abs(front.lift) <= 0.028);
    assert.ok(Math.abs(front.trail + back.trail) < 1e-8);
    assert.ok(Math.abs(front.drift + back.drift) < 1e-8);
    assert.ok(front.twist === 0);
    min = Math.min(min, front.drift);
    max = Math.max(max, front.drift);
  }
  assert.ok(min < -0.03 && max > 0.03);
});

test('steps alternate the sway and fast turns have limited twist', () => {
  const step = { ...idle, walk: 1, stride: Math.PI / 2 };
  const first = tailSway(step, 0);
  const next = tailSway({ ...step, stride: step.stride + Math.PI }, 0);
  const rest = tailSway(idle, 0);
  assert.ok(first.drift > rest.drift && next.drift < rest.drift);
  assert.ok(first.trail > rest.trail && next.trail > rest.trail);
  const left = tailSway(idle, 5.5);
  const right = tailSway(idle, -5.5);
  assert.ok(left.twist < 0 && Math.abs(left.twist) <= 0.24);
  assert.equal(right.twist, -left.twist);
});
