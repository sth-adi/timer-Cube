# How close is the cube to real light?

These two scripts compare the app's 3D cube with a path tracer (Mitsuba 3) drawing the same pieces, colours, finishes, studio and
camera. The tracer follows light the slow, honest way, so it is the reference; the difference is measured in ΔE2000 (about 2 is the
least people notice side by side). It is run twice with different random seeds, and how far those two are from each other is its own grain.

What it does not say: that no other cube or studio could look nicer, or anything about speed on a phone.

1. The export needs a page that hands over the app's modules. Make `src/app/cubelab/page.tsx` for the run and delete it afterwards:

   ```tsx
   "use client";
   import { useEffect } from "react";
   export default function P() {
     useEffect(() => {
       void Promise.all([import("@/lib/cube3d/scene"), import("@/lib/cube-engine/stickerTurns"), import("@/lib/cube3d/mesh"), import("@/lib/cube3d/studio"), import("@/lib/cube3d/lookStyle")]).then((m) => Object.assign(window, { lab: m }));
     }, []);
     return null;
   }
   ```

2. With the dev server running: `node scripts/cube-truth/export.mjs <dir> 440`
3. `pip install mitsuba scikit-image pillow`, then `python scripts/cube-truth/trace.py <dir> 1024 [case...]`. It writes `<case>-ours.png`,
   `<case>-truth.png` and `<case>-diff.png` (white is a ΔE of 10 or more).
