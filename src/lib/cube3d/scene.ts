import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  ClampToEdgeWrapping,
  Color,
  ConstantAlphaFactor,
  CustomBlending,
  DataTexture,
  DoubleSide,
  EquirectangularReflectionMapping,
  FloatType,
  Group,
  HalfFloatType,
  LinearFilter,
  LinearSRGBColorSpace,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  NoBlending,
  NoToneMapping,
  OneMinusConstantAlphaFactor,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Quaternion,
  Scene,
  ShaderMaterial,
  SphericalHarmonics3,
  SRGBColorSpace,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  WebGLRenderTarget,
  type Material,
  type Texture,
} from "three";
import { FACELET_COLORS } from "@/lib/cube-engine/facelets";
import type { MoveSpec } from "@/lib/cube-engine/stickerTurns";
import { CUBE_BODY } from "@/components/scramble/cubeColors";
import { CUBIE_LAYOUT, cubieTurns, exposures, fillToHex, stickerJitter, toneColor } from "./layout";
import { layerTilt, rattleOffset, type CubeJiggle } from "./jiggle";
import { DEFAULT_LOOK, schemeColors, type CubeLook } from "./look";
import { BODY_SPECS, STICKER_SPECS, SYMBOL_GLYPHS, WEAR_SPECS, glyphIndex, hexToRgb, studioLight, styleColor, type PlateKind } from "./lookStyle";
import { arrowMesh, arrowSpec } from "./arrow";
import { HALF, bodiesGeometry, stickersGeometry } from "./mesh";
import { studioEquirect, studioSoftLight } from "./studio";
import { ATLAS_CELLS, COPY_FRAGMENT, DEVELOP_FRAGMENT, SCREEN_VERTEX, dressBodies, dressReflection, dressStickers, type BodyUniforms, type CubeUniforms, type StickerUniforms } from "./shaders";
import { fitDistance } from "./framing";

export type CubeQuality = "low" | "medium" | "high";

export interface CubeSceneState {
  /** the cube BEFORE `turning` */
  facelets: string;
  turning: { turn: MoveSpec; progress: number; /** how long this turn takes on screen (ms); sizes the motion blur, which assumes a mid-speed turn without it */ turnMs?: number } | null;
  /** gyro tilt, a unit quaternion in the viewer frame (x right, y up, z toward the viewer) */
  orientation?: { x: number; y: number; z: number; w: number } | null;
  /** expose a fast turn over several moments, so the layer smears along its arc */
  motionBlur?: boolean;
  /** per sticker (54, facelet order) a CSS colour that replaces its facelet colour (TurnCube's `stickerFills`); undefined keeps the facelet colour */
  stickerFills?: readonly (string | undefined)[];
  /** secondary motion: a wobble of the whole cube (rotation vector, cube frame) and, being present, a slight tilt of the turning layer */
  jiggle?: CubeJiggle | null;
  /** U/F/R... on the six centre stickers */
  faceLetters?: boolean;
  /** how the cube is dressed (sticker style and body colour); changing it swaps materials without rebuilding the scene */
  look?: CubeLook;
  /** whole-cube alpha 0..1 (a ghost cube); materials only turn transparent below 1 */
  opacity?: number;
  /** the upcoming move ("R", "U'", "F2", "M"...): a curved arrow hovers over the layer it turns; null or a rotation hides it */
  nextMove?: string | null;
  /** facelet indices that glow, `strength` 0..1 (pieces lighting up as they are solved) */
  highlight?: { stickers: readonly number[]; strength: number } | null;
  /** a band of light crossing the cube once, `at` 0..1; gold for a record */
  sweep?: { at: number; gold?: boolean } | null;
}

export interface CubeSceneOptions {
  quality?: CubeQuality;
  /** keep the drawing buffer so the canvas can be read back after the frame (headless use) */
  preserveDrawingBuffer?: boolean;
  /** degrees the fixed camera sits to the right of the cube's front (default 32; negative looks from the left) */
  cameraYaw?: number;
  /** "tight" (default) frames the cube close for a fixed or lightly tilted grip; "loose" leaves room for a cube spun to any grip (the gyro twin) */
  fit?: "tight" | "loose";
  /** draw the faint floor reflection where the tier allows it (default true); the reel video turns it off so it never reaches the text below the cube */
  reflection?: boolean;
}

/**
 * What each tier costs. Every tier draws the same picture, a phone's too: the whole cube is two draw calls and has no shadow
 * maps, so what is left to save is pixels (`px` caps the canvas's longer side) and what a moving frame gets (`moving`): how many
 * moments it is exposed over, each a whole drawing of the cube, and how much of the resolution. A device that cannot keep up steps
 * along that list. A frame of a turn must cost about what the frames around it do, or every turn is a stutter.
 */
const QUALITY: Record<CubeQuality, { px: number; segments: number; fine: boolean; moving: readonly { moments: number; detail: number }[] }> = {
  low: { px: 900, segments: 4, fine: true, moving: [{ moments: 2, detail: 0.85 }, { moments: 1, detail: 0.8 }, { moments: 1, detail: 0.6 }] },
  medium: { px: 1300, segments: 5, fine: true, moving: [{ moments: 6, detail: 1 }, { moments: 2, detail: 0.85 }, { moments: 1, detail: 0.7 }] },
  high: { px: 1700, segments: 6, fine: true, moving: [{ moments: 16, detail: 1 }, { moments: 4, detail: 1 }, { moments: 1, detail: 0.8 }] },
};
/** The step this device has settled on, by tier: the next cube starts there instead of stuttering its way to it again. */
const settledStep: Record<CubeQuality, number> = { low: 0, medium: 0, high: 0 };
/** Frames drawn closer together than this are a moving picture. */
const MOVING_MS = 120;
/** Sharper than this is wasted: no eye resolves it. */
const MAX_RATIO = 3;
/** A still cube keeps being drawn, a fraction of a pixel aside each time, until this many frames are averaged into it. */
const REST_FRAMES = 16;

/** The fixed camera: slightly above and to the right, three faces in view (the twin's rotateX(-24) rotateY(-32)). */
const CAM_PITCH = (24 * Math.PI) / 180;
const DEFAULT_CAM_YAW = 32;
const FLOOR_Y = -1.95;
const LOOK_Y = -0.3;
/** How the cube is framed: the lean, grips and layer sweep it must stay in frame for, and how far below the floor the reflection may reach. */
const FIT = {
  tight: { tiltDeg: 8, yawSpanDeg: 20, sweep: 0.8 },
  loose: { tiltDeg: 14, yawSpanDeg: 45, sweep: 1 },
} as const;
const FLOOR_MARGIN = 0.7;
/** The floor reflection: a squashed mirrored copy drawn faintly, fading out below the floor. */
const REFL_SQUASH = 0.55;
const REFL_ALPHA = 0.18;
const REFL_FADE = 0.9;
const FOV = 26;
/** How long the film is exposed: sets a white sticker facing the camera just under paper white. */
const EXPOSURE = 0.55;

const AXES = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];

/** One strip of marks a sticker can carry, dark on white (it multiplies the sticker's colour): blank, the centre emblems (ring, dot, star), then the colour-blind glyphs. */
const CELL = { blank: 0, ring: 1, dot: 2, star: 3, glyphs: 4 } as const;
function marksTexture(): CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const n = 128;
  const c = document.createElement("canvas");
  c.width = n * ATLAS_CELLS;
  c.height = n;
  const g = c.getContext("2d");
  if (!g) return null;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, c.width, c.height);
  const at = (cell: number, ink: string, draw: () => void) => {
    g.save();
    g.translate((cell + 0.5) * n, n / 2);
    g.fillStyle = g.strokeStyle = ink;
    g.beginPath();
    draw();
    g.restore();
  };
  const disc = (r: number) => {
    g.beginPath();
    g.arc(0, 0, n * r, 0, Math.PI * 2);
    g.fill();
  };
  const hoop = (r: number, w: number) => {
    g.lineWidth = n * w;
    g.beginPath();
    g.arc(0, 0, n * r, 0, Math.PI * 2);
    g.stroke();
  };
  const EMBLEM = "#c4c4c4";
  at(CELL.ring, EMBLEM, () => {
    hoop(0.2, 0.045);
    disc(0.065);
  });
  at(CELL.dot, EMBLEM, () => disc(0.12));
  at(CELL.star, EMBLEM, () => {
    for (let i = 0; i < 10; i++) {
      const r = n * (i % 2 ? 0.1 : 0.24);
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.fill();
  });
  SYMBOL_GLYPHS.forEach((kind, i) =>
    at(CELL.glyphs + i, "#2c2c2c", () => {
      const u = n / 64;
      if (kind === "dot") disc(0.17);
      else if (kind === "bar") g.fillRect(-17 * u, -5 * u, 34 * u, 10 * u);
      else if (kind === "square") g.fillRect(-11 * u, -11 * u, 22 * u, 22 * u);
      else if (kind === "ring") hoop(0.15, 0.11);
      else if (kind === "cross") {
        g.fillRect(-4 * u, -16 * u, 8 * u, 32 * u);
        g.fillRect(-16 * u, -4 * u, 32 * u, 8 * u);
      } else {
        g.moveTo(0, -14 * u);
        g.lineTo(15 * u, 11 * u);
        g.lineTo(-15 * u, 11 * u);
        g.fill();
      }
    }),
  );
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = ClampToEdgeWrapping;
  t.anisotropy = 4;
  return t;
}

function contactTexture(): CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  if (!g) return null;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(0,0,0,0.62)");
  grad.addColorStop(0.4, "rgba(0,0,0,0.36)");
  grad.addColorStop(0.7, "rgba(0,0,0,0.1)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

const quats = (n: number) => Array.from({ length: n }, () => new Vector4(0, 0, 0, 1));

/** The renderer, scene and cube for one canvas. Create it in the browser only; call `dispose()` when done. */
export class CubeScene {
  readonly renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(FOV, 1, 0.1, 60);
  private cube = new Group();
  private disposables: { dispose(): void }[] = [];
  private plates = new Map<PlateKind, BufferGeometry>();
  private pieces: CubeUniforms = {
    uRot: { value: quats(26) },
    uPos: { value: CUBIE_LAYOUT.map((c) => new Vector3(...c.pos)) },
    uHome: { value: CUBIE_LAYOUT.map((c) => new Vector3(...c.pos)) },
    uAxis: { value: 0 },
    uSlab: { value: new Vector3() },
    uSide: { value: Array.from({ length: 36 }, () => new Vector3()) },
    uEnds: { value: new Vector2(1, 1) },
  };
  private ink: StickerUniforms = {
    uSticker: { value: quats(54) },
    uExtra: { value: Array.from({ length: 54 }, () => new Vector4()) },
    uAtlas: { value: null },
    uSweep: { value: new Vector4(-1, 0, 0, 0) },
  };
  private paint: BodyUniforms = { uWear: { value: quats(26) }, uPaint: { value: quats(78) }, uPainted: { value: 0 } };
  /** how much of the studio's soft light falls on a surface facing a given way */
  private soft = new SphericalHarmonics3();
  private stickers: Mesh;
  private bodies: Mesh;
  private stickerMat: MeshPhysicalMaterial;
  private bodyMat: MeshPhysicalMaterial;
  private core: Mesh;
  private refl: { root: Group; cube: Group; stickers: Mesh; body: MeshBasicMaterial } | null = null;
  private reflFloor = { value: FLOOR_Y };
  private contact: Mesh | null = null;
  private env: WebGLRenderTarget | null = null;
  private look: CubeLook = DEFAULT_LOOK;
  private colorsDirty = true;
  private palette: Record<string, string> = FACELET_COLORS;
  private opacity = 1;
  private arrow: { group: Group; mesh: Mesh; geos: Map<number, BufferGeometry>; mat: MeshBasicMaterial } | null = null;
  private arrowKey = "";
  private accentHex = "#ffffff";
  private lit: number[] = [];
  private arrowNormal = new Vector3();
  private fitMode: "tight" | "loose";
  private lastFacelets = "";
  private lastFills: readonly (string | undefined)[] | undefined;
  private letters: Group | null = null;
  private lettersOn = false;
  private camYaw: number;
  private tiltQ = new Quaternion();
  private scratchQ = new Quaternion();
  private scratchV = new Vector3();
  private width = 0;
  private height = 0;
  private quality: CubeQuality;
  private disposed = false;
  /** One exposure is drawn into `frame` (multisampled, linear light), averaged into `film`, then developed onto the canvas. */
  private frame: WebGLRenderTarget;
  private film: WebGLRenderTarget;
  private screen: { scene: Scene; camera: OrthographicCamera; quad: Mesh; copy: ShaderMaterial; develop: ShaderMaterial };
  /** exposures averaged into the film for the picture now showing, and whether it is a still one worth refining */
  private exposed = 0;
  private still = false;
  /** which entry of the tier's `moving` list is in use */
  private step = 0;
  /** the share of the targets' width and height in use: a moving picture may be drawn smaller, without touching the buffers */
  private detail = 1;
  /** the frame time when it last stepped down, to tell whether that helped; and whether stepping has been given up */
  private slowAt = 0;
  private stepLocked = false;
  private lastDpr = 1;
  private lastFrameAt = 0;
  private frameEma = 0;
  private slowFrames = 0;

  constructor(canvas: HTMLCanvasElement, opts: CubeSceneOptions = {}) {
    this.quality = opts.quality ?? "high";
    const q = QUALITY[this.quality];
    this.step = settledStep[this.quality];
    this.camYaw = ((opts.cameraYaw ?? DEFAULT_CAM_YAW) * Math.PI) / 180;
    this.fitMode = opts.fit ?? "tight";
    const renderer = new WebGLRenderer({ canvas, antialias: false, depth: false, alpha: true, powerPreference: "high-performance", preserveDrawingBuffer: !!opts.preserveDrawingBuffer });
    this.renderer = renderer;
    renderer.setClearColor(0x000000, 0);
    // the develop pass does both
    renderer.outputColorSpace = LinearSRGBColorSpace;
    renderer.toneMapping = NoToneMapping;

    this.frame = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4, minFilter: LinearFilter, magFilter: LinearFilter });
    this.film = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter });
    const pass = (fragmentShader: string) => new ShaderMaterial({ vertexShader: SCREEN_VERTEX, fragmentShader, uniforms: { uFrame: { value: null as Texture | null }, uExposure: { value: EXPOSURE }, uPart: { value: 1 } }, depthTest: false, depthWrite: false, blending: NoBlending });
    const copy = pass(COPY_FRAGMENT);
    copy.blending = CustomBlending;
    copy.blendSrc = ConstantAlphaFactor;
    copy.blendDst = OneMinusConstantAlphaFactor;
    const develop = pass(DEVELOP_FRAGMENT);
    const quad = new Mesh(new PlaneGeometry(2, 2), copy);
    quad.frustumCulled = false;
    const screen = new Scene();
    screen.add(quad);
    this.screen = { scene: screen, camera: new OrthographicCamera(-1, 1, 1, -1, 0, 1), quad, copy, develop };
    this.disposables.push(this.frame, this.film, copy, develop, quad.geometry);

    this.applyTheme();

    const tex = contactTexture();
    if (tex) {
      const mat = new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
      const blob = new Mesh(new PlaneGeometry(5, 5), mat);
      blob.rotation.x = -Math.PI / 2;
      blob.position.y = FLOOR_Y + 0.004;
      blob.renderOrder = -1;
      this.contact = blob;
      this.scene.add(blob);
      this.disposables.push(tex, mat, blob.geometry);
    }

    const marks = marksTexture();
    if (marks) this.disposables.push(marks);
    this.ink.uAtlas.value = marks;
    this.bodyMat = new MeshPhysicalMaterial({ roughness: 1, metalness: 0 });
    dressBodies(this.bodyMat, { ...this.pieces, ...this.paint });
    this.stickerMat = new MeshPhysicalMaterial({ roughness: 1, metalness: 0 });
    dressStickers(this.stickerMat, { ...this.pieces, ...this.ink });
    const bodyGeo = bodiesGeometry(q.segments);
    const bodies = new Mesh(bodyGeo, this.bodyMat);
    this.stickers = new Mesh(this.plateGeo("dome"), this.stickerMat);
    // the shaders move the pieces, so three.js cannot tell where they are
    bodies.frustumCulled = this.stickers.frustumCulled = false;
    this.core = new Mesh(new BoxGeometry(2, 2, 2), new MeshBasicMaterial({ color: 0x050507 }));
    this.cube.add(this.core, bodies, this.stickers);
    this.bodies = bodies;
    this.frontFirst(true);
    this.scene.add(this.cube);
    this.disposables.push(this.bodyMat, this.stickerMat, bodyGeo, this.core.geometry, this.core.material as Material);
    if (opts.reflection !== false) this.buildReflection(bodyGeo);
    this.applyLook();
  }

  /** Sticker geometry by shape, built the first time a look asks for it. */
  private plateGeo(kind: PlateKind): BufferGeometry {
    let g = this.plates.get(kind);
    if (!g) {
      g = stickersGeometry(kind, QUALITY[this.quality].fine);
      this.plates.set(kind, g);
      this.disposables.push(g);
    }
    return g;
  }

  /** The studio for the current theme, read from its CSS variables (key warmer or cooler, fill and rim carry a little of the accent). Call again if the theme changes. */
  applyTheme(): void {
    if (typeof document === "undefined") return;
    const css = getComputedStyle(document.documentElement);
    this.accentHex = fillToHex(css.getPropertyValue("--accent").trim()) ?? "#ffffff";
    this.arrow?.mat.color.set(this.accentHex);
    const light = studioLight(css.getPropertyValue("--accent").trim(), css.getPropertyValue("--background").trim());
    this.soft = studioSoftLight((this.camYaw * 180) / Math.PI, light);
    const w = 1024;
    const sky = new DataTexture(studioEquirect(w, w / 2, (this.camYaw * 180) / Math.PI, light), w, w / 2);
    sky.type = FloatType;
    sky.mapping = EquirectangularReflectionMapping;
    sky.needsUpdate = true;
    const pmrem = new PMREMGenerator(this.renderer);
    const next = pmrem.fromEquirectangular(sky);
    this.env?.dispose();
    this.env = next;
    this.scene.environment = next.texture;
    sky.dispose();
    pmrem.dispose();
    this.exposed = 0;
  }

  /** The faint mirrored copy of the cube under it. Opaque unlit meshes that fade with their depth below the floor, so nothing needs blending or sorting. */
  private buildReflection(bodyGeo: BufferGeometry): void {
    const root = new Group();
    root.scale.set(1, -REFL_SQUASH, 1);
    root.position.y = FLOOR_Y * (1 + REFL_SQUASH);
    const cube = new Group();
    root.add(cube);
    const body = new MeshBasicMaterial();
    dressReflection(body, this.pieces, this.reflFloor, REFL_ALPHA, REFL_FADE);
    const ink = new MeshBasicMaterial();
    dressReflection(ink, { ...this.pieces, ...this.ink }, this.reflFloor, REFL_ALPHA, REFL_FADE);
    const bodies = new Mesh(bodyGeo, body);
    const stickers = new Mesh(this.stickers.geometry, ink);
    bodies.frustumCulled = stickers.frustumCulled = false;
    cube.add(bodies, stickers);
    this.scene.add(root);
    this.disposables.push(body, ink);
    this.refl = { root, cube, stickers, body };
  }

  /** Dress the cube in `look`. Nothing is rebuilt but the sticker shape, and that only the first time. */
  setLook(look: CubeLook): void {
    const p = this.look;
    if (look.stickerStyle === p.stickerStyle && look.body === p.body && look.wear === p.wear && look.scheme === p.scheme && look.emblem === p.emblem && look.symbols === p.symbols && look.customColors.join() === p.customColors.join()) return;
    this.look = { stickerStyle: look.stickerStyle, body: look.body, wear: look.wear, scheme: look.scheme, customColors: [...look.customColors], emblem: look.emblem, symbols: look.symbols };
    this.applyLook();
  }

  private applyLook(): void {
    const { stickerStyle, body, wear } = this.look;
    const st = STICKER_SPECS[stickerStyle];
    const bd = BODY_SPECS[body];
    const ws = WEAR_SPECS[wear];
    this.palette = schemeColors(this.look, FACELET_COLORS);
    this.stickers.geometry = this.plateGeo(st.plate);
    if (this.refl) this.refl.stickers.geometry = this.stickers.geometry;
    if (bd.hex) this.bodyMat.color.setRGB(...hexToRgb(bd.hex), SRGBColorSpace);
    else this.bodyMat.color.set(CUBE_BODY);
    this.refl?.body.color.copy(this.bodyMat.color);
    this.stickerMat.specularIntensity = st.specular;
    this.paint.uPainted.value = st.paintedBody ? 1 : 0;
    if (st.paintedBody) this.bodyMat.color.setRGB(1, 1, 1);
    this.paint.uWear.value.forEach((w, i) => {
      const rough = bd.roughness + stickerJitter(i + 509) * ws.rough + 0.2 * ws.edge;
      w.set(1 + stickerJitter(i + 301) * ws.body, Math.min(1, Math.max(0.05, rough)), 0, 0);
    });
    ((this.core.material as MeshBasicMaterial).color as Color).set(bd.core).multiplyScalar(0.3);
    this.colorsDirty = true;
  }

  /** Size in CSS pixels; the drawing buffer is that times the device pixel ratio (capped by quality). */
  resize(w: number, h: number, dpr: number): void {
    w = Math.max(1, Math.round(w));
    h = Math.max(1, Math.round(h));
    this.lastDpr = dpr;
    this.width = w;
    this.height = h;
    this.applyRatio();
    this.placeCamera();
  }

  /** Move the fixed camera to the other side of the cube (degrees to the right of the front; negative is left). The studio goes with it. */
  setCameraYaw(deg: number): void {
    const next = (deg * Math.PI) / 180;
    if (next === this.camYaw) return;
    this.camYaw = next;
    this.applyTheme();
    if (this.width) this.placeCamera();
  }

  private applyRatio(): void {
    const cap = Math.min(MAX_RATIO, QUALITY[this.quality].px / Math.max(this.width, this.height));
    const ratio = Math.max(1, Math.min(this.lastDpr, cap));
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(this.width, this.height, false);
    const { width, height } = this.renderer.domElement;
    this.frame.setSize(width, height);
    this.film.setSize(width, height);
    this.useDetail(1);
    this.exposed = 0;
  }

  /** Draw into this share of the targets. */
  private useDetail(detail: number): void {
    this.detail = detail;
    const w = Math.max(1, Math.round(this.frame.width * detail));
    const h = Math.max(1, Math.round(this.frame.height * detail));
    this.frame.viewport.set(0, 0, w, h);
    this.film.viewport.set(0, 0, w, h);
    this.exposed = 0;
  }

  private placeCamera(): void {
    const aspect = this.width / this.height;
    this.camera.aspect = aspect;
    // fit the cube's real silhouette (over the lean and layer sweep it is shown with) and its contact shadow, not its bounding sphere
    const dist = fitDistance({ aspect, fovDeg: FOV, camYawDeg: (this.camYaw * 180) / Math.PI, camPitchDeg: (CAM_PITCH * 180) / Math.PI, lookY: LOOK_Y, floorY: FLOOR_Y, floorMargin: FLOOR_MARGIN, margin: 1.02, ...FIT[this.fitMode] });
    this.camera.position.set(Math.sin(this.camYaw) * Math.cos(CAM_PITCH), Math.sin(CAM_PITCH), Math.cos(this.camYaw) * Math.cos(CAM_PITCH)).multiplyScalar(dist);
    this.camera.lookAt(0, LOOK_Y, 0);
    this.camera.updateProjectionMatrix();
  }

  private setFacelets(facelets: string, fills?: readonly (string | undefined)[]): void {
    if (facelets === this.lastFacelets && fills === this.lastFills && !this.colorsDirty) return;
    this.lastFacelets = facelets;
    this.lastFills = fills;
    this.colorsDirty = false;
    const { stickerStyle: style, emblem, symbols, wear } = this.look;
    const st = STICKER_SPECS[style];
    const ws = WEAR_SPECS[wear];
    const c = new Color();
    CUBIE_LAYOUT.forEach((piece, ci) => {
      for (let a = 0; a < 3; a++) this.paint.uPaint.value[ci * 3 + a].set(0.02, 0.02, 0.025, 1);
      for (const s of piece.stickers) {
        const letter = facelets[s.index];
        const centre = s.index % 9 === 4;
        c.setRGB(...styleColor(toneColor(fillToHex(fills?.[s.index]) ?? this.palette[letter] ?? "#555555", s.index, 0.02 + ws.tone), style), SRGBColorSpace);
        const rough = st.roughness + stickerJitter(s.index + 77) * (0.03 + ws.rough) + 0.1 * ws.edge;
        this.ink.uSticker.value[s.index].set(c.r, c.g, c.b, Math.min(1, Math.max(0.05, rough)));
        let cell: number = CELL.blank;
        if (centre && this.lettersOn) cell = CELL.blank;
        else if (symbols && glyphIndex(letter) >= 0) cell = CELL.glyphs + glyphIndex(letter);
        else if (centre && emblem !== "none") cell = CELL[emblem];
        this.ink.uExtra.value[s.index].y = cell;
        this.paint.uPaint.value[ci * 3 + s.normal.findIndex((v) => v !== 0)].set(c.r, c.g, c.b, 1);
      }
    });
  }

  /** The six face letters on the centre stickers, built the first time they are asked for. Part of the cube group, so they tilt and wobble with it. */
  private setFaceLetters(on: boolean): void {
    if (!on && !this.letters) return;
    if (!this.letters) {
      const group = new Group();
      const basis = new Matrix4();
      // face: outward normal and the direction the letter's top points in the yellow-up grip the cube is shown in (so it reads upright there)
      const FACES: [string, [number, number, number], [number, number, number], "dark" | "light"][] = [
        ["F", [0, 0, 1], [0, -1, 0], "light"],
        ["B", [0, 0, -1], [0, -1, 0], "light"],
        ["R", [1, 0, 0], [0, -1, 0], "light"],
        ["L", [-1, 0, 0], [0, -1, 0], "dark"],
        ["U", [0, 1, 0], [0, 0, 1], "dark"],
        ["D", [0, -1, 0], [0, 0, -1], "dark"],
      ];
      const geo = new PlaneGeometry(0.62, 0.62);
      this.disposables.push(geo);
      for (const [letter, n, up, ink] of FACES) {
        const c = document.createElement("canvas");
        c.width = c.height = 128;
        const g = c.getContext("2d");
        if (!g) continue;
        g.font = "700 84px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillStyle = ink === "dark" ? "rgba(0,0,0,0.55)" : "rgba(255,255,255,0.85)";
        g.fillText(letter, 64, 68);
        const tex = new CanvasTexture(c);
        tex.colorSpace = SRGBColorSpace;
        const mat = new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
        const mesh = new Mesh(geo, mat);
        const nv = new Vector3(...n);
        const uv = new Vector3(...up);
        basis.makeBasis(new Vector3().crossVectors(uv, nv), uv, nv);
        mesh.quaternion.setFromRotationMatrix(basis);
        mesh.position.copy(nv).multiplyScalar(1 + HALF + 0.07);
        mesh.renderOrder = 2;
        group.add(mesh);
        this.disposables.push(tex, mat);
      }
      this.letters = group;
      this.cube.add(group);
    }
    this.letters.visible = on;
    // the emblem would sit under the letter: a plain white map (same shader) takes its place while letters are on
    if (on !== this.lettersOn) {
      this.lettersOn = on;
      this.colorsDirty = true;
    }
  }

  /**
   * Watches how often frames really arrive while the cube is moving, and says whether it is. Slow ones move it a step along the
   * tier's list. If a step made no difference the wait is not for the drawing (a phone saving power shows 30 frames a second
   * whatever is drawn), so it is taken back and the matter left alone.
   */
  private watchFrameRate(): boolean {
    const now = performance.now();
    const dt = now - this.lastFrameAt;
    this.lastFrameAt = now;
    if (dt > MOVING_MS || dt <= 0) return dt <= 0;
    this.frameEma = this.frameEma ? this.frameEma * 0.85 + dt * 0.15 : dt;
    this.slowFrames = this.frameEma > 21 ? this.slowFrames + 1 : 0;
    if (this.stepLocked || this.slowFrames < 10) return true;
    if (this.slowAt > 0 && this.frameEma > this.slowAt * 0.9) {
      this.step = Math.max(0, this.step - 1);
      this.stepLocked = true;
    } else if (this.step < QUALITY[this.quality].moving.length - 1) {
      this.step++;
      this.slowAt = this.frameEma;
    } else this.stepLocked = true;
    settledStep[this.quality] = this.step;
    this.slowFrames = 0;
    this.frameEma = 0;
    return true;
  }

  /** Stickers first, then the plastic behind them, then the core: what is hidden is never shaded. A see-through cube has to be drawn from the back instead. */
  private frontFirst(on: boolean): void {
    this.stickers.renderOrder = on ? -3 : 0;
    this.bodies.renderOrder = on ? -2 : 0;
    this.core.renderOrder = on ? -1 : 0;
  }

  /** Whole-cube alpha. Materials only go transparent below 1, so an opaque cube costs what it always did. */
  private applyOpacity(o: number): void {
    const v = Math.min(1, Math.max(0, o));
    if (v === this.opacity) return;
    const ghost = v < 1;
    this.opacity = v;
    for (const m of [this.bodyMat, this.stickerMat]) {
      if (m.transparent !== ghost) {
        m.transparent = ghost;
        m.needsUpdate = true;
      }
      m.opacity = v;
    }
    this.core.visible = !ghost;
    this.frontFirst(!ghost);
    if (this.contact) (this.contact.material as MeshBasicMaterial).opacity = v;
    if (this.refl) this.refl.root.visible = !ghost;
  }

  /** The curved arrow over the layer the next move turns; hidden for null or a rotation. Built the first time it is asked for. */
  private setNextMove(token: string | null | undefined): void {
    const key = token ?? "";
    if (key !== this.arrowKey) {
      this.arrowKey = key;
      const spec = arrowSpec(token);
      if (!spec) {
        if (this.arrow) this.arrow.group.visible = false;
      } else {
        if (!this.arrow) {
          const mat = new MeshBasicMaterial({ color: new Color(this.accentHex), side: DoubleSide, transparent: true, depthTest: false, depthWrite: false });
          const mesh = new Mesh(new BufferGeometry(), mat);
          mesh.renderOrder = 4;
          const group = new Group();
          group.add(mesh);
          this.cube.add(group);
          this.disposables.push(mat);
          this.arrow = { group, mesh, geos: new Map(), mat };
        }
        const a = this.arrow;
        const span = spec.double ? 250 : 120;
        const gk = (spec.slice ? 1000 : 0) + span;
        let geo = a.geos.get(gk);
        if (!geo) {
          const m = spec.slice ? arrowMesh(0.5, 0.14, span) : arrowMesh(1.02, 0.2, span);
          geo = new BufferGeometry();
          geo.setAttribute("position", new BufferAttribute(new Float32Array(m.positions), 3));
          geo.setIndex(m.indices);
          a.geos.set(gk, geo);
          this.disposables.push(geo);
        }
        a.mesh.geometry = geo;
        // mirrored in x for a counter-clockwise turn
        a.mesh.scale.set(spec.prime ? -1 : 1, 1, 1);
        const n = new Vector3(...spec.normal);
        a.group.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), n);
        a.group.position.copy(n).multiplyScalar(HALF + 1 + 0.1);
        a.group.visible = true;
        this.arrowNormal.copy(n);
      }
    }
    // an arrow on a face turned away from the camera shows through the cube, fainter
    if (this.arrow?.group.visible) {
      const facing = this.arrowNormal.clone().applyQuaternion(this.cube.quaternion).dot(this.camera.position) > 0;
      this.arrow.mat.opacity = (facing ? 0.95 : 0.4) * this.opacity;
    }
  }

  /** Facelets that glow in their own colour, scaled by strength, with a slight swell. */
  private setHighlight(h: CubeSceneState["highlight"]): void {
    for (const i of this.lit) this.ink.uExtra.value[i].x = 0;
    const k = Math.min(1, Math.max(0, h?.strength ?? 0));
    this.lit = h && k > 0.001 ? [...h.stickers].filter((i) => i >= 0 && i < 54) : [];
    for (const i of this.lit) this.ink.uExtra.value[i].x = k;
  }

  /** Put every piece where it is `progress` of the way through the turn (and give a layer that has just stopped its rattle). */
  private pose(turning: CubeSceneState["turning"], progress: number, jig: CubeJiggle | null): void {
    const { uRot, uPos, uAxis, uSlab } = this.pieces;
    const turns = cubieTurns(turning?.turn ?? null, progress);
    const tilt = jig && turning ? layerTilt(turning.turn, progress) : null;
    if (tilt) this.tiltQ.setFromAxisAngle(AXES[tilt.axis], tilt.angle);
    const rat = jig?.rattle && !turning ? jig.rattle : null;
    const rattling = rat ? cubieTurns(rat.turn, 1) : null;
    const q = this.scratchQ;
    const v = this.scratchV;
    uSlab.value.set(0, 0, 0);
    CUBIE_LAYOUT.forEach((c, i) => {
      const t = turns[i];
      const p = uPos.value[i].set(...c.pos);
      q.identity();
      if (t) {
        q.setFromAxisAngle(AXES[t.axis], t.angle);
        uAxis.value = t.axis;
        uSlab.value.setComponent(c.pos[t.axis] + 1, t.angle);
        if (tilt) q.premultiply(this.tiltQ);
        p.applyQuaternion(q);
      } else if (rat && rattling?.[i]) {
        // the loose pieces of the layer that has just stopped rattle a fraction of a degree
        v.set(...rattleOffset(rat.ageMs, i, rat.strength));
        const mag = v.length();
        if (mag > 1e-8) q.setFromAxisAngle(v.divideScalar(mag), mag);
      }
      uRot.value[i].set(q.x, q.y, q.z, q.w);
    });
  }

  /** The light the layers' side stickers throw onto the faces a turn uncovers. */
  private lightSides(): void {
    const { uAxis, uSlab, uSide, uEnds } = this.pieces;
    const axis = uAxis.value;
    const [u, w] = [(axis + 1) % 3, (axis + 2) % 3];
    const n = this.scratchV;
    const seen = new Vector3();
    const toward = (a: number, sign: number) => this.soft.getIrradianceAt(n.copy(AXES[a]).multiplyScalar(sign).applyQuaternion(this.cube.quaternion), seen).y;
    const sides = (toward(u, 1) + toward(u, -1) + toward(w, 1) + toward(w, -1)) / 4;
    uEnds.value.set(toward(axis, -1) / sides, toward(axis, 1) / sides);
    CUBIE_LAYOUT.forEach((c) => {
      for (const s of c.stickers) {
        if (s.normal[axis] !== 0) continue;
        const onU = s.normal[u] !== 0;
        const slab = c.pos[axis] + 1;
        const side = (onU ? 0 : 2) + ((onU ? s.normal[u] : s.normal[w]) > 0 ? 0 : 1);
        n.set(...s.normal).applyAxisAngle(AXES[axis], uSlab.value.getComponent(slab)).applyQuaternion(this.cube.quaternion);
        const out = uSide.value[slab * 12 + side * 3 + (onU ? c.pos[w] : c.pos[u]) + 1];
        this.soft.getIrradianceAt(n, out).divideScalar(Math.PI);
        const ink = this.ink.uSticker.value[s.index];
        out.set(out.x * ink.x, out.y * ink.y, out.z * ink.z);
      }
    });
  }

  /** Draw what is posed, a fraction of a pixel aside, and average it into the film. */
  private expose(): void {
    const { renderer, screen } = this;
    const n = this.exposed;
    const { z: width, w: height } = this.frame.viewport;
    // a well-spread sequence of offsets inside the pixel (R2)
    this.camera.setViewOffset(width, height, ((0.5 + n * 0.7548776662) % 1) - 0.5, ((0.5 + n * 0.5698402909) % 1) - 0.5, width, height);
    renderer.setRenderTarget(this.frame);
    renderer.render(this.scene, this.camera);
    screen.quad.material = screen.copy;
    screen.copy.uniforms.uFrame.value = this.frame.texture;
    screen.copy.uniforms.uPart.value = this.detail;
    screen.copy.blendAlpha = 1 / (n + 1);
    renderer.autoClear = n === 0;
    renderer.setRenderTarget(this.film);
    renderer.render(screen.scene, screen.camera);
    renderer.autoClear = true;
    this.exposed = n + 1;
  }

  private develop(): void {
    const { renderer, screen } = this;
    screen.quad.material = screen.develop;
    screen.develop.uniforms.uFrame.value = this.film.texture;
    screen.develop.uniforms.uPart.value = this.detail;
    renderer.setRenderTarget(null);
    renderer.render(screen.scene, screen.camera);
  }

  /** Whether a still picture has more to gain from `refine`. */
  get unfinished(): boolean {
    return this.still && this.exposed > 0 && this.exposed < REST_FRAMES;
  }

  /** Average one more frame into the picture now showing. Call it on the frames after a `render` for as long as `unfinished`. */
  refine(): void {
    if (this.disposed || !this.unfinished) return;
    // it has come to rest: start over at full sharpness
    if (this.detail < 1) this.useDetail(1);
    this.expose();
    this.develop();
  }

  /** Apply a state and draw one frame. */
  render(state: CubeSceneState): void {
    if (this.disposed || !this.width) return;
    const moving = this.watchFrameRate();
    const plan = QUALITY[this.quality].moving[this.step];
    const detail = moving ? plan.detail : 1;
    if (detail !== this.detail) this.useDetail(detail);
    if (state.look) this.setLook(state.look);
    this.setFaceLetters(!!state.faceLetters);
    this.setFacelets(state.facelets.length === 54 ? state.facelets : this.lastFacelets || state.facelets, state.stickerFills);
    this.applyOpacity(state.opacity ?? 1);
    this.setHighlight(state.highlight);
    const sweep = state.sweep;
    if (sweep) this.ink.uSweep.value.set(sweep.at, 1, sweep.gold ? 0.72 : 1, sweep.gold ? 0.2 : 1);
    else this.ink.uSweep.value.x = -1;
    const o = state.orientation;
    if (o) this.cube.quaternion.set(o.x, o.y, o.z, o.w).normalize();
    else this.cube.quaternion.identity();
    this.setNextMove(state.nextMove);
    // Secondary motion: the whole cube rocks a little after a turn lands (a rotation vector in the cube's own frame).
    const jig = state.jiggle ?? null;
    if (jig) {
      const v = this.scratchV.set(...jig.wobble);
      const mag = v.length();
      if (mag > 1e-7) this.cube.quaternion.multiply(this.scratchQ.setFromAxisAngle(v.divideScalar(mag), mag));
    }
    this.refl?.cube.quaternion.copy(this.cube.quaternion);

    const turning = state.turning;
    const pxPerUnit = this.frame.height / (2 * Math.tan((FOV * Math.PI) / 360) * this.camera.position.length());
    const moments = turning && state.motionBlur ? exposures(turning.turn, turning.progress, turning.turnMs, pxPerUnit, plan.moments) : [turning?.progress ?? 0];
    this.exposed = 0;
    for (const p of moments) {
      this.pose(turning, p, jig);
      if (turning) this.lightSides();
      this.expose();
    }
    this.still = moments.length === 1;
    this.develop();
  }

  /** The renderer's canvas lost its context; nothing to do here, three.js restores its own state on `webglcontextrestored`. */
  forceRestore(): void {
    this.lastFacelets = "";
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.env?.dispose();
    for (const d of this.disposables) {
      try {
        d.dispose();
      } catch {
        // already gone
      }
    }
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
