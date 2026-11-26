// The chase view: sky, Merapi on the horizon, canyon walls, a perspective
// valley floor with the river, villages, rings and the runway ahead, and
// the courier plane itself banking in the middle of it all. Everything is
// drawn from the seeded terrain as a pure function of the aircraft state,
// so a staged screenshot is the same frame every time.
import { VIEW } from './config.js';

const W = VIEW.width;
const H = VIEW.height;
const CX = W / 2;
const HORIZON = Math.round(H * 0.4);

function lerp(a, b, t) {
  return a + (b - a) * t;
}
function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}
// Perspective factor for something `d` metres ahead (1 at the nose).
function persp(d) {
  return 700 / (700 + Math.max(0, d));
}
// Screen y of a ground point `d` metres ahead.
function groundY(d) {
  const g = 1 - persp(d);
  return HORIZON + (H - HORIZON) * Math.pow(g, 1.35);
}
// Screen x of a lateral position `x` (canyon units) `d` metres ahead.
function screenX(vx, x, acX, d) {
  return vx + (x - acX) * 520 * persp(d);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const particles = [];
  let flash = 0;

  function burst(x, y, color, n) {
    for (let i = 0; i < n; i += 1) {
      particles.push({
        x, y,
        vx: (Math.random() - 0.5) * 260,
        vy: (Math.random() - 0.5) * 260,
        life: 0.9,
        color,
      });
    }
  }

  function drawSky(mission, ac, terrain, time, storm, lightning) {
    const g = ctx.createLinearGradient(0, 0, 0, HORIZON + 40);
    const sky = mission.sky;
    g.addColorStop(0, sky[0]);
    g.addColorStop(0.55, sky[1]);
    g.addColorStop(0.85, sky[2]);
    g.addColorStop(1, sky[3]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, HORIZON + 60);
    // Sun: low and warm, drifting with heading.
    const sunX = CX + 430 - ac.heading * 6;
    const sunY = HORIZON - 150;
    const sg = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 130);
    sg.addColorStop(0, 'rgba(255, 236, 180, 0.95)');
    sg.addColorStop(0.35, 'rgba(255, 196, 110, 0.55)');
    sg.addColorStop(1, 'rgba(255, 196, 110, 0)');
    ctx.fillStyle = sg;
    ctx.fillRect(sunX - 140, sunY - 140, 280, 280);
    // Storm darkening + lightning flash.
    if (storm) {
      ctx.fillStyle = 'rgba(24, 24, 46, 0.35)';
      ctx.fillRect(0, 0, W, HORIZON + 60);
    }
    if (lightning > 0) {
      ctx.fillStyle = `rgba(235, 240, 255, ${lightning * 0.5})`;
      ctx.fillRect(0, 0, W, H);
    }
    // Clouds, projected by course distance.
    for (const c of terrain.clouds) {
      const d = c.s - ac.s;
      if (d < -300 || d > 6000) continue;
      const s = persp(d);
      const x = CX + (c.x - ac.x) * 900 * s - ac.heading * 4;
      const y = HORIZON - 60 - (c.y - ac.h) * 0.3 * s;
      const r = c.r * s * 0.55;
      if (r < 4) continue;
      ctx.fillStyle = storm
        ? `rgba(70, 70, 96, ${0.75 - c.shade})`
        : `rgba(255, 252, 246, ${0.8 - c.shade})`;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.42, 0, 0, Math.PI * 2);
      ctx.ellipse(x + r * 0.5, y + r * 0.1, r * 0.6, r * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawFarRidges(mission, ac, terrain) {
    // Merapi cone + distant ridges, slow parallax with heading.
    const vx = CX - ac.heading * 3;
    ctx.fillStyle = mission.id === 'storm-ridge' ? '#2c2c48' : '#3d4a6b';
    ctx.beginPath();
    ctx.moveTo(0, HORIZON);
    const volX = vx + terrain.volcano.x * 500;
    ctx.lineTo(volX - 190, HORIZON);
    ctx.lineTo(volX - 40, HORIZON - 150);
    ctx.lineTo(volX, HORIZON - 168);
    ctx.lineTo(volX + 40, HORIZON - 150);
    ctx.lineTo(volX + 190, HORIZON);
    ctx.lineTo(W, HORIZON);
    ctx.closePath();
    ctx.fill();
    // Snow cap on the cone.
    ctx.fillStyle = 'rgba(240, 238, 230, 0.85)';
    ctx.beginPath();
    ctx.moveTo(volX - 26, HORIZON - 158);
    ctx.lineTo(volX, HORIZON - 168);
    ctx.lineTo(volX + 26, HORIZON - 158);
    ctx.lineTo(volX + 12, HORIZON - 148);
    ctx.lineTo(volX - 12, HORIZON - 148);
    ctx.closePath();
    ctx.fill();
    // Nearer ridge silhouettes.
    ctx.fillStyle = mission.id === 'storm-ridge' ? '#33334e' : '#4a5a74';
    ctx.beginPath();
    ctx.moveTo(0, HORIZON);
    for (let x = 0; x <= W; x += 64) {
      const y = HORIZON - 26 - 30 * Math.sin(x * 0.008 + 1.7) - 14 * Math.sin(x * 0.021);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, HORIZON);
    ctx.closePath();
    ctx.fill();
  }

  function drawValleyFloor(mission, ac, terrain, time) {
    const vx = CX - ac.bank * 4 - ac.heading * 6;
    const bands = 14;
    const bandDepth = 260;
    for (let k = bands - 1; k >= 0; k -= 1) {
      const t0 = k / bands;
      const t1 = (k + 1) / bands;
      const y0 = HORIZON + (H - HORIZON) * Math.pow(t0, 2.0);
      const y1 = HORIZON + (H - HORIZON) * Math.pow(t1, 2.0);
      const sMid = ac.s + (k + 0.5) * bandDepth;
      const half0 = lerp(W * 0.07, W * 0.55, t0);
      const half1 = lerp(W * 0.07, W * 0.55, t1);
      // Band colour: rice green, dry field, rock — by seeded noise.
      const n = terrain.hashAt(Math.floor(sMid / 130));
      const cols = mission.ground;
      const col = n < 0.45 ? cols[0] : n < 0.78 ? cols[1] : cols[2];
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(vx - half0, y0);
      ctx.lineTo(vx + half0, y0);
      ctx.lineTo(vx + half1, y1);
      ctx.lineTo(vx - half1, y1);
      ctx.closePath();
      ctx.fill();
      // River ribbon across the band.
      const r0 = terrain.riverAt(sMid - bandDepth / 2);
      const r1 = terrain.riverAt(sMid + bandDepth / 2);
      const rx0 = vx + (r0 - ac.x) * half0 * 1.15;
      const rx1 = vx + (r1 - ac.x) * half1 * 1.15;
      const rw = Math.max(3, 26 * (1 - t0 * 0.8));
      ctx.fillStyle = '#5f97c4';
      ctx.beginPath();
      ctx.moveTo(rx0 - rw, y0);
      ctx.lineTo(rx0 + rw, y0);
      ctx.lineTo(rx1 + rw, y1);
      ctx.lineTo(rx1 - rw, y1);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawWalls(mission, ac, terrain) {
    const vx = CX - ac.bank * 4 - ac.heading * 6;
    // Left and right canyon walls: big slabs from the screen edge down to
    // the valley floor, with rock strata bands and a tree line on top.
    for (const side of [-1, 1]) {
      const wallTop = HORIZON - 40;
      const floorX = vx + side * W * 0.07;
      const edgeX = side < 0 ? 0 : W;
      const g = ctx.createLinearGradient(edgeX, 0, floorX, 0);
      const base = mission.id === 'storm-ridge' ? '#3a3f4a' : '#5d5346';
      const top = mission.id === 'storm-ridge' ? '#2a2d3a' : '#6f6248';
      g.addColorStop(0, top);
      g.addColorStop(1, base);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(edgeX, wallTop - 90);
      ctx.lineTo(floorX, HORIZON - 10);
      ctx.lineTo(vx + side * W * 0.55, H);
      ctx.lineTo(edgeX, H);
      ctx.closePath();
      ctx.fill();
      // Strata bands following the wall slope.
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
      ctx.lineWidth = 5;
      for (let i = 0; i < 4; i += 1) {
        const y = wallTop + 60 + i * 130;
        ctx.beginPath();
        ctx.moveTo(edgeX, y - 40);
        ctx.lineTo(vx + side * W * (0.1 + i * 0.13), y + 120 + i * 60);
        ctx.stroke();
      }
      // Tree line along the wall top.
      ctx.fillStyle = mission.id === 'storm-ridge' ? '#24382c' : '#2e5238';
      for (let i = 0; i < 26; i += 1) {
        const t = i / 26;
        const x = lerp(edgeX, floorX, t) + (side < 0 ? 8 : -8);
        const y = lerp(wallTop - 90, HORIZON - 10, t) + 26 + ((i * 37) % 23);
        const r = 7 + ((i * 13) % 9);
        ctx.beginPath();
        ctx.moveTo(x, y - r);
        ctx.lineTo(x - r * 0.7, y + r * 0.6);
        ctx.lineTo(x + r * 0.7, y + r * 0.6);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  function drawVillages(mission, ac, terrain) {
    const vx = CX - ac.bank * 4 - ac.heading * 6;
    for (const v of terrain.villages) {
      const d = v.s - ac.s;
      if (d < -100 || d > 3600) continue;
      const s = persp(d);
      const x = screenX(vx, v.side * 0.85, ac.x, d);
      const y = groundY(d);
      const w = 60 * s + 8;
      ctx.fillStyle = 'rgba(60, 48, 36, 0.9)';
      for (let i = 0; i < v.houses; i += 1) {
        const hx = x + (i - v.houses / 2) * w * 0.9;
        const hh = (14 + ((i * 29) % 10)) * s + 5;
        ctx.fillRect(hx, y - hh, w * 0.7, hh);
        ctx.fillStyle = '#b3543a';
        ctx.beginPath();
        ctx.moveTo(hx - 2, y - hh);
        ctx.lineTo(hx + w * 0.35, y - hh - 9 * s - 3);
        ctx.lineTo(hx + w * 0.7 + 2, y - hh);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(60, 48, 36, 0.9)';
      }
      // Village name tag, readable in the cover.
      if (s > 0.45) {
        ctx.fillStyle = 'rgba(255, 250, 235, 0.92)';
        ctx.font = `600 ${Math.round(13 + s * 7)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(v.name.toUpperCase(), x, y - 46 * s - 12);
      }
    }
  }

  function drawRings(course, ac, time) {
    const vx = CX - ac.bank * 4 - ac.heading * 6;
    for (const ring of course.rings) {
      const d = ring.s - ac.s;
      if (d < -50 || d > 4200) continue;
      const s = persp(d);
      const x = vx + (ring.x - ac.x) * 900 * s;
      const y = HORIZON - (ring.h - ac.h) * 0.3 * s + 26 * (1 - s);
      const rx = 150 * s * 0.85 + 14;
      const ry = rx * 0.92;
      const next = course.rings[course.nextIndex] === ring;
      const pulse = next ? 1 + 0.08 * Math.sin(time * 5) : 1;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(pulse, pulse);
      // Glow for the next ring.
      if (next) {
        ctx.strokeStyle = 'rgba(255, 196, 80, 0.35)';
        ctx.lineWidth = 16;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx + 8, ry + 8, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = ring.passed ? '#58c98a' : next ? '#ffc450' : '#e8dcc0';
      ctx.lineWidth = Math.max(3, 7 * s + 2);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Chevron chevrons inside the next ring point the way through.
      if (next) {
        ctx.fillStyle = '#ffc450';
        ctx.beginPath();
        ctx.moveTo(0, -ry * 0.45);
        ctx.lineTo(-rx * 0.22, -ry * 0.1);
        ctx.lineTo(rx * 0.22, -ry * 0.1);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      if (next && s > 0.3) {
        ctx.fillStyle = 'rgba(255, 250, 235, 0.95)';
        ctx.font = `700 ${Math.round(12 + s * 10)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(`RING ${ring.index + 1}`, x, y - ry - 12);
      }
    }
  }

  function drawRunway(course, ac) {
    const runway = course.runway;
    if (!runway) return;
    const vx = CX - ac.bank * 4 - ac.heading * 6;
    const d0 = runway.s - ac.s;
    if (d0 < -900 || d0 > 5000) return;
    const d1 = d0 + runway.length;
    const x0 = screenX(vx, runway.x, ac.x, d0);
    const x1 = screenX(vx, runway.x, ac.x, d1);
    const y0 = groundY(d0);
    const y1 = groundY(d1);
    const w0 = 150 * persp(d0) + 10;
    const w1 = 150 * persp(d1) + 6;
    ctx.fillStyle = '#3c3f46';
    ctx.beginPath();
    ctx.moveTo(x0 - w0, y0);
    ctx.lineTo(x0 + w0, y0);
    ctx.lineTo(x1 + w1, y1);
    ctx.lineTo(x1 - w1, y1);
    ctx.closePath();
    ctx.fill();
    // Centreline dashes.
    ctx.fillStyle = '#f2ead8';
    for (let i = 0; i < 5; i += 1) {
      const t = i / 5;
      const d = d0 + t * runway.length;
      const x = screenX(vx, runway.x, ac.x, d);
      const y = groundY(d);
      const w = 5 * persp(d) + 1.5;
      const h = 16 * persp(d) + 3;
      ctx.fillRect(x - w / 2, y - h, w, h);
    }
    // Threshold + windsock.
    ctx.fillStyle = '#e8722a';
    ctx.fillRect(x1 - w1, y1 - 6, w1 * 2, 5);
    if (persp(d0) > 0.25) {
      ctx.fillStyle = 'rgba(255, 250, 235, 0.95)';
      ctx.font = '700 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('KALIURANG STRIP', x0, y0 - 16);
    }
  }

  function drawAircraft(ac, time, storm) {
    const bob = Math.sin(time * 2.1) * 3 + (storm ? Math.sin(time * 9.3) * 4 : 0);
    const px = CX + ac.bank * 2.4;
    const py = H * 0.7 + bob;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate((ac.bank * Math.PI) / 180 / 2.4);
    const scale = 1.05;
    ctx.scale(scale, scale);
    // Prop blur disc at the nose (front, below in chase view).
    ctx.fillStyle = 'rgba(220, 225, 235, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 96, 46, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    // Wings: long, tapered, teal tips.
    ctx.fillStyle = '#f4ead8';
    ctx.beginPath();
    ctx.moveTo(-14, 18);
    ctx.lineTo(-168, 52);
    ctx.lineTo(-168, 66);
    ctx.lineTo(-14, 40);
    ctx.closePath();
    ctx.moveTo(14, 18);
    ctx.lineTo(168, 52);
    ctx.lineTo(168, 66);
    ctx.lineTo(14, 40);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1f7a6d';
    ctx.fillRect(-168, 52, 26, 14);
    ctx.fillRect(142, 52, 26, 14);
    // Tail fin + stabilisers.
    ctx.fillStyle = '#e8722a';
    ctx.beginPath();
    ctx.moveTo(-10, -78);
    ctx.lineTo(0, -112);
    ctx.lineTo(10, -78);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f4ead8';
    ctx.beginPath();
    ctx.moveTo(-12, -58);
    ctx.lineTo(-72, -40);
    ctx.lineTo(-72, -30);
    ctx.lineTo(-12, -44);
    ctx.closePath();
    ctx.moveTo(12, -58);
    ctx.lineTo(72, -40);
    ctx.lineTo(72, -30);
    ctx.lineTo(12, -44);
    ctx.closePath();
    ctx.fill();
    // Fuselage: cream body with teal cheatline and courier stripe.
    ctx.fillStyle = '#f4ead8';
    ctx.beginPath();
    ctx.moveTo(-16, -84);
    ctx.quadraticCurveTo(-20, 0, -13, 88);
    ctx.lineTo(13, 88);
    ctx.quadraticCurveTo(20, 0, 16, -84);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1f7a6d';
    ctx.fillRect(-16, -18, 32, 9);
    ctx.fillStyle = '#e8722a';
    ctx.font = '700 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MERAPI AIR', 0, 34);
    // Navigation lights.
    ctx.fillStyle = '#ff4d4d';
    ctx.beginPath();
    ctx.arc(-168, 59, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3ddc74';
    ctx.beginPath();
    ctx.arc(168, 59, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Exhaust shimmer + damage smoke.
    if (ac.damage > 35) {
      ctx.fillStyle = 'rgba(70, 70, 70, 0.5)';
      const sx = px + (Math.random() - 0.5) * 20;
      ctx.beginPath();
      ctx.arc(sx, py - 70 - Math.random() * 30, 10 + Math.random() * 12, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawSpeedLines(ac, dt) {
    // Faint streaks below the horizon only: speed you feel, not scratches
    // across the sky.
    const n = Math.round(3 + (ac.speed / 265) * 10);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 2;
    for (let i = 0; i < n; i += 1) {
      const x = Math.random() * W;
      const y = HORIZON + 40 + Math.random() * (H - HORIZON - 60);
      const len = 16 + (ac.speed / 265) * 56;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + len);
      ctx.stroke();
    }
  }

  function drawRain(time) {
    ctx.strokeStyle = 'rgba(180, 200, 235, 0.4)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 90; i += 1) {
      const x = ((i * 137 + time * 900) % (W + 100)) - 50;
      const y = ((i * 89 + time * 1400) % (H + 100)) - 50;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 8, y + 26);
      ctx.stroke();
    }
  }

  function stepParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
      else {
        ctx.globalAlpha = clamp(p.life, 0, 1);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4 + (1 - p.life) * 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }

  function draw(world, screen, opts) {
    const { mission, terrain, course, ac, time, lightning, cockpitMode } = opts;
    const storm = terrain.inStorm(ac.s);
    ctx.clearRect(0, 0, W, H);
    drawSky(mission, ac, terrain, time, storm, lightning);
    drawFarRidges(mission, ac, terrain);
    drawValleyFloor(mission, ac, terrain, time);
    drawWalls(mission, ac, terrain);
    drawVillages(mission, ac, terrain);
    drawRunway(course, ac);
    drawRings(course, ac, time);
    if (screen === 'play' || screen === 'shot') {
      drawSpeedLines(ac, 1 / 60);
      if (storm) drawRain(time);
      drawAircraft(ac, time, storm);
      stepParticles(1 / 60);
    }
    if (cockpitMode && (screen === 'play' || screen === 'shot')) {
      drawCockpitFrame(ac);
    }
    return { storm: !!storm };
  }

  function drawCockpitFrame(ac) {
    // Canopy frame + instrument panel across the bottom: the cockpit shot.
    ctx.fillStyle = 'rgba(16, 18, 26, 0.92)';
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, H - 150);
    ctx.quadraticCurveTo(W / 2, H - 210, W, H - 150);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#2c3040';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, H - 150);
    ctx.quadraticCurveTo(W / 2, H - 210, W, H - 150);
    ctx.stroke();
    // Panel screws + lit gauge rims.
    ctx.fillStyle = '#c9a86a';
    for (const x of [70, W - 70]) {
      ctx.beginPath();
      ctx.arc(x, H - 60, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255, 250, 235, 0.9)';
    ctx.font = '700 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`MERAPI AIR  •  N219MA  •  ${Math.round(ac.speed)} KT`, CX, H - 24);
  }

  return { draw, burst, canvas };
}
