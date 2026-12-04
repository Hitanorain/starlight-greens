// 480 Hz 解析式 3D 迷你高尔夫物理引擎（零穿模、斜坡/跳台抛物线、反弹、风车、移动块、星门、进洞判定 + 实时轨迹预测）

export const BALL_R = 0.22;
export const GRAVITY = 18.0;
export const MAX_SHOT_SPEED = 17.5;
export const STOP_SPEED = 0.14;
export const CUP_R_NORMAL = 0.43;
export const CUP_R_EASY = 0.52;

const SUBSTEPS = 8;

// 查询球下方当前命中的表面（支持斜坡与重叠材质层，如沙坑/加速带/冰面）
export function sampleSurface(course, x, z, ballBottomY) {
  let best = null;
  let bestY = -Infinity;

  for (let i = 0; i < course.surfaces.length; i++) {
    const s = course.surfaces[i];
    const lx = x - s.x;
    const lz = z - s.z;
    const hw = s.w * 0.5 + 0.04;
    const hd = s.d * 0.5 + 0.04;
    if (Math.abs(lx) > hw || Math.abs(lz) > hd) continue;

    const u = Math.max(0, Math.min(1, (lz + s.d * 0.5) / s.d));
    const h = s.y0 + (s.y1 - s.y0) * u;
    // 只考虑在球脚下附近或更低的表面，避免球从低处穿过高台底部
    if (h <= ballBottomY + 0.34 && h > bestY) {
      bestY = h;
      const dhDz = (s.y1 - s.y0) / s.d;
      best = { surf: s, y: h, dhDz };
    }
  }
  return best;
}

export function getMoverPos(m, t) {
  const s = Math.sin(t * m.speed + m.phase);
  const c = Math.cos(t * m.speed + m.phase);
  return {
    x: m.x + s * m.ampX,
    z: m.z + s * m.ampZ,
    vx: c * m.speed * m.ampX,
    vz: c * m.speed * m.ampZ,
  };
}

// 计算风车 4 片叶片在地面门洞处形成的碰撞体（与 world.js 渲染角度 100% 同步）
export function getWindmillBladeBlockers(wm, t) {
  const out = [];
  const hubY = wm.y + 1.65;
  const bladeLen = 1.62;
  const baseAngle = wm.phase + t * wm.speed;
  for (let k = 0; k < 4; k++) {
    const a = baseAngle + k * (Math.PI * 0.5);
    const tipY = hubY + Math.sin(a) * bladeLen;
    if (tipY < wm.y + 0.58) {
      // 叶片下摆到门洞高度，求叶片在地面 y + 0.25 处的水平交点
      const frac = Math.min(1, Math.max(0.45, (hubY - (wm.y + 0.24)) / bladeLen));
      const bx = wm.x + Math.cos(a) * (bladeLen * frac);
      out.push({
        x: bx,
        z: wm.z,
        y: wm.y,
        w: 0.42,
        d: 0.32,
        h: 0.9,
        vx: -Math.sin(a) * wm.speed * bladeLen * frac,
        vz: 0,
      });
    }
  }
  return out;
}

function collideSegment(ball, x1, z1, x2, z2, y1, y2, wallH, thickness, restitution, events, style) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-6) return false;

  let t = ((ball.x - x1) * dx + (ball.z - z1) * dz) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const px = x1 + dx * t;
  const pz = z1 + dz * t;
  const wy = y1 + (y2 - y1) * t;

  // 垂直高度检测：允许高飞球越过矮墙
  if (ball.y - BALL_R > wy + wallH + 0.05 || ball.y + BALL_R < wy - 0.25) return false;

  const rx = ball.x - px;
  const rz = ball.z - pz;
  const distSq = rx * rx + rz * rz;
  const minDist = BALL_R + thickness * 0.5;
  if (distSq >= minDist * minDist || distSq < 1e-10) return false;

  const dist = Math.sqrt(distSq);
  const nx = rx / dist;
  const nz = rz / dist;
  const pen = minDist - dist;
  ball.x += nx * pen;
  ball.z += nz * pen;

  const vn = ball.vx * nx + ball.vz * nz;
  if (vn < 0) {
    ball.vx -= (1 + restitution) * vn * nx;
    ball.vz -= (1 + restitution) * vn * nz;
    if (events) {
      events.push({ type: 'wall', speed: -vn, x: px, y: ball.y, z: pz, style });
    }
  }
  return true;
}

function collideBox(ball, cx, cz, by, w, d, h, mvx, mvz, restitution, events, style = 'stone') {
  if (ball.y - BALL_R > by + h + 0.05 || ball.y + BALL_R < by - 0.2) return false;
  const hw = w * 0.5;
  const hd = d * 0.5;
  const clX = Math.max(cx - hw, Math.min(cx + hw, ball.x));
  const clZ = Math.max(cz - hd, Math.min(cz + hd, ball.z));
  let rx = ball.x - clX;
  let rz = ball.z - clZ;
  let distSq = rx * rx + rz * rz;
  if (distSq >= BALL_R * BALL_R) return false;

  let nx = 0;
  let nz = 0;
  let pen = 0;
  if (distSq < 1e-8) {
    // 球心落在盒内，按最近边推出
    const ox = hw - Math.abs(ball.x - cx);
    const oz = hd - Math.abs(ball.z - cz);
    if (ox < oz) {
      nx = ball.x >= cx ? 1 : -1;
      pen = ox + BALL_R;
    } else {
      nz = ball.z >= cz ? 1 : -1;
      pen = oz + BALL_R;
    }
  } else {
    const dist = Math.sqrt(distSq);
    nx = rx / dist;
    nz = rz / dist;
    pen = BALL_R - dist;
  }

  ball.x += nx * pen;
  ball.z += nz * pen;
  const relVn = (ball.vx - mvx) * nx + (ball.vz - mvz) * nz;
  if (relVn < 0) {
    ball.vx -= (1 + restitution) * relVn * nx;
    ball.vz -= (1 + restitution) * relVn * nz;
    if (events) {
      events.push({ type: 'wall', speed: -relVn, x: clX, y: ball.y, z: clZ, style });
    }
  }
  return true;
}

// 推进单帧物理（返回本帧事件列表：wall / bumper / boost / portal / star / cup / oob / stop）
export function stepBallPhysics(ball, course, dt, simTime, options = {}) {
  const { easyMode = false, collectStars = true, recordEvents = true, starMask = null } = options;
  const events = recordEvents ? [] : null;
  const subDt = Math.min(dt, 0.05) / SUBSTEPS;
  const cupR = easyMode ? CUP_R_EASY : CUP_R_NORMAL;
  const maxCupSpeed = easyMode ? 9.8 : 7.8;

  for (let step = 0; step < SUBSTEPS; step++) {
    const t = simTime + step * subDt;
    if (ball.portalCooldown > 0) ball.portalCooldown = Math.max(0, ball.portalCooldown - subDt);
    if (ball.boostCooldown > 0) ball.boostCooldown = Math.max(0, ball.boostCooldown - subDt);

    const prevGrounded = ball.grounded;
    const prevSurf = ball.lastSurf;

    // 1. 积分位置
    ball.x += ball.vx * subDt;
    ball.z += ball.vz * subDt;
    ball.y += ball.vy * subDt;

    // 2. 地面/斜坡检测与重力
    const hit = sampleSurface(course, ball.x, ball.z, ball.y - BALL_R);
    if (hit && ball.y - BALL_R <= hit.y + 0.09) {
      const s = hit.surf;
      // 刚落地反弹
      if (!prevGrounded && ball.vy < -2.4) {
        ball.y = hit.y + BALL_R;
        ball.vy = -ball.vy * 0.34;
        if (events) events.push({ type: 'land', speed: Math.abs(ball.vy), x: ball.x, y: hit.y, z: ball.z });
      } else {
        ball.y = hit.y + BALL_R;
        // 顺斜坡贴地运动：垂直速度跟随坡度
        const slopeVy = ball.vz * hit.dhDz;
        ball.vy = slopeVy;
        ball.grounded = true;
        ball.lastSurf = s;

        // 斜坡重力分量
        if (Math.abs(hit.dhDz) > 1e-4) {
          ball.vz += -GRAVITY * hit.dhDz * subDt;
        }

        // 加速带
        if (s.type === 'boost') {
          ball.vx += (s.boostX || 0) * subDt;
          ball.vz += (s.boostZ || 0) * subDt;
          const spd = Math.hypot(ball.vx, ball.vz);
          if (spd > 15.2) {
            const k = 15.2 / spd;
            ball.vx *= k;
            ball.vz *= k;
          }
          if (ball.boostCooldown <= 0) {
            ball.boostCooldown = 0.45;
            if (events) events.push({ type: 'boost', x: ball.x, y: ball.y, z: ball.z });
          }
        }

        // 地面摩擦阻尼（草坪 / 木桥 / 冰面 / 沙坑）
        let drag = 0.72; // grass：经典果岭顺滑滚动感
        let linearDecel = 0.28;
        if (s.type === 'ice') {
          drag = 0.18;
          linearDecel = 0.06;
        } else if (s.type === 'sand') {
          drag = 4.4;
          linearDecel = 2.2;
        } else if (s.type === 'wood') {
          drag = 0.58;
          linearDecel = 0.22;
        } else if (s.type === 'boost') {
          drag = 0.18;
          linearDecel = 0.05;
        }
        const damp = Math.exp(-drag * subDt);
        ball.vx *= damp;
        ball.vz *= damp;

        const hSpd = Math.hypot(ball.vx, ball.vz);
        if (hSpd > 1e-4 && Math.abs(hit.dhDz) < 0.03) {
          const newSpd = Math.max(0, hSpd - linearDecel * subDt);
          const ratio = newSpd / hSpd;
          ball.vx *= ratio;
          ball.vz *= ratio;
        }
      }
    } else {
      // 腾空飞行！如果刚从跳台顶部飞出，赋予清晰抛物线初速
      if (prevGrounded && prevSurf && prevSurf.launchBoost && ball.vy > 0.5) {
        ball.vy = Math.max(ball.vy, Math.hypot(ball.vx, ball.vz) * 0.46) * prevSurf.launchBoost;
      }
      ball.grounded = false;
      ball.lastSurf = null;
      ball.vy -= GRAVITY * subDt;
      // 轻微空气阻力
      const airDamp = Math.exp(-0.12 * subDt);
      ball.vx *= airDamp;
      ball.vz *= airDamp;
    }

    // 3. 墙体碰撞
    for (let i = 0; i < course.walls.length; i++) {
      const w = course.walls[i];
      const y1 = w.y;
      const y2 = w.y2 !== undefined ? w.y2 : w.y;
      collideSegment(
        ball,
        w.x1,
        w.z1,
        w.x2,
        w.z2,
        y1,
        y2,
        w.h,
        w.thickness,
        easyMode ? Math.min(w.restitution, 0.85) : w.restitution,
        events,
        w.style
      );
    }

    // 4. 弹力蘑菇 / 星晶柱碰撞
    for (let i = 0; i < course.bumpers.length; i++) {
      const b = course.bumpers[i];
      if (ball.y - BALL_R > b.y + 1.0 || ball.y + BALL_R < b.y - 0.2) continue;
      const rx = ball.x - b.x;
      const rz = ball.z - b.z;
      const distSq = rx * rx + rz * rz;
      const minDist = BALL_R + b.r;
      if (distSq < minDist * minDist && distSq > 1e-8) {
        const dist = Math.sqrt(distSq);
        const nx = rx / dist;
        const nz = rz / dist;
        ball.x = b.x + nx * minDist;
        ball.z = b.z + nz * minDist;
        const vn = ball.vx * nx + ball.vz * nz;
        if (vn < 0) {
          const rest = b.restitution || 1.3;
          ball.vx -= (1 + rest) * vn * nx;
          ball.vz -= (1 + rest) * vn * nz;
          // 保证被弹柱撞到有干脆弹感，但限制上限防止失控
          const spd = Math.hypot(ball.vx, ball.vz);
          const clamped = Math.max(4.6, Math.min(13.5, spd));
          if (spd > 1e-4) {
            ball.vx = (ball.vx / spd) * clamped;
            ball.vz = (ball.vz / spd) * clamped;
          }
          if (events) events.push({ type: 'bumper', index: i, x: b.x, y: b.y + 0.4, z: b.z });
        }
      }
    }

    // 5. 移动石块碰撞
    for (let i = 0; i < course.movers.length; i++) {
      const m = course.movers[i];
      const mp = getMoverPos(m, t);
      collideBox(ball, mp.x, mp.z, m.y, m.w, m.d, m.h, mp.vx, mp.vz, 0.85, events, 'stone');
    }

    // 6. 旋转风车叶片碰撞
    for (let i = 0; i < course.windmills.length; i++) {
      const blockers = getWindmillBladeBlockers(course.windmills[i], t);
      for (const blk of blockers) {
        collideBox(ball, blk.x, blk.z, blk.y, blk.w, blk.d, blk.h, blk.vx, blk.vz, 0.88, events, 'wood');
      }
    }

    // 7. 星门传送阵
    if (ball.portalCooldown <= 0 && course.portals.length > 0) {
      for (let i = 0; i < course.portals.length; i++) {
        const p = course.portals[i];
        const checkEnd = (entry, exit, exitDir) => {
          const d = Math.hypot(ball.x - entry.x, ball.z - entry.z);
          if (d < p.r && Math.abs(ball.y - (entry.y + BALL_R)) < 0.75) {
            const spd = Math.max(4.2, Math.min(12.0, Math.hypot(ball.vx, ball.vz)));
            const dl = Math.hypot(exitDir.x, exitDir.z) || 1;
            const ux = exitDir.x / dl;
            const uz = exitDir.z / dl;
            ball.x = exit.x + ux * (p.r + BALL_R + 0.12);
            ball.z = exit.z + uz * (p.r + BALL_R + 0.12);
            ball.y = exit.y + BALL_R;
            ball.vx = ux * spd;
            ball.vz = uz * spd;
            ball.vy = 0;
            ball.grounded = true;
            ball.portalCooldown = 0.65;
            if (events) {
              events.push({
                type: 'portal',
                color: p.color,
                from: entry,
                to: exit,
              });
            }
            return true;
          }
          return false;
        };
        if (checkEnd(p.a, p.b, p.exitDirB)) break;
        if (checkEnd(p.b, p.a, p.exitDirA)) break;
      }
    }

    // 8. 星星拾取（含空中飞跃星）
    if (collectStars && starMask) {
      for (let i = 0; i < course.stars.length; i++) {
        if (starMask[i]) continue;
        const st = course.stars[i];
        const d3 = Math.hypot(ball.x - st.x, (ball.y - st.y) * 0.85, ball.z - st.z);
        if (d3 < 0.72) {
          starMask[i] = true;
          if (events) events.push({ type: 'star', index: i, x: st.x, y: st.y, z: st.z });
        }
      }
    }

    // 9. 球洞捕获判定（带真实洞口轻微向心吸引与落杯判定）
    const cup = course.cup;
    const dxCup = cup.x - ball.x;
    const dzCup = cup.z - ball.z;
    const distCup = Math.hypot(dxCup, dzCup);
    const dyCup = Math.abs(ball.y - (cup.y + BALL_R));
    if (distCup < cupR * 1.45 && dyCup < 0.55) {
      const hSpd = Math.hypot(ball.vx, ball.vz);
      // 洞边坡向心微引力
      if (distCup > 0.02) {
        const pull = (easyMode ? 9.5 : 6.8) * (1 - distCup / (cupR * 1.45));
        ball.vx += (dxCup / distCup) * pull * subDt;
        ball.vz += (dzCup / distCup) * pull * subDt;
      }
      if (distCup < cupR && hSpd < maxCupSpeed) {
        ball.inCup = true;
        ball.vx = 0;
        ball.vy = 0;
        ball.vz = 0;
        if (events) events.push({ type: 'cup', x: cup.x, y: cup.y, z: cup.z });
        return events;
      }
    }

    // 10. 掉出浮岛判定
    if (ball.y < -4.2) {
      ball.oob = true;
      if (events) events.push({ type: 'oob', x: ball.x, y: ball.y, z: ball.z });
      return events;
    }
  }

  // 静止判定（只在地面且不在斜坡上时停球）
  const surfNow = sampleSurface(course, ball.x, ball.z, ball.y - BALL_R);
  const flatEnough = !surfNow || Math.abs(surfNow.dhDz) < 0.04;
  const hSpd = Math.hypot(ball.vx, ball.vz);
  if (ball.grounded && flatEnough && hSpd < STOP_SPEED && (!surfNow || surfNow.surf.type !== 'boost')) {
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    if (events) events.push({ type: 'stop' });
  }

  return events;
}

// 实时瞄准轨迹预览（使用同一套物理内核，自动精准预测斜坡、反弹和跳台弧线！）
export function predictTrajectory(startPos, vx, vz, course, simTime, easyMode) {
  const ghost = {
    x: startPos.x,
    y: startPos.y,
    z: startPos.z,
    vx,
    vy: 0,
    vz,
    grounded: true,
    lastSurf: null,
    portalCooldown: 0,
    boostCooldown: 0,
    inCup: false,
    oob: false,
  };
  const points = [{ x: startPos.x, y: startPos.y, z: startPos.z }];
  const bounces = [];
  const totalSteps = easyMode ? 76 : 48;
  const dt = 0.036;
  let t = simTime;
  for (let i = 0; i < totalSteps; i++) {
    const evs = stepBallPhysics(ghost, course, dt, t, {
      easyMode,
      collectStars: false,
      recordEvents: true,
    });
    t += dt;
    for (const ev of evs) {
      if (ev.type === 'wall' || ev.type === 'bumper') {
        bounces.push({ x: ghost.x, y: ghost.y, z: ghost.z });
      }
    }
    points.push({ x: ghost.x, y: ghost.y, z: ghost.z });
    if (ghost.inCup || ghost.oob) break;
    if (Math.hypot(ghost.vx, ghost.vz) < STOP_SPEED && ghost.grounded) break;
  }
  return { points, bounces, inCup: ghost.inCup, oob: ghost.oob };
}
