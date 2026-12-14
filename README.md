# byAchyuta — Spider-Verse Portfolio

A Vite + vanilla JavaScript portfolio using Three.js for an original procedural 3D hero character and six scripted Spider Protocol actions. GSAP ScrollTrigger powers motion-safe section reveals.

## Requirements

- Node.js 20.19+ or 22.12+
- npm

## Run locally

```bash
npm install
npm run dev
```

Create and inspect a production build:

```bash
npm run build
npm run preview
```

## 3D character and Spider Protocol

The hero character is assembled from original Three.js geometry and materials at runtime. It does not require a downloaded `.glb`, rig, or animation clip files.

The six controls are procedural JavaScript routines:

- Idle — breathing-like bob and subtle turn.
- Web Swing — body lean, arm reach, and alternating leg motion.
- Backflip — looping aerial rotation and tuck pose (stylized rather than a physically simulated stunt).
- Dance — rhythmic torso, arm, and leg movement.
- Uppercut — repeated striking pose.
- Wave — raised arm and hand motion.

These are original scripted approximations, not motion-capture clips. The character is a Spider-Verse-inspired fan-style design made from primitive geometry; it is not an official Spider-Man model or a replica of a film/game asset.

If WebGL is unavailable, the page falls back to its CSS artwork and disables the 3D controls.

## Edit portfolio content

- `index.html`: name, headline, section copy, project links, contact details, social links, and metadata.
- `src/style.css`: colors, typography, spacing, responsive breakpoints, and visual effects. Main palette: red `#E23636`, blue `#1E3A8A`, near-black `#0B0B10`.
- `src/main.js`: navigation, scroll effects, procedural Three.js character, scripted Spider Protocol routines, and YouTube music controls.
- `projects/`: existing WorkNexus, FinSaathi, and AgriSathi case-study pages. Keep these paths intact when editing the homepage.

## Accessibility and performance

- Semantic sections and navigation, keyboard-operable controls, visible focus styles, and an accessible canvas label.
- Reduced-motion preference disables scroll reveals and auto-rotation.
- Renderer pixel ratio is capped at 2; rendering pauses when the hero is off-screen or the document is hidden.
- The canvas allows vertical page scrolling on touch devices.
- Music playback starts only after a visitor presses Play; the YouTube player is hidden and has no thumbnail UI.

## Deploy

### Vercel

Import the GitHub repository and select the intended branch. Vite defaults:

- Build command: `npm run build`
- Output directory: `dist`
- Install command: `npm install`

Deploy the upgrade branch as a Preview first. Promote it to Production only after testing desktop and mobile.

### Netlify

- Build command: `npm run build`
- Publish directory: `dist`

### GitHub Pages

Build with `npm run build` and publish the `dist` directory. If deploying under a repository subpath, set Vite's `base` option to the repository path in `vite.config.js` and ensure project-page links use paths compatible with that base.
