import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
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

// Three.js viewer: no invented animations; only clips supplied by the GLB are enabled.
const canvas = $('#spiderCanvas'), fallback = $('#modelFallback'), loaderUI = $('#modelLoader');
let renderer, scene, camera, controls, mixer, model, raf, activeAction, idleAction;
let clips = [], actions = new Map(), userInteracting = false, resumeTimer, visible = true;
const actionMatchers = {
  idle: /idle|stand|breath|wait/i, swing: /swing|web|travers|sling/i,
  flip: /flip|backflip|somersault/i, dance: /dance|groove/i,
  uppercut: /uppercut|punch|hit|attack/i, wave: /wave|greet|hello/i
};
function status(message) { $('#clipStatus').textContent = message; $('#protocolNote').textContent = message; }
function setFallback(message) {
  fallback.hidden = false; loaderUI.classList.add('hidden');
  $('#loaderText').textContent = message;
  status('3D ACTIONS UNAVAILABLE — FALLBACK MODE');
  $('#protocolActions').querySelectorAll('button').forEach(b => b.disabled = true);
}
function resize() {
  if (!renderer || !camera) return;
  const box = canvas.parentElement.getBoundingClientRect();
  const w = Math.max(1, box.width), h = Math.max(1, box.height);
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
function playClip(key) {
  const action = actions.get(key);
  if (!action || !mixer) return;
  if (activeAction && activeAction !== action) activeAction.fadeOut(.2);
  action.reset().fadeIn(.2).play(); activeAction = action;
  document.querySelectorAll('.protocol-action').forEach(b => b.classList.toggle('active', b.dataset.action === key));
}
function initScene() {
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(34, 1, .1, 100);
    camera.position.set(0, 1.1, 5.2);
    scene.add(new THREE.HemisphereLight(0xb7d5ff, 0x090914, 2.0));
    const key = new THREE.DirectionalLight(0xffffff, 3.1); key.position.set(3, 5, 4); scene.add(key);
    const rim = new THREE.DirectionalLight(0xe23636, 2.2); rim.position.set(-4, 2, -3); scene.add(rim);
    controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true; controls.dampingFactor = .06;
    controls.enableZoom = false; controls.enablePan = false;
    controls.minPolarAngle = Math.PI * .25; controls.maxPolarAngle = Math.PI * .72;
    controls.autoRotate = !reduceMotion; controls.autoRotateSpeed = .8;
    controls.target.set(0, 1, 0); canvas.style.touchAction = 'pan-y';
    controls.addEventListener('start', () => {
      userInteracting = true; controls.autoRotate = false; clearTimeout(resumeTimer);
    });
    controls.addEventListener('end', () => {
      userInteracting = false;
      if (!reduceMotion) resumeTimer = setTimeout(() => { if (controls) controls.autoRotate = true; }, 2200);
    });
    resize();
    const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
    loader.load('/models/spiderman.glb', gltf => {
      model = gltf.scene;
      const bounds = new THREE.Box3().setFromObject(model);
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z);
      if (!Number.isFinite(maxDim) || maxDim <= 0) throw new Error('Model has invalid dimensions');
      model.position.sub(center);
      model.scale.setScalar(2.65 / maxDim);
      model.position.y += 1.05;
      model.traverse(o => {
        if (o.isMesh) {
          o.castShadow = true; o.receiveShadow = true;
          if (o.material) {
            o.material.side = THREE.FrontSide;
            if (o.material.map) o.material.map.colorSpace = THREE.SRGBColorSpace;
          }
        }
      });
      scene.add(model);
      clips = gltf.animations || [];
      if (clips.length) {
        mixer = new THREE.AnimationMixer(model);
        const normalized = clips.map((clip, index) => ({ clip, index, name: clip.name || 'Animation ' + (index + 1) }));
        Object.entries(actionMatchers).forEach(([key, regex]) => {
          const found = normalized.find(item => regex.test(item.name));
          if (found) actions.set(key, mixer.clipAction(found.clip));
        });
        $('#protocolActions').querySelectorAll('button').forEach(button => {
          const enabled = actions.has(button.dataset.action);
          button.disabled = !enabled;
          if (enabled) button.title = 'Play ' + (clips.find(c => c === actions.get(button.dataset.action)._clip)?.name || button.dataset.action);
        });
        const extra = [...actions.keys()].join(' · ').toUpperCase();
        if (actions.has('idle')) { idleAction = actions.get('idle'); playClip('idle'); }
        else if (clips.length) {
          const first = mixer.clipAction(clips[0]); first.play(); activeAction = first;
        }
        status(actions.size ? 'CLIPS READY: ' + extra : 'MODEL LOADED — NO MATCHING SPIDER PROTOCOL CLIPS');
      } else status('MODEL LOADED — NO ANIMATION CLIPS FOUND');
      fallback.hidden = true; loaderUI.classList.add('hidden');
      ScrollTrigger.refresh();
    }, event => {
      if (event.total) $('#loaderText').textContent = 'LOADING MODEL ' + Math.round(event.loaded / event.total * 100) + '%';
    }, error => {
      console.warn('3D model unavailable:', error);
      setFallback('MODEL NOT INSTALLED — VISUAL FALLBACK ACTIVE');
    });
    const clock = new THREE.Clock();
    const render = () => {
      raf = requestAnimationFrame(render);
      const delta = Math.min(clock.getDelta(), .05);
      if (visible && document.visibilityState === 'visible') {
        if (mixer) mixer.update(delta);
        controls.update(); renderer.render(scene, camera);
      }
    };
    render();
    const observer = new IntersectionObserver(entries => { visible = entries[0].isIntersecting; }, { threshold: .05 });
    observer.observe(canvas);
    new ResizeObserver(resize).observe(canvas.parentElement);
    document.addEventListener('visibilitychange', () => { if (document.hidden) cancelAnimationFrame(raf); else render(); });
  } catch (error) {
    console.warn('WebGL unavailable:', error); setFallback('3D NOT SUPPORTED — VISUAL FALLBACK ACTIVE');
  }
}
$('#protocolActions').addEventListener('click', e => {
  const button = e.target.closest('button[data-action]');
  if (!button || button.disabled) return;
  playClip(button.dataset.action);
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
  if (ytPlayer.isMuted()) { ytPlayer.unMute(); $('#musicMute').textContent = '♫'; $('#musicMute').setAttribute('aria-label','Mute music'); }
  else { ytPlayer.mute(); $('#musicMute').textContent = '×'; $('#musicMute').setAttribute('aria-label','Unmute music'); }
});
