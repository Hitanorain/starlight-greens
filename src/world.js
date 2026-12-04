import * as THREE from 'three';
import { WORLDS } from './courses.js';
import { BALL_R, getMoverPos } from './physics.js';
import {
  createGrassTexture,
  createWoodTexture,
  createSandTexture,
  createIceTexture,
  createBoostTexture,
  createStoneTexture,
} from './textures.js';

// 自定义 GLSL 天空穹顶：季节三段渐变 + 闪烁星空 + 第 3 世界动态极光帘幕！
function createSkyDome() {
  const geo = new THREE.SphereGeometry(140, 32, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(0x4d74c8) },
      uMid: { value: new THREE.Color(0xd992b8) },
      uBot: { value: new THREE.Color(0xffd7b0) },
      uTime: { value: 0 },
      uAurora: { value: 0 },
      uStars: { value: 0.2 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uBot;
      uniform float uTime;
      uniform float uAurora;
      uniform float uStars;
      varying vec3 vDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      void main() {
        float h = clamp(vDir.y, -0.35, 1.0);
        vec3 col = h < 0.15
          ? mix(uBot, uMid, smoothstep(-0.25, 0.15, h))
          : mix(uMid, uTop, smoothstep(0.15, 0.78, h));

        // 柔和夕阳/月晕
        float sunGlow = pow(max(0.0, dot(vDir, normalize(vec3(0.45, 0.22, -0.85)))), 14.0);
        col += uBot * sunGlow * 0.35;

        // 闪烁星点（略微延伸至地平线附近，低俯角也能看见深空星辉）
        if (uStars > 0.01 && vDir.y > -0.18) {
          vec2 uv = vDir.xz / (abs(vDir.y) + 0.42) * 38.0;
          vec2 id = floor(uv);
          vec2 gv = fract(uv) - 0.5;
          float rnd = hash(id);
          if (rnd > 0.92) {
            float d = length(gv);
            float tw = 0.55 + 0.45 * sin(uTime * (2.0 + rnd * 4.0) + rnd * 30.0);
            float star = smoothstep(0.17, 0.0, d) * tw * uStars * smoothstep(-0.18, 0.14, vDir.y);
            col += vec3(1.0, 0.96, 0.88) * star * 1.15;
          }
        }

        // 动态极光帘幕（星夜极光世界，包含地平线辉光反射）
        if (uAurora > 0.01 && vDir.y > -0.28) {
          float ang = atan(vDir.x, vDir.z);
          float band1 = sin(ang * 3.0 + uTime * 0.28 + sin(vDir.y * 5.0 - uTime * 0.35));
          float band2 = cos(ang * 5.0 - uTime * 0.22 + vDir.y * 3.5);
          float curtain = smoothstep(0.12, 0.88, band1 * 0.6 + band2 * 0.4);
          float vMask = smoothstep(-0.26, 0.12, vDir.y) * smoothstep(0.82, 0.22, vDir.y);
          vec3 aCol = mix(vec3(0.24, 0.96, 0.76), vec3(0.62, 0.46, 1.0), smoothstep(-0.05, 0.48, vDir.y));
          col += aCol * curtain * vMask * uAurora * 0.62;
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

// 风格化 3D 低多边形云朵群（漂浮在浮岛下方，营造“天空之岛”空间感）
function createCloudSea() {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.0,
    transparent: true,
    opacity: 0.76,
  });
  const sphereGeo = new THREE.IcosahedronGeometry(1, 1);

  for (let i = 0; i < 24; i++) {
    const cloud = new THREE.Group();
    const puffs = 3 + (i % 3);
    for (let p = 0; p < puffs; p++) {
      const m = new THREE.Mesh(sphereGeo, mat);
      const r = 2.0 + Math.random() * 2.4;
      m.scale.set(r * 1.4, r * 0.62, r * 1.1);
      m.position.set((p - (puffs - 1) * 0.5) * 2.2, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 1.4);
      cloud.add(m);
    }
    const angle = (i / 24) * Math.PI * 2 + Math.random() * 0.4;
    const dist = 12 + Math.random() * 38;
    cloud.position.set(Math.cos(angle) * dist, -6.5 - Math.random() * 7.5, Math.sin(angle) * dist);
    cloud.userData = { speed: 0.25 + Math.random() * 0.4, baseZ: cloud.position.z };
    group.add(cloud);
  }
  return group;
}

// 浮岛岩石锥体底座（上宽下尖的奇幻悬浮岛礁）
function createIslandBase(spec, rockMat, rimMat) {
  const group = new THREE.Group();
  const radialSegs = 16;
  const rx = spec.rx * 1.12;
  const rz = spec.rz * 1.12;
  const coneGeo = new THREE.CylinderGeometry(1.0, 0.14, spec.depth, radialSegs, 3);
  const pos = coneGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    // 顶部保留平整轮廓，中下部增加自然岩石棱角起伏
    const factor = vy > spec.depth * 0.42 ? 0.03 : 0.15;
    const n = 1 + Math.sin(vx * 5.1 + vz * 4.3 + vy * 1.7) * factor;
    pos.setXYZ(i, vx * rx * n, vy, vz * rz * n);
  }
  coneGeo.computeVertexNormals();
  const rock = new THREE.Mesh(coneGeo, rockMat);
  rock.position.set(spec.x, spec.y - spec.depth * 0.5 - 0.14, spec.z);
  rock.receiveShadow = true;
  group.add(rock);

  // 岛面草地边缘绿托盘
  const rimGeo = new THREE.CylinderGeometry(1.0, 0.96, 0.26, radialSegs);
  rimGeo.scale(rx * 1.01, 1, rz * 1.01);
  const rim = new THREE.Mesh(rimGeo, rimMat);
  rim.position.set(spec.x, spec.y - 0.14, spec.z);
  rim.receiveShadow = true;
  group.add(rim);

  return group;
}

// 季节树木与装饰道具
function createProp(prop, world) {
  const g = new THREE.Group();
  g.position.set(prop.x, prop.y, prop.z);
  const s = prop.s || 1;
  g.scale.setScalar(s);

  if (prop.type === 'sakura' || prop.type === 'maple') {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4b3e, roughness: 0.9 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 1.5, 7), trunkMat);
    trunk.position.y = 0.75;
    trunk.castShadow = true;
    g.add(trunk);

    const colors =
      prop.type === 'sakura' ? [0xffb4d4, 0xffd2e6, 0xf69ac0] : [0xe86138, 0xff9442, 0xf2b84b];
    const crownGeo = new THREE.IcosahedronGeometry(0.95, 1);
    const offsets = [
      [0, 2.05, 0, 1.05],
      [-0.55, 1.75, 0.35, 0.78],
      [0.58, 1.82, -0.3, 0.82],
      [0.12, 2.48, -0.15, 0.72],
    ];
    offsets.forEach(([ox, oy, oz, sc], idx) => {
      const m = new THREE.Mesh(
        crownGeo,
        new THREE.MeshStandardMaterial({ color: colors[idx % colors.length], roughness: 0.82 })
      );
      m.position.set(ox, oy, oz);
      m.scale.setScalar(sc);
      m.castShadow = true;
      g.add(m);
    });
  } else if (prop.type === 'crystal_tree') {
    // 星夜极光世界：蓝绿微光松/星晶树
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.2, 1.1, 6),
      new THREE.MeshStandardMaterial({ color: 0x3b425c, roughness: 0.85 })
    );
    trunk.position.y = 0.55;
    trunk.castShadow = true;
    g.add(trunk);

    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x328a86,
      emissive: 0x164a55,
      emissiveIntensity: 0.55,
      roughness: 0.55,
    });
    for (let tier = 0; tier < 3; tier++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.0 - tier * 0.24, 1.25 - tier * 0.15, 6), leafMat);
      cone.position.y = 1.3 + tier * 0.72;
      cone.castShadow = true;
      g.add(cone);
    }
  } else if (prop.type === 'lantern') {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.08, 1.35, 6),
      new THREE.MeshStandardMaterial({ color: 0x3f374c, roughness: 0.7, metalness: 0.3 })
    );
    post.position.y = 0.675;
    post.castShadow = true;
    g.add(post);

    const lamp = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22, 0),
      new THREE.MeshStandardMaterial({
        color: 0xfff0c4,
        emissive: world.id === 'aurora' ? 0x7ef7e0 : 0xffbe66,
        emissiveIntensity: 2.2,
        roughness: 0.2,
      })
    );
    lamp.position.y = 1.42;
    g.add(lamp);
  } else if (prop.type === 'rock') {
    const r = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.65, 0),
      new THREE.MeshStandardMaterial({ color: 0x8e869c, roughness: 0.92 })
    );
    r.scale.set(1.2, 0.75, 0.95);
    r.position.y = 0.32;
    r.castShadow = true;
    r.receiveShadow = true;
    g.add(r);
  }
  return g;
}

// 5 角星形立体收集物
function createStarMesh() {
  const group = new THREE.Group();
  const shape = new THREE.Shape();
  const spikes = 5;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? 0.38 : 0.17;
    const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  geo.center();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffe27a,
    emissive: 0xffae33,
    emissiveIntensity: 1.4,
    roughness: 0.22,
    metalness: 0.4,
  });
  const mesh = new THREE.Mesh(geo, mat);
  group.add(mesh);
  return group;
}

export class GameWorld {
  constructor(scene) {
    this.scene = scene;
    this.courseGroup = new THREE.Group();
    this.scene.add(this.courseGroup);

    // 天空 & 光照
    this.sky = createSkyDome();
    this.scene.add(this.sky);

    this.clouds = createCloudSea();
    this.scene.add(this.clouds);

    this.hemi = new THREE.HemisphereLight(0xffe4ec, 0x5c7c58, 0.72);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xfff0d2, 1.55);
    this.sun.position.set(16, 26, 14);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.near = 2;
    this.sun.shadow.camera.far = 70;
    const d = 22;
    this.sun.shadow.camera.left = -d;
    this.sun.shadow.camera.right = d;
    this.sun.shadow.camera.top = d;
    this.sun.shadow.camera.bottom = -d;
    this.sun.shadow.bias = -0.0005;
    this.scene.add(this.sun);

    // 共享纹理缓存
    this.texCache = {
      wood: createWoodTexture(),
      sand: createSandTexture(),
      ice: createIceTexture(),
      boost: createBoostTexture(),
      stone: createStoneTexture(),
      grass: {},
    };

    // 球体 + 光晕点光源
    const ballGeo = new THREE.SphereGeometry(BALL_R, 28, 20);
    this.ballMat = new THREE.MeshStandardMaterial({
      color: 0xfff8e6,
      emissive: 0xffca66,
      emissiveIntensity: 0.45,
      roughness: 0.22,
      metalness: 0.15,
    });
    this.ballMesh = new THREE.Mesh(ballGeo, this.ballMat);
    this.ballMesh.castShadow = true;
    this.scene.add(this.ballMesh);

    this.ballLight = new THREE.PointLight(0xffdc8a, 1.2, 6);
    this.scene.add(this.ballLight);

    // 瞄准辅助线（醒目发光连续轨迹线 + 渐隐圆点 + 箭头 + 反弹点标 + 蓄力底圈 + 待机呼吸圈）
    this.aimGroup = new THREE.Group();

    const maxLinePts = 84;
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(maxLinePts * 3), 3));
    this.aimLineMat = new THREE.LineBasicMaterial({
      color: 0xfff0a8,
      transparent: true,
      opacity: 0.95,
      depthTest: false,
    });
    this.aimLine = new THREE.Line(lineGeo, this.aimLineMat);
    this.aimLine.frustumCulled = false;
    this.aimLine.renderOrder = 20;
    this.aimLine.visible = false;
    this.aimGroup.add(this.aimLine);

    this.aimDots = [];
    const dotGeo = new THREE.SphereGeometry(0.145, 12, 10);
    for (let i = 0; i < 42; i++) {
      const m = new THREE.Mesh(
        dotGeo,
        new THREE.MeshBasicMaterial({
          color: 0xfff2b0,
          transparent: true,
          opacity: 0.95,
          depthTest: false,
        })
      );
      m.renderOrder = 21;
      m.visible = false;
      this.aimGroup.add(m);
      this.aimDots.push(m);
    }

    // 反弹点高亮圆环
    this.bounceRings = [];
    const brGeo = new THREE.RingGeometry(0.16, 0.27, 20);
    for (let i = 0; i < 6; i++) {
      const br = new THREE.Mesh(
        brGeo,
        new THREE.MeshBasicMaterial({
          color: 0x7ef7ff,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.95,
          depthTest: false,
        })
      );
      br.rotation.x = -Math.PI / 2;
      br.renderOrder = 22;
      br.visible = false;
      this.aimGroup.add(br);
      this.bounceRings.push(br);
    }

    // 轨迹末端方向箭头
    const arrowGeo = new THREE.ConeGeometry(0.24, 0.56, 12);
    arrowGeo.rotateX(Math.PI / 2);
    this.aimArrowMat = new THREE.MeshBasicMaterial({
      color: 0xffe48a,
      transparent: true,
      opacity: 0.96,
      depthTest: false,
    });
    this.aimArrow = new THREE.Mesh(arrowGeo, this.aimArrowMat);
    this.aimArrow.renderOrder = 23;
    this.aimArrow.visible = false;
    this.aimGroup.add(this.aimArrow);

    this.powerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.34, 0.48, 32),
      new THREE.MeshBasicMaterial({
        color: 0xffe08a,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        depthTest: false,
      })
    );
    this.powerRing.rotation.x = -Math.PI / 2;
    this.powerRing.renderOrder = 19;
    this.powerRing.visible = false;
    this.aimGroup.add(this.powerRing);

    // 轮到击球时的柔和待机呼吸光环（提醒玩家可以直接拖拽）
    this.idleRing = new THREE.Mesh(
      new THREE.RingGeometry(0.36, 0.44, 32),
      new THREE.MeshBasicMaterial({
        color: 0xffe8a0,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.55,
      })
    );
    this.idleRing.rotation.x = -Math.PI / 2;
    this.idleRing.visible = false;
    this.aimGroup.add(this.idleRing);

    this.scene.add(this.aimGroup);

    // 动态物体引用
    this.bumperMeshes = [];
    this.windmillHubs = [];
    this.moverMeshes = [];
    this.portalRings = [];
    this.starMeshes = [];
    this.flagGroup = null;
    this.boostMaterials = [];
  }

  setBallStyle(playerIndex) {
    if (playerIndex === 0) {
      this.ballMat.color.setHex(0xfff7e2);
      this.ballMat.emissive.setHex(0xffc966);
      this.ballLight.color.setHex(0xffdc8a);
    } else {
      this.ballMat.color.setHex(0xffeaf6);
      this.ballMat.emissive.setHex(0xff74b8);
      this.ballLight.color.setHex(0xff9ad0);
    }
  }

  loadCourse(course) {
    // 清理旧关卡
    while (this.courseGroup.children.length > 0) {
      const ch = this.courseGroup.children.pop();
      ch.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material && !o.material._shared) {
          if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
          else o.material.dispose();
        }
      });
    }
    this.bumperMeshes = [];
    this.windmillHubs = [];
    this.moverMeshes = [];
    this.portalRings = [];
    this.starMeshes = [];
    this.boostMaterials = [];
    this.flagGroup = null;

    const world = WORLDS[course.world] || WORLDS.spring;

    // 更新天空 & 光照 & 雾效
    this.sky.material.uniforms.uTop.value.setHex(world.skyTop);
    this.sky.material.uniforms.uMid.value.setHex(world.skyMid);
    this.sky.material.uniforms.uBot.value.setHex(world.skyBot);
    this.sky.material.uniforms.uAurora.value = world.aurora ? 1.0 : 0.0;
    this.sky.material.uniforms.uStars.value = world.starsOpacity;
    this.scene.fog = new THREE.FogExp2(world.fogColor, world.id === 'aurora' ? 0.011 : 0.0085);

    this.sun.color.setHex(world.sunColor);
    this.sun.intensity = world.sunIntensity;
    this.hemi.color.setHex(world.hemiSky);
    this.hemi.groundColor.setHex(world.hemiGround);
    this.hemi.intensity = world.ambientIntensity;

    // 贴图与材质
    if (!this.texCache.grass[world.id]) {
      this.texCache.grass[world.id] = createGrassTexture(world.grassA, world.grassB);
    }

    const rockMat = new THREE.MeshStandardMaterial({ color: world.rockColor, roughness: 0.92, flatShading: true });
    const rimMat = new THREE.MeshStandardMaterial({ color: world.grassB, roughness: 0.88 });

    // 1. 浮岛底座
    for (const isl of course.islands) {
      this.courseGroup.add(createIslandBase(isl, rockMat, rimMat));
    }

    // 2. 球道表面（支持水平块与斜坡平面）
    for (const s of course.surfaces) {
      let mat;
      if (s.type === 'grass') {
        const tex = this.texCache.grass[world.id].clone();
        tex.needsUpdate = true;
        tex.repeat.set(Math.max(1, s.w / 2.6), Math.max(1, s.d / 2.6));
        mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.84, metalness: 0.02 });
      } else if (s.type === 'wood') {
        const tex = this.texCache.wood.clone();
        tex.needsUpdate = true;
        tex.repeat.set(Math.max(1, s.w / 2.4), Math.max(1, s.d / 2.4));
        mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72 });
      } else if (s.type === 'sand') {
        const tex = this.texCache.sand.clone();
        tex.needsUpdate = true;
        tex.repeat.set(Math.max(1, s.w / 2.2), Math.max(1, s.d / 2.2));
        mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 });
      } else if (s.type === 'ice') {
        const tex = this.texCache.ice.clone();
        tex.needsUpdate = true;
        tex.repeat.set(Math.max(1, s.w / 3.0), Math.max(1, s.d / 3.0));
        mat = new THREE.MeshStandardMaterial({
          map: tex,
          emissive: 0x266c85,
          emissiveIntensity: 0.35,
          roughness: 0.14,
          metalness: 0.15,
        });
      } else if (s.type === 'boost') {
        const tex = this.texCache.boost.clone();
        tex.needsUpdate = true;
        tex.repeat.set(1, Math.max(1, s.d / 1.8));
        mat = new THREE.MeshStandardMaterial({
          map: tex,
          emissive: 0x2be8ff,
          emissiveIntensity: 1.15,
          roughness: 0.25,
        });
        this.boostMaterials.push({ mat, tex });
      }

      const thickness = s.type === 'sand' || s.type === 'boost' || s.type === 'ice' ? 0.05 : 0.28;
      const geo = new THREE.BoxGeometry(s.w, thickness, s.d, 1, 1, 4);
      // 如果存在坡度（y0 != y1），按顶点的局部 z 线性剪切顶点高度，精准对齐物理平面！
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const lz = pos.getZ(i);
        const u = (lz + s.d * 0.5) / s.d;
        const surfY = s.y0 + (s.y1 - s.y0) * u;
        pos.setY(i, pos.getY(i) - thickness * 0.5 + surfY);
      }
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(s.x, 0, s.z);
      mesh.receiveShadow = true;
      if (s.type === 'wood') mesh.castShadow = true;
      this.courseGroup.add(mesh);
    }

    // 3. 护栏与反射墙
    const stoneWallMat = new THREE.MeshStandardMaterial({
      map: this.texCache.stone,
      color: world.curbColor,
      roughness: 0.72,
    });
    const woodWallMat = new THREE.MeshStandardMaterial({
      map: this.texCache.wood,
      color: 0xd9a777,
      roughness: 0.7,
    });
    const crystalWallMat = new THREE.MeshStandardMaterial({
      color: world.id === 'aurora' ? 0x7ef2f0 : 0xffe4a8,
      emissive: world.id === 'aurora' ? 0x2b9db8 : 0xd4854a,
      emissiveIntensity: 0.65,
      roughness: 0.18,
      metalness: 0.25,
    });

    for (const w of course.walls) {
      const dx = w.x2 - w.x1;
      const dz = w.z2 - w.z1;
      const len = Math.hypot(dx, dz);
      if (len < 1e-4) continue;
      const y1 = w.y;
      const y2 = w.y2 !== undefined ? w.y2 : w.y;
      const geo = new THREE.BoxGeometry(len + w.thickness * 0.6, w.h, w.thickness, 4, 1, 1);
      if (Math.abs(y2 - y1) > 1e-4) {
        const p = geo.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const t = Math.max(0, Math.min(1, (p.getX(i) + len * 0.5) / len));
          p.setY(i, p.getY(i) + (y1 + (y2 - y1) * t));
        }
        geo.computeVertexNormals();
      } else {
        geo.translate(0, y1, 0);
      }
      geo.translate(0, w.h * 0.5, 0);
      const mat = w.style === 'crystal' ? crystalWallMat : w.style === 'wood' ? woodWallMat : stoneWallMat;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set((w.x1 + w.x2) * 0.5, 0, (w.z1 + w.z2) * 0.5);
      mesh.rotation.y = -Math.atan2(dz, dx);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.courseGroup.add(mesh);
    }

    // 4. 弹力蘑菇 / 星晶弹柱
    for (const b of course.bumpers) {
      const g = new THREE.Group();
      g.position.set(b.x, b.y, b.z);
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(b.r * 0.52, b.r * 0.65, 0.34, 14),
        new THREE.MeshStandardMaterial({ color: 0xf6ebd8, roughness: 0.7 })
      );
      stem.position.y = 0.17;
      stem.castShadow = true;
      g.add(stem);

      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(b.r, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
        new THREE.MeshStandardMaterial({
          color: b.color || 0xff9466,
          emissive: b.color || 0xff9466,
          emissiveIntensity: 0.65,
          roughness: 0.3,
        })
      );
      cap.position.y = 0.28;
      cap.scale.y = 0.75;
      cap.castShadow = true;
      g.add(cap);

      // 发光弹性腰环
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(b.r * 0.96, 0.06, 8, 24),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.32;
      g.add(ring);

      g.userData = { pulse: 0 };
      this.courseGroup.add(g);
      this.bumperMeshes.push(g);
    }

    // 5. 旋转风车机关
    for (const wm of course.windmills) {
      const g = new THREE.Group();
      g.position.set(wm.x, wm.y, wm.z);
      // 拱门顶梁（塔楼底座）
      const arch = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 1.5, 0.72),
        stoneWallMat
      );
      arch.position.set(0, 2.05, 0);
      arch.castShadow = true;
      g.add(arch);

      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(1.55, 1.45, 6),
        new THREE.MeshStandardMaterial({
          color: world.id === 'aurora' ? 0x4db8c4 : 0xd96652,
          roughness: 0.65,
        })
      );
      roof.position.set(0, 3.45, 0);
      roof.castShadow = true;
      g.add(roof);

      // 旋转轮毂 + 4 片大风车帆
      const hub = new THREE.Group();
      hub.position.set(0, 1.65, 0.44);
      const axle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 0.35, 12),
        new THREE.MeshStandardMaterial({ color: 0xffe09c, metalness: 0.4, roughness: 0.3 })
      );
      axle.rotation.x = Math.PI / 2;
      hub.add(axle);

      const sailMat = new THREE.MeshStandardMaterial({
        color: world.id === 'aurora' ? 0x7ff5e6 : 0xfff0d4,
        emissive: world.id === 'aurora' ? 0x268596 : 0x523418,
        emissiveIntensity: world.id === 'aurora' ? 0.8 : 0.15,
        roughness: 0.5,
      });
      for (let k = 0; k < 4; k++) {
        const arm = new THREE.Group();
        arm.rotation.z = k * (Math.PI * 0.5);
        const spar = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.12, 0.1), woodWallMat);
        spar.position.x = 0.81;
        arm.add(spar);
        const sail = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.42, 0.05), sailMat);
        sail.position.set(0.95, 0.12, 0.04);
        sail.castShadow = true;
        arm.add(sail);
        hub.add(arm);
      }
      g.add(hub);
      this.courseGroup.add(g);
      this.windmillHubs.push({ hub, wm });
    }

    // 6. 往返移动石块
    for (const m of course.movers) {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(m.w, m.h, m.d),
        new THREE.MeshStandardMaterial({
          color: world.id === 'aurora' ? 0x9be6ff : 0xf2c68a,
          emissive: world.id === 'aurora' ? 0x226885 : 0x6b3a1c,
          emissiveIntensity: 0.45,
          roughness: 0.35,
        })
      );
      mesh.position.set(m.x, m.y + m.h * 0.5, m.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.courseGroup.add(mesh);
      this.moverMeshes.push({ mesh, m });

      // 地面导轨提示线
      const trackLenX = Math.max(0.14, m.ampX * 2 + m.w);
      const trackLenZ = Math.max(0.14, m.ampZ * 2 + m.d);
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(trackLenX, 0.03, trackLenZ),
        new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25 })
      );
      rail.position.set(m.x, m.y + 0.02, m.z);
      this.courseGroup.add(rail);
    }

    // 7. 发光星门传送阵
    for (const p of course.portals) {
      [p.a, p.b].forEach((end) => {
        const g = new THREE.Group();
        g.position.set(end.x, end.y + 0.04, end.z);
        const outer = new THREE.Mesh(
          new THREE.TorusGeometry(p.r, 0.08, 10, 32),
          new THREE.MeshStandardMaterial({
            color: p.color,
            emissive: p.color,
            emissiveIntensity: 1.9,
            roughness: 0.2,
          })
        );
        outer.rotation.x = Math.PI / 2;
        g.add(outer);

        const disc = new THREE.Mesh(
          new THREE.CircleGeometry(p.r * 0.88, 28),
          new THREE.MeshBasicMaterial({
            color: p.color,
            transparent: true,
            opacity: 0.38,
            side: THREE.DoubleSide,
          })
        );
        disc.rotation.x = -Math.PI / 2;
        g.add(disc);

        const arch = new THREE.Mesh(
          new THREE.TorusGeometry(p.r * 0.92, 0.055, 8, 24, Math.PI),
          new THREE.MeshStandardMaterial({
            color: 0xffffff,
            emissive: p.color,
            emissiveIntensity: 1.4,
          })
        );
        arch.position.y = 0.06;
        g.add(arch);

        this.courseGroup.add(g);
        this.portalRings.push({ g, arch, disc });
      });
    }

    // 8. 可收集星星
    for (const st of course.stars) {
      const sm = createStarMesh();
      sm.position.set(st.x, st.y, st.z);
      this.courseGroup.add(sm);
      this.starMeshes.push({ mesh: sm, baseY: st.y, collected: false });
    }

    // 9. 球洞与发光洞口 + 动态旗杆
    const cup = course.cup;
    const cupDark = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.14, 24),
      new THREE.MeshBasicMaterial({ color: 0x090714 })
    );
    cupDark.position.set(cup.x, cup.y - 0.04, cup.z);
    this.courseGroup.add(cupDark);

    const cupRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.44, 0.045, 8, 28),
      new THREE.MeshStandardMaterial({
        color: 0xfff2c6,
        emissive: 0xffd27a,
        emissiveIntensity: 1.45,
      })
    );
    cupRim.rotation.x = Math.PI / 2;
    cupRim.position.set(cup.x, cup.y + 0.025, cup.z);
    this.courseGroup.add(cupRim);

    const flagGroup = new THREE.Group();
    flagGroup.position.set(cup.x, cup.y, cup.z);
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 2.5, 8),
      new THREE.MeshStandardMaterial({ color: 0xf7f2e8, metalness: 0.4, roughness: 0.3 })
    );
    pole.position.y = 1.25;
    pole.castShadow = true;
    flagGroup.add(pole);

    const pennantGeo = new THREE.ConeGeometry(0.45, 0.95, 3);
    pennantGeo.rotateZ(-Math.PI / 2);
    const pennant = new THREE.Mesh(
      pennantGeo,
      new THREE.MeshStandardMaterial({
        color: 0xff6e9c,
        emissive: 0xff5a82,
        emissiveIntensity: 0.6,
        roughness: 0.4,
      })
    );
    pennant.position.set(0.48, 2.15, 0);
    flagGroup.add(pennant);
    this.courseGroup.add(flagGroup);
    this.flagGroup = flagGroup;
    this.pennant = pennant;

    // 10. 季节装饰 props
    for (const prop of course.props) {
      this.courseGroup.add(createProp(prop, world));
    }
  }

  triggerBumperPulse(index) {
    if (this.bumperMeshes[index]) {
      this.bumperMeshes[index].userData.pulse = 1.0;
    }
  }

  hideStar(index) {
    const s = this.starMeshes[index];
    if (s) {
      s.collected = true;
      s.mesh.visible = false;
    }
  }

  showAim(pred, ballPos, power01) {
    const { points, bounces = [], inCup = false } = pred;
    const hue = inCup ? 0.42 : 0.14 - power01 * 0.1;

    // 1. 连续发光轨迹折线
    const posAttr = this.aimLine.geometry.attributes.position;
    const count = Math.min(points.length, posAttr.count);
    for (let i = 0; i < count; i++) {
      const p = points[i];
      posAttr.setXYZ(i, p.x, p.y + 0.06, p.z);
    }
    posAttr.needsUpdate = true;
    this.aimLine.geometry.setDrawRange(0, count);
    this.aimLineMat.color.setHSL(hue, 0.98, 0.72);
    this.aimLine.visible = count >= 2;

    // 2. 沿轨迹均匀分布发光圆点
    const stride = Math.max(1, Math.ceil((points.length - 1) / this.aimDots.length));
    let dotIdx = 0;
    for (let i = 1; i < points.length && dotIdx < this.aimDots.length; i += stride) {
      const p = points[i];
      const dot = this.aimDots[dotIdx];
      const f = 1 - i / Math.max(1, points.length);
      dot.visible = true;
      dot.position.set(p.x, p.y + 0.07, p.z);
      dot.scale.setScalar(0.65 + f * 0.6);
      dot.material.color.setHSL(hue, 0.98, 0.74);
      dot.material.opacity = 0.42 + f * 0.56;
      dotIdx++;
    }
    for (let i = dotIdx; i < this.aimDots.length; i++) {
      this.aimDots[i].visible = false;
    }

    // 3. 墙面/蘑菇反弹点标记环
    for (let i = 0; i < this.bounceRings.length; i++) {
      const br = this.bounceRings[i];
      if (i < bounces.length) {
        const bp = bounces[i];
        br.visible = true;
        br.position.set(bp.x, bp.y - BALL_R + 0.08, bp.z);
      } else {
        br.visible = false;
      }
    }

    // 4. 轨迹末端指向箭头
    if (points.length >= 2) {
      const last = points[points.length - 1];
      const prev = points[Math.max(0, points.length - 3)];
      const dx = last.x - prev.x;
      const dy = last.y - prev.y;
      const dz = last.z - prev.z;
      if (Math.hypot(dx, dy, dz) > 0.02) {
        this.aimArrow.visible = true;
        this.aimArrow.position.set(last.x, last.y + 0.08, last.z);
        this.aimArrow.lookAt(last.x + dx, last.y + 0.08 + dy, last.z + dz);
        this.aimArrowMat.color.setHSL(hue, 0.98, 0.72);
      } else {
        this.aimArrow.visible = false;
      }
    } else {
      this.aimArrow.visible = false;
    }

    // 5. 球底蓄力扩张光环
    this.powerRing.visible = true;
    this.powerRing.position.set(ballPos.x, ballPos.y - BALL_R + 0.06, ballPos.z);
    const ringScale = 0.85 + power01 * 1.55;
    this.powerRing.scale.setScalar(ringScale);
    this.powerRing.material.color.setHSL(hue, 0.96, 0.68);
    this.idleRing.visible = false;
  }

  setIdleHint(visible, ballPos, time) {
    this.idleRing.visible = visible;
    if (visible && ballPos) {
      this.idleRing.position.set(ballPos.x, ballPos.y - BALL_R + 0.05, ballPos.z);
      const pulse = 1.0 + Math.sin(time * 4.0) * 0.16;
      this.idleRing.scale.setScalar(pulse);
      this.idleRing.material.opacity = 0.45 + Math.sin(time * 4.0) * 0.2;
    }
  }

  hideAim() {
    this.aimLine.visible = false;
    this.aimArrow.visible = false;
    for (const d of this.aimDots) d.visible = false;
    for (const b of this.bounceRings) b.visible = false;
    this.powerRing.visible = false;
  }

  update(dt, time, ball, course) {
    this.sky.material.uniforms.uTime.value = time;

    // 球位置同步 + 滚动旋转视觉
    this.ballMesh.position.set(ball.x, ball.y, ball.z);
    this.ballLight.position.set(ball.x, ball.y + 0.45, ball.z);

    // 加速带 UV 滚动
    for (const bm of this.boostMaterials) {
      bm.tex.offset.y = -(time * 2.2) % 1;
    }

    // 弹柱 Q 弹动画
    for (const b of this.bumperMeshes) {
      if (b.userData.pulse > 0) {
        b.userData.pulse = Math.max(0, b.userData.pulse - dt * 4.5);
        const s = 1 + Math.sin(b.userData.pulse * Math.PI) * 0.32;
        b.scale.set(s, 1 / Math.sqrt(s), s);
      } else {
        b.scale.set(1, 1, 1);
      }
    }

    // 风车同步旋转（与 physics.js 角度公式完全一致）
    for (const item of this.windmillHubs) {
      item.hub.rotation.z = item.wm.phase + time * item.wm.speed;
    }

    // 移动石块同步位移
    for (const item of this.moverMeshes) {
      const mp = getMoverPos(item.m, time);
      item.mesh.position.set(mp.x, item.m.y + item.m.h * 0.5, mp.z);
    }

    // 星门旋转呼吸
    for (const pr of this.portalRings) {
      pr.arch.rotation.y = time * 1.3;
      pr.disc.material.opacity = 0.28 + 0.16 * Math.sin(time * 3.5);
    }

    // 星星自转上下悬浮
    for (let i = 0; i < this.starMeshes.length; i++) {
      const s = this.starMeshes[i];
      if (s.collected) continue;
      s.mesh.rotation.y = time * 2.1 + i * 1.1;
      s.mesh.position.y = s.baseY + Math.sin(time * 3.0 + i) * 0.12;
    }

    // 球靠近洞口时旗杆柔和升起避让，且旗面随风摆动
    if (this.flagGroup && course) {
      const d = Math.hypot(ball.x - course.cup.x, ball.z - course.cup.z);
      const targetY = d < 2.2 ? course.cup.y + (2.2 - d) * 0.9 : course.cup.y;
      this.flagGroup.position.y += (targetY - this.flagGroup.position.y) * Math.min(1, dt * 8);
      if (this.pennant) {
        this.pennant.rotation.y = Math.sin(time * 4.5) * 0.16;
      }
    }

    // 云海缓缓漂流
    for (const c of this.clouds.children) {
      c.position.x += c.userData.speed * dt * 0.45;
      if (c.position.x > 55) c.position.x = -55;
    }
  }
}
