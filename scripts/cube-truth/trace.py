"""Path-traces the cases export.mjs wrote (Mitsuba 3: real light transport, no tricks) and measures how far the app's picture is from the result.
usage: python trace.py <dir> [samples] [case...]"""
import json, sys, numpy as np, mitsuba as mi
from PIL import Image
from skimage.color import rgb2lab, deltaE_ciede2000
from skimage.metrics import structural_similarity

mi.set_variant("scalar_rgb")
from mitsuba import ScalarTransform4f as T

folder, spp = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 256
EXPOSURE = 0.55


def neutral(c):
    """The same screen curve the app develops with (shaders.ts)."""
    c = c * EXPOSURE
    x = c.min(-1, keepdims=True)
    c = c - np.where(x < 0.08, x - 6.25 * x * x, 0.04)
    peak = np.maximum(c.max(-1, keepdims=True), 1e-9)
    top = 1 - 0.0576 / (peak + 0.24 - 0.76)
    hot = c * top / peak
    hot = hot + (top - hot) * (1 - 1 / (0.15 * (peak - top) + 1))
    c = np.clip(np.where(peak < 0.76, c, hot), 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def mesh(name, part):
    v = np.array(part["v"], np.float32).reshape(-1, 6)
    f = np.array(part["f"], np.int32).reshape(-1, 3)
    with open(name, "wb") as o:
        o.write((f"ply\nformat binary_little_endian 1.0\nelement vertex {len(v)}\n" + "".join(f"property float {k}\n" for k in ("x", "y", "z", "nx", "ny", "nz")) + f"element face {len(f)}\nproperty list uchar int vertex_indices\nend_header\n").encode())
        o.write(v.tobytes())
        rec = np.empty(len(f), dtype=[("n", "u1"), ("i", "<i4", 3)])
        rec["n"], rec["i"] = 3, f
        o.write(rec.tobytes())
    return name


def finish(rgb, rough, specular):
    return {"type": "principled", "base_color": {"type": "rgb", "value": [float(x) for x in rgb]}, "roughness": float(rough), "specular": 0.5 * float(specular)}


for case in sys.argv[3:] or ["rest", "tilted", "turning", "side"]:
    d = json.load(open(f"{folder}/{case}.json"))
    app = np.asarray(Image.open(f"{folder}/{case}-app.png").convert("RGBA"), np.float64) / 255
    h, w = app.shape[:2]
    sky = np.array(d["sky"], np.float32).reshape(256, 512, 4)[..., :3]
    # three.js: first row looks down, u = atan2(z, x). Mitsuba: first row looks up, u = atan2(x, -z).
    th = (np.arange(256) + 0.5) / 256 * np.pi
    ph = (np.arange(512) + 0.5) / 512 * 2 * np.pi
    x, z = np.sin(ph), -np.cos(ph)
    col = np.floor((np.arctan2(z, x) / (2 * np.pi) + 0.5) * 512).astype(int) % 512
    scene = {
        "type": "scene",
        "integrator": {"type": "path", "max_depth": 12, "hide_emitters": True},
        "sensor": {"type": "perspective", "fov": d["fov"], "fov_axis": "y", "to_world": T().look_at(origin=d["camera"], target=d["look"], up=[0, 1, 0]), "film": {"type": "hdrfilm", "width": w, "height": h, "pixel_format": "rgba", "rfilter": {"type": "box"}}, "sampler": {"type": "independent", "sample_count": spp}},
        "sky": {"type": "envmap", "bitmap": mi.Bitmap(np.ascontiguousarray(sky[::-1][:, col]))},
    }
    for k, part in d["stickers"].items():
        c = d["ink"][int(k)]
        scene[f"s{k}"] = {"type": "ply", "filename": mesh(f"{folder}/{case}-s{k}.ply", part), "bsdf": finish(c[:3], c[3], d["specular"])}
    for k, part in d["bodies"].items():
        scene[f"b{k}"] = {"type": "ply", "filename": mesh(f"{folder}/{case}-b{k}.ply", part), "bsdf": finish(d["bodyColor"], d["wear"][int(k)][1], 1)}
    scene = mi.load_dict(scene)
    # two independent halves: how far they are from each other is the tracer's own grain, the floor no comparison can go under
    half = [np.array(mi.render(scene, spp=spp // 2, seed=k), np.float64) for k in (1, 2)]
    bg = np.array([16, 20, 27]) / 255

    def screen(img):
        a = np.clip(img[..., 3:4], 0, 1)
        return neutral(np.maximum(img[..., :3], 0) / np.maximum(a, 1e-4)) * a + bg * (1 - a)

    truth = screen((half[0] + half[1]) / 2)
    grain = deltaE_ciede2000(rgb2lab(screen(half[0])), rgb2lab(screen(half[1]))) / 2
    ours = app[..., :3] * app[..., 3:4] + bg * (1 - app[..., 3:4])
    mask = app[..., 3] > 0.99
    de = deltaE_ciede2000(rgb2lab(ours), rgb2lab(truth))
    ssim = structural_similarity(ours, truth, channel_axis=2, data_range=1)
    m = de[mask]
    print(f"{case}: colour difference median {np.median(m):.2f}, mean {m.mean():.2f}, 95% under {np.percentile(m, 95):.2f}; within 2 (about the least people notice): {(m < 2).mean():.0%}; tracer grain median {np.median(grain[mask]):.2f}; structure {ssim:.4f}", flush=True)
    Image.fromarray((np.clip(truth, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f"{folder}/{case}-truth.png")
    Image.fromarray((np.clip(ours, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f"{folder}/{case}-ours.png")
    Image.fromarray((np.clip(de / 10, 0, 1) * 255).astype(np.uint8)).save(f"{folder}/{case}-diff.png")
