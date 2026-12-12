import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { VintageBicycle } from './scene/Bicycle';
import { PelicanRider } from './scene/Pelican';
import { CoastalEnvironment, MoodPreset } from './scene/Environment';
import { CoastalAudioEngine } from './systems/AudioEngine';
import { FlyingFishGame } from './systems/FlyingFishGame';

type CameraMode = 'side' | 'chase' | 'orbit' | 'pov' | 'cinematic';

const canvas = document.getElementById('webgl-canvas') as HTMLCanvasElement;
const loadingOverlay = document.getElementById('loading-overlay') as HTMLDivElement;
const loadingFill = document.getElementById('loading-fill') as HTMLDivElement;
const hudSpeed = document.getElementById('hud-speed') as HTMLSpanElement;
const hudRpm = document.getElementById('hud-rpm') as HTMLSpanElement;
const hudFish = document.getElementById('hud-fish') as HTMLSpanElement;
const toastEl = document.getElementById('toast') as HTMLDivElement;

let toastTimeout = 0;
function showToast(msg: string): void {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => toastEl.classList.remove('show'), 2200);
}

// Renderer & Tone Mapping
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true, // Enables crisp 1-click Photo Mode snapshot
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

// Scene & Camera
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 420);
camera.position.set(4.1, 1.85, 1.25);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.maxPolarAngle = Math.PI * 0.49;
controls.minDistance = 1.8;
controls.maxDistance = 18;
controls.target.set(0, 1.05, 0.15);
controls.enabled = false;

// Post-processing Composer with UnrealBloomPass
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.42,
  0.65,
  0.84
);
composer.addPass(bloomPass);

// Load bespoke AI-generated Pier Sign texture
loadingFill.style.width = '55%';
const textureLoader = new THREE.TextureLoader();
const signTexture = textureLoader.load('./textures/pier-sign.jpg', () => {
  loadingFill.style.width = '100%';
  window.setTimeout(() => loadingOverlay.classList.add('hidden'), 350);
});
signTexture.colorSpace = THREE.SRGBColorSpace;
// Fallback hide loading overlay in case texture loads instantaneously or offline
window.setTimeout(() => {
  loadingFill.style.width = '100%';
  loadingOverlay.classList.add('hidden');
}, 900);

// Assemble World, Bicycle, Pelican, Audio & Mini-Game
const environment = new CoastalEnvironment(scene, signTexture);
const bicycle = new VintageBicycle(signTexture);
const pelican = new PelicanRider();
bicycle.leanGroup.add(pelican.root);
scene.add(bicycle.root);

const audio = new CoastalAudioEngine();
const fishGame = new FlyingFishGame(scene);

// Apply initial hero mood (Golden Hour Sunset)
function setMood(mood: MoodPreset): void {
  const { nightFactor, bloomStrength } = environment.applyMood(mood);
  bicycle.setNightMode(nightFactor);
  bloomPass.strength = bloomStrength;
  document.querySelectorAll('#mood-buttons .chip-btn').forEach((btn) => {
    btn.classList.toggle('active', (btn as HTMLButtonElement).dataset.mood === mood);
  });
}
setMood('sunset');

// Riding Physics & Interactive State
const keys: Record<string, boolean> = {};
let cameraMode: CameraMode = 'side';
let autoCruise = true;
let speedMps = 5.2;
let lateralX = 0;
let steerAngle = 0;
let leanAngle = 0;
let jumpY = 0;
let jumpVel = 0;
let fishCaught = 0;

function triggerBell(): void {
  bicycle.triggerBell();
  audio.ringBell();
  showToast('🔔 叮铃铃！鹈鹕按响了黄铜车铃');
}

function triggerFlap(): void {
  pelican.triggerFlap();
  audio.playPelicanFlap();
  showToast('🪽 鹈鹕展开双翼欢快鸣叫！');
}

function triggerJump(): void {
  if (jumpY <= 0.01) {
    jumpVel = 5.4;
    pelican.triggerFlap();
    audio.playPelicanFlap();
  }
}

function setCameraMode(mode: CameraMode): void {
  cameraMode = mode;
  controls.enabled = mode === 'orbit';
  document.querySelectorAll('#camera-buttons .chip-btn').forEach((btn) => {
    btn.classList.toggle('active', (btn as HTMLButtonElement).dataset.cam === mode);
  });
  if (mode === 'orbit') {
    showToast('🖱️ 自由环绕模式：拖拽旋转，滚轮缩放');
  }
}

// Keyboard Listeners
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Space') {
    e.preventDefault();
    triggerBell();
  } else if (e.code === 'KeyF') {
    triggerFlap();
  } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
    triggerJump();
  } else if (e.code === 'KeyG') {
    fishGame.spawnFish(lateralX);
    showToast('🐟 一条银色飞鱼跃出水面！');
  } else if (e.code === 'KeyW' || e.code === 'KeyS' || e.code === 'KeyA' || e.code === 'KeyD') {
    if (autoCruise) {
      autoCruise = false;
      const autoBtn = document.getElementById('btn-auto') as HTMLButtonElement;
      autoBtn.textContent = '🤖 自动巡航: 关 (手动)';
    }
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

// HUD Button Bindings
document.querySelectorAll('#mood-buttons .chip-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    setMood((btn as HTMLButtonElement).dataset.mood as MoodPreset);
  });
});

document.querySelectorAll('#camera-buttons .chip-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    setCameraMode((btn as HTMLButtonElement).dataset.cam as CameraMode);
  });
});

document.getElementById('btn-bell')?.addEventListener('click', triggerBell);
document.getElementById('btn-flap')?.addEventListener('click', triggerFlap);
document.getElementById('btn-jump')?.addEventListener('click', triggerJump);
document.getElementById('btn-fish')?.addEventListener('click', () => {
  fishGame.spawnFish(lateralX);
  showToast('🐟 飞鱼出没，准备接住！');
});

const audioBtn = document.getElementById('btn-audio') as HTMLButtonElement;
audioBtn.addEventListener('click', () => {
  const on = audio.toggle();
  audioBtn.textContent = on ? '🔊 音效已开' : '🔇 开启音效';
  if (on) {
    audio.ringBell();
    showToast('🔊 海浪与车铃音效已开启');
  }
});

document.getElementById('btn-photo')?.addEventListener('click', () => {
  composer.render();
  const link = document.createElement('a');
  link.download = `pelican-bay-3d-${Date.now()}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
  showToast('📸 高清快照已保存到本地！');
});

const autoBtn = document.getElementById('btn-auto') as HTMLButtonElement;
autoBtn.addEventListener('click', () => {
  autoCruise = !autoCruise;
  autoBtn.textContent = autoCruise ? '🤖 自动巡航: 开' : '🤖 自动巡航: 关 (手动)';
});

// Responsive Resize
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});

// Main Animation Loop
const clock = new THREE.Clock();
const leftPedalLocal = new THREE.Vector3();
const rightPedalLocal = new THREE.Vector3();
const camDesiredPos = new THREE.Vector3();
const camDesiredTarget = new THREE.Vector3();
const beakWorldPos = new THREE.Vector3();

function animate(): void {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  // 1. Update Speed & Steering Physics
  let steerInput = 0;
  if (autoCruise) {
    const targetSpeed = 5.4 + Math.sin(elapsed * 0.45) * 0.8;
    speedMps = THREE.MathUtils.lerp(speedMps, targetSpeed, dt * 1.5);
    steerInput = Math.sin(elapsed * 0.65) * 0.42;
  } else {
    if (keys.KeyW || keys.ArrowUp) speedMps = Math.min(11.5, speedMps + 6.5 * dt);
    else if (keys.KeyS || keys.ArrowDown) speedMps = Math.max(0.8, speedMps - 8.5 * dt);
    else speedMps = THREE.MathUtils.lerp(speedMps, 4.4, dt * 0.7);

    if (keys.KeyA || keys.ArrowLeft) steerInput += 1;
    if (keys.KeyD || keys.ArrowRight) steerInput -= 1;
  }

  steerAngle = THREE.MathUtils.lerp(steerAngle, steerInput * 0.36, dt * 6.5);
  leanAngle = THREE.MathUtils.lerp(leanAngle, -steerInput * 0.19, dt * 6.0);

  lateralX += steerAngle * speedMps * dt * 0.72;
  lateralX = THREE.MathUtils.clamp(lateralX, -2.25, 2.25);

  // Jump gravity
  if (jumpY > 0 || jumpVel > 0) {
    jumpY += jumpVel * dt;
    jumpVel -= 15.5 * dt;
    if (jumpY <= 0) {
      jumpY = 0;
      jumpVel = 0;
    }
  }

  bicycle.root.position.set(lateralX, jumpY, 0);
  bicycle.root.rotation.y = steerAngle * 0.45;
  bicycle.root.rotation.x = jumpVel * -0.025;

  // 2. Update Bicycle, Pelican IK, Environment, Audio & Fish Game
  bicycle.update(dt, speedMps, steerAngle, leanAngle);
  bicycle.getPedalLocalPos('left', leftPedalLocal);
  bicycle.getPedalLocalPos('right', rightPedalLocal);
  pelican.update(dt, speedMps, steerAngle, leftPedalLocal, rightPedalLocal);

  environment.update(dt, elapsed, speedMps);
  audio.update(dt, elapsed, speedMps);

  beakWorldPos.set(lateralX, jumpY + 1.58, 0.35);
  fishGame.update(dt, speedMps, beakWorldPos, () => {
    fishCaught += 1;
    hudFish.textContent = String(fishCaught);
    pelican.triggerFishCatch();
    audio.playFishCatch();
    showToast(`🐟 完美接住第 ${fishCaught} 条飞鱼！喉囊鼓起来啦`);
  });

  // 3. Camera Director
  if (cameraMode === 'side') {
    camDesiredPos.set(lateralX + 3.85, 1.52 + jumpY * 0.35, 1.15);
    camDesiredTarget.set(lateralX, 1.02 + jumpY * 0.4, 0.12);
    camera.position.lerp(camDesiredPos, dt * 4.5);
    camera.lookAt(camDesiredTarget);
  } else if (cameraMode === 'chase') {
    camDesiredPos.set(lateralX * 0.75, 2.35 + jumpY * 0.3, -4.35);
    camDesiredTarget.set(lateralX, 1.15 + jumpY * 0.4, 2.8);
    camera.position.lerp(camDesiredPos, dt * 5.0);
    camera.lookAt(camDesiredTarget);
  } else if (cameraMode === 'pov') {
    camDesiredPos.set(lateralX, 1.72 + jumpY, 0.12);
    camDesiredTarget.set(lateralX + steerAngle * 3.5, 1.38 + jumpY, 6.5);
    camera.position.lerp(camDesiredPos, dt * 12.0);
    camera.lookAt(camDesiredTarget);
  } else if (cameraMode === 'cinematic') {
    const a = elapsed * 0.32;
    camDesiredPos.set(
      lateralX + Math.sin(a) * 4.6,
      1.75 + Math.sin(elapsed * 0.55) * 0.55,
      Math.cos(a) * 4.2
    );
    camDesiredTarget.set(lateralX, 1.05 + jumpY * 0.3, 0.1);
    camera.position.lerp(camDesiredPos, dt * 3.5);
    camera.lookAt(camDesiredTarget);
  } else {
    controls.target.lerp(camDesiredTarget.set(lateralX, 1.05 + jumpY * 0.3, 0.1), dt * 6);
    controls.update();
  }

  // 4. Live Telemetry HUD
  hudSpeed.textContent = String(Math.round(speedMps * 3.6));
  hudRpm.textContent = String(Math.round((speedMps / bicycle.wheelRadius) * 0.62 * (60 / (Math.PI * 2))));

  composer.render();
}

animate();
