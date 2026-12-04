import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { COURSES, WORLDS } from './courses.js';
import {
  BALL_R,
  MAX_SHOT_SPEED,
  stepBallPhysics,
  predictTrajectory,
} from './physics.js';
import { createGlowSprite } from './textures.js';
import { FxSystem } from './fx.js';
import { GameWorld } from './world.js';
import { SoundEngine } from './audio.js';

// URL 参数支持：?debug 显示帧率，?hole=1..9 直达关卡，?q=low|high 强制画质
const params = new URLSearchParams(location.search);
const DEBUG = params.has('debug');
const FORCED_Q = params.get('q');
const START_HOLE_PARAM = parseInt(params.get('hole') || '0', 10);

// 持久化记录
const SAVE_KEY = 'starlight-greens-save-v1';
function loadSave() {
  try {
    return JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
  } catch {
    return {};
  }
}
function persistSave(data) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {}
}

// =========================================================================
// 渲染器与场景初始化
// =========================================================================
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.2, 260);

// 轻微星光泛光后处理（低配或 ?q=low 自动关闭）
let useBloom = FORCED_Q !== 'low';
let composer = null;
let bloomPass = null;
try {
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.38,
    0.55,
    0.84
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());
} catch {
  useBloom = false;
}

const glowTex = createGlowSprite();
const world = new GameWorld(scene);
const fx = new FxSystem(scene, glowTex);
const sound = new SoundEngine();

// =========================================================================
// 游戏状态管理（支持单人 9 洞 & 双人同屏轮流对战）
// =========================================================================
const state = {
  mode: 'solo', // 'solo' | '2p'
  easyMode: false,
  holeIndex: 0,
  phase: 'menu', // 'menu' | 'aim' | 'roll' | 'cup_anim' | 'hole_done' | 'tour_done'
  activePlayer: 0, // 0 = P1, 1 = P2
  players: [],
  tourScores: [], // [{ par, strokes: [p1, p2], stars }]
  simTime: 0,
  cupAnimTimer: 0,
  trailTick: 0,
  save: loadSave(),
};

function makeBallAt(pos) {
  return {
    x: pos.x,
    y: pos.y + BALL_R,
    z: pos.z,
    vx: 0,
    vy: 0,
    vz: 0,
    grounded: true,
    lastSurf: null,
    portalCooldown: 0,
    boostCooldown: 0,
    inCup: false,
    oob: false,
  };
}

function makePlayerState(course) {
  return {
    ball: makeBallAt(course.start),
    lastSafe: { x: course.start.x, y: course.start.y + BALL_R, z: course.start.z },
    strokes: 0,
    finished: false,
    stars: course.stars.map(() => false),
  };
}

function currentCourse() {
  return COURSES[state.holeIndex];
}
function activeP() {
  return state.players[state.activePlayer];
}

// =========================================================================
// 相机系统（3/4 柔和跟随 + 自由环绕 + 一键全局俯视）
// =========================================================================
const cam = {
  yaw: 0,
  targetYaw: 0,
  pitch: 0.48,
  dist: 12.8,
  overview: false,
  lookAt: new THREE.Vector3(),
  pos: new THREE.Vector3(0, 12, 16),
  keys: { left: false, right: false },
};

function orientCameraToCup(course, ball) {
  const dx = course.cup.x - ball.x;
  const dz = course.cup.z - ball.z;
  // yaw = 0 时相机在 +Z 看向 -Z
  cam.targetYaw = Math.atan2(-dx, -dz);
}

// =========================================================================
// UI 元素绑定
// =========================================================================
const el = {
  hud: document.getElementById('hud'),
  world: document.getElementById('hud-world'),
  hole: document.getElementById('hud-hole'),
  par: document.getElementById('hud-par'),
  stars: document.getElementById('hud-stars'),
  easyBadge: document.getElementById('hud-easy-badge'),
  tip: document.getElementById('hud-tip'),
  turn: document.getElementById('hud-turn'),
  turnDot: document.getElementById('turn-dot'),
  turnLabel: document.getElementById('turn-label'),
  strokes: document.getElementById('hud-strokes'),
  p2Mini: document.getElementById('hud-p2-scores'),
  p1Total: document.getElementById('p1-total'),
  p2Total: document.getElementById('p2-total'),
  powerWrap: document.getElementById('power-wrap'),
  powerFill: document.getElementById('power-fill'),
  powerPct: document.getElementById('power-pct'),
  banner: document.getElementById('banner'),
  debug: document.getElementById('debug-hud'),
  menu: document.getElementById('overlay-menu'),
  holeModal: document.getElementById('overlay-hole'),
  tourModal: document.getElementById('overlay-tour'),
  holeGrid: document.getElementById('hole-grid'),
  saveSummary: document.getElementById('save-summary'),
  chkEasy: document.getElementById('chk-easy'),
  btnMute: document.getElementById('btn-mute'),
  btnOverview: document.getElementById('btn-overview'),
};

let bannerTimer = 0;
function showBanner(text, ms = 1500) {
  el.banner.textContent = text;
  el.banner.classList.remove('hidden');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => el.banner.classList.add('hidden'), ms);
}

function renderStarsStr(mask) {
  const n = mask.filter(Boolean).length;
  return '★'.repeat(n) + '☆'.repeat(Math.max(0, 3 - n));
}

function syncHud() {
  const c = currentCourse();
  const w = WORLDS[c.world];
  const p = activeP();
  el.world.textContent = w.name;
  el.world.style.background = w.accent;
  el.hole.textContent = `第 ${c.id} 洞 · ${c.name}`;
  el.par.textContent = String(c.par);
  el.tip.textContent = c.tip;
  el.strokes.textContent = String(p.strokes);
  el.stars.textContent = renderStarsStr(p.stars);
  el.easyBadge.classList.toggle('hidden', !state.easyMode);

  if (state.mode === '2p') {
    el.turn.classList.remove('hidden');
    el.p2Mini.classList.remove('hidden');
    el.turnDot.className = `turn-dot ${state.activePlayer === 0 ? 'p1' : 'p2'}`;
    el.turnLabel.textContent = state.activePlayer === 0 ? '玩家 1 回合 ☀' : '玩家 2 回合 🌙';
    const sum = (idx) =>
      state.tourScores.reduce((acc, row) => acc + (row.strokes[idx] || 0), 0) +
      (state.players[idx]?.strokes || 0);
    el.p1Total.textContent = String(sum(0));
    el.p2Total.textContent = String(sum(1));
  } else {
    el.turn.classList.add('hidden');
    el.p2Mini.classList.add('hidden');
  }

  el.btnMute.textContent = sound.muted ? '🔇' : '🔊';
  el.btnOverview.classList.toggle('active', cam.overview);
}

function buildHoleGrid() {
  let totalStars = 0;
  let cleared = 0;
  el.holeGrid.innerHTML = COURSES.map((c, idx) => {
    const rec = state.save[c.id];
    const st = rec ? rec.stars || 0 : 0;
    totalStars += st;
    if (rec && rec.best) cleared++;
    const bestTxt = rec && rec.best ? `最佳 ${rec.best}杆` : `Par ${c.par}`;
    return `
      <button class="hole-btn ${c.world}" data-idx="${idx}">
        <div class="hb-top"><span>#${c.id}</span><span>${bestTxt}</span></div>
        <div class="hb-name">${c.name}</div>
        <div class="hb-stars">${'★'.repeat(st)}${'☆'.repeat(3 - st)}</div>
      </button>`;
  }).join('');
  el.saveSummary.textContent = `已通关 ${cleared}/9 洞 · ★ ${totalStars}/27`;

  el.holeGrid.querySelectorAll('.hole-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.unlock();
      state.mode = 'solo';
      state.tourScores = [];
      startHole(parseInt(btn.dataset.idx, 10));
    });
  });
}

// =========================================================================
// 关卡加载与回合切换
// =========================================================================
function startHole(index) {
  state.holeIndex = index;
  const c = currentCourse();
  const w = WORLDS[c.world];

  world.loadCourse(c);
  fx.setAmbient(w.particleType);
  fx.resetTrail();
  sound.setSeason(c.world);

  const count = state.mode === '2p' ? 2 : 1;
  state.players = Array.from({ length: count }, () => makePlayerState(c));
  state.activePlayer = 0;
  state.phase = 'aim';
  world.setBallStyle(0);
  world.hideAim();

  cam.overview = false;
  orientCameraToCup(c, state.players[0].ball);
  cam.yaw = cam.targetYaw;
  cam.lookAt.set(c.start.x, c.start.y + BALL_R, c.start.z);

  el.menu.classList.add('hidden');
  el.holeModal.classList.add('hidden');
  el.tourModal.classList.add('hidden');
  el.hud.classList.remove('hidden');
  document.body.classList.add('hall-hide');

  syncHud();
  showBanner(`第 ${c.id} 洞 · ${c.name}`, 1300);
}

function syncStarVisualsForActivePlayer() {
  const mask = activeP().stars;
  for (let i = 0; i < world.starMeshes.length; i++) {
    const sm = world.starMeshes[i];
    sm.collected = !!mask[i];
    sm.mesh.visible = !sm.collected;
  }
}

function advanceTurnOrFinish() {
  const c = currentCourse();
  const allDone = state.players.every((p) => p.finished);
  if (allDone) {
    finishHole();
    return;
  }
  // 双人模式切换至另一位尚未进洞的玩家
  if (state.mode === '2p') {
    const next = (state.activePlayer + 1) % 2;
    if (!state.players[next].finished) {
      state.activePlayer = next;
      showBanner(next === 0 ? '轮到 玩家 1 ☀' : '轮到 玩家 2 🌙', 1100);
    }
  }
  const p = activeP();
  world.setBallStyle(state.activePlayer);
  syncStarVisualsForActivePlayer();
  fx.resetTrail();
  orientCameraToCup(c, p.ball);
  state.phase = 'aim';
  syncHud();
}

function scoreLabel(strokes, par) {
  if (strokes === 1) return 'HOLE IN ONE!';
  const diff = strokes - par;
  if (diff <= -2) return 'EAGLE!';
  if (diff === -1) return 'BIRDIE!';
  if (diff === 0) return 'PAR';
  if (diff === 1) return 'BOGEY (+1)';
  if (diff === 2) return 'DOUBLE BOGEY (+2)';
  return `+${diff}`;
}

function finishHole() {
  state.phase = 'hole_done';
  const c = currentCourse();
  const p0 = state.players[0];
  const p1 = state.players[1];

  // 记录本洞成绩
  const starsBest = Math.max(...state.players.map((p) => p.stars.filter(Boolean).length));
  state.tourScores.push({
    id: c.id,
    name: c.name,
    par: c.par,
    strokes: state.players.map((p) => p.strokes),
    stars: starsBest,
  });

  // 单人模式保存最佳纪录
  if (state.mode === 'solo') {
    const prev = state.save[c.id] || {};
    state.save[c.id] = {
      best: prev.best ? Math.min(prev.best, p0.strokes) : p0.strokes,
      stars: Math.max(prev.stars || 0, starsBest),
    };
    persistSave(state.save);
  }

  document.getElementById('res-kicker').textContent = `第 ${c.id} 洞 · ${c.name}（Par ${c.par}）`;
  if (state.mode === 'solo') {
    document.getElementById('res-title').textContent = scoreLabel(p0.strokes, c.par);
    document.getElementById('res-stars').textContent = renderStarsStr(p0.stars);
    const diff = p0.strokes - c.par;
    const diffStr = diff === 0 ? 'E' : diff > 0 ? `+${diff}` : `${diff}`;
    document.getElementById('res-stats').innerHTML = `
      <div class="stat-box"><div class="sv">${p0.strokes}</div><div class="sl">本洞杆数</div></div>
      <div class="stat-box"><div class="sv">${diffStr}</div><div class="sl">相对标准杆</div></div>
      <div class="stat-box"><div class="sv">${starsBest}/3</div><div class="sl">收集星星</div></div>`;
  } else {
    const winTxt =
      p0.strokes < p1.strokes
        ? '本洞 玩家 1 胜出 ☀'
        : p1.strokes < p0.strokes
        ? '本洞 玩家 2 胜出 🌙'
        : '本洞势均力敌 · 平局！';
    document.getElementById('res-title').textContent = winTxt;
    document.getElementById('res-stars').textContent = `☀ ${p0.strokes} 杆  vs  🌙 ${p1.strokes} 杆`;
    document.getElementById('res-stats').innerHTML = `
      <div class="stat-box"><div class="sv">${p0.strokes}</div><div class="sl">玩家 1 ☀</div></div>
      <div class="stat-box"><div class="sv">${p1.strokes}</div><div class="sl">玩家 2 🌙</div></div>`;
  }

  const nextBtn = document.getElementById('btn-next-hole');
  nextBtn.textContent = state.holeIndex >= COURSES.length - 1 ? '查看总成绩单 🏆' : '下一洞 →';
  document.body.classList.remove('hall-hide');
  el.holeModal.classList.remove('hidden');
}

function showTourSummary() {
  state.phase = 'tour_done';
  el.holeModal.classList.add('hidden');
  document.body.classList.remove('hall-hide');
  el.tourModal.classList.remove('hidden');

  const totalPar = state.tourScores.reduce((a, r) => a + r.par, 0);
  const totalStars = state.tourScores.reduce((a, r) => a + r.stars, 0);
  const p0Sum = state.tourScores.reduce((a, r) => a + r.strokes[0], 0);
  const p1Sum = state.mode === '2p' ? state.tourScores.reduce((a, r) => a + r.strokes[1], 0) : 0;

  if (state.mode === 'solo') {
    const diff = p0Sum - totalPar;
    const title = diff <= -3 ? '星岛大师 🏆' : diff <= 0 ? '果岭之星 ✨' : '奇幻旅人 ⛳';
    document.getElementById('tour-title').textContent = title;
    document.getElementById('tour-subtitle').textContent = `总杆数 ${p0Sum}（标准杆 ${totalPar}，${diff <= 0 ? diff : '+' + diff}）· 收集星星 ★ ${totalStars}`;
  } else {
    const w = p0Sum < p1Sum ? '玩家 1 夺冠！☀ 🏆' : p1Sum < p0Sum ? '玩家 2 夺冠！🌙 🏆' : '双人并列冠军！🤝 🏆';
    document.getElementById('tour-title').textContent = w;
    document.getElementById('tour-subtitle').textContent = `☀ 玩家 1：${p0Sum} 杆   |   🌙 玩家 2：${p1Sum} 杆`;
  }

  const rows = state.tourScores
    .map((r) => {
      const cls0 = r.strokes[0] < r.par ? 'under' : r.strokes[0] > r.par ? 'over' : '';
      if (state.mode === 'solo') {
        return `<tr><td>#${r.id} ${r.name}</td><td>${r.par}</td><td class="${cls0}">${r.strokes[0]}</td><td>${'★'.repeat(r.stars)}</td></tr>`;
      }
      const cls1 = r.strokes[1] < r.par ? 'under' : r.strokes[1] > r.par ? 'over' : '';
      return `<tr><td>#${r.id} ${r.name}</td><td>${r.par}</td><td class="${cls0}">${r.strokes[0]}</td><td class="${cls1}">${r.strokes[1]}</td></tr>`;
    })
    .join('');

  document.getElementById('scorecard-wrap').innerHTML = `
    <table class="scorecard">
      <thead><tr><th>球洞</th><th>Par</th><th>${state.mode === '2p' ? 'P1 ☀' : '杆数'}</th><th>${state.mode === '2p' ? 'P2 🌙' : '星星'}</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
}

// =========================================================================
// 交互控制：拖拽拉杆蓄力 + 右键/双指旋转 + 快捷键
// =========================================================================
const drag = {
  active: false,
  orbit: false,
  pointerId: null,
  startX: 0,
  startY: 0,
  curX: 0,
  curY: 0,
  vx: 0,
  vz: 0,
  power01: 0,
};

const raycaster = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hitPt = new THREE.Vector3();

function screenToBallPlane(clientX, clientY, ballY) {
  const ndc = new THREE.Vector2(
    (clientX / window.innerWidth) * 2 - 1,
    -(clientY / window.innerHeight) * 2 + 1
  );
  raycaster.setFromCamera(ndc, camera);
  groundPlane.constant = -ballY;
  if (raycaster.ray.intersectPlane(groundPlane, hitPt)) {
    return { x: hitPt.x, z: hitPt.z };
  }
  return null;
}

function updateAimFromDrag() {
  if (!drag.active || state.phase !== 'aim') return;
  const p = activeP();
  const c = currentCourse();

  // 采用屏幕空间相对相机朝向的弹弓拉杆：在屏幕任何位置（包括天际线附近）拖拽都 100% 稳定触发！
  const sdx = drag.curX - drag.startX;
  const sdy = drag.curY - drag.startY;
  const pxDist = Math.hypot(sdx, sdy);
  const minPx = 14;
  const maxPx = Math.min(240, Math.max(150, Math.min(window.innerWidth, window.innerHeight) * 0.28));

  if (pxDist < minPx) {
    drag.power01 = 0;
    drag.vx = 0;
    drag.vz = 0;
    world.hideAim();
    el.powerFill.style.width = '0%';
    el.powerPct.textContent = '取消';
    return;
  }

  // 相机水平前向与右向向量（俯视模式时默认朝 -Z）
  const yaw = cam.overview ? 0 : cam.yaw;
  const fwdX = -Math.sin(yaw);
  const fwdZ = -Math.cos(yaw);
  const rightX = Math.cos(yaw);
  const rightZ = -Math.sin(yaw);

  // 弹弓向后拉：向下拖(sdy>0) -> 向前打(+fwd)；向右拖(sdx>0) -> 向左打(-right)
  const dirX = fwdX * sdy - rightX * sdx;
  const dirZ = fwdZ * sdy - rightZ * sdx;
  const dirLen = Math.hypot(dirX, dirZ) || 1;

  const power01 = Math.min(1, (pxDist - minPx) / (maxPx - minPx));
  // 平滑非线性力度曲线：轻推更精准，满力爆发足
  const speed = (0.14 + Math.pow(power01, 1.12) * 0.86) * MAX_SHOT_SPEED;
  drag.power01 = power01;
  drag.vx = (dirX / dirLen) * speed;
  drag.vz = (dirZ / dirLen) * speed;

  const pred = predictTrajectory(p.ball, drag.vx, drag.vz, c, state.simTime, state.easyMode);
  world.showAim(pred, p.ball, power01);

  const pct = Math.round(power01 * 100);
  el.powerFill.style.width = `${pct}%`;
  el.powerPct.textContent = pred.inCup ? `${pct}% · 预计进洞！` : `${pct}%`;
}

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('pointerdown', (e) => {
  sound.unlock();
  if (state.phase === 'menu' || state.phase === 'hole_done' || state.phase === 'tour_done') return;

  // 右键 / 中键 -> 旋转相机
  if (e.button === 2 || e.button === 1) {
    drag.orbit = true;
    drag.pointerId = e.pointerId;
    drag.startX = e.clientX;
    drag.startY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('dragging');
    return;
  }

  // 左键 / 触屏 -> 瞄准拉杆（仅在 aim 阶段）
  if (state.phase === 'aim') {
    drag.active = true;
    drag.orbit = false;
    drag.pointerId = e.pointerId;
    drag.startX = e.clientX;
    drag.startY = e.clientY;
    drag.curX = e.clientX;
    drag.curY = e.clientY;
    drag.power01 = 0;
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('dragging');
    el.powerWrap.classList.remove('hidden');
    updateAimFromDrag();
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (e.pointerId !== drag.pointerId) return;
  if (drag.orbit) {
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    drag.startX = e.clientX;
    drag.startY = e.clientY;
    cam.targetYaw -= dx * 0.0075;
    cam.pitch = Math.max(0.28, Math.min(1.25, cam.pitch + dy * 0.005));
    return;
  }
  if (drag.active) {
    drag.curX = e.clientX;
    drag.curY = e.clientY;
    updateAimFromDrag();
  }
});

function releasePointer(e) {
  if (e.pointerId !== drag.pointerId) return;
  canvas.classList.remove('dragging');
  try {
    canvas.releasePointerCapture(e.pointerId);
  } catch {}

  if (drag.orbit) {
    drag.orbit = false;
    drag.pointerId = null;
    return;
  }
  if (drag.active) {
    drag.active = false;
    drag.pointerId = null;
    el.powerWrap.classList.add('hidden');
    world.hideAim();

    if (drag.power01 > 0.01 && state.phase === 'aim') {
      const p = activeP();
      p.lastSafe = { x: p.ball.x, y: p.ball.y, z: p.ball.z };
      p.ball.vx = drag.vx;
      p.ball.vz = drag.vz;
      p.ball.vy = 0;
      p.strokes++;
      state.phase = 'roll';
      sound.playPutt(drag.power01);
      fx.spawnBurst(p.ball.x, p.ball.y, p.ball.z, 0xffe49c, 10, 2.4, 0.35, 1.0);
      syncHud();
    }
  }
}

canvas.addEventListener('pointerup', releasePointer);
canvas.addEventListener('pointercancel', releasePointer);

canvas.addEventListener(
  'wheel',
  (e) => {
    cam.dist = Math.max(7.2, Math.min(22, cam.dist + e.deltaY * 0.01));
  },
  { passive: true }
);

// 键盘快捷键
window.addEventListener('keydown', (e) => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyQ' || e.code === 'KeyA') cam.keys.left = true;
  if (e.code === 'ArrowRight' || e.code === 'KeyE' || e.code === 'KeyD') cam.keys.right = true;
  if (e.code === 'Tab' && state.phase !== 'menu') {
    e.preventDefault();
    cam.overview = !cam.overview;
    syncHud();
  }
  if (e.code === 'KeyR' && (state.phase === 'aim' || state.phase === 'roll')) {
    startHole(state.holeIndex);
  }
  if (e.code === 'KeyM') {
    sound.toggleMute();
    syncHud();
  }
  if (e.code === 'Escape' && state.phase !== 'menu') {
    openMenu();
  }
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyQ' || e.code === 'KeyA') cam.keys.left = false;
  if (e.code === 'ArrowRight' || e.code === 'KeyE' || e.code === 'KeyD') cam.keys.right = false;
});

// HUD & 菜单按钮事件
function openMenu() {
  state.phase = 'menu';
  world.hideAim();
  el.powerWrap.classList.add('hidden');
  el.hud.classList.add('hidden');
  el.holeModal.classList.add('hidden');
  el.tourModal.classList.add('hidden');
  buildHoleGrid();
  el.menu.classList.remove('hidden');
  document.body.classList.remove('hall-hide');
}

document.getElementById('btn-start-solo').addEventListener('click', () => {
  sound.unlock();
  state.mode = 'solo';
  state.tourScores = [];
  startHole(0);
});
document.getElementById('btn-start-2p').addEventListener('click', () => {
  sound.unlock();
  state.mode = '2p';
  state.tourScores = [];
  startHole(0);
});
el.chkEasy.addEventListener('change', () => {
  state.easyMode = el.chkEasy.checked;
});
document.getElementById('btn-cam-left').addEventListener('click', () => {
  cam.targetYaw -= 0.55;
});
document.getElementById('btn-cam-right').addEventListener('click', () => {
  cam.targetYaw += 0.55;
});
el.btnOverview.addEventListener('click', () => {
  cam.overview = !cam.overview;
  syncHud();
});
document.getElementById('btn-reset').addEventListener('click', () => {
  startHole(state.holeIndex);
});
el.btnMute.addEventListener('click', () => {
  sound.unlock();
  sound.toggleMute();
  syncHud();
});
document.getElementById('btn-menu').addEventListener('click', openMenu);
document.getElementById('btn-hole-menu').addEventListener('click', openMenu);

document.getElementById('btn-replay-hole').addEventListener('click', () => {
  state.tourScores.pop();
  startHole(state.holeIndex);
});
document.getElementById('btn-next-hole').addEventListener('click', () => {
  if (state.holeIndex >= COURSES.length - 1) showTourSummary();
  else startHole(state.holeIndex + 1);
});
document.getElementById('btn-tour-menu').addEventListener('click', openMenu);
document.getElementById('btn-tour-again').addEventListener('click', () => {
  state.tourScores = [];
  startHole(0);
});

// =========================================================================
// 物理事件处理与主循环
// =========================================================================
function handlePhysicsEvents(events) {
  const p = activeP();
  const c = currentCourse();

  for (const ev of events) {
    if (ev.type === 'wall') {
      sound.playWallHit(ev.speed, ev.style);
      if (ev.speed > 2.0) {
        fx.spawnBurst(ev.x, ev.y, ev.z, ev.style === 'crystal' ? 0x8ef5ff : 0xffe6b8, 8, 2.6, 0.32, 1.2);
      }
    } else if (ev.type === 'bumper') {
      sound.playBumper();
      world.triggerBumperPulse(ev.index);
      fx.spawnBurst(ev.x, ev.y, ev.z, 0xff9ec8, 16, 4.2, 0.55, 2.2);
    } else if (ev.type === 'boost') {
      sound.playBoost();
      fx.spawnBurst(ev.x, ev.y, ev.z, 0x6cf7ff, 14, 3.8, 0.45, 1.5);
    } else if (ev.type === 'portal') {
      sound.playPortal();
      fx.spawnBurst(ev.from.x, ev.from.y + 0.35, ev.from.z, ev.color, 20, 4.5, 0.65, 2.6);
      fx.spawnBurst(ev.to.x, ev.to.y + 0.35, ev.to.z, ev.color, 24, 5.0, 0.75, 2.8);
      fx.resetTrail();
      showBanner('✨ 星门跃迁！', 900);
    } else if (ev.type === 'star') {
      const count = p.stars.filter(Boolean).length - 1;
      sound.playStar(count);
      world.hideStar(ev.index);
      fx.spawnBurst(ev.x, ev.y, ev.z, 0xffe066, 20, 4.2, 0.7, 2.4);
      syncHud();
    } else if (ev.type === 'cup') {
      p.finished = true;
      state.phase = 'cup_anim';
      state.cupAnimTimer = 1.15;
      sound.playCupIn(p.strokes - c.par);
      fx.spawnCelebration(ev.x, ev.y, ev.z);
      showBanner(scoreLabel(p.strokes, c.par), 1400);
    } else if (ev.type === 'oob') {
      sound.playSplash();
      fx.spawnBurst(ev.x, ev.y + 1.5, ev.z, 0xffffff, 22, 4.0, 0.8, 3.2);
      // 回到上次安全击球位置，+1 罚杆
      p.strokes++;
      p.ball = makeBallAt({ x: p.lastSafe.x, y: p.lastSafe.y - BALL_R, z: p.lastSafe.z });
      fx.resetTrail();
      showBanner('☁ 落入云海 +1 罚杆', 1200);
      syncHud();
      advanceTurnOrFinish();
    } else if (ev.type === 'stop') {
      advanceTurnOrFinish();
    }
  }
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (composer) composer.setSize(window.innerWidth, window.innerHeight);
});

// 初始背景展示（菜单背后即呈现实时 3D 晨樱浮岛！）
world.loadCourse(COURSES[0]);
fx.setAmbient(WORLDS.spring.particleType);
buildHoleGrid();
if (DEBUG) el.debug.classList.remove('hidden');

// 支持 ?hole=N 直接开局方便测试与分享
if (START_HOLE_PARAM >= 1 && START_HOLE_PARAM <= COURSES.length) {
  startHole(START_HOLE_PARAM - 1);
}

let lastNow = performance.now();
let fpsFrames = 0;
let fpsAccum = 0;
let slowSec = 0;

function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;
  state.simTime += dt;

  // 键盘旋转视角
  if (cam.keys.left) cam.targetYaw -= 1.8 * dt;
  if (cam.keys.right) cam.targetYaw += 1.8 * dt;

  const c = currentCourse();
  const p = state.players.length ? activeP() : null;
  const ball = p ? p.ball : { x: c.start.x, y: c.start.y + BALL_R, z: c.start.z, vx: 0, vz: 0 };

  if (state.phase === 'roll' && p) {
    const events = stepBallPhysics(p.ball, c, dt, state.simTime, {
      easyMode: state.easyMode,
      collectStars: true,
      recordEvents: true,
      starMask: p.stars,
    });
    state.trailTick += dt;
    if (state.trailTick > 0.022) {
      state.trailTick = 0;
      fx.pushTrail(p.ball.x, p.ball.y, p.ball.z, state.activePlayer === 0 ? 0xffe49c : 0xff9ad0);
    }
    if (events.length) handlePhysicsEvents(events);
  } else if (state.phase === 'cup_anim' && p) {
    // 丝滑吸入洞底动画
    p.ball.x += (c.cup.x - p.ball.x) * Math.min(1, dt * 10);
    p.ball.z += (c.cup.z - p.ball.z) * Math.min(1, dt * 10);
    p.ball.y += (c.cup.y - 0.16 - p.ball.y) * Math.min(1, dt * 8);
    state.cupAnimTimer -= dt;
    if (state.cupAnimTimer <= 0) {
      advanceTurnOrFinish();
    }
  } else if (state.phase === 'aim' && drag.active) {
    // 动态机关（风车/移动块）移动时实时刷新预览线
    updateAimFromDrag();
  }

  // 更新世界和粒子
  world.setIdleHint(state.phase === 'aim' && !drag.active, ball, state.simTime);
  world.update(dt, state.simTime, ball, c);
  fx.update(dt, state.simTime);

  // 更新相机
  if (state.phase === 'menu') {
    const a = state.simTime * 0.22;
    camera.position.set(Math.sin(a) * 18, 11.5, Math.cos(a) * 18);
    camera.lookAt(0, 0.5, 0);
  } else if (cam.overview) {
    const midX = (c.start.x + c.cup.x) * 0.5;
    const midZ = (c.start.z + c.cup.z) * 0.5;
    const targetPos = new THREE.Vector3(midX, 26, midZ + 6.5);
    const targetLook = new THREE.Vector3(midX, 0.3, midZ);
    cam.pos.lerp(targetPos, Math.min(1, dt * 6));
    cam.lookAt.lerp(targetLook, Math.min(1, dt * 6));
    camera.position.copy(cam.pos);
    camera.lookAt(cam.lookAt);
  } else {
    // 角度最短路径插值
    let diff = cam.targetYaw - cam.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    cam.yaw += diff * Math.min(1, dt * 7);

    const lookTarget = new THREE.Vector3(ball.x, ball.y + 0.3, ball.z);
    cam.lookAt.lerp(lookTarget, Math.min(1, dt * 8));

    const horiz = Math.cos(cam.pitch) * cam.dist;
    const vert = Math.sin(cam.pitch) * cam.dist;
    const desired = new THREE.Vector3(
      cam.lookAt.x + Math.sin(cam.yaw) * horiz,
      cam.lookAt.y + vert,
      cam.lookAt.z + Math.cos(cam.yaw) * horiz
    );
    cam.pos.lerp(desired, Math.min(1, dt * 8));
    camera.position.copy(cam.pos);
    camera.lookAt(cam.lookAt);
  }

  // 渲染（自适应画质：持续低于 32fps 时自动关闭 Bloom）
  if (useBloom && composer) composer.render();
  else renderer.render(scene, camera);

  fpsFrames++;
  fpsAccum += dt;
  if (fpsAccum >= 0.5) {
    const fps = Math.round(fpsFrames / fpsAccum);
    if (fps < 32 && useBloom && !FORCED_Q) {
      slowSec += fpsAccum;
      if (slowSec > 2.5) {
        useBloom = false;
        renderer.setPixelRatio(1);
      }
    } else {
      slowSec = 0;
    }
    if (DEBUG) {
      el.debug.textContent = `FPS ${fps} | Bloom ${useBloom ? 'ON' : 'OFF'} | Hole #${c.id} | Ball (${ball.x.toFixed(1)}, ${ball.y.toFixed(1)}, ${ball.z.toFixed(1)})`;
    }
    fpsFrames = 0;
    fpsAccum = 0;
  }
}

requestAnimationFrame(tick);
