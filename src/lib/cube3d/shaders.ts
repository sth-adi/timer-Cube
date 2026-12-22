import type { MeshBasicMaterial, MeshPhysicalMaterial, Texture, Vector2, Vector3, Vector4 } from "three";
import { EDGE, HALF } from "./mesh";

/**
 * The cube's own shading, added to three.js's physical material.
 *
 * All the light comes from the studio around the cube (studio.ts), so what a point looks like depends only on its colour and
 * finish (the material does that) and on how much of the studio the rest of the cube hides from it. A cube is simple enough
 * for that second part to be worked out exactly instead of guessed at from the picture: the grooves between pieces are two
 * quarter-circles facing each other, and a layer part-way through a turn is a box hanging over its neighbour.
 */

type Vec<T> = { value: T };

/** Shared by both meshes and their reflections: updated once, seen by all of them. */
export interface CubeUniforms {
  uRot: Vec<Vector4[]>;
  uPos: Vec<Vector3[]>;
  uHome: Vec<Vector3[]>;
  /** the axis being turned (0 x, 1 y, 2 z) and the angle of each of the three slabs along it */
  uAxis: Vec<number>;
  uSlab: Vec<Vector3>;
  /** the light each side sticker throws back while a layer turns: slab (3) x side (+u, -u, +v, -v) x place along it (3) */
  uSide: Vec<Vector3[]>;
  /** how bright the studio is toward either end of the turning axis, against what the layer's sides get: hiding a dim floor costs little light */
  uEnds: Vec<Vector2>;
}
export interface StickerUniforms {
  /** linear colour, roughness */
  uSticker: Vec<Vector4[]>;
  /** glow, atlas cell */
  uExtra: Vec<Vector4[]>;
  uAtlas: Vec<Texture | null>;
  /** x: how far the band of light has crossed (0..1, negative = off), yzw its colour */
  uSweep: Vec<Vector4>;
}
export interface BodyUniforms {
  /** brightness, roughness of each piece */
  uWear: Vec<Vector4[]>;
  /** stickerless: the colour of each piece's x, y and z side */
  uPaint: Vec<Vector4[]>;
  uPainted: Vec<number>;
}

export const ATLAS_CELLS = 10;

const PLACE = /* glsl */ `
attribute float aPiece;
uniform vec4 uRot[26];
uniform vec3 uPos[26];
vec3 turnBy(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
`;

const VARY = /* glsl */ `
varying vec3 vHere;
varying vec3 vFacing;
varying vec3 vEye;
varying vec3 vHome;
`;

/** Runs after three.js has the world matrix: hands the fragment its place, normal and view ray in its own piece's space. */
const VARY_SET = /* glsl */ `
{
  int pc = int(aPiece + 0.5);
  vHere = local;
  vFacing = normal;
  vHome = uHome[pc];
  vec3 wp = (modelMatrix * vec4(transformed, 1.0)).xyz;
  vec4 back = vec4(-uRot[pc].xyz, uRot[pc].w);
  vEye = turnBy(back, transpose(mat3(modelMatrix)) * (cameraPosition - wp));
}
`;

const OCCLUSION = /* glsl */ `
uniform float uAxis;
uniform vec3 uSlab;
uniform vec3 uSide[36];
uniform vec2 uEnds;
${VARY}
const float R = ${EDGE.toFixed(4)};
const float ARC = ${(HALF - EDGE).toFixed(4)};
const float NEXT = ${(1 - (HALF - EDGE)).toFixed(4)};
const float OUT = ${(1 + HALF).toFixed(4)};

float pick(vec3 v, int i) { return i == 0 ? v.x : i == 1 ? v.y : v.z; }
vec2 plane(vec3 v, int axis) { return axis == 0 ? v.yz : axis == 1 ? v.zx : v.xy; }

// How far a ray from inside a square of half-size OUT travels before it leaves it.
float leave(vec2 p, vec2 d) {
  vec2 t = (OUT - p * sign(d)) / max(abs(d), vec2(1e-5));
  return max(0.0, min(t.x, t.y));
}

// The colour a layer's side shows at a point (or, seen from a point, faces it with). Between its stickers it is black plastic.
vec3 sideLight(int slab, vec2 q, float soft) {
  bool onU = abs(q.x) > abs(q.y);
  float lie = clamp(onU ? q.y : q.x, -1.49, 1.49);
  int side = onU ? (q.x > 0.0 ? 0 : 1) : (q.y > 0.0 ? 2 : 3);
  int first = slab * 12 + side * 3;
  float at = lie + 1.5;
  int cell = int(at);
  float edge = 0.5 - abs(fract(at) - 0.5);
  if (soft > 0.5) {
    // from a little way off the nearest stickers run together
    float w = fract(at) - 0.5;
    int other = clamp(cell + (w > 0.0 ? 1 : -1), 0, 2);
    return mix(uSide[first + cell], uSide[first + other], abs(w)) * 0.8;
  }
  return uSide[first + cell] * smoothstep(0.03, 0.08, edge);
}

// What the rest of the cube gives back in place of the studio it hides: soft light, and what is mirrored.
vec3 bounceSoft;
vec3 bounceMirror;

// x: how much of the studio's soft light reaches this point. y: how much of what it mirrors.
vec2 openness(vec3 p, vec3 n, vec3 r, float rough) {
  vec2 open = vec2(1.0);
  bounceSoft = bounceMirror = vec3(0.0);
  float spread = 0.12 + rough;
  // The grooves: the neighbouring piece's edge is a quarter circle, so the horizon it makes is a tangent line.
  for (int a = 0; a < 3; a++) {
    float home = pick(vHome, a);
    float side = pick(p, a) < 0.0 ? -1.0 : 1.0;
    if (abs(home + side) > 1.5) continue;
    float pe = -9.0;
    int e = -1;
    for (int k = 0; k < 3; k++) {
      if (k == a) continue;
      float h = pick(vHome, k);
      if (abs(h) < 0.5) continue;
      float d = pick(p, k) * h;
      if (d > pe) { pe = d; e = k; }
    }
    if (e < 0) { open = vec2(0.0); continue; }
    vec2 q = vec2(pick(p, a) * side, pe);
    float es = pick(vHome, e);
    vec2 c = vec2(NEXT, ARC) - q;
    float horizon = atan(c.y, c.x) + asin(min(1.0, R / max(length(c), R)));
    vec2 n2 = vec2(pick(n, a) * side, pick(n, e) * es);
    float flat2 = length(n2);
    float seen = 0.5 + 0.5 * sin(clamp(atan(n2.y, n2.x) - horizon, -1.5708, 1.5708));
    open.x *= mix(1.0, seen, smoothstep(0.0, 0.5, flat2));
    vec2 r2 = vec2(pick(r, a) * side, pick(r, e) * es);
    float up = atan(r2.y, r2.x);
    open.y *= r2.x > 0.0 || r2.y < 0.0 ? smoothstep(horizon - spread, horizon + spread, up) : 1.0;
  }
  // A layer part-way through a turn: its neighbours overhang this one, or it overhangs them.
  int ax = int(uAxis + 0.5);
  float slab = pick(vHome, ax);
  float mine = pick(uSlab, int(slab + 1.5));
  vec2 q = plane(p + vHome, ax);
  float along = pick(p, ax);
  vec2 nq = plane(n, ax);
  float na = pick(n, ax);
  vec2 rq = plane(r, ax);
  float ra = pick(r, ax);
  for (int s = 0; s < 2; s++) {
    float dir = s == 0 ? -1.0 : 1.0;
    if (abs(slab + dir) > 1.5) continue;
    float turn = pick(uSlab, int(slab + dir + 1.5)) - mine;
    if (abs(sin(2.0 * turn)) < 0.002) continue;
    float cs = cos(turn), sn = sin(turn);
    mat2 back = mat2(cs, -sn, sn, cs);
    vec2 qo = back * q;
    float gap = max(0.004, 0.518 - along * dir);
    vec2 far = abs(qo) - OUT;
    float outside = length(max(far, 0.0));
    float hid;
    // a side face, with the neighbour jutting out over it
    float w = outside > 0.0 || length(nq) < 0.05 ? 0.0 : leave(qo, back * normalize(nq));
    hid = 0.5 * (1.0 - gap / sqrt(gap * gap + w * w)) * smoothstep(0.0, 0.6, length(nq)) * (s == 0 ? uEnds.x : uEnds.y);
    // the face the turn has uncovered, with the neighbour's side standing up next to it
    if (na * dir > 0.0) {
      float under = outside > 0.0 ? 0.5 * (outside / sqrt(outside * outside + gap * gap) - outside / sqrt(outside * outside + 4.0)) + 0.5 * smoothstep(0.1, 0.0, outside) : 1.0;
      if (outside > 0.0) bounceSoft += under * na * dir * sideLight(int(slab + dir + 1.5), qo, 1.0);
      hid = mix(hid, under, na * dir);
    }
    open.x *= max(0.0, 1.0 - hid);
    // the mirrored ray against the neighbour, as a box
    vec3 o = vec3(qo, along * dir), d = vec3(back * rq, ra * dir);
    vec3 lo = vec3(-OUT, -OUT, 0.518), hi = vec3(OUT, OUT, 1.5);
    vec3 inv = 1.0 / (d + vec3(1e-5));
    vec3 t0 = (lo - o) * inv, t1 = (hi - o) * inv;
    vec3 tn = min(t0, t1), tf = max(t0, t1);
    float a0 = max(max(tn.x, tn.y), max(tn.z, 0.0)), a1 = min(min(tf.x, tf.y), tf.z);
    float met = smoothstep(0.0, 0.25 + rough, a1 - a0);
    vec3 hit = o + d * a0;
    if (outside > 0.0 && d.z > 0.0) {
      // seen from beside it: the plastic blurs what it mirrors more the further off it is, so its top edge fades out
      float enter = max(tn.x, tn.y), exit = min(tf.x, tf.y);
      float blur = 0.03 + 1.1 * rough * max(enter, 0.0);
      hit = o + d * enter;
      met = enter > 0.0 ? smoothstep(0.0, 0.25 + rough, exit - enter) * smoothstep(-blur, blur, 1.5 - hit.z) : 0.0;
      bounceMirror += met * mix(sideLight(int(slab + dir + 1.5), hit.xy, 0.0), sideLight(int(slab + dir + 1.5), hit.xy, 1.0), smoothstep(0.05, 0.2, blur)) * smoothstep(0.53, 0.6, hit.z);
    }
    open.y *= 1.0 - met;
  }
  return open;
}
`;

const APPLY_OCCLUSION = /* glsl */ `
{
  vec3 on = normalize(vFacing);
  vec3 oe = normalize(vEye);
  vec2 open = openness(vHere, on, reflect(-oe, on), roughnessFactor);
  reflectedLight.indirectDiffuse *= open.x;
  reflectedLight.indirectSpecular *= open.y;
  reflectedLight.indirectDiffuse += bounceSoft * diffuseColor.rgb;
  reflectedLight.indirectSpecular += bounceMirror * EnvironmentBRDF(geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.roughness);
}
`;

type Shader = Parameters<MeshPhysicalMaterial["onBeforeCompile"]>[0];

function placePieces(sh: Shader, extraDecl: string, local: string, after: string): void {
  sh.vertexShader = sh.vertexShader
    .replace("#include <common>", `#include <common>\n${PLACE}\n${extraDecl}`)
    .replace("#include <beginnormal_vertex>", "vec3 objectNormal = turnBy(uRot[int(aPiece + 0.5)], normal);")
    .replace("#include <begin_vertex>", `vec3 local = position;\n${local}\nvec3 transformed = uPos[int(aPiece + 0.5)] + turnBy(uRot[int(aPiece + 0.5)], local);\n${after}`);
}

export function dressStickers(m: MeshPhysicalMaterial, u: CubeUniforms & StickerUniforms): void {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    placePieces(
      sh,
      `attribute float aSticker;\nattribute vec3 aCentre;\nuniform vec3 uHome[26];\nuniform vec4 uSticker[54];\nuniform vec4 uExtra[54];\nvarying vec4 vInk;\nvarying vec2 vGlow;\nvarying vec2 vCell;\nvarying vec3 vWorld;\n${VARY}`,
      `int st = int(aSticker + 0.5);\nvInk = uSticker[st];\nvGlow = uExtra[st].xy;\nvCell = uv;\nlocal += (position - aCentre) * 0.07 * vGlow.x;`,
      `${VARY_SET}\nvWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
    );
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nuniform sampler2D uAtlas;\nuniform vec4 uSweep;\nvarying vec4 vInk;\nvarying vec2 vGlow;\nvarying vec2 vCell;\nvarying vec3 vWorld;\n${OCCLUSION}`)
      .replace("#include <color_fragment>", `vec2 cell = vec2((clamp(vCell.x, 0.02, 0.98) + floor(vGlow.y + 0.5)) / ${ATLAS_CELLS.toFixed(1)}, vCell.y);\ndiffuseColor.rgb *= vInk.rgb * texture2D(uAtlas, cell).rgb;`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vInk.a;")
      .replace(
        "#include <emissivemap_fragment>",
        `totalEmissiveRadiance += vInk.rgb * vGlow.x * 0.85;\nif (uSweep.x >= 0.0) {\n  float at = dot(vWorld, vec3(0.62, 0.62, 0.3)) / 2.4;\n  float band = (uSweep.x * 3.0 - 1.5 - at) / 0.22;\n  totalEmissiveRadiance += (uSweep.yzw * 0.75 + vInk.rgb * 0.8) * exp(-band * band);\n}`,
      )
      .replace("#include <aomap_fragment>", APPLY_OCCLUSION);
  };
  m.customProgramCacheKey = () => "cube-stickers";
}

export function dressBodies(m: MeshPhysicalMaterial, u: CubeUniforms & BodyUniforms): void {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    placePieces(
      sh,
      `uniform vec3 uHome[26];\nuniform vec4 uWear[26];\nuniform vec4 uPaint[78];\nvarying vec2 vWear;\nvarying vec3 vPx;\nvarying vec3 vPy;\nvarying vec3 vPz;\n${VARY}`,
      `int bp = int(aPiece + 0.5);\nvWear = uWear[bp].xy;\nvPx = uPaint[bp * 3].rgb;\nvPy = uPaint[bp * 3 + 1].rgb;\nvPz = uPaint[bp * 3 + 2].rgb;`,
      VARY_SET,
    );
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nuniform float uPainted;\nvarying vec2 vWear;\nvarying vec3 vPx;\nvarying vec3 vPy;\nvarying vec3 vPz;\n${OCCLUSION}`)
      .replace(
        "#include <color_fragment>",
        `if (uPainted > 0.5) {
  vec3 w = max(vFacing * sign(vHome) * step(0.5, abs(vHome)), 0.0);
  float top = max(w.x, max(w.y, w.z));
  vec3 pc = w.x >= top ? vPx : w.y >= top ? vPy : vPz;
  diffuseColor.rgb = top > 0.3 ? pc : vec3(0.02);
}
diffuseColor.rgb *= vWear.x;`,
      )
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vWear.y;")
      .replace("#include <aomap_fragment>", APPLY_OCCLUSION);
  };
  m.customProgramCacheKey = () => "cube-bodies";
}

/** The faint copy under the cube: the same pieces, unlit, fading with their depth below the floor. */
export function dressReflection(m: MeshBasicMaterial, u: CubeUniforms & Partial<StickerUniforms>, floor: Vec<number>, alpha: number, fade: number): void {
  const inked = !!u.uSticker;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, { uFloor: floor });
    placePieces(
      sh as unknown as Shader,
      `varying float vWorldY;\nvarying vec3 vInk3;\n${inked ? "attribute float aSticker;\nuniform vec4 uSticker[54];" : ""}`,
      inked ? "vInk3 = uSticker[int(aSticker + 0.5)].rgb;" : "vInk3 = vec3(1.0);",
      "vWorldY = (modelMatrix * vec4(transformed, 1.0)).y;",
    );
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vWorldY;\nvarying vec3 vInk3;\nuniform float uFloor;")
      .replace("#include <color_fragment>", "diffuseColor.rgb *= vInk3 * 0.7;")
      .replace("#include <dithering_fragment>", `{ float rf = ${alpha.toFixed(3)} * pow(clamp(1.0 - (uFloor - vWorldY) / ${fade.toFixed(3)}, 0.0, 1.0), 1.5); gl_FragColor = vec4(gl_FragColor.rgb * rf, rf); }`);
  };
  m.customProgramCacheKey = () => `cube-reflection-${inked}`;
}

/** Averages the exposures of one frame. */
export const COPY_FRAGMENT = /* glsl */ `
uniform sampler2D uFrame;
uniform float uPart;
varying vec2 vAt;
void main() { gl_FragColor = texture2D(uFrame, vAt * uPart); }
`;
export const SCREEN_VERTEX = /* glsl */ `
varying vec2 vAt;
void main() { vAt = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
/**
 * Light to screen colour. The curve is Khronos PBR Neutral, made for showing products: a sticker keeps its true hue right up
 * to the highlights, where a film curve washes it out. A little noise hides banding in the dark plastic.
 */
export const DEVELOP_FRAGMENT = /* glsl */ `
uniform sampler2D uFrame;
uniform float uExposure;
uniform float uPart;
varying vec2 vAt;
vec3 neutral(vec3 c) {
  float x = min(c.r, min(c.g, c.b));
  c -= x < 0.08 ? x - 6.25 * x * x : 0.04;
  float peak = max(c.r, max(c.g, c.b));
  if (peak < 0.76) return c;
  float d = 0.24;
  float top = 1.0 - d * d / (peak + d - 0.76);
  c *= top / peak;
  return mix(c, vec3(top), 1.0 - 1.0 / (0.15 * (peak - top) + 1.0));
}
void main() {
  // stay half a texel inside the part in use
  vec4 f = texture2D(uFrame, min(vAt * uPart, vec2(uPart) - 0.5 / vec2(textureSize(uFrame, 0))));
  vec3 c = f.a > 0.0 ? neutral(max(f.rgb / f.a, 0.0) * uExposure) : vec3(0.0);
  c = mix(1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, c * 12.92, step(c, vec3(0.0031308)));
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
  gl_FragColor = vec4((c + grain / 255.0) * f.a, f.a);
}
`;
