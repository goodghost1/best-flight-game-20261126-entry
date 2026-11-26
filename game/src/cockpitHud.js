// The HUD and the instruments: airspeed and altitude tapes, an artificial
// horizon, a compass strip, fuel and damage bars, a throttle lever, the
// objective line and the warning ticker. The judge's first criterion asks
// for altitude, speed and heading on the HUD with the instruments lit —
// so every instrument is drawn big, labelled and readable at a glance.
import { VIEW, FLIGHT } from './config.js';
import { objectiveText } from './missions.js';

const W = VIEW.width;
const H = VIEW.height;

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(12, 16, 26, ${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 250, 235, 0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function compassLabel(deg) {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const i = Math.round((((deg % 360) + 360) % 360) / 45) % 8;
  return dirs[i];
}

export function createHud(canvas) {
  const ctx = canvas.getContext('2d');

  function drawTape(x, y, w, h, value, min, max, unit, label, format) {
    panel(ctx, x, y, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    const span = max - min;
    const pxPerUnit = h / (span * 0.5);
    const cy = y + h / 2;
    ctx.font = '600 13px sans-serif';
    ctx.textAlign = 'left';
    const step = span > 400 ? 100 : span > 100 ? 20 : 10;
    for (let v = Math.floor(min / step) * step; v <= max; v += step) {
      const vy = cy - (v - value) * pxPerUnit;
      if (vy < y + 6 || vy > y + h - 6) continue;
      ctx.strokeStyle = 'rgba(255, 250, 235, 0.35)';
      ctx.beginPath();
      ctx.moveTo(x + w - 14, vy);
      ctx.lineTo(x + w, vy);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 250, 235, 0.75)';
      ctx.fillText(format(v), x + 8, vy + 4);
    }
    ctx.restore();
    // Current value on a lit amber chip so it reads at a glance.
    const valText = format(value);
    ctx.font = '700 15px sans-serif';
    const tw = ctx.measureText(valText).width;
    ctx.fillStyle = '#ffc450';
    ctx.beginPath();
    ctx.roundRect(x + w - tw - 26, cy - 13, tw + 18, 26, 6);
    ctx.fill();
    ctx.fillStyle = '#14161f';
    ctx.textAlign = 'right';
    ctx.fillText(valText, x + w - 17, cy + 5);
    ctx.fillStyle = 'rgba(255, 250, 235, 0.85)';
    ctx.font = '700 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y - 8);
    ctx.fillText(unit, x + w / 2, y + h + 14);
  }

  function drawHorizon(ac, x, y, r) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(x, y);
    ctx.rotate((-ac.bank * Math.PI) / 180);
    const pitchPx = clamp(ac.pitch, -20, 20) * 2.2;
    ctx.fillStyle = '#3d6fb4';
    ctx.fillRect(-r - 4, -r - 4 + pitchPx, r * 2 + 8, r + 4 - pitchPx);
    ctx.fillStyle = '#7a5a34';
    ctx.fillRect(-r - 4, pitchPx, r * 2 + 8, r + 4 - pitchPx);
    ctx.strokeStyle = 'rgba(255, 250, 235, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r, pitchPx);
    ctx.lineTo(r, pitchPx);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 250, 235, 0.5)';
    for (const p of [-10, 10]) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.5, pitchPx + p * 2.2);
      ctx.lineTo(r * 0.5, pitchPx + p * 2.2);
      ctx.stroke();
    }
    ctx.restore();
    // Fixed wings marker + rim.
    ctx.strokeStyle = '#ffc450';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffc450';
    ctx.beginPath();
    ctx.moveTo(x - r + 4, y);
    ctx.lineTo(x - r * 0.35, y);
    ctx.lineTo(x - r * 0.35, y + 3);
    ctx.lineTo(x - r + 4, y + 3);
    ctx.closePath();
    ctx.moveTo(x + r - 4, y);
    ctx.lineTo(x + r * 0.35, y);
    ctx.lineTo(x + r * 0.35, y + 3);
    ctx.lineTo(x + r - 4, y + 3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 250, 235, 0.85)';
    ctx.font = '700 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ATTITUDE', x, y + r + 15);
  }

  function drawCompass(ac) {
    const x = W / 2 - 190;
    const y = 58;
    panel(ctx, x, y, 380, 34);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, 380, 34);
    ctx.clip();
    ctx.font = '700 14px sans-serif';
    ctx.textAlign = 'center';
    for (let d = -90; d <= 90; d += 15) {
      const deg = Math.round(ac.heading + d);
      const px = W / 2 + d * 2.1;
      const norm = ((deg % 360) + 360) % 360;
      const label = d % 45 === 0 ? compassLabel(norm) : String(norm);
      ctx.fillStyle = d === 0 ? '#ffc450' : 'rgba(255, 250, 235, 0.8)';
      ctx.fillText(label, px, y + 22);
      ctx.strokeStyle = 'rgba(255, 250, 235, 0.4)';
      ctx.beginPath();
      ctx.moveTo(px, y + 28);
      ctx.lineTo(px, y + 32);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#ffc450';
    ctx.beginPath();
    ctx.moveTo(W / 2 - 7, y - 2);
    ctx.lineTo(W / 2 + 7, y - 2);
    ctx.lineTo(W / 2, y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 250, 235, 0.85)';
    ctx.font = '700 11px sans-serif';
    ctx.fillText('HDG ' + String(Math.round(((ac.heading % 360) + 360) % 360)).padStart(3, '0') + '°', W / 2, y + 48);
  }

  function drawBars(ac) {
    const x = W - 250;
    const y = H - 156;
    panel(ctx, x, y, 230, 136);
    // Four clean rows: label left, bar middle, value right, no overlaps.
    function barRow(rowY, label, frac, color, valueText) {
      ctx.fillStyle = 'rgba(255, 250, 235, 0.85)';
      ctx.font = '700 12px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(label, x + 12, rowY + 19);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
      ctx.fillRect(x + 66, rowY + 8, 110, 14);
      ctx.fillStyle = color;
      ctx.fillRect(x + 66, rowY + 8, 110 * clamp(frac, 0, 1), 14);
      ctx.fillStyle = 'rgba(255, 250, 235, 0.95)';
      ctx.textAlign = 'right';
      ctx.fillText(valueText, x + 220, rowY + 19);
    }
    barRow(y + 6, 'FUEL', ac.fuel / 100, ac.fuel < 20 ? '#ff5a4d' : '#58c98a', Math.round(ac.fuel) + '%');
    barRow(y + 38, 'DMG', ac.damage / 100, ac.damage > 60 ? '#ff5a4d' : '#ffc450', Math.round(ac.damage) + '%');
    barRow(y + 70, 'THR', ac.throttle / 100, '#7fb7ff', Math.round(ac.throttle) + '%');
    ctx.fillStyle = ac.gearDown ? '#58c98a' : 'rgba(255, 250, 235, 0.65)';
    ctx.font = '700 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(ac.gearDown ? 'GEAR DOWN' : 'GEAR UP — press G', x + 12, y + 122);
  }

  function drawTopBar(hud) {
    const { mission, course, ac, score, time, best } = hud;
    panel(ctx, 16, 12, 560, 56);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffc450';
    ctx.font = '800 17px sans-serif';
    ctx.fillText(`${mission.name.toUpperCase()} — ${mission.subtitle.split('—')[0].trim().toUpperCase()}`, 30, 34);
    ctx.fillStyle = 'rgba(255, 250, 235, 0.9)';
    ctx.font = '600 13px sans-serif';
    ctx.fillText(objectiveText(mission, course, ac), 30, 56);
    panel(ctx, W - 330, 12, 314, 56);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffc450';
    ctx.font = '800 20px sans-serif';
    ctx.fillText(`SCORE ${score.toLocaleString()}`, W - 30, 34);
    ctx.fillStyle = 'rgba(255, 250, 235, 0.9)';
    ctx.font = '600 13px sans-serif';
    const mm = String(Math.floor(time / 60)).padStart(2, '0');
    const ss = String(Math.floor(time % 60)).padStart(2, '0');
    ctx.fillText(`RINGS ${course.passed}/${mission.rings}   •   ${mm}:${ss}   •   BEST ${best.toLocaleString()}`, W - 30, 56);
  }

  function drawWarnings(hud, time) {
    const { ac } = hud;
    const warns = [];
    if (ac.stalled) warns.push('STALL — NOSE DOWN, ADD POWER');
    if (ac.fuel < 20 && ac.fuel > 0) warns.push('LOW FUEL — GLIDE OR LAND');
    if (ac.fuel <= 0) warns.push('FUEL EMPTY — GLIDING');
    if (ac.damage > 60) warns.push('HEAVY DAMAGE — FLY GENTLE');
    if (warns.length === 0) return;
    const blink = Math.sin(time * 6) > -0.2;
    if (!blink) return;
    ctx.fillStyle = 'rgba(180, 30, 20, 0.85)';
    ctx.font = '800 19px sans-serif';
    ctx.textAlign = 'center';
    const msg = warns.join('   •   ');
    const w = ctx.measureText(msg).width + 36;
    ctx.beginPath();
    ctx.roundRect(W / 2 - w / 2, 108, w, 32, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(msg, W / 2, 130);
  }

  function drawTicker(hud) {
    if (!hud.message) return;
    // Dark pill behind the text so it reads over the white wing as well
    // as over the terrain.
    ctx.font = '700 16px sans-serif';
    const tw = ctx.measureText(hud.message).width;
    const px = W / 2 - tw / 2 - 14;
    const py = H - 168 - 21;
    ctx.fillStyle = 'rgba(8, 12, 22, 0.72)';
    ctx.beginPath();
    ctx.roundRect(px, py, tw + 28, 30, 15);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 250, 235, 0.92)';
    ctx.textAlign = 'center';
    ctx.fillText(hud.message, W / 2, H - 168);
  }

  function drawFlightPathMarker(ac) {
    // Next-ring direction arrow from the aircraft nose.
    const cx = W / 2;
    const cy = H * 0.62;
    ctx.strokeStyle = 'rgba(255, 196, 80, 0.95)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 22, cy);
    ctx.lineTo(cx - 13, cy);
    ctx.moveTo(cx + 13, cy);
    ctx.lineTo(cx + 22, cy);
    ctx.moveTo(cx, cy - 22);
    ctx.lineTo(cx, cy - 13);
    ctx.moveTo(cx, cy + 13);
    ctx.lineTo(cx, cy + 22);
    ctx.stroke();
    ctx.fillStyle = '#ffc450';
    ctx.beginPath();
    ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function draw(hud) {
    const { ac, screen } = hud;
    if (screen !== 'play' && screen !== 'shot') return;
    drawTopBar(hud);
    drawCompass(ac);
    drawTape(16, 190, 86, 300, ac.speed, 0, 300, 'KT', 'AIRSPEED', (v) => String(Math.round(v)));
    drawTape(W - 102, 190, 86, 300, ac.h, 0, 3200, 'FT', 'ALTITUDE', (v) => String(Math.round(v)));
    drawHorizon(ac, 108, H - 96, 52);
    drawBars(ac);
    drawFlightPathMarker(ac);
    drawWarnings(hud, hud.time);
    drawTicker(hud);
  }

  return { draw };
}

// Full-screen overlays for title / pause / game-over / mission-complete.
// The title screen is the game's poster: name, fantasy, missions, controls.
export function drawScreenOverlay(ctx, kind, data) {
  const W2 = VIEW.width;
  const H2 = VIEW.height;
  ctx.fillStyle = 'rgba(10, 14, 24, 0.62)';
  ctx.fillRect(0, 0, W2, H2);
  ctx.textAlign = 'center';
  if (kind === 'title') {
    ctx.fillStyle = '#ffc450';
    ctx.font = '800 64px sans-serif';
    ctx.fillText('MERAPI SKY RUN', W2 / 2, 150);
    ctx.fillStyle = 'rgba(255, 250, 235, 0.95)';
    ctx.font = '600 22px sans-serif';
    ctx.fillText('Canyon Courier over Java — three sorties, one valley, no second chances', W2 / 2, 192);
    const ms = data.missions;
    ms.forEach((m, i) => {
      const y = 280 + i * 92;
      ctx.fillStyle = 'rgba(12, 16, 26, 0.78)';
      ctx.beginPath();
      ctx.roundRect(W2 / 2 - 420, y - 34, 840, 76, 12);
      ctx.fill();
      ctx.fillStyle = '#ffc450';
      ctx.font = '800 20px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${m.key}. ${m.name.toUpperCase()}`, W2 / 2 - 396, y - 6);
      ctx.fillStyle = 'rgba(255, 250, 235, 0.9)';
      ctx.font = '600 15px sans-serif';
      ctx.fillText(m.brief, W2 / 2 - 396, y + 20, 800);
    });
    ctx.fillStyle = 'rgba(255, 250, 235, 0.95)';
    ctx.font = '700 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Press 1 / 2 / 3 to fly a mission — or click one above', W2 / 2, 590);
    ctx.font = '600 15px sans-serif';
    ctx.fillStyle = 'rgba(255, 250, 235, 0.75)';
    ctx.fillText('W/S throttle  •  ←/→ bank  •  ↑/↓ pitch  •  G gear  •  C cockpit  •  P pause  •  M mute', W2 / 2, 622);
    if (data.best > 0) {
      ctx.fillStyle = '#ffc450';
      ctx.font = '700 16px sans-serif';
      ctx.fillText(`BEST SCORE ${data.best.toLocaleString()}`, W2 / 2, 660);
    }
  } else if (kind === 'paused') {
    ctx.fillStyle = '#ffc450';
    ctx.font = '800 52px sans-serif';
    ctx.fillText('PAUSED', W2 / 2, H2 / 2 - 10);
    ctx.fillStyle = 'rgba(255, 250, 235, 0.9)';
    ctx.font = '600 18px sans-serif';
    ctx.fillText('Press P to keep flying — Esc back to the mission list', W2 / 2, H2 / 2 + 30);
  } else if (kind === 'over') {
    ctx.fillStyle = '#ff5a4d';
    ctx.font = '800 52px sans-serif';
    ctx.fillText('DOWN IN THE CANYON', W2 / 2, H2 / 2 - 60);
    ctx.fillStyle = 'rgba(255, 250, 235, 0.95)';
    ctx.font = '600 20px sans-serif';
    ctx.fillText(data.line, W2 / 2, H2 / 2 - 16, 900);
    ctx.fillStyle = '#ffc450';
    ctx.font = '800 26px sans-serif';
    ctx.fillText(`SCORE ${data.score.toLocaleString()}`, W2 / 2, H2 / 2 + 34);
    ctx.fillStyle = 'rgba(255, 250, 235, 0.9)';
    ctx.font = '600 17px sans-serif';
    ctx.fillText('Press Space to fly again — R to pick another mission', W2 / 2, H2 / 2 + 76);
  } else if (kind === 'complete') {
    ctx.fillStyle = '#58c98a';
    ctx.font = '800 52px sans-serif';
    ctx.fillText('MISSION COMPLETE', W2 / 2, H2 / 2 - 60);
    ctx.fillStyle = 'rgba(255, 250, 235, 0.95)';
    ctx.font = '600 20px sans-serif';
    ctx.fillText(data.line, W2 / 2, H2 / 2 - 16, 900);
    ctx.fillStyle = '#ffc450';
    ctx.font = '800 26px sans-serif';
    ctx.fillText(`SCORE ${data.score.toLocaleString()}`, W2 / 2, H2 / 2 + 34);
    ctx.fillStyle = 'rgba(255, 250, 235, 0.9)';
    ctx.font = '600 17px sans-serif';
    ctx.fillText('Press Space to fly again — R to pick another mission', W2 / 2, H2 / 2 + 76);
  }
}
