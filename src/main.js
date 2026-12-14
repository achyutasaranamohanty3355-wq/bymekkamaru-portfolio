let THREE, OrbitControls;
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger.js';
import './style.css';

gsap.registerPlugin(ScrollTrigger);
const $ = (s) => document.querySelector(s);
$('#year').textContent = new Date().getFullYear();

// Mobile navigation
const menu = $('#menuToggle'), nav = $('#navLinks');
menu.addEventListener('click', () => {
  const open = menu.getAttribute('aria-expanded') !== 'true';
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  nav.classList.toggle('is-open', open);
});
nav.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
  nav.classList.remove('is-open'); menu.setAttribute('aria-expanded','false');
}));

// Scroll progress and motion-safe reveals
const progress = $('.scroll-progress');
window.addEventListener('scroll', () => {
  const max = document.documentElement.scrollHeight - innerHeight;
  progress.style.width = (max > 0 ? scrollY / max * 100 : 0) + '%';
}, { passive: true });
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reduceMotion) {
  gsap.utils.toArray('.content-section, .contact-section').forEach(section => {
    gsap.from(section.querySelectorAll('.section-heading, .about-grid, .skill-card, .project-card'), {
      y: 28, opacity: 0, duration: .75, stagger: .12, ease: 'power2.out',
      scrollTrigger: { trigger: section, start: 'top 82%', once: true }
    });
  });
}

// Glitch headings: CSS-only, no content mutation.
document.querySelectorAll('.glitch').forEach(el => el.dataset.text = el.textContent.trim());

// Procedural Three.js character and original scripted Spider Protocol animations.
// This character is built from original geometry; it does not require an external GLB or clip files.
const canvas = $('#spiderCanvas'), fallback = $('#modelFallback'), loaderUI = $('#modelLoader');
let renderer, scene, camera, controls, avatar, raf, visible = true, sceneTime = 0;
let activeMove = 'idle', moveStarted = 0, userInteracting = false, resumeTimer;
// Reuse the reduced-motion preference declared above.

const protocolButtons = [...document.querySelectorAll('.protocol-action')];

function status(message) {
  $('#clipStatus').textContent = message;
  $('#protocolNote').textContent = message;
}
function mat(color, metalness = .05, roughness = .62) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness });
}
function sphere(parent, material, pos, scale) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), material);
  mesh.position.set(...pos); mesh.scale.set(...scale); mesh.castShadow = true; mesh.receiveShadow = true;
  parent.add(mesh); return mesh;
}
function segment(parent, length, radius, material) {
  const pivot = new THREE.Group(); parent.add(pivot);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius * .78, radius, length, 12), material);
  mesh.position.y = -length / 2; mesh.castShadow = true; pivot.add(mesh);
  sphere(pivot, material, [0, -length, 0], [radius * .86, radius * .86, radius * .86]);
  return pivot;
}
function limb(parent, upperLength, lowerLength, material, radius) {
  const upper = segment(parent, upperLength, radius, material);
  const elbow = new THREE.Group(); elbow.position.y = -upperLength; upper.add(elbow);
  const lower = segment(elbow, lowerLength, radius * .78, material);
  return { upper, elbow, lower };
}
function createProceduralHero() {
  const root = new THREE.Group();
  const red = mat(0xe23636, .18, .48), blue = mat(0x173b91, .22, .48);
  const dark = mat(0x080d20, .12, .58), white = mat(0xf3f7ff, .08, .28);
  // Torso and waist
  sphere(root, blue, [0, 1.35, 0], [.43, .62, .27]);
  sphere(root, red, [0, 1.55, .205], [.25, .36, .09]);
  sphere(root, dark, [0, .83, 0], [.32, .27, .23]);
  // Mask and expressive white lenses
  sphere(root, red, [0, 2.17, 0], [.34, .39, .3]);
  const eyeL = sphere(root, white, [-.145, 2.22, .258], [.115, .17, .045]); eyeL.rotation.z = -.22;
  const eyeR = sphere(root, white, [.145, 2.22, .258], [.115, .17, .045]); eyeR.rotation.z = .22;
  // Simple web-line detailing on chest
  const webMat = mat(0x9eb6ee, .25, .45);
  for (let i = -2; i <= 2; i++) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(.012, .52, .012), webMat);
    line.position.set(i * .075, 1.55, .292); line.rotation.z = i * .12; root.add(line);
  }
  const shoulderL = new THREE.Group(); shoulderL.position.set(-.4, 1.78, 0); root.add(shoulderL);
  const shoulderR = new THREE.Group(); shoulderR.position.set(.4, 1.78, 0); root.add(shoulderR);
  const hipL = new THREE.Group(); hipL.position.set(-.19, .76, 0); root.add(hipL);
  const hipR = new THREE.Group(); hipR.position.set(.19, .76, 0); root.add(hipR);
  const arms = {
    left: limb(shoulderL, .43, .42, blue, .115),
    right: limb(shoulderR, .43, .42, blue, .115)
  };
  const legs = {
    left: limb(hipL, .52, .48, red, .145),
    right: limb(hipR, .52, .48, red, .145)
  };
  // Hands and boots finish the silhouette
  sphere(arms.left.elbow, red, [0, -.43, 0], [.12, .13, .12]);
  sphere(arms.right.elbow, red, [0, -.43, 0], [.12, .13, .12]);
  sphere(legs.left.lower, blue, [0, -.49, .07], [.16, .12, .23]);
  sphere(legs.right.lower, blue, [0, -.49, .07], [.16, .12, .23]);
  root.userData = { arms, legs, shoulderL, shoulderR, hipL, hipR };
  root.position.y = -.1;
  return root;
}
function resetPose() {
  const { arms, legs } = avatar.userData;
  [arms.left, arms.right, legs.left, legs.right].forEach(part => {
    part.upper.rotation.set(0, 0, 0); part.elbow.rotation.set(0, 0, 0); part.lower.rotation.set(0, 0, 0);
  });
  avatar.rotation.set(0, 0, 0); avatar.position.y = -.1;
}
function playMove(key) {
  if (!avatar) return;
  activeMove = key; moveStarted = sceneTime;
  protocolButtons.forEach(b => b.classList.toggle('active', b.dataset.action === key));
  status('ACTIVE ROUTINE: ' + key.replace('uppercut', 'uppercut').toUpperCase() + ' · PROCEDURAL');
}
function animateAvatar(time) {
  if (!avatar) return;
  const t = time - moveStarted, s = Math.sin, c = Math.cos;
  const { arms, legs } = avatar.userData;
  resetPose();
  if (activeMove === 'idle') {
    avatar.position.y = -.1 + s(time * 1.7) * .035;
    avatar.rotation.y = s(time * .45) * .09;
    arms.left.upper.rotation.z = .12; arms.right.upper.rotation.z = -.12;
  } else if (activeMove === 'swing') {
    avatar.rotation.x = -.22 + s(t * 3) * .12; avatar.rotation.z = s(t * 3) * .16;
    avatar.position.y = -.1 + Math.abs(s(t * 3)) * .22;
    arms.left.upper.rotation.z = 1.85 + s(t * 3) * .12;
    arms.right.upper.rotation.z = -1.85 - s(t * 3) * .12;
    arms.left.upper.rotation.x = -1.1; arms.right.upper.rotation.x = -1.1;
    arms.left.elbow.rotation.z = -.4; arms.right.elbow.rotation.z = .4;
    legs.left.upper.rotation.z = .65 + s(t * 3) * .2;
    legs.right.upper.rotation.z = -.65 - s(t * 3) * .2;
    legs.left.lower.rotation.z = -.65; legs.right.lower.rotation.z = .65;
  } else if (activeMove === 'flip') {
    const phase = (t % 1.7) / 1.7;
    avatar.rotation.x = phase < .72 ? Math.sin(phase / .72 * Math.PI * 2) * .9 : 0;
    avatar.position.y = -.1 + Math.sin(phase * Math.PI) * .72;
    arms.left.upper.rotation.z = 1.4; arms.right.upper.rotation.z = -1.4;
    legs.left.upper.rotation.z = .8; legs.right.upper.rotation.z = -.8;
    legs.left.lower.rotation.z = -.7; legs.right.lower.rotation.z = .7;
  } else if (activeMove === 'dance') {
    avatar.rotation.z = s(t * 5) * .2; avatar.rotation.y = s(t * 2.5) * .35;
    avatar.position.y = -.1 + Math.abs(s(t * 5)) * .18;
    arms.left.upper.rotation.z = 1.15 + s(t * 5) * .55;
    arms.right.upper.rotation.z = -1.15 - s(t * 5) * .55;
    arms.left.elbow.rotation.z = s(t * 5) * .6; arms.right.elbow.rotation.z = -s(t * 5) * .6;
    legs.left.upper.rotation.z = s(t * 5) * .35;
    legs.right.upper.rotation.z = -s(t * 5) * .35;
  } else if (activeMove === 'uppercut') {
    const strike = Math.max(0, Math.sin(t * 3.2));
    avatar.rotation.z = -.12 + strike * .2;
    arms.right.upper.rotation.z = -1.8 - strike * .65;
    arms.right.upper.rotation.x = -.35; arms.right.elbow.rotation.z = .3;
    arms.left.upper.rotation.z = .55; arms.left.elbow.rotation.z = -.5;
    legs.left.upper.rotation.z = .12; legs.right.upper.rotation.z = -.18;
  } else if (activeMove === 'wave') {
    arms.right.upper.rotation.z = -2.45 + s(t * 6) * .22;
    arms.right.upper.rotation.x = -.25;
    arms.right.elbow.rotation.z = -.5 + s(t * 6) * .18;
    arms.left.upper.rotation.z = .15;
    avatar.rotation.y = s(t * 1.4) * .12;
  }
}
function setFallback(message) {
  fallback.hidden = false; loaderUI.classList.add('hidden');
  $('#loaderText').textContent = message;
  status('PROCEDURAL CHARACTER UNAVAILABLE — FALLBACK MODE');
  protocolButtons.forEach(b => b.disabled = true);
}
function resize() {
  if (!renderer || !camera) return;
  const box = canvas.parentElement.getBoundingClientRect();
  const w = Math.max(1, box.width), h = Math.max(1, box.height);
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
async function initScene() {
  try {
    // Load the 3D engine separately so the portfolio's initial UI bundle stays lighter.
    const [threeModule, orbitModule] = await Promise.all([
      import('three'),
      import('three/addons/controls/OrbitControls.js')
    ]);
    THREE = threeModule;
    OrbitControls = orbitModule.OrbitControls;
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(34, 1, .1, 100);
    camera.position.set(0, 1.15, 5.4);
    scene.add(new THREE.HemisphereLight(0xb7d5ff, 0x090914, 2.0));
    const key = new THREE.DirectionalLight(0xffffff, 3.0); key.position.set(3, 5, 4); scene.add(key);
    const rim = new THREE.DirectionalLight(0xe23636, 2.4); rim.position.set(-4, 2, -3); scene.add(rim);
    controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true; controls.dampingFactor = .06;
    controls.enableZoom = false; controls.enablePan = false;
    controls.minPolarAngle = Math.PI * .25; controls.maxPolarAngle = Math.PI * .72;
    controls.autoRotate = !reduceMotion; controls.autoRotateSpeed = .8;
    controls.target.set(0, 1.05, 0); canvas.style.touchAction = 'pan-y';
    controls.addEventListener('start', () => { userInteracting = true; controls.autoRotate = false; clearTimeout(resumeTimer); });
    controls.addEventListener('end', () => {
      userInteracting = false;
      if (!reduceMotion) resumeTimer = setTimeout(() => { if (controls) controls.autoRotate = true; }, 2200);
    });
    avatar = createProceduralHero(); scene.add(avatar);
    fallback.hidden = true; loaderUI.classList.add('hidden');
    protocolButtons.forEach(b => b.disabled = false);
    playMove('idle');
    status('6 SCRIPTED ACTIONS READY · NO CLIP FILES REQUIRED');
    resize();
    const clock = new THREE.Clock();
    const render = () => {
      raf = requestAnimationFrame(render);
      const delta = Math.min(clock.getDelta(), .05);
      sceneTime = clock.elapsedTime;
      if (visible && document.visibilityState === 'visible') {
        if (!userInteracting) animateAvatar(clock.elapsedTime);
        controls.update(); renderer.render(scene, camera);
      }
    };
    render();
    const observer = new IntersectionObserver(entries => { visible = entries[0].isIntersecting; }, { threshold: .05 });
    observer.observe(canvas);
    new ResizeObserver(resize).observe(canvas.parentElement);
    document.addEventListener('visibilitychange', () => { if (document.hidden) cancelAnimationFrame(raf); else render(); });
    ScrollTrigger.refresh();
  } catch (error) {
    console.warn('Procedural 3D character unavailable:', error);
    setFallback('3D NOT SUPPORTED — VISUAL FALLBACK ACTIVE');
  }
}
$('#protocolActions').addEventListener('click', e => {
  const button = e.target.closest('button[data-action]');
  if (!button || button.disabled) return;
  playMove(button.dataset.action);
});
initScene();

// YouTube IFrame API controls: playback starts only after an explicit visitor action.
let ytPlayer, ytReady = false, wantsPlay = false;
window.onYouTubeIframeAPIReady = () => {
  ytPlayer = new YT.Player('youtubePlayer', {
    height: '0', width: '0', videoId: 'D5d5xinZI3E',
    playerVars: { playsinline: 1, controls: 0, rel: 0 },
    events: {
      onReady: () => {
        ytReady = true;
        $('#musicPlay').textContent = '▶';
        $('#musicPlay').setAttribute('aria-label', 'Play music');
        $('#musicMute').textContent = '♫';
        $('#musicMute').setAttribute('aria-label', 'Mute music');
        $('#musicMute').setAttribute('aria-pressed', 'false');
        if (wantsPlay) {
          ytPlayer.playVideo();
          $('#musicPlay').textContent = 'Ⅱ';
          $('#musicPlay').setAttribute('aria-label', 'Pause music');
        }
      },
      onStateChange: event => {
        if (event.data === YT.PlayerState.PLAYING) {
          $('#musicPlay').textContent = 'Ⅱ';
          $('#musicPlay').setAttribute('aria-label', 'Pause music');
        } else if (event.data === YT.PlayerState.PAUSED || event.data === YT.PlayerState.ENDED) {
          $('#musicPlay').textContent = '▶';
          $('#musicPlay').setAttribute('aria-label', 'Play music');
        }
      },
      onError: () => {
        $('#musicPlay').textContent = '!';
        $('#musicPlay').setAttribute('aria-label', 'Music unavailable');
        $('#musicPlay').title = 'YouTube could not load this track';
      }
    }
  });
};
const api = document.createElement('script'); api.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(api);
$('#musicPlay').addEventListener('click', () => {
  wantsPlay = true;
  if (!ytReady) { $('#musicPlay').textContent = '…'; return; }
  if (ytPlayer.getPlayerState() === YT.PlayerState.PLAYING) {
    ytPlayer.pauseVideo(); $('#musicPlay').textContent = '▶'; $('#musicPlay').setAttribute('aria-label','Play music');
  } else {
    ytPlayer.playVideo(); $('#musicPlay').textContent = 'Ⅱ'; $('#musicPlay').setAttribute('aria-label','Pause music');
  }
});
$('#musicMute').addEventListener('click', () => {
  if (!ytReady) return;
  if (ytPlayer.isMuted()) { ytPlayer.unMute(); $('#musicMute').textContent = '♫'; $('#musicMute').setAttribute('aria-label','Mute music'); $('#musicMute').setAttribute('aria-pressed','false'); }
  else { ytPlayer.mute(); $('#musicMute').textContent = '×'; $('#musicMute').setAttribute('aria-label','Unmute music'); $('#musicMute').setAttribute('aria-pressed','true'); }
});
