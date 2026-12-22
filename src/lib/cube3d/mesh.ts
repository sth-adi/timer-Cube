import { BufferAttribute, BufferGeometry, Quaternion, Vector3 } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { CUBIE_LAYOUT } from "./layout";
import { PLATE_SPECS, buildPillow } from "./sticker";
import type { PlateKind } from "./lookStyle";

/**
 * The whole cube as two meshes, all 26 bodies in one and all 54 stickers in the other, so a frame is a couple of draw calls
 * however many pieces are moving. Every vertex is kept in its own piece's space with that piece's number; the shaders
 * (shaders.ts) put the pieces where they belong.
 */

export const BODY = 0.982;
export const HALF = BODY / 2;
/** Radius of a piece's rounded edges. */
export const EDGE = 0.11;

export function bodiesGeometry(segments: number): BufferGeometry {
  const one = new RoundedBoxGeometry(BODY, BODY, BODY, segments, EDGE);
  const p = one.getAttribute("position").array;
  const n = one.getAttribute("normal").array;
  const count = p.length / 3;
  const pos = new Float32Array(p.length * CUBIE_LAYOUT.length);
  const nor = new Float32Array(p.length * CUBIE_LAYOUT.length);
  const piece = new Float32Array(count * CUBIE_LAYOUT.length);
  CUBIE_LAYOUT.forEach((_, i) => {
    pos.set(p, i * p.length);
    nor.set(n, i * p.length);
    piece.fill(i, i * count, (i + 1) * count);
  });
  one.dispose();
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(pos, 3));
  g.setAttribute("normal", new BufferAttribute(nor, 3));
  g.setAttribute("aPiece", new BufferAttribute(piece, 1));
  return g;
}

/** Where a sticker sits on its piece. */
export function stickerPose(normal: readonly [number, number, number]): { q: Quaternion; centre: Vector3 } {
  const n = new Vector3(...normal);
  return { q: new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), n), centre: n.clone().multiplyScalar(HALF - 0.004) };
}

export function stickersGeometry(kind: PlateKind, fine: boolean): BufferGeometry {
  const m = buildPillow(PLATE_SPECS[kind][fine ? "fine" : "coarse"]);
  const one = new BufferGeometry();
  one.setAttribute("position", new BufferAttribute(m.positions, 3));
  one.setIndex(new BufferAttribute(m.indices, 1));
  one.computeVertexNormals();
  const src = one.getAttribute("position");
  const srcN = one.getAttribute("normal");
  const count = src.count;
  const pos = new Float32Array(count * 54 * 3);
  const nor = new Float32Array(count * 54 * 3);
  const centre = new Float32Array(count * 54 * 3);
  const uv = new Float32Array(count * 54 * 2);
  const piece = new Float32Array(count * 54);
  const sticker = new Float32Array(count * 54);
  const index = new Uint32Array(m.indices.length * 54);
  const v = new Vector3();
  let k = 0;
  CUBIE_LAYOUT.forEach((c, ci) => {
    for (const s of c.stickers) {
      const pose = stickerPose(s.normal);
      const base = k * count;
      for (let i = 0; i < count; i++) {
        v.fromBufferAttribute(src, i).applyQuaternion(pose.q).add(pose.centre).toArray(pos, (base + i) * 3);
        v.fromBufferAttribute(srcN, i).applyQuaternion(pose.q).toArray(nor, (base + i) * 3);
        pose.centre.toArray(centre, (base + i) * 3);
      }
      uv.set(m.uvs, base * 2);
      piece.fill(ci, base, base + count);
      sticker.fill(s.index, base, base + count);
      for (let i = 0; i < m.indices.length; i++) index[k * m.indices.length + i] = m.indices[i] + base;
      k++;
    }
  });
  one.dispose();
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(pos, 3));
  g.setAttribute("normal", new BufferAttribute(nor, 3));
  g.setAttribute("aCentre", new BufferAttribute(centre, 3));
  g.setAttribute("uv", new BufferAttribute(uv, 2));
  g.setAttribute("aPiece", new BufferAttribute(piece, 1));
  g.setAttribute("aSticker", new BufferAttribute(sticker, 1));
  g.setIndex(new BufferAttribute(index, 1));
  return g;
}
