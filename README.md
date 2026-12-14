# byAchyuta — Spider-Verse Portfolio

A Vite + vanilla JavaScript portfolio using Three.js for the interactive hero, GSAP ScrollTrigger for motion-safe section reveals, and CSS for the Spider-Verse-inspired visual system.

## Requirements

- Node.js 20.19+ or 22.12+
- npm

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. Create a production build with:

```bash
npm run build
npm run preview
```

## Add the 3D character

Place your optimized, licensed model at:

```text
public/models/spiderman.glb
```

The viewer automatically centers and scales the model. It uses embedded animation clips only. Spider Protocol buttons are enabled only when the GLB contains a clip whose name matches the action (idle/stand/breath, swing/web, flip, dance, punch/attack, or wave/greet). If no matching clips exist, the relevant buttons remain disabled; no animation is fabricated.

If the file is missing, cannot be decoded, or WebGL is unavailable, the page shows its CSS fallback artwork.

### Model licensing and optimization

Use only a model you created, purchased with suitable web-distribution rights, or downloaded under a license that explicitly permits this use. Check attribution, redistribution, and commercial-use requirements before publishing. Spider-Man is a copyrighted character; this portfolio must not ship ripped game/movie assets or unlicensed character files.

For a model you are licensed to use, optimize a copy before adding it:

```bash
npx @gltf-transform/cli optimize input.glb output.glb --compress meshopt --texture-compress webp
```

The viewer configures Three.js MeshoptDecoder. Keep the final GLB ideally below 5 MB for mobile performance.

## Edit portfolio content

- `index.html`: name, headline, section copy, project links, contact details, social links, and metadata.
- `src/style.css`: colors, typography, spacing, responsive breakpoints, and visual effects. Main palette: red `#E23636`, blue `#1E3A8A`, near-black `#0B0B10`.
- `src/main.js`: navigation, scroll effects, Three.js viewer, Spider Protocol clip matching, and YouTube music controls.
- `public/models/spiderman.glb`: optional licensed character model.
- `projects/`: existing WorkNexus, FinSaathi, and AgriSathi case-study pages. Keep these paths intact when editing the homepage.

## Accessibility and performance

- Semantic sections and navigation, keyboard-operable controls, visible browser focus styles, and an accessible canvas label.
- Reduced-motion preference disables scroll reveals and auto-rotation.
- Renderer pixel ratio is capped at 2; the render loop pauses when the hero is off-screen or the document is hidden.
- The hero is responsive and the canvas allows vertical page scrolling on touch devices.
- Music playback begins only after a visitor presses Play; the YouTube player is hidden and has no thumbnail UI.

## Deploy

### Vercel

Import the GitHub repository, select the intended branch, and use the defaults:

- Framework: Vite (or Other with Vite auto-detection)
- Build command: `npm run build`
- Output directory: `dist`
- Install command: `npm install`

Deploy the upgrade branch as a Preview first. Promote it to Production only after checking the desktop and mobile experience and confirming all assets are licensed.

### Netlify

- Build command: `npm run build`
- Publish directory: `dist`

### GitHub Pages

Build with `npm run build` and publish the `dist` directory. If deploying under a repository subpath, set Vite's `base` option to the repository path in `vite.config.js` and ensure project-page links use paths compatible with that base.

## Current asset note

This repository intentionally does not include a Spider-Man GLB by default. Until a licensed model is added at the path above, the CSS fallback is expected and the six action controls remain disabled.
