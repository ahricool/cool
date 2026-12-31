import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { createDaylight, normalizeHour } from './daylight';
import { createWelcomeGarden } from './garden';
import { createGardenLife } from './life';
import { createLandscape } from './landscape';
import { valley } from './layout';
import { createMenuOverlay } from './menu';
import { createGroundPicker } from './picking';
import { createRain } from './rain';
import { createSnow } from './snow';
import type { SparkleModel } from './sparkle-model';
import { createSparkle } from './sparkle';
import { createSky } from './sky';
import { createTwoFingerGesture } from './two-finger';
import { canStand, surfaceAt } from './walk';
import { createRamp, createSharedUniforms, type ToonBatch } from './toon';

import {
  createWelcomeCamera,
  fitWelcomeCamera,
  type WelcomeFraming,
  welcomeViews,
  panWelcomeCamera,
  welcomeCameraLimits,
  welcomeFocus,
} from './camera';
export { createWelcomeGarden } from './garden';
export {
  createWelcomeCamera,
  panWelcomeCamera,
  welcomeCameraLimits,
  welcomeFocus,
} from './camera';

/**
 * Bloom only after dusk and only on larger screens: a high threshold so just
 * lanterns, lit shoji and fireflies glow.
 */
export function welcomeBloom(lampIntensity: number, mobile: boolean) {
  return mobile ? 0 : THREE.MathUtils.clamp(lampIntensity / 2.4, 0, 1);
}

/** Cap the size of the full-screen post-processing targets. */
export function welcomePixelRatio(devicePixelRatio: number, mobile: boolean) {
  return Math.min(devicePixelRatio || 1, mobile ? 1 : 1.25);
}

export type Weather = 'clear' | 'rain' | 'snow';

export interface WelcomeWorld {
  dispose(): void;
  skyColor(): string;
  setHour(hour: number): void;
  setDraggingTime(active: boolean): void;
  setClockPaused(paused: boolean): void;
  setWeather(weather: Weather): void;
}

export async function mountWelcomeWorld(
  host: HTMLElement,
  unavailable: () => void,
  loading: { garden: Promise<ToonBatch[] | undefined>; signal: AbortSignal },
  /** Controls anchoring the sun doll and the suspended ema chain. */
  menuControls?: HTMLElement,
  sampleHour?: () => number,
): Promise<WelcomeWorld> {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mobile =
    host.clientWidth < 700 ||
    (host.clientHeight < 700 && window.matchMedia('(pointer: coarse)').matches);
  const renderer = new THREE.WebGLRenderer({
    // SMAA runs on the scene before the menu is drawn.
    antialias: false,
    powerPreference: 'low-power',
  });
  let disposed = false,
    lost = false,
    frame = 0,
    last = 0,
    slowFrames = 0,
    degraded = false;
  const scene = new THREE.Scene();
  const camera = createWelcomeCamera();
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(welcomeFocus);
  controls.saveState();
  controls.enablePan = false;
  const gesture = createTwoFingerGesture(camera, controls);
  Object.assign(controls, welcomeCameraLimits);
  controls.enableDamping = false;
  controls.rotateSpeed = 0.55;
  controls.zoomSpeed = 0.65;
  renderer.setPixelRatio(welcomePixelRatio(window.devicePixelRatio, mobile));
  renderer.shadowMap.enabled = true;
  // Refresh shadows when the active light or character moves.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // Painted colours are already final; tone mapping would grey them out.
  renderer.toneMapping = THREE.NoToneMapping;
  function dispose() {
    if (disposed) return;
    disposed = true;
    // The model owns its skeletons and textures; release it on its own path.
    if (model) {
      model.root.removeFromParent();
      model.dispose();
      model = undefined;
    }
    cancelAnimationFrame(frame);
    observer.disconnect();
    menuObserver.disconnect();
    window.removeEventListener('resize', resize);
    window.visualViewport?.removeEventListener('resize', resize);
    window.screen.orientation?.removeEventListener('change', resize);
    window.removeEventListener('keydown', keyDown);
    window.removeEventListener('keyup', keyUp);
    window.removeEventListener('blur', clearKeys);
    document.removeEventListener('visibilitychange', visibility);
    reducedMotion.removeEventListener('change', motion);
    renderer.domElement.removeEventListener('webglcontextlost', contextLost);
    renderer.domElement.removeEventListener('pointerdown', pointerDown);
    renderer.domElement.removeEventListener('pointerup', pointerUp);
    renderer.domElement.removeEventListener('pointermove', pointerMove);
    renderer.domElement.removeEventListener('pointercancel', pointerCancel);
    renderer.domElement.removeEventListener(
      'lostpointercapture',
      pointerCancel,
    );
    controls.removeEventListener('change', requestRender);
    controls.dispose();
    const geometries = new Set<THREE.BufferGeometry>(),
      materials = new Set<THREE.Material>(),
      textures = new Set<THREE.Texture>();
    const visit = (object: THREE.Object3D) => {
      if (object instanceof THREE.InstancedMesh) object.dispose();
      if (
        object instanceof THREE.Mesh ||
        object instanceof THREE.Points ||
        object instanceof THREE.Line
      ) {
        geometries.add(object.geometry);
        for (const material of Array.isArray(object.material)
          ? object.material
          : [object.material])
          materials.add(material);
      }
    };
    scene.traverse(visit);
    menu?.scene.traverse(visit);
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => {
      for (const value of Object.values(material))
        if (value instanceof THREE.Texture) textures.add(value);
      material.dispose();
    });
    textures.add(ramp);
    textures.forEach((texture) => texture.dispose());
    disposePostProcessing();
    daylight.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  }
  const shared = createSharedUniforms();
  const ramp = createRamp();
  const daylight = createDaylight(scene, renderer, mobile ? 512 : 1024);
  const observer = new ResizeObserver(resize);
  // A close and reopen in one frame replaces the hit areas without resizing
  // the controls. Rebind them even when the final panel size is unchanged.
  const menuObserver = new MutationObserver(resize);
  // Built inside the guarded block below so a failure still releases the renderer.
  let sky: ReturnType<typeof createSky>,
    life: ReturnType<typeof createGardenLife>,
    landscape: ReturnType<typeof createLandscape>,
    sparkle: ReturnType<typeof createSparkle>,
    rain: ReturnType<typeof createRain>,
    snow: ReturnType<typeof createSnow>,
    model: SparkleModel | undefined,
    menu: ReturnType<typeof createMenuOverlay> | undefined;
  const glowing: THREE.MeshToonMaterial[] = [];
  let composer: EffectComposer | undefined,
    bloom: UnrealBloomPass | undefined,
    bloomStrength = 0;
  let time = 0,
    hourNow = 10.5,
    wet = 0,
    snowfall = 0;
  let weatherTarget: Weather = 'clear';
  let pendingHour: number | undefined;
  let draggingTime = false;
  let finishDrag = false;
  function fade(value: number, target: boolean, dt: number) {
    const end = target ? 1 : 0;
    return reducedMotion.matches || Math.abs(end - value) < 0.005
      ? end
      : THREE.MathUtils.lerp(value, end, Math.min(1, dt * 0.6));
  }
  function animate(dt: number) {
    // Crossfade the particles without clearing the sky between rain and snow.
    const previousCloud = wet + snowfall;
    wet = fade(wet, weatherTarget === 'rain', dt);
    snowfall = fade(snowfall, weatherTarget === 'snow', dt);
    // Consume only the latest input, together with this frame's cloud cover.
    if (pendingHour !== undefined) {
      setHour(pendingHour);
      pendingHour = undefined;
    } else if (previousCloud !== wet + snowfall) applyLight();

    const state = daylight.state;
    shared.time.value = time;
    shared.ink.value = state.ink;
    shared.blossom.value = state.blossomGlow;
    shared.rim.value
      .copy(state.skyColor)
      .multiplyScalar(0.05 + state.day * 0.13);
    sky.update(
      time,
      sampleHour?.() ?? hourNow,
      state.clearSky,
      composer ? bloomStrength : 0,
    );
    life.update(time, state.day);
    daylight.flicker(time);
    const flame =
      0.9 + Math.sin(time * 6.1) * 0.06 + Math.sin(time * 10.3) * 0.04;
    for (const material of glowing)
      material.emissiveIntensity =
        state.lampIntensity *
        (material.name === 'lantern'
          ? 0.62
          : material.name === 'shoji'
            ? 0.3
            : 0.36) *
        flame;
    landscape.setLamps(state.lampIntensity * flame);
    sparkle.update(dt, time, state);
    refreshSparkleShadow();
    rain.setWet(wet);
    rain.update(time);
    snow.update(time, snowfall, state.day, renderer.domElement.height);
    menu?.update(time, dt, reducedMotion.matches);
  }
  // The shared shadow map is otherwise static; redraw it as Sparkle walks or
  // turns, but no more than a dozen times a second.
  let shadowAt = -1;
  const shadowPose = new THREE.Vector4();
  function refreshSparkleShadow() {
    if (!model || !renderer.shadowMap.enabled || time - shadowAt < 1 / 12)
      return;
    const { position, rotation } = model.root;
    const moved =
      Math.abs(position.x - shadowPose.x) +
      Math.abs(position.y - shadowPose.y) +
      Math.abs(position.z - shadowPose.z) +
      Math.abs(rotation.y - shadowPose.w);
    if (moved < 0.004) return;
    shadowPose.set(position.x, position.y, position.z, rotation.y);
    shadowAt = time;
    renderer.shadowMap.needsUpdate = true;
  }
  function setupPostProcessing() {
    // Both the composer and SMAA use half-float render targets.
    if (
      !renderer.extensions.has('EXT_color_buffer_float') &&
      !renderer.extensions.has('EXT_color_buffer_half_float')
    )
      return;
    composer = new EffectComposer(renderer);
    // resize() supplies whole drawing-buffer pixels, even at fractional DPR.
    composer.setPixelRatio(1);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new SMAAPass());
    composer.addPass(new OutputPass());
  }
  function disposePostProcessing() {
    if (!composer) return;
    for (const pass of composer.passes) pass.dispose();
    composer.dispose();
    composer = undefined;
    bloom = undefined;
  }
  /** The world, then the menu overlay with a fresh depth buffer. */
  function present() {
    landscape.reflection.render(
      renderer,
      scene,
      camera,
      reducedMotion.matches || finishDrag ? undefined : time,
    );
    if (composer) {
      const glow = bloomStrength > 0.01;
      // Allocate bloom only on the first dusk, before SMAA and output conversion.
      if (glow && !bloom) {
        const size = renderer.getDrawingBufferSize(new THREE.Vector2());
        bloom = new UnrealBloomPass(size, 0, 0.55, 0.82);
        sky.configureBloom(bloom.materialHighPassFilter, camera);
        composer.insertPass(bloom, 1);
      }
      if (bloom) {
        bloom.enabled = glow;
        bloom.strength = bloomStrength * 0.85;
      }
      composer.render();
    } else renderer.render(scene, camera);
    if (!menu) return;
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(menu.scene, menu.camera);
    renderer.autoClear = true;
  }
  let menuReady = false;
  const pressedKeys = new Set<string>();
  // Keep taps that started and ended between two rendered frames.
  const tappedKeys = new Set<string>();
  // Fixed inspection views keep the same free orbit and pan controls.
  let framing: WelcomeFraming = 'summit';
  function keyForEvent(event: KeyboardEvent) {
    const key = event.code.startsWith('Key')
      ? event.code.slice(3).toLowerCase()
      : event.key.toLowerCase();
    return ['w', 'a', 's', 'd', 'q', 'e', 'r', '1'].includes(key) ||
      Object.hasOwn(welcomeViews, key)
      ? key
      : undefined;
  }
  function keyDown(event: KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target;
    if (
      target instanceof HTMLElement &&
      (target.isContentEditable ||
        target.tagName === 'TEXTAREA' ||
        (target.tagName === 'INPUT' &&
          (target as HTMLInputElement).type !== 'range'))
    )
      return;
    const key = keyForEvent(event);
    if (!key) return;
    const view = welcomeViews[key];
    if (view) {
      clearKeys();
      framing = view[2];
      fitWelcomeCamera(camera, camera.aspect, framing);
      camera.position.set(...view[0]);
      controls.target.set(...view[1]);
      controls.update();
      requestRender();
      return;
    }
    if (key === 'r' || key === '1') {
      clearKeys();
      framing = 'summit';
      fitWelcomeCamera(camera, camera.aspect, framing);
      controls.reset();
      requestRender();
      return;
    }
    if (!pressedKeys.has(key)) tappedKeys.add(key);
    pressedKeys.add(key);
    requestRender();
  }
  function keyUp(event: KeyboardEvent) {
    const key = keyForEvent(event);
    if (key) pressedKeys.delete(key);
  }
  function held(key: string) {
    return pressedKeys.has(key) || tappedKeys.has(key);
  }
  function clearKeys() {
    pressedKeys.clear();
    tappedKeys.clear();
  }
  function draw(now = 0) {
    frame = 0;
    if (disposed || lost || document.hidden) return;
    if (!menuReady) {
      menuReady = true;
      menu?.layout();
    }
    // A moving thumb shares the canvas with the scene. Give it a 60 Hz
    // budget without doubling the idle frame rate when held still.
    const interval = draggingTime && pendingHour !== undefined ? 16 : 33;
    if (now - last < interval && !reducedMotion.matches && !finishDrag) {
      frame = requestAnimationFrame(draw);
      return;
    }
    const rawDt = last > 0 ? Math.min((now - last) / 1000, 0.1) : 1 / 60;
    const dt = reducedMotion.matches ? 0 : rawDt;
    last = now;
    if (gesture.flush(viewportHeight)) requestRender();
    if (pressedKeys.size || tappedKeys.size) {
      const forwardInput = (held('w') ? 1 : 0) - (held('s') ? 1 : 0);
      const rightInput = (held('d') ? 1 : 0) - (held('a') ? 1 : 0);
      if (
        panWelcomeCamera(
          camera,
          controls.target,
          forwardInput,
          rightInput,
          pressedKeys.size ? rawDt : 1 / 30,
          Number(held('e')) - Number(held('q')),
        )
      )
        controls.update();
      tappedKeys.clear();
    }
    if (camera.position.y < valley.bottom + 1) {
      camera.position.y = valley.bottom + 1;
      camera.lookAt(controls.target);
    }
    time += dt;
    animate(dt);
    if (renderer.shadowMap.enabled && daylight.prepareShadow(now, draggingTime))
      requestRender();
    const start = performance.now();
    present();
    // A temporary input burst must not permanently lower the scene quality.
    if (!draggingTime && !finishDrag && performance.now() - start > 45)
      slowFrames++;
    else slowFrames = Math.max(0, slowFrames - 1);
    finishDrag = false;
    if (slowFrames >= 6 && !degraded) {
      degraded = true;
      renderer.setPixelRatio(1);
      disposePostProcessing();
      renderer.shadowMap.enabled = false;
      life.setGlow(daylight.state, 1);
      slowFrames = 0;
      // Resizing clears the drawing buffer. Redraw now, including on-demand reduced-motion frames.
      present();
    }
    // controls.update() can already have scheduled the next frame via change.
    if (!reducedMotion.matches || pressedKeys.size > 0) requestRender();
  }
  function requestRender() {
    if (!disposed && !lost && !frame && !document.hidden)
      frame = requestAnimationFrame(draw);
  }
  let viewportWidth = 0,
    viewportHeight = 0;
  function resize() {
    if (disposed || lost) return;
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    const ratio = degraded
      ? 1
      : welcomePixelRatio(window.devicePixelRatio, mobile);
    if (
      w !== viewportWidth ||
      h !== viewportHeight ||
      ratio !== renderer.getPixelRatio()
    ) {
      viewportWidth = w;
      viewportHeight = h;
      // CSS owns the full viewport. Resize the backing store and all passes
      // together without leaving inline pixel sizes on the canvas.
      renderer.setDrawingBufferSize(w, h, ratio);
      composer?.setSize(renderer.domElement.width, renderer.domElement.height);
      fitWelcomeCamera(camera, w / h, framing);
    }
    menu?.layout();
    requestRender();
  }
  function visibility() {
    if (document.hidden) clearKeys();
    cancelAnimationFrame(frame);
    frame = 0;
    last = performance.now();
    if (!document.hidden) resize();
  }
  function motion() {
    cancelAnimationFrame(frame);
    frame = 0;
    requestRender();
  }
  function contextLost(event: Event) {
    event.preventDefault();
    lost = true;
    cancelAnimationFrame(frame);
    frame = 0;
    unavailable();
  }
  // A short press without dragging the view sends Sparkle to that spot.
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pickGround: ReturnType<typeof createGroundPicker>;
  let press: { x: number; y: number; at: number } | undefined;
  function pointerDown(event: PointerEvent) {
    if (event.pointerType === 'touch') gesture.start(event);
    press = event.isPrimary
      ? { x: event.clientX, y: event.clientY, at: performance.now() }
      : undefined;
  }
  function pointerMove(event: PointerEvent) {
    if (gesture.move(event)) requestRender();
  }
  function pointerCancel(event: PointerEvent) {
    gesture.end(event.pointerId);
    press = undefined;
  }
  function pointerUp(event: PointerEvent) {
    gesture.flush(viewportHeight, true);
    gesture.end(event.pointerId);
    const start = press;
    press = undefined;
    if (
      !start ||
      !event.isPrimary ||
      Math.hypot(event.clientX - start.x, event.clientY - start.y) > 6 ||
      performance.now() - start.at > 500
    )
      return;
    const bounds = renderer.domElement.getBoundingClientRect();
    pointer.set(
      ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
      -((event.clientY - bounds.top) / bounds.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, camera);
    const hit = pickGround(raycaster.ray);
    // Only the floor counts: roofs, trees and walls in front of it do not.
    if (
      hit &&
      canStand(hit.x, hit.z) &&
      Math.abs(hit.y - surfaceAt(hit.x, hit.z)) < 0.2 &&
      sparkle.goTo(hit.x, hit.z)
    )
      requestRender();
  }
  function setHour(hour: number) {
    hourNow = normalizeHour(hour);
    // Keep 24:00 at the right end even though daylight wraps to 00:00.
    menu?.setHour(THREE.MathUtils.clamp(hour, 0, 24));
    applyLight();
  }
  function applyLight() {
    const hour = hourNow;
    const cloud = Math.min(1, wet + snowfall);
    daylight.setHour(hour, cloud);
    sky.setDaylight(daylight.state);
    menu?.setDaylight(daylight.state);
    bloomStrength = welcomeBloom(daylight.state.lampIntensity, mobile);
    landscape.setDaylight(daylight.state);
    life.setGlow(daylight.state, renderer.getPixelRatio());
  }
  try {
    sky = createSky(shared, mobile);
    landscape = createLandscape(shared, ramp, mobile);
    // Include partially built resources in dispose() if the route changes
    // or the WebGL context is lost while the worker is still running.
    scene.add(sky.root, landscape.root);
    const batches = await loading.garden;
    if (loading.signal.aborted || renderer.getContext().isContextLost())
      throw new Error('Welcome scene initialization cancelled');
    life = createGardenLife(shared, ramp, mobile, landscape.ledges);
    sparkle = createSparkle(mobile);
    rain = createRain(mobile);
    snow = createSnow(mobile);
    const garden = createWelcomeGarden(shared, ramp, batches);
    pickGround = createGroundPicker(
      [...garden.children, ...landscape.peak.children].filter(
        (object): object is THREE.Mesh =>
          object instanceof THREE.Mesh &&
          object.material instanceof THREE.MeshToonMaterial,
      ),
    );
    scene.add(garden, life.root, sparkle.root, rain.root, snow.flakes);
    landscape.reflection.include(sky.root);
    landscape.reflection.includeGarden(garden);
    for (const child of scene.children)
      if (child instanceof THREE.Light) landscape.reflection.include(child);
    if (menuControls) menu = createMenuOverlay(host, menuControls, ramp);
    scene.traverse((object) => {
      if (
        object instanceof THREE.Mesh &&
        object.material instanceof THREE.MeshToonMaterial &&
        ['glow', 'lantern', 'shoji'].includes(object.material.name)
      )
        glowing.push(object.material);
    });
    host.appendChild(renderer.domElement);
    renderer.domElement.setAttribute('aria-hidden', 'true');
    controls.update();
    setHour(sampleHour?.() ?? hourNow);
    animate(0);
    setupPostProcessing();
    resize();
    present();
    // Also prepare off-screen inhabitants (notably the shrine spirit) before
    // the first orbit. Match the scene pass's output color space.
    const target = renderer.getRenderTarget();
    if (composer) renderer.setRenderTarget(composer.readBuffer);
    renderer.compile(life.root, camera, scene);
    renderer.setRenderTarget(target);
    observer.observe(host);
    if (menuControls) {
      // Insets can change even when the canvas itself stays the same size.
      observer.observe(menuControls.parentElement!);
      observer.observe(menuControls);
      menuObserver.observe(menuControls, { childList: true });
    }
    window.addEventListener('resize', resize);
    window.visualViewport?.addEventListener('resize', resize);
    window.screen.orientation?.addEventListener('change', resize);
    controls.addEventListener('change', requestRender);
    window.addEventListener('keydown', keyDown);
    window.addEventListener('keyup', keyUp);
    window.addEventListener('blur', clearKeys);
    document.addEventListener('visibilitychange', visibility);
    reducedMotion.addEventListener('change', motion);
    renderer.domElement.addEventListener('webglcontextlost', contextLost);
    renderer.domElement.addEventListener('pointerdown', pointerDown);
    renderer.domElement.addEventListener('pointerup', pointerUp);
    renderer.domElement.addEventListener('pointermove', pointerMove);
    renderer.domElement.addEventListener('pointercancel', pointerCancel);
    renderer.domElement.addEventListener('lostpointercapture', pointerCancel);
    // A missing optional character model leaves the garden usable.
    import('./sparkle-model')
      .then(({ loadSparkleModel }) => loadSparkleModel(shared, ramp))
      .then((loaded) => {
        // Leaving while the GLB was still loading: nothing else will free it.
        if (disposed) {
          loaded.dispose();
          return;
        }
        model = loaded;
        sparkle.attachModel(loaded);
        requestRender();
      })
      .catch(() => {});
    requestRender();
    return {
      dispose,
      skyColor: () => sky.edgeColor(camera),
      setHour(hour: number) {
        if (disposed || lost) return;
        pendingHour = hour;
        requestRender();
      },
      setClockPaused(paused: boolean) {
        if (disposed || lost) return;
        menu?.setClockPaused(paused);
        requestRender();
      },
      setDraggingTime(active: boolean) {
        if (disposed || lost || active === draggingTime) return;
        draggingTime = active;
        if (!active) {
          finishDrag = true;
          renderer.shadowMap.needsUpdate = true;
          requestRender();
        }
      },
      setWeather(weather: Weather) {
        if (disposed || lost) return;
        weatherTarget = weather;
        menu?.setWeather(weather);
        requestRender();
      },
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
