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

// Rigged full-body suit avatar with custom skeleton-driven Spider Protocol actions.
const canvas = $('#spiderCanvas'), fallback = $('#modelFallback'), loaderUI = $('#modelLoader');
let renderer, scene, camera, controls, avatar, raf, visible = true, sceneTime = 0;
let activeMove = 'idle', moveStarted = 0, userInteracting = false, resumeTimer;
let bones = {}, restPose = new Map();
const protocolButtons = [...document.querySelectorAll('.protocol-action')];

function status(message) {
  $('#clipStatus').textContent = message;
  $('#protocolNote').textContent = message;
}
function addSuitDetails() {
  const maskRed = new THREE.MeshStandardMaterial({ color: 0xc91d32, roughness: .48, metalness: .12 });
  const lensWhite = new THREE.MeshStandardMaterial({ color: 0xf3f8ff, emissive: 0x8fbaff, emissiveIntensity: .22, roughness: .18 });
  const emblemDark = new THREE.MeshStandardMaterial({ color: 0x071020, roughness: .42, metalness: .12 });
  // A smooth red mask and bright angular eye lenses are attached to the real head bone.
  const mask = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 22), maskRed);
  mask.scale.set(.105, .135, .105); mask.position.set(0, .09, .018);
  bones.Head.add(mask);
  for (const side of [-1, 1]) {
    const lens = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), lensWhite);
    lens.scale.set(.038, .055, .018);
    lens.position.set(side * .043, .115, .105);
    lens.rotation.z = side * -.2;
    bones.Head.add(lens);
  }
  // Spider emblem and light web-thread details sit on the upper chest and follow the torso rig.
  const emblem = new THREE.Group();
  emblem.position.set(0, .005, .126);
  const abdomen = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 12), emblemDark);
  abdomen.scale.set(.024, .057, .009); abdomen.position.y = -.012; emblem.add(abdomen);
  const head = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), emblemDark);
  head.scale.set(.021, .026, .009); head.position.y = .047; emblem.add(head);
  const pairs = [
    [-.018,.035,0,-.062,.085,0],[-.026,.018,0,-.09,.045,0],[-.022,-.005,0,-.085,-.04,0],[-.014,-.03,0,-.052,-.085,0],
    [.018,.035,0,.062,.085,0],[.026,.018,0,.09,.045,0],[.022,-.005,0,.085,-.04,0],[.014,-.03,0,.052,-.085,0]
  ];
  const linePositions = new Float32Array(pairs.flat());
  const lineGeometry = new THREE.BufferGeometry();
  lineGeometry.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
  emblem.add(new THREE.LineSegments(lineGeometry, new THREE.LineBasicMaterial({ color: 0x050b16 })));
  bones.spine_03.add(emblem);
}
function rememberRig(root) {
  // Normalize common Blender, Mixamo and Unreal humanoid bone names into one action rig.
  const found = [];
  root.traverse(node => {
    if (node.isBone) found.push(node);
    if (node.name === 'Eyebrows') node.visible = false;
    if (node.isSkinnedMesh) {
      node.castShadow = true; node.receiveShadow = true;
      // Preserve the model's authored Spider-Verse textures and material maps.
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      mats.forEach(mat => {
        if (!mat) return;
        if ('roughness' in mat) mat.roughness = Math.max(.28, Math.min(.82, mat.roughness ?? .55));
        mat.needsUpdate = true;
      });
    }
  });
  const norm = name => name.toLowerCase().replace(/mixamorig|armature|skeleton/g, '').replace(/[^a-z0-9]/g, '');
  const choose = patterns => found.find(b => patterns.some(p => p.test(norm(b.name))));
  bones = {
    pelvis: choose([/^hips$/, /^pelvis$/]),
    spine_02: choose([/^spine1$/, /^spine02$/, /^spine2$/, /^chest$/]),
    spine_03: choose([/^spine2$/, /^spine03$/, /^spine3$/, /^upperchest$/]),
    Head: choose([/^head$/]),
    upperarm_l: choose([/^leftarm$/, /^leftupperarm$/, /^upperarmleft$/, /^lupperarm$/]),
    upperarm_r: choose([/^rightarm$/, /^rightupperarm$/, /^upperarmright$/, /^rupperarm$/]),
    lowerarm_l: choose([/^leftforearm$/, /^leftlowerarm$/, /^forearmleft$/, /^llowerarm$/]),
    lowerarm_r: choose([/^rightforearm$/, /^rightlowerarm$/, /^forearmright$/, /^rlowerarm$/]),
    thigh_l: choose([/^leftupleg$/, /^leftthigh$/, /^thighleft$/, /^lthigh$/]),
    thigh_r: choose([/^rightupleg$/, /^rightthigh$/, /^thighright$/, /^rthigh$/]),
    calf_l: choose([/^leftleg$/, /^leftcalf$/, /^calfleft$/, /^lcalf$/]),
    calf_r: choose([/^rightleg$/, /^rightcalf$/, /^calfright$/, /^rcalf$/])
  };
  for (const [name, bone] of Object.entries(bones)) {
    if (bone) restPose.set(name, bone.quaternion.clone());
  }
  const required = ['pelvis', 'spine_03', 'Head', 'upperarm_l', 'upperarm_r'];
  const missing = required.filter(name => !bones[name]);
  if (missing.length) throw new Error('Unsupported humanoid rig; missing: ' + missing.join(', '));
  addSuitDetails();
}
function restoreRigPose() {
  for (const [name, bone] of Object.entries(bones)) {
    const rest = restPose.get(name);
    if (rest) bone.quaternion.copy(rest);
  }
  if (avatar) { avatar.rotation.set(0, 0, 0); avatar.position.y = -.08; }
}
function bend(name, axis, angle) {
  const bone = bones[name], rest = restPose.get(name);
  if (!bone || !rest || Math.abs(angle) < .0001) return;
  bone.quaternion.copy(rest).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...axis).normalize(), angle));
}
function playMove(key) {
  if (!avatar) return;
  activeMove = key; moveStarted = sceneTime;
  protocolButtons.forEach(b => b.classList.toggle('active', b.dataset.action === key));
  status('RIGGED SUIT ROUTINE: ' + key.toUpperCase());
}
function animateAvatar(time) {
  if (!avatar) return;
  const t = time - moveStarted, s = Math.sin;
  restoreRigPose();
  if (activeMove === 'idle') {
    bend('spine_02', [0, 1, 0], s(time * 1.25) * .035);
    bend('Head', [0, 1, 0], s(time * .7) * .055);
    bend('upperarm_l', [0, 0, 1], .06); bend('upperarm_r', [0, 0, 1], -.06);
  } else if (activeMove === 'swing') {
    avatar.rotation.z = s(t * 2.4) * .12; avatar.position.y = -.08 + Math.abs(s(t * 2.4)) * .18;
    bend('upperarm_l', [0, 0, 1], 1.8 + s(t * 2.4) * .12); bend('upperarm_r', [0, 0, 1], -1.8 - s(t * 2.4) * .12);
    bend('lowerarm_l', [0, 0, 1], -.48); bend('lowerarm_r', [0, 0, 1], .48);
    bend('thigh_l', [0, 0, 1], .48); bend('thigh_r', [0, 0, 1], -.52);
    bend('calf_l', [0, 0, 1], -.55); bend('calf_r', [0, 0, 1], .58);
  } else if (activeMove === 'flip') {
    const phase = (t % 2.15) / 2.15;
    avatar.rotation.x = phase * Math.PI * 2; avatar.position.y = -.08 + Math.sin(phase * Math.PI) * .58;
    bend('upperarm_l', [0, 0, 1], .9); bend('upperarm_r', [0, 0, 1], -.9);
    bend('lowerarm_l', [0, 0, 1], -.55); bend('lowerarm_r', [0, 0, 1], .55);
    bend('thigh_l', [0, 0, 1], .7); bend('thigh_r', [0, 0, 1], -.7);
    bend('calf_l', [0, 0, 1], -.75); bend('calf_r', [0, 0, 1], .75);
  } else if (activeMove === 'dance') {
    avatar.rotation.y = s(t * 2.2) * .28; avatar.rotation.z = s(t * 4.5) * .1;
    avatar.position.y = -.08 + Math.abs(s(t * 4.5)) * .12;
    bend('upperarm_l', [0, 0, 1], .95 + s(t * 4.5) * .52); bend('upperarm_r', [0, 0, 1], -.95 - s(t * 4.5) * .52);
    bend('lowerarm_l', [0, 0, 1], s(t * 4.5) * .45); bend('lowerarm_r', [0, 0, 1], -s(t * 4.5) * .45);
    bend('thigh_l', [0, 0, 1], s(t * 4.5) * .28); bend('thigh_r', [0, 0, 1], -s(t * 4.5) * .28);
  } else if (activeMove === 'uppercut') {
    const strike = Math.max(0, s(t * 3.2));
    avatar.rotation.z = -.08 + strike * .14;
    bend('upperarm_r', [0, 0, 1], -1.65 - strike * .65); bend('lowerarm_r', [0, 0, 1], .55 + strike * .45);
    bend('upperarm_l', [0, 0, 1], .48); bend('lowerarm_l', [0, 0, 1], -.35);
    bend('thigh_l', [0, 0, 1], .12); bend('thigh_r', [0, 0, 1], -.16);
  } else if (activeMove === 'wave') {
    bend('upperarm_r', [0, 0, 1], -2.15); bend('lowerarm_r', [0, 0, 1], -.58 + s(t * 6) * .2);
    bend('upperarm_l', [0, 0, 1], .08); bend('Head', [0, 1, 0], s(t * 1.4) * .09);
  }
}
function setFallback(message) {
  fallback.hidden = false; loaderUI.classList.add('hidden');
  $('#loaderText').textContent = message;
  status('RIGGED CHARACTER LOAD FAILED — VISUAL FALLBACK ACTIVE');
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
    const [threeModule, orbitModule, loaderModule] = await Promise.all([
      import('three'), import('three/addons/controls/OrbitControls.js'), import('three/addons/loaders/GLTFLoader.js')
    ]);
    THREE = threeModule;
    const OrbitControls = orbitModule.OrbitControls, GLTFLoader = loaderModule.GLTFLoader;
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
    scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(34, 1, .1, 100); camera.position.set(0, 1.05, 5.1);
    scene.add(new THREE.HemisphereLight(0xb7d5ff, 0x090914, 2.0));
    const key = new THREE.DirectionalLight(0xffffff, 3.0); key.position.set(3, 5, 4); scene.add(key);
    const rim = new THREE.DirectionalLight(0xe23636, 2.4); rim.position.set(-4, 2, -3); scene.add(rim);
    controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true; controls.dampingFactor = .06; controls.enableZoom = false; controls.enablePan = false;
    controls.minPolarAngle = Math.PI * .25; controls.maxPolarAngle = Math.PI * .72;
    controls.autoRotate = !reduceMotion; controls.autoRotateSpeed = .8; controls.target.set(0, .98, 0); canvas.style.touchAction = 'pan-y';
    controls.addEventListener('start', () => { userInteracting = true; controls.autoRotate = false; clearTimeout(resumeTimer); });
    controls.addEventListener('end', () => { userInteracting = false; if (!reduceMotion) resumeTimer = setTimeout(() => { if (controls) controls.autoRotate = true; }, 2200); });
    status('LOADING RIGGED SUIT AVATAR…');
    const gltf = await new GLTFLoader().loadAsync('/assets/spider-hero.glb');
    avatar = gltf.scene; avatar.scale.setScalar(1.14); avatar.position.y = -.08;
    rememberRig(avatar); scene.add(avatar);
    fallback.hidden = true; loaderUI.classList.add('hidden'); protocolButtons.forEach(b => b.disabled = false);
    playMove('idle'); status('RIGGED SUIT READY · 6 SKELETON-DRIVEN ACTIONS'); resize();
    const clock = new THREE.Clock();
    const render = () => {
      raf = requestAnimationFrame(render); sceneTime = clock.getElapsedTime();
      if (visible && document.visibilityState === 'visible') { if (!userInteracting) animateAvatar(sceneTime); controls.update(); renderer.render(scene, camera); }
    };
    render();
    const observer = new IntersectionObserver(entries => { visible = entries[0].isIntersecting; }, { threshold: .05 });
    observer.observe(canvas); new ResizeObserver(resize).observe(canvas.parentElement);
    document.addEventListener('visibilitychange', () => { if (document.hidden) cancelAnimationFrame(raf); else if (renderer) render(); });
    ScrollTrigger.refresh();
  } catch (error) {
    console.warn('Rigged suit avatar unavailable:', error);
    setFallback('RIGGED SUIT MODEL UNAVAILABLE — FALLBACK MODE');
  }
}
$('#protocolActions').addEventListener('click', e => {
  const button = e.target.closest('button[data-action]');
  if (!button || button.disabled) return;
  playMove(button.dataset.action);
});
initScene();

// YouTube IFrame API controls: playback starts only after an explicit visitor action.
let ytPlayer, ytReady = false, wantsPlay = false, ytUnavailable = false;
const musicButton = $('#musicPlay');
function setMusicButton(playing, label = '') {
  musicButton.textContent = playing ? 'Ⅱ' : '♫';
  musicButton.setAttribute('aria-pressed', String(playing));
  musicButton.setAttribute('aria-label', label || (playing ? 'Pause Calling theme' : 'Play Calling theme'));
  musicButton.title = label || (playing ? 'Pause Calling theme' : 'Play Calling theme');
}
window.onYouTubeIframeAPIReady = () => {
  ytPlayer = new YT.Player('youtubePlayer', {
    height: '200', width: '200', videoId: 'D5d5xinZI3E',
    playerVars: { playsinline: 1, controls: 0, rel: 0, modestbranding: 1, origin: window.location.origin },
    events: {
      onReady: () => {
        ytReady = true;
        const playerFrame = $('#youtubePlayer').querySelector('iframe');
        if (playerFrame) playerFrame.referrerPolicy = 'strict-origin-when-cross-origin';
        ytPlayer.setVolume(100);
        setMusicButton(false);
        if (wantsPlay) ytPlayer.playVideo();
      },
      onStateChange: event => {
        if (event.data === YT.PlayerState.PLAYING) setMusicButton(true);
        else if (event.data === YT.PlayerState.PAUSED || event.data === YT.PlayerState.ENDED) {
          wantsPlay = false;
          setMusicButton(false);
        }
      },
      onError: event => {
        wantsPlay = false;
        ytUnavailable = true;
        musicButton.textContent = '↗';
        musicButton.setAttribute('aria-pressed', 'false');
        musicButton.setAttribute('aria-label', 'Open Calling on YouTube');
        musicButton.title = 'Embedded playback is unavailable (YouTube error ' + event.data + '). Click to open Calling on YouTube.';
      }
    }
  });
};
const api = document.createElement('script');
api.src = 'https://www.youtube.com/iframe_api';
api.async = true;
document.head.appendChild(api);
musicButton.addEventListener('click', () => {
  if (ytUnavailable) {
    window.open('https://youtu.be/D5d5xinZI3E?si=uBCQvSy7hoPqFAo_', '_blank', 'noopener,noreferrer');
    return;
  }
  if (!ytReady) {
    wantsPlay = !wantsPlay;
    musicButton.textContent = wantsPlay ? '…' : '♫';
    musicButton.setAttribute('aria-label', wantsPlay ? 'Loading Calling theme' : 'Play Calling theme');
    musicButton.title = wantsPlay ? 'Loading Calling theme' : 'Play Calling theme';
    return;
  }
  if (ytPlayer.getPlayerState() === YT.PlayerState.PLAYING) {
    wantsPlay = false;
    ytPlayer.pauseVideo();
    setMusicButton(false);
  } else {
    wantsPlay = true;
    ytPlayer.unMute();
    ytPlayer.playVideo();
    setMusicButton(true);
  }
});
