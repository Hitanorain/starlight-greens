import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function finalize(canvas, repeatX = 1, repeatY = 1, srgb = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// 棋盘条纹果岭草坪贴图（高尔夫经典视觉引导！）
export function createGrassTexture(colorA, colorB) {
  const [c, ctx] = makeCanvas(256, 256);
  const cell = 64;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? colorA : colorB;
      ctx.fillRect(x * cell, y * cell, cell, cell);
    }
  }
  // 细微草丝颗粒感
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.055)' : 'rgba(0,25,10,0.06)';
    ctx.fillRect(x, y, 2, 3);
  }
  return finalize(c, 2, 2);
}

// 温暖木桥/木坡木纹贴图
export function createWoodTexture() {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#9c6a43';
  ctx.fillRect(0, 0, 256, 256);
  const planks = 8;
  const h = 256 / planks;
  for (let i = 0; i < planks; i++) {
    const shade = (i % 2 === 0 ? 8 : -8) + (Math.random() * 10 - 5);
    ctx.fillStyle = `rgb(${156 + shade}, ${106 + shade * 0.7}, ${68 + shade * 0.5})`;
    ctx.fillRect(0, i * h + 2, 256, h - 3);
    ctx.fillStyle = 'rgba(40,22,10,0.45)';
    ctx.fillRect(0, i * h, 256, 2);
    // 木纹纤维
    ctx.strokeStyle = 'rgba(70,38,18,0.16)';
    ctx.lineWidth = 1;
    for (let j = 0; j < 6; j++) {
      ctx.beginPath();
      const yy = i * h + 4 + Math.random() * (h - 8);
      ctx.moveTo(0, yy);
      ctx.bezierCurveTo(85, yy + Math.random() * 4 - 2, 170, yy + Math.random() * 4 - 2, 256, yy);
      ctx.stroke();
    }
  }
  return finalize(c, 1, 2);
}

// 柔和沙坑波纹贴图
export function createSandTexture() {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#e7cf98';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    const g = ctx.createLinearGradient(0, y, 0, y + 16);
    g.addColorStop(0, 'rgba(255,250,230,0.22)');
    g.addColorStop(0.5, 'rgba(180,145,85,0.16)');
    g.addColorStop(1, 'rgba(255,250,230,0.22)');
    ctx.fillStyle = g;
    ctx.fillRect(0, y, 256, 16);
  }
  for (let i = 0; i < 3000; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(130,95,45,0.12)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  return finalize(c, 1, 1);
}

// 极光星晶冰面贴图
export function createIceTexture() {
  const [c, ctx] = makeCanvas(256, 256);
  const g = ctx.createLinearGradient(0, 0, 256, 256);
  g.addColorStop(0, '#8fe7f5');
  g.addColorStop(0.5, '#6ec8ea');
  g.addColorStop(1, '#a9f3ff');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(255,255,255,0.38)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 18; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 70, y + (Math.random() - 0.5) * 70);
    ctx.stroke();
  }
  return finalize(c, 2, 2);
}

// 发光加速带箭头贴图（滚动 UV 动画）
export function createBoostTexture() {
  const [c, ctx] = makeCanvas(128, 256);
  ctx.fillStyle = '#1b3556';
  ctx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 3; i++) {
    const y = i * 85 + 24;
    ctx.strokeStyle = '#6cf7ff';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(22, y + 36);
    ctx.lineTo(64, y);
    ctx.lineTo(106, y + 36);
    ctx.stroke();

    ctx.strokeStyle = '#e8ffff';
    ctx.lineWidth = 5;
    ctx.stroke();
  }
  return finalize(c, 1, 1);
}

// 石质护栏纹理
export function createStoneTexture(baseHex = '#e6ddd0') {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = 'rgba(70,60,80,0.22)';
  ctx.lineWidth = 3;
  for (let r = 0; r < 2; r++) {
    const y = r * 64;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
    const off = r % 2 === 0 ? 0 : 64;
    for (let x = off; x < 256; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 64);
      ctx.stroke();
    }
  }
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(50,40,60,0.08)';
    ctx.fillRect(Math.random() * 256, Math.random() * 128, 2, 2);
  }
  return finalize(c, 2, 1);
}

// 柔和星光粒子 Sprite
export function createGlowSprite() {
  const [c, ctx] = makeCanvas(64, 64);
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.3, 'rgba(255,245,215,0.75)');
  g.addColorStop(0.7, 'rgba(255,210,160,0.2)');
  g.addColorStop(1, 'rgba(255,210,160,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
