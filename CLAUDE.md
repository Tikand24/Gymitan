## Development

- **Package manager**: `pnpm` ALWAYS (never `npm`/`npx`/`yarn`, not even for temporary tooling outside the repo — use `pnpm dlx` instead). Workspace config in `pnpm-workspace.yaml` only allows `esbuild` and `sharp` builds; if a CLI needs build-script approval, ask the user to run it manually.
- **Node**: `>=22.12.0` (enforced in `package.json` engines).
- **Dev server**: run `astro dev --background` so the session stays free. Manage it with `astro dev stop`, `astro dev status`, `astro dev logs`.
- `pnpm dev` is the same as `astro dev` (foreground) and binds to the default Astro port `localhost:4321`.
- **No tests, lint, or format scripts** are configured. Verification is `astro build` (type-checks during build) or `pnpm astro check`.
- **Browser / visual verification**: when runtime or visual checks in a browser are needed during development, use `playwright-cli`.
- The README is leftover Astro starter template content; trust `package.json` scripts and this file instead.

## Project

- **Astro 7** static site, no SSR adapter, no content collections.
- **Tailwind CSS v4** is loaded via the Vite plugin `@tailwindcss/vite` (`astro.config.mjs`), not PostCSS. Theme tokens live in `src/styles/global.css` using `@theme` and `@import "tailwindcss"`. No old `@tailwind` directives.
- **Entry point**: `src/pages/index.astro` → `Layout` → `src/lib/app.ts` (client-side mount). The app is a reactive store (`src/lib/store.ts`) plus a Three.js anatomy scene (`src/lib/three/scene.ts`).
- **Data source**: `src/data/muscles.ts` is the single source of truth for muscle metadata (16 regions), exercises, equipment lists, training tips, and category colors. The editorial source content lives as markdown in `src/data/content/` (grouped by `tren_superior/`, `tren_inferior/`, `core_zona_media/`); keep `muscles.ts` in sync with it.
- `src/components/Welcome.astro` is unused starter-kit cruft; the real UI is in the other components.
- `tsconfig.json` extends `astro/tsconfigs/strict`.

## Design System

- `DESIGN.md` defines "Kinetic Obsidian": dark minimalism, glassmorphism, neon accents.
- **Mobile-only**: fixed `100dvh`, no page scroll (internal panel scroll only), full-screen 3D canvas, floating glass UI, bottom-sheet panels.
- **Colors**: primary electric lime `#abd600`, secondary cyan `#00fbfb`, tertiary pulse red `#c90e1e`. Muscle category colors are in `DESIGN.md` and mirrored in `src/styles/global.css`.
- **Typography**: Inter for headlines/body, Space Mono for labels and metrics.
- **Shape**: 4px soft radius for buttons, 0px radius for chips/badges. Use `backdrop-filter: blur()` and 1px borders; no drop shadows.

## 3D / WebGL

- Three.js powers the anatomy canvas (`src/lib/three/scene.ts`, async — it loads the model). The realistic body is `public/models/human_body.glb` (Draco-compressed + simplified with `pnpm dlx @gltf-transform/cli optimize`; originals live in `src/assets/models_human/`). Draco decoder is served locally from `public/draco/`.
- The GLB is a single unsegmented mesh: muscle selection/highlight uses invisible anatomical hitboxes (`src/lib/three/hitboxes.ts`) that double as additive glow overlays. Add `?debugHitboxes` to the URL to visualize them. Other modules: `model-loader.ts` (GLTF+DRACO), `camera-animator.ts` (lerp framing), `interactions.ts` (touch-tap detection).
- Mobile perf budget: `pixelRatio ≤ 2`, no shadow maps, 3 direct lights, ~250k tris in 1 draw call, raycast only against hitboxes.
- The canvas has a built-in fallback: if `createAnatomyScene` rejects (no WebGL / load error), the app renders a clickable muscle list instead.
- The 3D scene is mounted on the client only; keep heavy logic out of the Astro component script frontmatter.

## Styling Rules

- Use Tailwind theme tokens (`bg-surface`, `text-on-surface`, `font-mono`, etc.) defined in `global.css`.
- Use the provided component classes: `.glass-panel`, `.chip`, `.btn-primary`, `.btn-secondary`, `.anatomy-label`.
- Avoid arbitrary Tailwind values that contradict the design system.
