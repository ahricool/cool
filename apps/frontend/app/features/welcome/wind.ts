// A gust starts on the sacred cherry, then travels across the court towards
// the valley. Sample the same clock at hanging pivots and rooted plants.
export const gustPeriod = 26;
export function gustAt(time: number, x: number, z: number) {
  const t = time - x * 0.12 - z * 0.18;
  return (
    Math.max(0, 2 * Math.cos(((t - 8) * 2 * Math.PI) / gustPeriod) - 1) ** 4
  );
}
export const windGlsl = /* glsl */ `
  float gustAt(vec2 p) {
    float phase = time - dot(p, vec2(.12,.18));
    return pow(max(0., 2.*cos((phase-8.) * 6.283185 / ${gustPeriod.toFixed(1)})-1.), 4.);
  }
  float breeze(vec2 p) {
    float phase = time - dot(p, vec2(.12,.18));
    return .39*sin(phase*1.76) + .18*sin(phase*2.73) + gustAt(p);
  }
`;
