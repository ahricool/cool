/** Value noise shared by the meadow patches and running water. */
export const noiseGlsl = /* glsl */ `
  float hazeHash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }
  float hazeNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hazeHash(i), hazeHash(i + vec2(1.0, 0.0)), f.x),
      mix(hazeHash(i + vec2(0.0, 1.0)), hazeHash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
`;
/** Brook water, also used for the purification basin. */
export const waterColor = 0x6ccbe0;
/**
 * Cel water: pale shallows at the edges, a deeper middle and light streaks;
 * hard steps keep it in the cel style. Expects `across` (0 at the middle,
 * 1 at the edge) and `streak` (noise drifting with the current) in scope.
 */
export const waterGlsl = /* glsl */ `
  diffuseColor.rgb *= mix(0.86, 1.0, step(0.38, across));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.97, 1.0),
    max(step(0.72, across) * 0.45, step(0.74, streak) * step(across, 0.6) * 0.6));
`;

/**
 * A few small cel-shaded goldfish lazily looping in the wider pools of the
 * pond: plump body, pectoral fins and a forked fan tail undulating beneath
 * the surface streaks.
 */
export const goldfishGlsl = /* glsl */ `
  void addGoldfish(
    inout vec3 col,
    vec2 p,
    float homeU,
    float homeV,
    float scale,
    float speed,
    float phase,
    vec3 bodyTint,
    vec3 spotTint
  ) {
    if (abs(p.x - homeU) > 1.8) return;
    float t = flowTime * speed + phase;
    vec2 center = vec2(
      homeU + sin(t) * 0.82 + cos(t * 0.5) * 0.18,
      homeV + sin(t * 2.0 + 0.7) * 0.22
    );
    vec2 vel = vec2(
      cos(t) * 0.82 - sin(t * 0.5) * 0.09,
      cos(t * 2.0 + 0.7) * 0.44
    );
    vec2 dir = normalize(vel);
    vec2 rel = (p - center) / scale;
    float lx = dot(rel, dir);
    float ly = dot(rel, vec2(-dir.y, dir.x));
    if (lx < -1.1 || lx > 0.65 || abs(ly) > 0.6) return;

    float tailFlex = smoothstep(0.35, -0.95, lx);
    float wiggle = sin(flowTime * 5.6 + phase * 3.7 + lx * 4.2) * 0.16 * tailFlex;
    float wy = ly - wiggle;
    float ay = abs(wy);

    // Subtle riverbed shadow just below the swimming fish.
    float sx = lx + 0.07;
    float sy = abs(ly + 0.13 - wiggle * 0.7);
    float sbt = clamp((sx + 0.38) / 0.9, 0.0, 1.0);
    if (sx > -0.38 && sx < 0.52 && sy < 0.42 * pow(sbt, 0.55) * sqrt(max(0.0, 1.0 - sbt))) {
      col *= 0.85;
    }

    // Rounded snout at lx = 0.52, plump belly around lx = 0.12, narrow tail stalk at lx = -0.38.
    float bt = clamp((lx + 0.38) / 0.9, 0.0, 1.0);
    float bodyHalf = 0.035 * (1.0 - bt) + 0.43 * pow(bt, 0.58) * sqrt(max(0.0, 1.0 - bt));
    float inBody = step(ay, bodyHalf) * step(-0.38, lx) * step(lx, 0.52);

    // Double fan tail: two rounded veil lobes spreading from the tail stalk.
    float tt = clamp((-0.32 - lx) / 0.66, 0.0, 1.0);
    float lobeCenter = 0.03 + tt * 0.17;
    float lobeHalf = (0.045 + tt * 0.09) * sin(pow(tt, 0.45) * 3.14159);
    float inTail = step(abs(ay - lobeCenter), lobeHalf) * step(-0.98, lx) * step(lx, -0.32);

    // Swept pectoral fins beside the gills.
    float finAlong = (ay - 0.14) / 0.2;
    float finCenter = 0.12 - finAlong * 0.11;
    float finHalf = 0.065 * sin(clamp(finAlong, 0.0, 1.0) * 3.14159);
    float inFins = step(abs(lx - finCenter), finHalf) * step(0.14, ay) * step(ay, 0.34);

    float fish = max(inBody, max(inTail, inFins));
    if (fish > 0.5) {
      vec3 ivory = vec3(0.98, 0.92, 0.78);
      vec3 fishCol = inBody > 0.5
        ? mix(bodyTint, spotTint, step(0.1, lx) * step(lx, 0.38) * step(ay, 0.11))
        : mix(bodyTint, ivory, smoothstep(0.1, 0.55, tt + inFins * 0.55));
      col = mix(col, fishCol, 0.88);
    }
  }
`;
