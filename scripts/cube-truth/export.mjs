// Draws the app's cube in a browser and writes, for each case, the picture and everything a path tracer needs to draw the same one:
// the posed meshes, their colours and finishes, the studio image and the camera. Needs a dev server with src/app/cubelab (see README.md).
import fs from "node:fs";
import { launch } from "../../e2e/lib.mjs";
const out = process.argv[2];
const size = Number(process.argv[3] ?? 440);
fs.mkdirSync(out, { recursive: true });
const { browser, page } = await launch({ viewport: { width: size, height: size } });
await page.goto(`${process.env.BASE_URL ?? "http://localhost:3000"}/cubelab`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => window.lab, null, { timeout: 60000 });
const cases = { rest: { yaw: 32 }, tilted: { yaw: -32, tilt: [0.5, 0.8, 0.33, 38] }, turning: { yaw: 32, move: "U", progress: 0.42 }, side: { yaw: 32, move: "R", progress: 0.55, tilt: [0.2, -1, 0, 20] } };
for (const [name, c] of Object.entries(cases)) {
  const data = await page.evaluate(
    async ({ c, size }) => {
      const [{ CubeScene }, { parseMove }, , { studioEquirect }, { studioLight }] = window.lab;
      const canvas = document.createElement("canvas");
      const s = new CubeScene(canvas, { quality: "high", cameraYaw: c.yaw, preserveDrawingBuffer: true, reflection: false });
      s.contact.visible = false;
      s.resize(size, size, 1);
      const solved = [..."URFDLB"].map((l) => l.repeat(9)).join("");
      let orientation = null;
      if (c.tilt) {
        const [x, y, z, d] = c.tilt, m = Math.hypot(x, y, z), h = (d * Math.PI) / 360, k = Math.sin(h) / m;
        orientation = { x: x * k, y: y * k, z: z * k, w: Math.cos(h) };
      }
      const look = { stickerStyle: "bright", body: "black", wear: "none", scheme: "standard", customColors: [], emblem: "none", symbols: false };
      s.render({ facelets: solved, turning: c.move ? { turn: parseMove(c.move), progress: c.progress } : null, orientation, look });
      while (s.unfinished) s.refine();
      const rot = (q, v) => { const [x, y, z] = v, tx = 2 * (q.y * z - q.z * y), ty = 2 * (q.z * x - q.x * z), tz = 2 * (q.x * y - q.y * x); return [x + q.w * tx + q.y * tz - q.z * ty, y + q.w * ty + q.z * tx - q.x * tz, z + q.w * tz + q.x * ty - q.y * tx]; };
      const { uRot, uPos } = s.pieces;
      const world = (mesh, key) => {
        const g = mesh.geometry, P = g.getAttribute("position"), N = g.getAttribute("normal"), A = g.getAttribute("aPiece"), K = g.getAttribute(key);
        const groups = {};
        const idx = g.index ? [...g.index.array] : [...Array(P.count).keys()];
        const map = {};
        for (const i of idx) {
          const k = K.getX(i), o = (groups[k] ??= { v: [], f: [] });
          if (map[i] === undefined) {
            const pc = A.getX(i), u = uPos.value[pc];
            const p = rot(uRot.value[pc], [P.getX(i), P.getY(i), P.getZ(i)]).map((x, j) => x + [u.x, u.y, u.z][j]);
            const n = rot(uRot.value[pc], [N.getX(i), N.getY(i), N.getZ(i)]);
            map[i] = o.v.length / 6;
            o.v.push(...rot(s.cube.quaternion, p), ...rot(s.cube.quaternion, n));
          }
          o.f.push(map[i]);
        }
        return groups;
      };
      const css = getComputedStyle(document.documentElement);
      const light = studioLight(css.getPropertyValue("--accent").trim(), css.getPropertyValue("--background").trim());
      s.camera.clearViewOffset();
      const bodies = world(s.cube.children[1], "aPiece");
      return {
        png: canvas.toDataURL("image/png"),
        stickers: world(s.stickers, "aSticker"),
        bodies,
        ink: s.ink.uSticker.value.map((v) => v.toArray()),
        bodyColor: s.bodyMat.color.toArray(),
        wear: s.paint.uWear.value.map((v) => v.toArray()),
        specular: s.stickerMat.specularIntensity,
        camera: s.camera.position.toArray(),
        look: [0, -0.3, 0],
        fov: s.camera.fov,
        // sampled the way Mitsuba lays an environment out
        sky: [...studioEquirect(512, 256, c.yaw, light)].map((v) => +v.toFixed(4)),
      };
    },
    { c, size },
  );
  fs.writeFileSync(`${out}/${name}-app.png`, Buffer.from(data.png.split(",")[1], "base64"));
  delete data.png;
  fs.writeFileSync(`${out}/${name}.json`, JSON.stringify(data));
}
await browser.close();
