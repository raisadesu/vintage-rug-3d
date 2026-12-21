# What to use for rendering (after this prototype)

The prototype uses box furniture and flat-lit Three.js. Rugs already use the shop's real photos at exact size. Here is how to make it look like a real home without breaking the true-scale rule.

## Recommendation: Blender + baked lighting + Three.js (React Three Fiber)

1. **Model the room in Blender at real scale** (1 unit = 1 m, the same as now). Use real or CC0 furniture: [Poly Haven](https://polyhaven.com/models) has free, correctly sized sofas, tables and plants, plus wood floor and plaster textures.
2. **Bake the lighting** (Cycles: global illumination, soft shadows, window light) into lightmaps. Baked light looks close to a photo and costs almost nothing to display, even on phones. Real-time lighting can't match it.
3. **Export GLB** with Draco mesh compression and KTX2/Basis textures (`gltf-transform optimize`). A furnished room fits in about 5-15 MB.
4. **Render in Three.js, or React Three Fiber if the shop site moves to React.** Keep the current camera path, cards, swap and scale check. Only `room.js` is replaced by the GLB.
5. **Rugs stay flat meshes made in code.** A rug is flat, so a high-res top-down photo on an exact-size plane beats any 3D scan. To finish it:
   - a normal map from the photo for pile texture (Materialize, or Substance Sampler),
   - a fringe strip on the short ends,
   - a slight soft-body drape where a rug meets furniture (optional).
   Rugs must stay unbaked so they can be swapped. Give them a baked shadow decal from the furniture instead.

## Alternatives

| Option | Good for | Watch out |
|---|---|---|
| **Spline** (spline.design) | Fastest no-code route, designer friendly, scroll events built in | Less control over exact scale and data-driven swaps, larger runtime |
| **Gaussian splat of a real styled room** (Polycam, Luma, Postshot, shown with Spark or drei Splat) | Most photoreal background: an actual room captured on a phone | Scale must be calibrated with a known object, and rugs must be composited on a floor plane. Heavy on older phones |
| **3D-scanned rugs** | Hero pieces where the pile and fringe matter up close | Expensive, and a flat photo + normal map is visually close |
| **Unreal / pixel streaming** | Film-quality interactive | Server cost per visitor. Overkill for a shop |

## Photo shoot note for the shop

13 small rugs (2x3, 2x4, 1x4) have no flat cutout photo, only a top-down shot on a wood floor, so the prototype crops their centre (see `products-review.md`). A `_nb` cutout for those listings, like the larger rugs have, would give perfect textures.
