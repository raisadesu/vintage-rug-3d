# Vintage rugs at true scale (prototype)

Live preview (private Claude artifact): https://claude.ai/artifact/VSvd1qSTqJzwjRgsQL5j7j

Keep this repository private: it contains The Vintage Rug Shop's product photos, names and prices.

A scroll-driven 3D walk from the front door through a hallway and living room. Real rugs from thevintagerugshop.com lie on the floor at their exact listed size.

## Run it

```bash
python3 -m http.server 5173
```

Then open http://localhost:5173. Any static server works. There is no build step. The page loads three.js, GSAP and Lenis from cdn.jsdelivr.net, so it needs an internet connection.

## Refresh the product data

```bash
npm install
node scripts/fetch-products.mjs
```

This rewrites `data/products.json`, `textures/` and `products-review.md` from the live store.

## How the scale stays correct

- `js/room.js` builds everything in metres: a 7 x 5.5 m living room, a 2.2 m sofa and a 0.9 m door.
- `js/rugs.js` sizes each rug from the listing's **Dimensions** line, converted to metres. The title size ("8 x 11") is rounded and is never used.
- One perspective camera, one scale: proportions hold at every zoom.
- `window.__scaleReport()` in the browser console checks every rug's mesh against the listing (within 1 mm). It also measures the rug on screen in the plan view against a 1 m reference (within 1%).

## Files

- `js/main.js`: renderer, Lenis + GSAP ScrollTrigger, product card, dimension labels
- `js/path.js`: camera stops (positions in metres)
- `js/room.js`: house, placeholder furniture, rug zones and their maximum sizes
- `js/rugs.js`: rug meshes, fit check, swap options
- `RENDERING.md`: what to use for production rendering
