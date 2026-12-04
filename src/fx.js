import * as THREE from 'three';

// 轻量高性能粒子系统：季节漂浮物（樱花瓣 / 枫叶 / 星尘）+ 击球火花/传送光爆/进洞彩带 + 球尾星轨

export class FxSystem {
  constructor(scene, glowTex) {
    this.scene = scene;
    this.glowTex = glowTex;
    this.bursts = [];
    this.ambient = null;
    this.ambientData = [];
    this.trailPoints = [];
    this.trailMesh = null;
    this._initTrail();
  }

  _initTrail() {
    const count = 26;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.34,
      map: this.glowTex,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
    });
    this.trailMesh = new THREE.Points(geo, mat);
    this.trailMesh.frustumCulled = false;
    this.scene.add(this.trailMesh);
    this.trailMax = count;
  }

  resetTrail() {
    this.trailPoints.length = 0;
    const pos = this.trailMesh.geometry.attributes.position;
    for (let i = 0; i < this.trailMax; i++) {
      pos.setXYZ(i, 0, -999, 0);
    }
    pos.needsUpdate = true;
  }

  pushTrail(x, y, z, colorHex = 0xffe49c) {
    this.trailPoints.unshift({ x, y, z, color: new THREE.Color(colorHex) });
    if (this.trailPoints.length > this.trailMax) this.trailPoints.pop();
    this._syncTrail();
  }

  _syncTrail() {
    const pos = this.trailMesh.geometry.attributes.position;
    const col = this.trailMesh.geometry.attributes.color;
    for (let i = 0; i < this.trailMax; i++) {
      const p = this.trailPoints[i];
      if (p) {
        const fade = 1 - i / this.trailMax;
        pos.setXYZ(i, p.x, p.y, p.z);
        col.setXYZ(i, p.color.r * fade, p.color.g * fade, p.color.b * fade);
      } else {
        pos.setXYZ(i, 0, -999, 0);
        col.setXYZ(i, 0, 0, 0);
      }
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
  }

  setAmbient(type) {
    if (this.ambient) {
      this.scene.remove(this.ambient);
      this.ambient.geometry.dispose();
      this.ambient.material.dispose();
      this.ambient = null;
    }
    const count = 90;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    this.ambientData = [];

    const palette =
      type === 'petal'
        ? [0xffc2dc, 0xffdced, 0xfff0f5]
        : type === 'leaf'
        ? [0xff8c42, 0xffb84d, 0xe85a3c]
        : [0x7ff5df, 0xa8d8ff, 0xffe49c];

    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * 34;
      const y = Math.random() * 14 - 2;
      const z = (Math.random() - 0.5) * 34;
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
      const c = new THREE.Color(palette[i % palette.length]);
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
      this.ambientData.push({
        phase: Math.random() * Math.PI * 2,
        speed: type === 'spark' ? 0.35 + Math.random() * 0.45 : -(0.5 + Math.random() * 0.7),
        drift: 0.4 + Math.random() * 0.8,
      });
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({
      size: type === 'spark' ? 0.38 : 0.45,
      map: this.glowTex,
      transparent: true,
      opacity: type === 'spark' ? 0.85 : 0.75,
      depthWrite: false,
      blending: type === 'spark' ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexColors: true,
    });
    this.ambient = new THREE.Points(geo, mat);
    this.ambient.frustumCulled = false;
    this.scene.add(this.ambient);
    this.ambientType = type;
  }

  spawnBurst(x, y, z, colorHex, count = 18, speed = 4.5, life = 0.75, upward = 2.4) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const vel = [];
    for (let i = 0; i < count; i++) {
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
      const a = Math.random() * Math.PI * 2;
      const sp = (0.35 + Math.random() * 0.85) * speed;
      vel.push(Math.cos(a) * sp, upward + Math.random() * speed * 0.7, Math.sin(a) * sp);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.44,
      map: this.glowTex,
      color: colorHex,
      transparent: true,
      opacity: 1,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    this.scene.add(pts);
    this.bursts.push({ pts, vel, age: 0, life });
  }

  spawnCelebration(x, y, z) {
    const colors = [0xffe08a, 0xff9fc8, 0x7fe7d6, 0xb9a3ff, 0xffffff];
    colors.forEach((c) => {
      this.spawnBurst(x, y + 0.3, z, c, 22, 5.2, 1.45, 5.4);
    });
  }

  update(dt, time) {
    // 季节环境粒子漂浮
    if (this.ambient) {
      const pos = this.ambient.geometry.attributes.position;
      for (let i = 0; i < this.ambientData.length; i++) {
        const d = this.ambientData[i];
        let x = pos.getX(i) + Math.sin(time * 0.7 + d.phase) * d.drift * dt;
        let y = pos.getY(i) + d.speed * dt;
        let z = pos.getZ(i) + Math.cos(time * 0.55 + d.phase) * d.drift * dt;
        if (y < -3) y = 12;
        if (y > 13) y = -2;
        pos.setXYZ(i, x, y, z);
      }
      pos.needsUpdate = true;
    }

    // 爆炸/庆祝粒子
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.age += dt;
      if (b.age >= b.life) {
        this.scene.remove(b.pts);
        b.pts.geometry.dispose();
        b.pts.material.dispose();
        this.bursts.splice(i, 1);
        continue;
      }
      const pos = b.pts.geometry.attributes.position;
      const n = pos.count;
      for (let k = 0; k < n; k++) {
        b.vel[k * 3 + 1] -= 9.8 * dt;
        pos.setXYZ(
          k,
          pos.getX(k) + b.vel[k * 3] * dt,
          pos.getY(k) + b.vel[k * 3 + 1] * dt,
          pos.getZ(k) + b.vel[k * 3 + 2] * dt
        );
      }
      pos.needsUpdate = true;
      b.pts.material.opacity = Math.max(0, 1 - b.age / b.life);
    }

    // 球停止后渐隐尾迹
    if (this.trailPoints.length > 0 && this.trailMesh) {
      this._syncTrail();
    }
  }
}
