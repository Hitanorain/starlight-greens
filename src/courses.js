// 《星岛果岭 · Starlight Greens》
// 9 个手工设计的浮岛关卡（春·晨樱浮岛 / 秋·暮秋枫谷 / 夜·星夜极光）
// 坐标系：X 左右，Y 高度向上，Z 纵深（默认球从 +Z 往 -Z 推进或沿自定义方向推进）

export const WORLDS = {
  spring: {
    id: 'spring',
    name: '晨樱浮岛',
    en: 'Spring Blossom',
    skyTop: 0x4d74c8,
    skyMid: 0xd992b8,
    skyBot: 0xffd7b0,
    fogColor: 0xeec4c8,
    sunColor: 0xfff0d2,
    sunIntensity: 1.55,
    hemiSky: 0xffe4ec,
    hemiGround: 0x5c7c58,
    ambientIntensity: 0.72,
    grassA: '#5bbf6a',
    grassB: '#4ead5e',
    curbColor: 0xe9dfd2,
    rockColor: 0x7c7288,
    waterColor: 0x5ec6d8,
    accent: '#ff9fc8',
    aurora: false,
    starsOpacity: 0.15,
    particleType: 'petal',
  },
  autumn: {
    id: 'autumn',
    name: '暮秋枫谷',
    en: 'Autumn Dusk',
    skyTop: 0x261d4a,
    skyMid: 0x8e4466,
    skyBot: 0xff9b54,
    fogColor: 0xc26e68,
    sunColor: 0xffb86b,
    sunIntensity: 1.65,
    hemiSky: 0xffb38a,
    hemiGround: 0x4a3438,
    ambientIntensity: 0.65,
    grassA: '#7ea84c',
    grassB: '#6d9640',
    curbColor: 0xd9b896,
    rockColor: 0x6b5358,
    waterColor: 0x4d8299,
    accent: '#ffb454',
    aurora: false,
    starsOpacity: 0.45,
    particleType: 'leaf',
  },
  aurora: {
    id: 'aurora',
    name: '星夜极光',
    en: 'Starry Aurora',
    skyTop: 0x090b1d,
    skyMid: 0x162448,
    skyBot: 0x224c5c,
    fogColor: 0x152544,
    sunColor: 0x9ef0ff,
    sunIntensity: 1.35,
    hemiSky: 0x7fd8e8,
    hemiGround: 0x1d2342,
    ambientIntensity: 0.68,
    grassA: '#3d8e82',
    grassB: '#337a71',
    curbColor: 0x9bc4d8,
    rockColor: 0x343f5c,
    waterColor: 0x2e7a96,
    accent: '#6fe3c8',
    aurora: true,
    starsOpacity: 1.0,
    particleType: 'spark',
  },
};

// 辅助函数：围绕矩形快速生成四面或部分护栏（缺口用数组跳过）
// sides: { n, s, w, e }，值为 true 生成完整边，或数组 [[t0, t1], ...] 生成分段（t∈[0,1]）
function rectWalls(x, z, w, d, y, sides = {}, style = 'stone', h = 0.55) {
  const hw = w / 2;
  const hd = d / 2;
  const out = [];
  const addSeg = (x1, z1, x2, z2) => {
    out.push({ x1, z1, x2, z2, y, h, thickness: 0.22, style, restitution: 0.8 });
  };
  const emit = (spec, ax, az, bx, bz) => {
    if (!spec) return;
    if (spec === true) {
      addSeg(ax, az, bx, bz);
    } else if (Array.isArray(spec)) {
      for (const [t0, t1] of spec) {
        addSeg(
          ax + (bx - ax) * t0,
          az + (bz - az) * t0,
          ax + (bx - ax) * t1,
          az + (bz - az) * t1
        );
      }
    }
  };
  emit(sides.n, x - hw, z - hd, x + hw, z - hd);
  emit(sides.s, x - hw, z + hd, x + hw, z + hd);
  emit(sides.w, x - hw, z - hd, x - hw, z + hd);
  emit(sides.e, x + hw, z - hd, x + hw, z + hd);
  return out;
}

export const COURSES = [
  // =========================================================================
  // HOLE 1: 晨樱初径 (Spring) - 经典入门直道 + 缓坡 + 温柔弯角
  // =========================================================================
  {
    id: 1,
    world: 'spring',
    name: '樱花初径',
    en: 'Blossom Path',
    par: 2,
    tip: '向后拖拽蓄力，松手推杆！沿着樱花小径直攻洞口，顺路吃掉三颗星。',
    start: { x: 0, y: 0, z: 7.2 },
    cup: { x: 0, y: 0.5, z: -7.2 },
    camYaw: 0,
    surfaces: [
      { x: 0, z: 5.5, w: 5.2, d: 6.0, y0: 0, y1: 0, type: 'grass' },
      // 缓坡向上：从 z=+2.5 (y=0) 升到 z=-2.5 (y=0.5)
      { x: 0, z: 0, w: 4.6, d: 5.0, y0: 0.5, y1: 0, type: 'grass' },
      { x: 0, z: -5.5, w: 5.6, d: 6.0, y0: 0.5, y1: 0.5, type: 'grass' },
    ],
    walls: [
      ...rectWalls(0, 5.5, 5.2, 6.0, 0, { s: true, w: true, e: true }),
      // 收缩过渡肩墙
      { x1: -2.6, z1: 2.5, x2: -2.3, z2: 2.5, y: 0, h: 0.55, thickness: 0.22, style: 'stone', restitution: 0.8 },
      { x1: 2.3, z1: 2.5, x2: 2.6, z2: 2.5, y: 0, h: 0.55, thickness: 0.22, style: 'stone', restitution: 0.8 },
      // 斜坡两侧墙
      { x1: -2.3, z1: 2.5, x2: -2.3, z2: -2.5, y: 0, y2: 0.5, h: 0.55, thickness: 0.22, style: 'wood', restitution: 0.8 },
      { x1: 2.3, z1: 2.5, x2: 2.3, z2: -2.5, y: 0, y2: 0.5, h: 0.55, thickness: 0.22, style: 'wood', restitution: 0.8 },
      // 顶部果岭
      { x1: -2.8, z1: -2.5, x2: -2.3, z2: -2.5, y: 0.5, h: 0.55, thickness: 0.22, style: 'stone', restitution: 0.8 },
      { x1: 2.3, z1: -2.5, x2: 2.8, z2: -2.5, y: 0.5, h: 0.55, thickness: 0.22, style: 'stone', restitution: 0.8 },
      ...rectWalls(0, -5.5, 5.6, 6.0, 0.5, { n: true, w: true, e: true }),
    ],
    bumpers: [],
    windmills: [],
    movers: [],
    portals: [],
    stars: [
      { x: 0, y: 0.45, z: 3.5 },
      { x: 0, y: 0.72, z: 0 },
      { x: 0, y: 0.95, z: -4.4 },
    ],
    islands: [
      { x: 0, y: -0.1, z: 0, rx: 5.5, rz: 10.8, depth: 5.2 },
    ],
    props: [
      { type: 'sakura', x: -4.1, y: 0.1, z: 4.5, s: 1.15 },
      { type: 'sakura', x: 4.2, y: 0.4, z: -4.0, s: 1.25 },
      { type: 'sakura', x: -4.3, y: 0.45, z: -6.5, s: 0.95 },
      { type: 'lantern', x: -2.7, y: 0.5, z: -8.3 },
      { type: 'lantern', x: 2.7, y: 0.5, z: -8.3 },
      { type: 'rock', x: 3.8, y: 0.0, z: 5.8, s: 0.9 },
    ],
  },

  // =========================================================================
  // HOLE 2: 石桥弯道 (Spring) - L 型拐角 + 45° 反弹石板 + 木桥
  // =========================================================================
  {
    id: 2,
    world: 'spring',
    name: '石桥弯道',
    en: 'Archway Bend',
    par: 3,
    tip: '善用拐角处的 45° 斜石墙打反弹球，穿过木桥直抵果岭！',
    start: { x: -5.5, y: 0, z: 6.0 },
    cup: { x: 6.2, y: 0, z: -4.5 },
    camYaw: -0.25,
    surfaces: [
      // 起始竖道
      { x: -5.5, z: 1.5, w: 4.6, d: 12.0, y0: 0, y1: 0, type: 'grass' },
      // 中间木桥（较窄，有刺激感但有木护栏）
      { x: 0.0, z: -4.5, w: 6.8, d: 3.2, y0: 0, y1: 0, type: 'wood' },
      // 终点岛果岭
      { x: 6.2, z: -4.5, w: 5.8, d: 6.0, y0: 0, y1: 0, type: 'grass' },
    ],
    walls: [
      // 起始道外墙：西全长、南底、东留出北侧桥口(z∈[-6.1,-2.9]对应t从0到0.266)
      ...rectWalls(-5.5, 1.5, 4.6, 12.0, 0, {
        s: true,
        w: true,
        n: true,
        e: [[0.38, 1.0]],
      }),
      // 拐角 45° 弹性反射板（把北上球反弹向东进桥！）
      { x1: -7.8, z1: -2.0, x2: -5.2, z2: -4.5, y: 0, h: 0.65, thickness: 0.25, style: 'crystal', restitution: 0.95 },
      // 木桥北南护栏
      { x1: -3.2, z1: -6.1, x2: 3.3, z2: -6.1, y: 0, h: 0.45, thickness: 0.2, style: 'wood', restitution: 0.8 },
      { x1: -3.2, z1: -2.9, x2: 3.3, z2: -2.9, y: 0, h: 0.45, thickness: 0.2, style: 'wood', restitution: 0.8 },
      // 终点岛护栏（西侧留桥口）
      ...rectWalls(6.2, -4.5, 5.8, 6.0, 0, {
        n: true,
        s: true,
        e: true,
        w: [[0, 0.23], [0.77, 1.0]],
      }),
    ],
    bumpers: [
      { x: 5.0, z: -2.9, y: 0, r: 0.52, restitution: 1.25, color: 0xff8fc8 },
    ],
    windmills: [],
    movers: [],
    portals: [],
    stars: [
      { x: -5.5, y: 0.45, z: -2.5 },
      { x: 0.0, y: 0.45, z: -4.5 },
      { x: 7.4, y: 0.45, z: -5.8 },
    ],
    islands: [
      { x: -5.5, y: -0.1, z: 1.5, rx: 4.2, rz: 7.8, depth: 4.8 },
      { x: 6.2, y: -0.1, z: -4.5, rx: 4.6, rz: 4.8, depth: 4.4 },
    ],
    props: [
      { type: 'sakura', x: -8.5, y: 0.0, z: 3.5, s: 1.2 },
      { type: 'sakura', x: -8.0, y: 0.0, z: -5.5, s: 1.0 },
      { type: 'sakura', x: 8.6, y: 0.0, z: -7.0, s: 1.15 },
      { type: 'lantern', x: -3.1, y: 0.0, z: -6.3 },
      { type: 'lantern', x: 3.1, y: 0.0, z: -6.3 },
      { type: 'rock', x: 8.8, y: 0.0, z: -2.2, s: 1.0 },
    ],
  },

  // =========================================================================
  // HOLE 3: 浮岛风车 (Spring) - 旋转风车通道 + 双侧奇幻蘑菇分叉
  // =========================================================================
  {
    id: 3,
    world: 'spring',
    name: '浮岛风车',
    en: 'Sky Windmill',
    par: 3,
    tip: '抓准时机穿过风车叶片正门，或从两侧绕行避开叶片！',
    start: { x: 0, y: 0, z: 8.2 },
    cup: { x: 0, y: 0, z: -8.0 },
    camYaw: 0,
    surfaces: [
      // 起始广场
      { x: 0, z: 6.2, w: 6.4, d: 6.2, y0: 0, y1: 0, type: 'grass' },
      // 中段宽广场（风车所在）
      { x: 0, z: 0, w: 9.2, d: 6.4, y0: 0, y1: 0, type: 'grass' },
      // 左侧沙坑装饰陷阱
      { x: -3.2, z: 0.2, w: 2.0, d: 3.4, y0: 0.02, y1: 0.02, type: 'sand' },
      // 终点果岭
      { x: 0, z: -6.2, w: 6.8, d: 6.2, y0: 0, y1: 0, type: 'grass' },
    ],
    walls: [
      ...rectWalls(0, 6.2, 6.4, 6.2, 0, { s: true, w: true, e: true }),
      // 起始广场到中段过渡肩墙
      { x1: -4.6, z1: 3.1, x2: -3.2, z2: 3.1, y: 0, h: 0.55, thickness: 0.22, style: 'stone', restitution: 0.8 },
      { x1: 3.2, z1: 3.1, x2: 4.6, z2: 3.1, y: 0, h: 0.55, thickness: 0.22, style: 'stone', restitution: 0.8 },
      // 中段东西外墙
      { x1: -4.6, z1: 3.1, x2: -4.6, z2: -3.1, y: 0, h: 0.55, thickness: 0.22, style: 'stone', restitution: 0.8 },
      { x1: 4.6, z1: 3.1, x2: 4.6, z2: -3.1, y: 0, h: 0.55, thickness: 0.22, style: 'stone', restitution: 0.8 },
      // 风车两侧的石柱门墩（中央留出 2.6 宽风车通道，左右各留 1.8 宽绕道）
      { x1: -2.4, z1: 0.0, x2: -1.35, z2: 0.0, y: 0, h: 1.5, thickness: 0.55, style: 'stone', restitution: 0.8 },
      { x1: 1.35, z1: 0.0, x2: 2.4, z2: 0.0, y: 0, h: 1.5, thickness: 0.55, style: 'stone', restitution: 0.8 },
      // 中段到终点肩墙
      { x1: -4.6, z1: -3.1, x2: -3.4, z2: -3.1, y: 0, h: 0.55, thickness: 0.22, style: 'stone', restitution: 0.8 },
      { x1: 3.4, z1: -3.1, x2: 4.6, z2: -3.1, y: 0, h: 0.55, thickness: 0.22, style: 'stone', restitution: 0.8 },
      ...rectWalls(0, -6.2, 6.8, 6.2, 0, { n: true, w: true, e: true }),
    ],
    bumpers: [
      { x: 3.3, z: -0.3, y: 0, r: 0.55, restitution: 1.3, color: 0xffc66e },
      { x: -1.7, z: -5.4, y: 0, r: 0.48, restitution: 1.25, color: 0xff8fc8 },
      { x: 1.7, z: -5.4, y: 0, r: 0.48, restitution: 1.25, color: 0xff8fc8 },
    ],
    windmills: [
      { x: 0, y: 0, z: 0.0, gateWidth: 2.4, speed: 1.35, phase: 0 },
    ],
    movers: [],
    portals: [],
    stars: [
      { x: 0, y: 0.45, z: 2.2 },
      { x: 0, y: 0.45, z: -2.0 },
      { x: 3.4, y: 0.45, z: 1.5 },
    ],
    islands: [
      { x: 0, y: -0.1, z: 0, rx: 6.5, rz: 11.4, depth: 5.5 },
    ],
    props: [
      { type: 'sakura', x: -5.3, y: 0.0, z: 5.5, s: 1.2 },
      { type: 'sakura', x: 5.4, y: 0.0, z: 4.5, s: 1.1 },
      { type: 'sakura', x: -5.1, y: 0.0, z: -6.5, s: 1.25 },
      { type: 'sakura', x: 5.2, y: 0.0, z: -6.0, s: 1.0 },
      { type: 'lantern', x: -3.5, y: 0.0, z: -9.0 },
      { type: 'lantern', x: 3.5, y: 0.0, z: -9.0 },
    ],
  },

  // =========================================================================
  // HOLE 4: 枫叶跳台 (Autumn) - 加速带 + 跳台飞跃云海裂谷！
  // =========================================================================
  {
    id: 4,
    world: 'autumn',
    name: '枫叶跳台',
    en: 'Maple Leap',
    par: 3,
    tip: '对准发光加速带大力推杆，借跳台一跃飞过暮色云海！',
    start: { x: 0, y: 0, z: 8.8 },
    cup: { x: 0, y: 0.2, z: -7.8 },
    camYaw: 0,
    surfaces: [
      // 起跳岛
      { x: 0, z: 6.8, w: 5.4, d: 6.4, y0: 0, y1: 0, type: 'grass' },
      // 加速带
      { x: 0, z: 4.5, w: 2.2, d: 3.0, y0: 0.02, y1: 0.02, type: 'boost', boostX: 0, boostZ: -16.5 },
      // 向上起跳木坡：z=+3.6(y=0) -> z=+1.2(y=1.15)
      { x: 0, z: 2.4, w: 3.6, d: 2.4, y0: 1.15, y1: 0, type: 'wood', launchBoost: 1.0 },
      // 云海断崖间隔 z ∈ [-2.2, +1.2]（3.4m 裂谷！）
      // 着陆岛（宽大接球区 + 后挡墙）
      { x: 0, z: -6.2, w: 7.4, d: 8.0, y0: 0.2, y1: 0.2, type: 'grass' },
      // 两侧沙坑防偏
      { x: -2.6, z: -5.8, w: 1.6, d: 3.2, y0: 0.22, y1: 0.22, type: 'sand' },
      { x: 2.6, z: -5.8, w: 1.6, d: 3.2, y0: 0.22, y1: 0.22, type: 'sand' },
    ],
    walls: [
      ...rectWalls(0, 6.8, 5.4, 6.4, 0, { s: true, w: true, e: true }),
      // 跳台两侧挡板
      { x1: -2.7, z1: 3.6, x2: -1.8, z2: 3.6, y: 0, h: 0.55, thickness: 0.22, style: 'stone', restitution: 0.8 },
      { x1: 1.8, z1: 3.6, x2: 2.7, z2: 3.6, y: 0, h: 0.55, thickness: 0.22, style: 'stone', restitution: 0.8 },
      { x1: -1.8, z1: 3.6, x2: -1.8, z2: 1.2, y: 0, y2: 1.15, h: 0.45, thickness: 0.2, style: 'wood', restitution: 0.8 },
      { x1: 1.8, z1: 3.6, x2: 1.8, z2: 1.2, y: 0, y2: 1.15, h: 0.45, thickness: 0.2, style: 'wood', restitution: 0.8 },
      // 着陆岛北、东、西围墙（南侧开放接球！）
      ...rectWalls(0, -6.2, 7.4, 8.0, 0.2, { n: true, w: true, e: true }),
    ],
    bumpers: [
      { x: -1.8, z: -8.6, y: 0.2, r: 0.52, restitution: 1.2, color: 0xffb454 },
      { x: 1.8, z: -8.6, y: 0.2, r: 0.52, restitution: 1.2, color: 0xffb454 },
    ],
    windmills: [],
    movers: [],
    portals: [],
    stars: [
      { x: 0, y: 0.5, z: 4.5 },
      { x: 0, y: 2.05, z: -0.5 }, // 空中飞跃星！
      { x: 0, y: 0.65, z: -5.2 },
    ],
    islands: [
      { x: 0, y: -0.1, z: 5.6, rx: 4.5, rz: 5.5, depth: 4.5 },
      { x: 0, y: 0.1, z: -6.2, rx: 5.5, rz: 5.5, depth: 5.0 },
    ],
    props: [
      { type: 'maple', x: -3.9, y: 0.0, z: 7.5, s: 1.2 },
      { type: 'maple', x: 3.8, y: 0.0, z: 6.2, s: 1.1 },
      { type: 'maple', x: -4.8, y: 0.2, z: -8.5, s: 1.3 },
      { type: 'maple', x: 4.8, y: 0.2, z: -7.5, s: 1.2 },
      { type: 'lantern', x: -2.0, y: 1.1, z: 1.2 },
      { type: 'lantern', x: 2.0, y: 1.1, z: 1.2 },
      { type: 'lantern', x: -3.7, y: 0.2, z: -10.0 },
      { type: 'lantern', x: 3.7, y: 0.2, z: -10.0 },
    ],
  },

  // =========================================================================
  // HOLE 5: 蘑菇弹谷 (Autumn) - 弹珠台风格蘑菇阵 + 斜板反弹
  // =========================================================================
  {
    id: 5,
    world: 'autumn',
    name: '蘑菇弹谷',
    en: 'Bumper Glade',
    par: 3,
    tip: '发光蘑菇会把球弹飞！可以借弹力抄近路，也能精准穿缝直达果岭。',
    start: { x: 0, y: 0, z: 8.0 },
    cup: { x: 0, y: 0, z: -8.0 },
    camYaw: 0,
    surfaces: [
      { x: 0, z: 0, w: 9.6, d: 18.8, y0: 0, y1: 0, type: 'grass' },
      { x: -3.5, z: -3.2, w: 1.8, d: 4.0, y0: 0.02, y1: 0.02, type: 'sand' },
      { x: 3.5, z: 2.2, w: 1.8, d: 4.0, y0: 0.02, y1: 0.02, type: 'sand' },
    ],
    walls: [
      ...rectWalls(0, 0, 9.6, 18.8, 0, { n: true, s: true, w: true, e: true }),
      // 四个斜切菱形角墙，像弹珠台一样好看好玩
      { x1: -4.8, z1: -6.8, x2: -2.2, z2: -9.4, y: 0, h: 0.6, thickness: 0.25, style: 'crystal', restitution: 0.95 },
      { x1: 4.8, z1: -6.8, x2: 2.2, z2: -9.4, y: 0, h: 0.6, thickness: 0.25, style: 'crystal', restitution: 0.95 },
      { x1: -4.8, z1: 6.8, x2: -2.4, z2: 9.4, y: 0, h: 0.6, thickness: 0.25, style: 'stone', restitution: 0.85 },
      { x1: 4.8, z1: 6.8, x2: 2.4, z2: 9.4, y: 0, h: 0.6, thickness: 0.25, style: 'stone', restitution: 0.85 },
    ],
    bumpers: [
      { x: 0, z: 3.2, y: 0, r: 0.72, restitution: 1.4, color: 0xff7a5c },
      { x: -2.1, z: 0.4, y: 0, r: 0.68, restitution: 1.4, color: 0xffb454 },
      { x: 2.1, z: 0.4, y: 0, r: 0.68, restitution: 1.4, color: 0xffb454 },
      { x: 0, z: -2.4, y: 0, r: 0.75, restitution: 1.45, color: 0xff6e9c },
      { x: -1.9, z: -5.2, y: 0, r: 0.56, restitution: 1.35, color: 0xffd27a },
      { x: 1.9, z: -5.2, y: 0, r: 0.56, restitution: 1.35, color: 0xffd27a },
    ],
    windmills: [],
    movers: [],
    portals: [],
    stars: [
      { x: -2.2, y: 0.45, z: 3.2 },
      { x: 2.2, y: 0.45, z: -2.4 },
      { x: 0, y: 0.45, z: -5.2 },
    ],
    islands: [
      { x: 0, y: -0.1, z: 0, rx: 6.8, rz: 11.8, depth: 5.8 },
    ],
    props: [
      { type: 'maple', x: -5.8, y: 0.0, z: 5.2, s: 1.25 },
      { type: 'maple', x: 5.8, y: 0.0, z: 4.6, s: 1.15 },
      { type: 'maple', x: -5.6, y: 0.0, z: -5.6, s: 1.2 },
      { type: 'maple', x: 5.6, y: 0.0, z: -5.8, s: 1.3 },
      { type: 'lantern', x: -2.2, y: 0.0, z: -9.5 },
      { type: 'lantern', x: 2.2, y: 0.0, z: -9.5 },
    ],
  },

  // =========================================================================
  // HOLE 6: 落日双门 (Autumn) - S 弯阶梯 + 移动石闸 + 高台加速捷径
  // =========================================================================
  {
    id: 6,
    world: 'autumn',
    name: '落日双门',
    en: 'Sunset Terrace',
    par: 4,
    tip: '越过往返移动的石门后上坡左拐，加速带能助你一口气冲上高台果岭！',
    start: { x: 4.2, y: 0, z: 7.4 },
    cup: { x: -4.2, y: 1.0, z: -7.2 },
    camYaw: 0.2,
    surfaces: [
      // 东侧底层直道
      { x: 4.2, z: 3.5, w: 4.4, d: 10.2, y0: 0, y1: 0, type: 'grass' },
      // 中段横贯连接道（向西上坡 y: 0 -> 0.5? 用分段实现横向平整 + 纵向爬坡更稳）
      { x: 0.0, z: -0.2, w: 12.8, d: 4.0, y0: 0, y1: 0, type: 'grass' },
      // 西侧上坡：z=-2.2(y=0) -> z=-5.2(y=1.0)
      { x: -4.2, z: -3.7, w: 4.4, d: 3.0, y0: 1.0, y1: 0, type: 'wood' },
      // 坡底加速垫助推上坡
      { x: -4.2, z: -1.4, w: 2.2, d: 1.6, y0: 0.02, y1: 0.02, type: 'boost', boostX: 0, boostZ: -12.0 },
      // 西侧高台果岭
      { x: -4.2, z: -7.4, w: 5.4, d: 4.4, y0: 1.0, y1: 1.0, type: 'grass' },
    ],
    walls: [
      // 东直道
      { x1: 2.0, z1: 8.6, x2: 6.4, z2: 8.6, y: 0, h: 0.55, thickness: 0.22, style: 'stone', restitution: 0.8 },
      { x1: 2.0, z1: 8.6, x2: 2.0, z2: 1.8, y: 0, h: 0.55, thickness: 0.22, style: 'stone', restitution: 0.8 },
      { x1: 6.4, z1: 8.6, x2: 6.4, z2: -2.2, y: 0, h: 0.55, thickness: 0.22, style: 'stone', restitution: 0.8 },
      // 东北拐角斜板
      { x1: 6.4, z1: 0.0, x2: 4.2, z2: -2.2, y: 0, h: 0.65, thickness: 0.25, style: 'crystal', restitution: 0.92 },
      // 横道南北墙
      { x1: -2.0, z1: -2.2, x2: 6.4, z2: -2.2, y: 0, h: 0.55, thickness: 0.22, style: 'stone', restitution: 0.8 },
      { x1: -6.4, z1: 1.8, x2: 2.0, z2: 1.8, y: 0, h: 0.55, thickness: 0.22, style: 'stone', restitution: 0.8 },
      { x1: -6.4, z1: 1.8, x2: -6.4, z2: -2.2, y: 0, h: 0.55, thickness: 0.22, style: 'stone', restitution: 0.8 },
      // 西南斜板（往北导流上坡）
      { x1: -6.4, z1: -0.2, x2: -4.4, z2: 1.8, y: 0, h: 0.65, thickness: 0.25, style: 'crystal', restitution: 0.92 },
      // 上坡两壁
      { x1: -6.4, z1: -2.2, x2: -6.4, z2: -5.2, y: 0, y2: 1.0, h: 0.55, thickness: 0.22, style: 'wood', restitution: 0.8 },
      { x1: -2.0, z1: -2.2, x2: -2.0, z2: -5.2, y: 0, y2: 1.0, h: 0.55, thickness: 0.22, style: 'wood', restitution: 0.8 },
      // 高台果岭围墙
      { x1: -6.9, z1: -5.2, x2: -6.4, z2: -5.2, y: 1.0, h: 0.55, thickness: 0.22, style: 'stone', restitution: 0.8 },
      { x1: -2.0, z1: -5.2, x2: -1.5, z2: -5.2, y: 1.0, h: 0.55, thickness: 0.22, style: 'stone', restitution: 0.8 },
      ...rectWalls(-4.2, -7.4, 5.4, 4.4, 1.0, { n: true, w: true, e: true }),
    ],
    bumpers: [],
    windmills: [],
    movers: [
      // 东直道横向往返石块
      { x: 4.2, z: 3.8, y: 0, w: 1.8, d: 0.55, h: 0.75, ampX: 1.25, ampZ: 0, speed: 1.7, phase: 0 },
      // 横道纵向往返石块
      { x: 0.0, z: -0.2, y: 0, w: 0.55, d: 1.7, h: 0.75, ampX: 0, ampZ: 1.05, speed: 1.9, phase: 1.2 },
    ],
    portals: [],
    stars: [
      { x: 4.2, y: 0.45, z: 1.2 },
      { x: 0.0, y: 0.45, z: -0.2 },
      { x: -4.2, y: 1.1, z: -4.2 },
    ],
    islands: [
      { x: 0.8, y: -0.1, z: 1.2, rx: 8.6, rz: 10.6, depth: 5.5 },
      { x: -4.2, y: 0.85, z: -7.0, rx: 4.4, rz: 4.0, depth: 5.5 },
    ],
    props: [
      { type: 'maple', x: 7.4, y: 0.0, z: 6.2, s: 1.2 },
      { type: 'maple', x: -7.4, y: 0.0, z: 2.5, s: 1.1 },
      { type: 'maple', x: -7.4, y: 1.0, z: -8.6, s: 1.2 },
      { type: 'maple', x: 0.8, y: 0.0, z: -4.2, s: 1.05 },
      { type: 'lantern', x: -6.8, y: 1.0, z: -9.4 },
      { type: 'lantern', x: -1.6, y: 1.0, z: -9.4 },
    ],
  },

  // =========================================================================
  // HOLE 7: 极光冰镜 (Aurora) - 冰面低摩擦 + 晶柱折返
  // =========================================================================
  {
    id: 7,
    world: 'aurora',
    name: '极光冰镜',
    en: 'Aurora Ice',
    par: 3,
    tip: '星夜冰面极其顺滑！控制好轻柔力度，靠两侧星晶斜墙滑进极光洞口。',
    start: { x: 0, y: 0, z: 8.2 },
    cup: { x: 0, y: 0, z: -8.2 },
    camYaw: 0,
    surfaces: [
      // 起始草坪（正常摩擦方便稳住）
      { x: 0, z: 7.2, w: 5.4, d: 3.6, y0: 0, y1: 0, type: 'grass' },
      // 中央大冰面
      { x: 0, z: 0.0, w: 8.2, d: 10.8, y0: 0, y1: 0, type: 'ice' },
      // 终点草坪（帮助减速入洞）
      { x: 0, z: -7.4, w: 5.6, d: 4.0, y0: 0, y1: 0, type: 'grass' },
    ],
    walls: [
      ...rectWalls(0, 7.2, 5.4, 3.6, 0, { s: true, w: true, e: true }),
      { x1: -4.1, z1: 5.4, x2: -2.7, z2: 5.4, y: 0, h: 0.55, thickness: 0.22, style: 'crystal', restitution: 0.88 },
      { x1: 2.7, z1: 5.4, x2: 4.1, z2: 5.4, y: 0, h: 0.55, thickness: 0.22, style: 'crystal', restitution: 0.88 },
      { x1: -4.1, z1: 5.4, x2: -4.1, z2: -5.4, y: 0, h: 0.55, thickness: 0.22, style: 'crystal', restitution: 0.9 },
      { x1: 4.1, z1: 5.4, x2: 4.1, z2: -5.4, y: 0, h: 0.55, thickness: 0.22, style: 'crystal', restitution: 0.9 },
      { x1: -4.1, z1: -5.4, x2: -2.8, z2: -5.4, y: 0, h: 0.55, thickness: 0.22, style: 'crystal', restitution: 0.88 },
      { x1: 2.8, z1: -5.4, x2: 4.1, z2: -5.4, y: 0, h: 0.55, thickness: 0.22, style: 'crystal', restitution: 0.88 },
      ...rectWalls(0, -7.4, 5.6, 4.0, 0, { n: true, w: true, e: true }),
      // 冰面中央两道错位折光冰墙（迫使 Z 字反射）
      { x1: -4.1, z1: 1.8, x2: 0.9, z2: 1.8, y: 0, h: 0.65, thickness: 0.26, style: 'crystal', restitution: 0.92 },
      { x1: -0.9, z1: -1.8, x2: 4.1, z2: -1.8, y: 0, h: 0.65, thickness: 0.26, style: 'crystal', restitution: 0.92 },
    ],
    bumpers: [
      { x: 2.5, z: 3.4, y: 0, r: 0.5, restitution: 1.25, color: 0x6fe3c8 },
      { x: -2.5, z: -3.4, y: 0, r: 0.5, restitution: 1.25, color: 0x8fc8ff },
    ],
    windmills: [],
    movers: [],
    portals: [],
    stars: [
      { x: 2.4, y: 0.45, z: 1.8 },
      { x: 0.0, y: 0.45, z: 0.0 },
      { x: -2.4, y: 0.45, z: -1.8 },
    ],
    islands: [
      { x: 0, y: -0.1, z: 0, rx: 6.2, rz: 11.4, depth: 5.8 },
    ],
    props: [
      { type: 'crystal_tree', x: -5.0, y: 0.0, z: 6.5, s: 1.15 },
      { type: 'crystal_tree', x: 5.0, y: 0.0, z: 4.0, s: 1.25 },
      { type: 'crystal_tree', x: -5.2, y: 0.0, z: -5.5, s: 1.2 },
      { type: 'crystal_tree', x: 5.1, y: 0.0, z: -7.0, s: 1.05 },
      { type: 'lantern', x: -2.8, y: 0.0, z: -9.3 },
      { type: 'lantern', x: 2.8, y: 0.0, z: -9.3 },
    ],
  },

  // =========================================================================
  // HOLE 8: 双子星门 (Aurora) - 浮空双岛 + 发光星门传送！
  // =========================================================================
  {
    id: 8,
    world: 'aurora',
    name: '双子星门',
    en: 'Twin Star Portals',
    par: 3,
    tip: '推球穿入星门，瞬间跃迁到另一座星夜浮岛！选左边还是右边星门更有优势？',
    start: { x: -5.5, y: 0, z: 5.5 },
    cup: { x: 6.0, y: 0.8, z: -5.5 },
    camYaw: -0.25,
    surfaces: [
      // 岛 1（发射岛）
      { x: -5.5, z: 1.2, w: 6.2, d: 11.0, y0: 0, y1: 0, type: 'grass' },
      // 岛 2（高空目标岛，完全断开只能通过星门抵达！）
      { x: 6.0, z: -1.2, w: 6.6, d: 11.2, y0: 0.8, y1: 0.8, type: 'grass' },
      // 岛 2 中段冰面
      { x: 6.0, z: -1.2, w: 5.2, d: 4.2, y0: 0.82, y1: 0.82, type: 'ice' },
    ],
    walls: [
      ...rectWalls(-5.5, 1.2, 6.2, 11.0, 0, { n: true, s: true, w: true, e: true }, 'crystal'),
      // 岛 1 两个星门之间的分隔小墙
      { x1: -5.5, z1: -1.4, x2: -5.5, z2: -4.3, y: 0, h: 0.65, thickness: 0.25, style: 'crystal', restitution: 0.85 },
      // 岛 2 围墙
      ...rectWalls(6.0, -1.2, 6.6, 11.2, 0.8, { n: true, s: true, w: true, e: true }, 'crystal'),
    ],
    bumpers: [
      { x: -5.5, z: 1.5, y: 0, r: 0.6, restitution: 1.3, color: 0xb9a3ff },
      { x: 4.5, z: -2.8, y: 0.8, r: 0.52, restitution: 1.25, color: 0x6fe3c8 },
      { x: 7.5, z: -2.8, y: 0.8, r: 0.52, restitution: 1.25, color: 0x6fe3c8 },
    ],
    windmills: [],
    movers: [],
    portals: [
      // 青色星门：岛 1 右北 -> 岛 2 正南（直对洞口！）
      {
        id: 'cyan',
        color: 0x5ef2e6,
        a: { x: -3.9, y: 0, z: -3.2 },
        b: { x: 6.0, y: 0.8, z: 3.1 },
        r: 0.62,
        exitDirB: { x: 0, z: -1 },
        exitDirA: { x: 0, z: 1 },
      },
      // 紫金星门：岛 1 左北 -> 岛 2 西侧斜角（顺手拿侧翼星！）
      {
        id: 'violet',
        color: 0xd08cff,
        a: { x: -7.1, y: 0, z: -3.2 },
        b: { x: 4.0, y: 0.8, z: 1.2 },
        r: 0.62,
        exitDirB: { x: 0.35, z: -0.94 },
        exitDirA: { x: 0, z: 1 },
      },
    ],
    stars: [
      { x: -7.1, y: 0.45, z: -1.0 },
      { x: 6.0, y: 1.25, z: -0.6 },
      { x: 6.0, y: 1.25, z: -3.8 },
    ],
    islands: [
      { x: -5.5, y: -0.1, z: 1.2, rx: 4.8, rz: 7.2, depth: 5.2 },
      { x: 6.0, y: 0.7, z: -1.2, rx: 5.0, rz: 7.2, depth: 5.6 },
    ],
    props: [
      { type: 'crystal_tree', x: -10.1, y: 0.0, z: 4.2, s: 1.15 },
      { type: 'crystal_tree', x: -10.1, y: 0.0, z: -3.5, s: 1.05 },
      { type: 'crystal_tree', x: 10.6, y: 0.8, z: 2.0, s: 1.2 },
      { type: 'crystal_tree', x: 10.5, y: 0.8, z: -5.2, s: 1.1 },
      { type: 'lantern', x: 3.3, y: 0.8, z: -6.5 },
      { type: 'lantern', x: 8.7, y: 0.8, z: -6.5 },
    ],
  },

  // =========================================================================
  // HOLE 9: 星叶终章 (Aurora) - 三岛大冒险：加速跳台 -> 冰面风车 -> 星门圣坛
  // =========================================================================
  {
    id: 9,
    world: 'aurora',
    name: '星叶终章',
    en: 'Starleaf Finale',
    par: 4,
    tip: '终极三连浮岛！飞跃云海 → 穿过极光风车 → 踏入星门直击星叶圣坛！',
    start: { x: 0, y: 0, z: 10.6 },
    cup: { x: 8.2, y: 1.4, z: -8.0 },
    camYaw: -0.18,
    surfaces: [
      // 岛 1：起跑加速 + 跳台
      { x: 0, z: 9.2, w: 5.0, d: 5.2, y0: 0, y1: 0, type: 'grass' },
      { x: 0, z: 7.6, w: 2.2, d: 2.6, y0: 0.02, y1: 0.02, type: 'boost', boostX: 0, boostZ: -16.0 },
      { x: 0, z: 5.4, w: 3.6, d: 2.4, y0: 1.1, y1: 0, type: 'wood', launchBoost: 1.0 },
      // 裂谷 z ∈ [1.2, 4.2] (3.0m)
      // 岛 2：极光冰面风车岛
      { x: 0, z: -3.2, w: 7.4, d: 8.8, y0: 0.2, y1: 0.2, type: 'grass' },
      { x: 0, z: -3.0, w: 6.2, d: 4.4, y0: 0.22, y1: 0.22, type: 'ice' },
      // 岛 3：星叶终章圣坛岛（通过星门到达）
      { x: 8.2, z: -5.4, w: 6.0, d: 8.4, y0: 1.4, y1: 1.4, type: 'grass' },
    ],
    walls: [
      ...rectWalls(0, 9.2, 5.0, 5.2, 0, { s: true, w: true, e: true }, 'crystal'),
      { x1: -2.5, z1: 6.6, x2: -1.8, z2: 6.6, y: 0, h: 0.55, thickness: 0.22, style: 'crystal', restitution: 0.85 },
      { x1: 1.8, z1: 6.6, x2: 2.5, z2: 6.6, y: 0, h: 0.55, thickness: 0.22, style: 'crystal', restitution: 0.85 },
      { x1: -1.8, z1: 6.6, x2: -1.8, z2: 4.2, y: 0, y2: 1.1, h: 0.45, thickness: 0.2, style: 'wood', restitution: 0.8 },
      { x1: 1.8, z1: 6.6, x2: 1.8, z2: 4.2, y: 0, y2: 1.1, h: 0.45, thickness: 0.2, style: 'wood', restitution: 0.8 },
      // 岛 2 围墙（南侧开放接球）
      ...rectWalls(0, -3.2, 7.4, 8.8, 0.2, { n: true, w: true, e: true }, 'crystal'),
      // 岛 2 风车门墩
      { x1: -3.7, z1: -3.2, x2: -1.35, z2: -3.2, y: 0.2, h: 1.3, thickness: 0.5, style: 'crystal', restitution: 0.85 },
      { x1: 1.35, z1: -3.2, x2: 3.7, z2: -3.2, y: 0.2, h: 1.3, thickness: 0.5, style: 'crystal', restitution: 0.85 },
      // 岛 3 圣坛围墙
      ...rectWalls(8.2, -5.4, 6.0, 8.4, 1.4, { n: true, s: true, w: true, e: true }, 'crystal'),
    ],
    bumpers: [
      { x: 6.5, z: -6.0, y: 1.4, r: 0.52, restitution: 1.3, color: 0xffd98a },
      { x: 9.9, z: -6.0, y: 1.4, r: 0.52, restitution: 1.3, color: 0xffd98a },
    ],
    windmills: [
      { x: 0, y: 0.2, z: -3.2, gateWidth: 2.5, speed: 1.5, phase: 0.4 },
    ],
    movers: [
      { x: 8.2, z: -4.2, y: 1.4, w: 1.7, d: 0.48, h: 0.7, ampX: 1.5, ampZ: 0, speed: 1.6, phase: 0 },
    ],
    portals: [
      {
        id: 'gold',
        color: 0xffd98a,
        a: { x: 0, y: 0.2, z: -6.3 },
        b: { x: 8.2, y: 1.4, z: -2.1 },
        r: 0.68,
        exitDirB: { x: 0, z: -1 },
        exitDirA: { x: 0, z: 1 },
      },
    ],
    stars: [
      { x: 0, y: 2.0, z: 2.7 }, // 飞跃空星
      { x: 0, y: 0.65, z: -4.8 }, // 穿风车后
      { x: 8.2, y: 1.85, z: -6.0 }, // 圣坛前
    ],
    islands: [
      { x: 0, y: -0.1, z: 8.2, rx: 4.0, rz: 4.8, depth: 4.4 },
      { x: 0, y: 0.1, z: -3.2, rx: 5.5, rz: 6.0, depth: 5.4 },
      { x: 8.2, y: 1.3, z: -5.4, rx: 4.6, rz: 5.8, depth: 5.8 },
    ],
    props: [
      { type: 'crystal_tree', x: -3.6, y: 0.0, z: 9.8, s: 1.1 },
      { type: 'crystal_tree', x: 3.6, y: 0.0, z: 9.2, s: 1.05 },
      { type: 'crystal_tree', x: -4.8, y: 0.2, z: -6.8, s: 1.3 },
      { type: 'crystal_tree', x: 4.8, y: 0.2, z: -1.5, s: 1.15 },
      { type: 'crystal_tree', x: 11.4, y: 1.4, z: -8.6, s: 1.35 },
      { type: 'lantern', x: 5.6, y: 1.4, z: -9.3 },
      { type: 'lantern', x: 10.8, y: 1.4, z: -9.3 },
    ],
  },
];
