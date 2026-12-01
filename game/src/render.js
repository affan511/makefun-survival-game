// Emberwild — the renderer: a top-down painted world, day and night, and the HUD.
// Everything is drawn on one canvas with the 2D context: no images, no fonts, no
// network. The HUD is canvas-drawn too, so a screenshot always shows the whole game.
import {
  CAMPFIRE_LIGHT, COST_CAMPFIRE, COST_WALL, GATHER_HIT_TIME, GATHER_RANGE, MAX_HEALTH, MAX_HUNGER,
  TILE, VIEW_H, VIEW_W, WORLD_PX, WORLD_TILES,
} from './config.js';
import { phaseOf, darknessOf } from './world.js';
import { tileHash } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const GRASS_A = '#5d9b45';
const GRASS_B = '#589441';
const GRASS_C = '#5fa348';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function heart(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x - s * 0.55, y - s * 0.25, x - s * 0.25, y - s * 0.7, x, y - s * 0.2);
  ctx.bezierCurveTo(x + s * 0.25, y - s * 0.7, x + s * 0.55, y - s * 0.25, x, y + s * 0.35);
  ctx.fill();
}

function flame(ctx, x, y, s, flick) {
  const h = s * (1 + flick * 0.12);
  ctx.fillStyle = '#ff9a1f';
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.bezierCurveTo(x + s * 0.55, y - h * 0.35, x + s * 0.4, y + s * 0.35, x, y + s * 0.4);
  ctx.bezierCurveTo(x - s * 0.4, y + s * 0.35, x - s * 0.55, y - h * 0.35, x, y - h);
  ctx.fill();
  ctx.fillStyle = '#ffe066';
  ctx.beginPath();
  ctx.moveTo(x, y - h * 0.55);
  ctx.bezierCurveTo(x + s * 0.3, y - h * 0.1, x + s * 0.22, y + s * 0.28, x, y + s * 0.3);
  ctx.bezierCurveTo(x - s * 0.22, y + s * 0.28, x - s * 0.3, y - h * 0.1, x, y - h * 0.55);
  ctx.fill();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;

  function cameraFor(world, screen, now) {
    const p = world.state.player;
    if (screen === SCREEN_TITLE) {
      const cx = WORLD_PX / 2 + Math.sin(now / 9000) * 260;
      const cy = WORLD_PX / 2 + Math.cos(now / 11000) * 180;
      return { x: cx - VIEW_W / 2, y: cy - VIEW_H / 2 };
    }
    const x = Math.max(0, Math.min(WORLD_PX - VIEW_W, p.x - VIEW_W / 2));
    const y = Math.max(0, Math.min(WORLD_PX - VIEW_H, p.y - VIEW_H / 2));
    return { x, y };
  }

  function drawTerrain(world, cam, time) {
    const tx0 = Math.max(0, Math.floor(cam.x / TILE));
    const ty0 = Math.max(0, Math.floor(cam.y / TILE));
    const tx1 = Math.min(WORLD_TILES - 1, Math.ceil((cam.x + VIEW_W) / TILE));
    const ty1 = Math.min(WORLD_TILES - 1, Math.ceil((cam.y + VIEW_H) / TILE));
    for (let ty = ty0; ty <= ty1; ty += 1) {
      for (let tx = tx0; tx <= tx1; tx += 1) {
        const x = tx * TILE - cam.x;
        const y = ty * TILE - cam.y;
        const h = tileHash(tx, ty);
        const t = world.terrain[ty * WORLD_TILES + tx];
        if (t === 1) {
          ctx.fillStyle = '#2f6fb2';
          ctx.fillRect(x, y, TILE, TILE);
          ctx.fillStyle = 'rgba(255,255,255,0.18)';
          const wob = Math.sin(time * 1.4 + tx * 1.7 + ty) * 3;
          ctx.fillRect(x + 8 + wob, y + 14, 26, 2);
          ctx.fillRect(x + 14 - wob, y + 30, 20, 2);
          continue;
        }
        ctx.fillStyle = h < 0.33 ? GRASS_A : h < 0.66 ? GRASS_B : GRASS_C;
        ctx.fillRect(x, y, TILE, TILE);
        // Grass tufts and wildflowers.
        if (h > 0.86) {
          ctx.strokeStyle = 'rgba(0,0,0,0.18)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(x + 12, y + 34); ctx.lineTo(x + 12, y + 26);
          ctx.moveTo(x + 20, y + 36); ctx.lineTo(x + 20, y + 28);
          ctx.moveTo(x + 30, y + 34); ctx.lineTo(x + 30, y + 27);
          ctx.stroke();
        }
        if (h > 0.93) {
          ctx.fillStyle = h > 0.97 ? '#e86a92' : '#f2e14c';
          ctx.beginPath(); ctx.arc(x + 24, y + 18, 3, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(x + 32, y + 26, 2.4, 0, Math.PI * 2); ctx.fill();
        }
        if (h > 0.7 && h < 0.76) {
          ctx.fillStyle = 'rgba(120,84,40,0.25)';
          ctx.beginPath(); ctx.ellipse(x + 24, y + 26, 12, 7, 0, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
  }

  function drawTree(ctx, t, cam, time) {
    const x = t.x - cam.x;
    const y = t.y - cam.y;
    const sway = Math.sin(time * 0.9 + t.tx * 1.3 + t.ty) * 1.5;
    ctx.fillStyle = '#6b4a26';
    ctx.fillRect(x - 4, y - 2, 8, 16);
    ctx.fillStyle = '#1d5c2e';
    ctx.beginPath(); ctx.arc(x + sway * 0.4, y - 12, 20, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a7a3c';
    ctx.beginPath(); ctx.arc(x - 8 + sway * 0.6, y - 22, 15, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 9 + sway * 0.6, y - 20, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3f9a4e';
    ctx.beginPath(); ctx.arc(x - 3 + sway, y - 28, 9, 0, Math.PI * 2); ctx.fill();
    if (t.hp < 3) {
      // Chop marks: the tree shows its wounds.
      ctx.strokeStyle = '#f4f4f4';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x - 6, y + 4); ctx.lineTo(x + 2, y + 10); ctx.stroke();
      if (t.hp < 2) { ctx.beginPath(); ctx.moveTo(x + 4, y + 2); ctx.lineTo(x - 4, y + 12); ctx.stroke(); }
    }
  }

  function drawRock(ctx, r, cam) {
    const x = r.x - cam.x;
    const y = r.y - cam.y;
    ctx.fillStyle = '#8d8d94';
    ctx.beginPath();
    ctx.moveTo(x - 16, y + 10); ctx.lineTo(x - 12, y - 10); ctx.lineTo(x + 4, y - 16);
    ctx.lineTo(x + 16, y - 4); ctx.lineTo(x + 12, y + 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b9b9c0';
    ctx.beginPath();
    ctx.moveTo(x - 10, y - 8); ctx.lineTo(x + 4, y - 14); ctx.lineTo(x + 12, y - 4); ctx.lineTo(x - 2, y - 2); ctx.closePath(); ctx.fill();
    if (r.hp < 3) {
      ctx.strokeStyle = '#5c5c62';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x - 4, y - 12); ctx.lineTo(x + 2, y + 2); ctx.stroke();
    }
  }

  function drawBush(ctx, b, cam) {
    const x = b.x - cam.x;
    const y = b.y - cam.y;
    ctx.fillStyle = '#2f6b2a';
    ctx.beginPath(); ctx.arc(x - 8, y + 4, 12, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 8, y + 4, 12, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y - 6, 13, 0, Math.PI * 2); ctx.fill();
    if (b.picks > 0) {
      ctx.fillStyle = '#e23b3b';
      const spots = [[-8, 0], [6, -4], [0, 8], [10, 6], [-2, -10]];
      for (let i = 0; i < b.picks * 2 + 1 && i < spots.length; i += 1) {
        ctx.beginPath(); ctx.arc(x + spots[i][0], y + spots[i][1], 3.2, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  function drawCampfire(ctx, s, cam, time) {
    const x = s.x - cam.x;
    const y = s.y - cam.y;
    ctx.fillStyle = '#8d8d94';
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * 16, y + Math.sin(a) * 12, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#6b4a26';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x - 10, y + 4); ctx.lineTo(x + 10, y - 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 10, y + 4); ctx.lineTo(x - 10, y - 2); ctx.stroke();
    flame(ctx, x, y - 4, 13, Math.sin(time * 13 + s.tx));
  }

  function drawWall(ctx, s, cam) {
    const x = s.x - cam.x;
    const y = s.y - cam.y;
    ctx.fillStyle = '#8a6a3b';
    rr(ctx, x - 20, y - 18, 40, 30, 4); ctx.fill();
    ctx.strokeStyle = '#5f4520';
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath(); ctx.moveTo(x + i * 13, y - 18); ctx.lineTo(x + i * 13, y + 12); ctx.stroke();
    }
    ctx.fillStyle = '#a87f45';
    ctx.fillRect(x - 22, y - 20, 44, 5);
  }

  function drawWolf(ctx, w, cam, time, night) {
    const x = w.x - cam.x;
    const y = w.y - cam.y;
    const bob = Math.sin(time * 9 + w.x * 0.05) * 1.5;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(x, y + 12, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6e6e78';
    ctx.beginPath(); ctx.ellipse(x, y + bob, 22, 11, 0, 0, Math.PI * 2); ctx.fill();
    const facing = w.x < (worldRef.state.player.x) ? 1 : -1;
    ctx.beginPath(); ctx.arc(x + facing * 20, y - 4 + bob, 10, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + facing * 14, y - 12 + bob); ctx.lineTo(x + facing * 12, y - 22 + bob); ctx.lineTo(x + facing * 20, y - 13 + bob);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + facing * 22, y - 12 + bob); ctx.lineTo(x + facing * 22, y - 22 + bob); ctx.lineTo(x + facing * 28, y - 12 + bob);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#6e6e78';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x - facing * 20, y + bob); ctx.lineTo(x - facing * 30, y - 6 + bob); ctx.stroke();
    ctx.fillStyle = night ? '#ff5252' : '#2b2b33';
    ctx.beginPath(); ctx.arc(x + facing * 24, y - 6 + bob, 2, 0, Math.PI * 2); ctx.fill();
  }

  function drawPlayer(ctx, p, cam, time) {
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    const hurt = p.hurtT > 0;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(x, y + 14, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
    // Cloak.
    ctx.fillStyle = hurt ? '#a33' : '#2e7d6b';
    ctx.beginPath();
    ctx.moveTo(x, y - 20);
    ctx.quadraticCurveTo(x + 13, y - 12, x + 12, y + 12);
    ctx.quadraticCurveTo(x, y + 16, x - 12, y + 12);
    ctx.quadraticCurveTo(x - 13, y - 12, x, y - 20);
    ctx.fill();
    // Hood and face.
    ctx.fillStyle = hurt ? '#a33' : '#256b5c';
    ctx.beginPath(); ctx.arc(x, y - 14, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f0c297';
    ctx.beginPath(); ctx.arc(x + p.dir * 2, y - 12, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2b2b33';
    ctx.beginPath(); ctx.arc(x + p.dir * 4 - 2, y - 13, 1.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + p.dir * 4 + 2, y - 13, 1.2, 0, Math.PI * 2); ctx.fill();
    // Satchel.
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(x - (p.dir === 1 ? 14 : 8), y + 2, 7, 9);
    // Axe: held at the side, or sweeping while the player works.
    if (p.swingT > 0) {
      const k = 1 - p.swingT / 0.32;
      const ang = -1.9 + k * 2.6;
      ctx.save();
      ctx.translate(x, y - 2);
      ctx.rotate(ang * p.dir);
      ctx.strokeStyle = '#8a6a3b';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -20); ctx.stroke();
      ctx.fillStyle = '#c8ccd4';
      ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(11, -16); ctx.lineTo(0, -12); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else {
      ctx.strokeStyle = '#8a6a3b';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x + 12, y + 2); ctx.lineTo(x + 16, y - 12); ctx.stroke();
      ctx.fillStyle = '#c8ccd4';
      ctx.beginPath(); ctx.moveTo(x + 16, y - 14); ctx.lineTo(x + 24, y - 9); ctx.lineTo(x + 16, y - 6); ctx.closePath(); ctx.fill();
    }
  }

  let worldRef = null;

  function drawNight(world, cam, time) {
    const dark = darknessOf(time);
    const phase = phaseOf(time);
    if (dark <= 0.01 && phase !== 'dusk' && phase !== 'dawn') return;
    // Stars before the dark wash, so they shine through it.
    if (phase === 'night') {
      ctx.fillStyle = '#ffffff';
      for (const s of world.stars) {
        const a = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.7 + s.tw));
        ctx.globalAlpha = a;
        ctx.beginPath(); ctx.arc(s.x * VIEW_W, s.y * VIEW_H, s.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      // The moon, high in the sky, clear of the HUD.
      ctx.fillStyle = '#f4f1de';
      ctx.beginPath(); ctx.arc(VIEW_W - 330, 150, 26, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.beginPath(); ctx.arc(VIEW_W - 338, 143, 6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(VIEW_W - 320, 157, 4, 0, Math.PI * 2); ctx.fill();
    }
    if (phase === 'dusk') {
      ctx.fillStyle = 'rgba(255,110,40,0.16)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    } else if (phase === 'dawn') {
      ctx.fillStyle = 'rgba(255,180,90,0.13)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    if (dark > 0.01) {
      ctx.fillStyle = `rgba(7,11,38,${dark.toFixed(3)})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    // Campfire light eats the dark back out, warm and round.
    if (dark > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const s of world.structures) {
        if (s.kind !== 'campfire') continue;
        const x = s.x - cam.x;
        const y = s.y - cam.y;
        const flick = 1 + Math.sin(time * 11 + s.tx * 3) * 0.08;
        const g = ctx.createRadialGradient(x, y, 10, x, y, CAMPFIRE_LIGHT * flick);
        g.addColorStop(0, 'rgba(255,170,60,0.5)');
        g.addColorStop(0.55, 'rgba(255,120,30,0.22)');
        g.addColorStop(1, 'rgba(255,110,20,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, CAMPFIRE_LIGHT * flick, 0, Math.PI * 2); ctx.fill();
      }
      // A little light follows the player, so the hero is never lost in the dark.
      const p = world.state.player;
      const g2 = ctx.createRadialGradient(p.x - cam.x, p.y - cam.y, 5, p.x - cam.x, p.y - cam.y, 110);
      g2.addColorStop(0, 'rgba(255,220,150,0.20)');
      g2.addColorStop(1, 'rgba(255,220,150,0)');
      ctx.fillStyle = g2;
      ctx.beginPath(); ctx.arc(p.x - cam.x, p.y - cam.y, 110, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  function bar(ctx, x, y, w, h, frac, fill, back) {
    ctx.fillStyle = back;
    rr(ctx, x, y, w, h, h / 2); ctx.fill();
    if (frac > 0.001) {
      ctx.fillStyle = fill;
      rr(ctx, x, y, Math.max(h, w * frac), h, h / 2); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 1.5;
    rr(ctx, x, y, w, h, h / 2); ctx.stroke();
  }

  function drawHUD(world) {
    const st = world.state;
    const p = st.player;
    const phase = phaseOf(st.time);
    ctx.save();
    // Top-left vitals panel.
    ctx.fillStyle = 'rgba(10,14,10,0.55)';
    rr(ctx, 14, 12, 268, 92, 10); ctx.fill();
    heart(ctx, 34, 34, 20, '#e23b3b');
    bar(ctx, 52, 24, 210, 16, p.hp / MAX_HEALTH, '#e5484d', 'rgba(255,255,255,0.16)');
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.ceil(p.hp)}`, 268 - 2, 32);
    // Hunger: drumstick.
    ctx.fillStyle = '#f5a623';
    ctx.beginPath(); ctx.arc(34, 62, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f5f5f5'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(40, 68); ctx.lineTo(46, 74); ctx.stroke();
    bar(ctx, 52, 54, 210, 16, p.hunger / MAX_HUNGER, p.hunger < 25 ? '#ff7a1a' : '#f5a623', 'rgba(255,255,255,0.16)');
    ctx.fillStyle = p.hunger < 25 ? '#ffb199' : '#fff';
    ctx.fillText(`${Math.floor(p.hunger)}`, 266, 62);
    ctx.fillStyle = '#cfe8c0';
    ctx.font = '13px system-ui, sans-serif';
    const warming = world.structures.some((s) => s.kind === 'campfire' && Math.hypot(s.x - p.x, s.y - p.y) < 130);
    ctx.fillText(`Day ${st.day} · ${phase}${warming ? ' · warming by the fire' : ''}`, 52, 90);

    // Top-centre day dial.
    const cx = VIEW_W / 2;
    const cy = 40;
    ctx.fillStyle = 'rgba(10,14,10,0.55)';
    ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2); ctx.stroke();
    const t = (st.time % 120) / 120;
    const ang = -Math.PI / 2 + t * Math.PI * 2;
    const isNight = phase === 'night';
    const mx = cx + Math.cos(ang) * 21;
    const my = cy + Math.sin(ang) * 21;
    ctx.fillStyle = isNight ? '#f4f1de' : '#ffd94d';
    ctx.beginPath(); ctx.arc(mx, my, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Score ${st.score}`, cx, cy + 48);

    // Top-right inventory + building.
    const inv = p.inv;
    ctx.fillStyle = 'rgba(10,14,10,0.55)';
    rr(ctx, VIEW_W - 268, 12, 254, 92, 10); ctx.fill();
    const slots = [
      { label: 'Wood', n: inv.wood, draw: (x, y) => { ctx.fillStyle = '#8a6a3b'; rr(ctx, x - 11, y - 6, 22, 12, 5); ctx.fill(); ctx.fillStyle = '#c9a35f'; ctx.beginPath(); ctx.arc(x + 11, y, 6, 0, Math.PI * 2); ctx.fill(); } },
      { label: 'Stone', n: inv.stone, draw: (x, y) => { ctx.fillStyle = '#9a9aa2'; ctx.beginPath(); ctx.moveTo(x - 10, y + 7); ctx.lineTo(x - 6, y - 8); ctx.lineTo(x + 8, y - 6); ctx.lineTo(x + 10, y + 7); ctx.closePath(); ctx.fill(); } },
      { label: 'Berry', n: inv.berry, draw: (x, y) => { ctx.fillStyle = '#e23b3b'; ctx.beginPath(); ctx.arc(x - 4, y, 6, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(x + 5, y + 2, 6, 0, Math.PI * 2); ctx.fill(); } },
    ];
    slots.forEach((s, i) => {
      const x = VIEW_W - 238 + i * 78;
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      rr(ctx, x - 28, 20, 62, 52, 8); ctx.fill();
      s.draw(x + 3, 40);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(s.n), x + 3, 64);
      ctx.fillStyle = '#cfe8c0';
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(s.label, x + 3, 80);
    });
    ctx.textAlign = 'left';
    ctx.font = '12px system-ui, sans-serif';
    const canFire = inv.wood >= COST_CAMPFIRE.wood && inv.stone >= COST_CAMPFIRE.stone;
    const canWall = inv.wood >= COST_WALL.wood;
    ctx.fillStyle = canFire ? '#ffe066' : 'rgba(255,255,255,0.45)';
    ctx.fillText(`[1] Campfire ${COST_CAMPFIRE.wood}W ${COST_CAMPFIRE.stone}S`, VIEW_W - 256, 96);
    ctx.fillStyle = canWall ? '#ffe066' : 'rgba(255,255,255,0.45)';
    ctx.fillText(`[2] Wall ${COST_WALL.wood}W`, VIEW_W - 130, 96);

    // Low vitals: the screen edges throb red.
    if (p.hp < 30 || p.hunger < 25) {
      const a = 0.10 + 0.08 * Math.sin(st.time * 6);
      const g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.35, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.75);
      g.addColorStop(0, 'rgba(200,0,0,0)');
      g.addColorStop(1, `rgba(200,0,0,${a.toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      if (p.hunger < 25) {
        ctx.fillStyle = '#ffb199';
        ctx.font = 'bold 15px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Hungry! Press E to eat a berry.', VIEW_W / 2, VIEW_H - 64);
      }
    }

    // Toasts.
    ctx.textAlign = 'center';
    ctx.font = 'bold 15px system-ui, sans-serif';
    st.messages.forEach((m, i) => {
      ctx.globalAlpha = Math.min(1, m.ttl);
      ctx.fillStyle = 'rgba(10,14,10,0.6)';
      const w = ctx.measureText(m.text).width + 24;
      rr(ctx, VIEW_W / 2 - w / 2, VIEW_H - 118 - i * 28, w, 22, 11); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillText(m.text, VIEW_W / 2, VIEW_H - 107 - i * 28);
    });
    ctx.globalAlpha = 1;

    // Controls hint.
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('WASD / arrows move · Space gather & fight · E eat berry · 1 campfire · 2 wall · P pause · M mute', 16, VIEW_H - 16);
    ctx.restore();
  }

  function drawTitle(world, best) {
    ctx.fillStyle = 'rgba(8,12,8,0.45)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 84px Georgia, serif';
    ctx.fillText('EMBERWILD', VIEW_W / 2, 250);
    ctx.fillStyle = '#fff';
    ctx.font = '28px Georgia, serif';
    ctx.fillText('Survive the Long Night', VIEW_W / 2, 296);
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillStyle = '#dcead2';
    const lines = [
      'Gather wood, stone and berries by day. Build a campfire and walls before dark.',
      'Wolves hunt at night — and they fear the firelight. Eat to stay alive.',
      '',
      'WASD / arrows — move      Space — gather & fight      E — eat a berry',
      '1 — build campfire (5 wood, 3 stone)      2 — build wall (4 wood)      P — pause',
    ];
    lines.forEach((l, i) => ctx.fillText(l, VIEW_W / 2, 360 + i * 28));
    ctx.fillStyle = '#ffe066';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Press SPACE or click to start', VIEW_W / 2, 540);
    if (best > 0) {
      ctx.fillStyle = '#fff';
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillText(`Best score: ${best}`, VIEW_W / 2, 576);
    }
  }

  function drawOver(world, best) {
    const st = world.state;
    ctx.fillStyle = 'rgba(10,6,6,0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb199';
    ctx.font = 'bold 54px Georgia, serif';
    ctx.fillText(st.overReason === 'starved' ? 'Hunger claimed you.' : 'The night claimed you.', VIEW_W / 2, 280);
    ctx.fillStyle = '#fff';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(`You survived ${st.day - 1} ${st.day - 1 === 1 ? 'day' : 'days'} — score ${st.score}  ·  gathered ${st.gathered}  ·  built ${st.built}  ·  wolves driven off ${st.slain}`, VIEW_W / 2, 340);
    if (st.score > best) {
      ctx.fillStyle = '#ffe066';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText('A new best!', VIEW_W / 2, 384);
    }
    ctx.fillStyle = '#ffe066';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Press SPACE or click to try again', VIEW_W / 2, 440);
  }

  function draw(world, screen, best) {
    worldRef = world;
    const time = world.state.time;
    const now = performance.now();
    const cam = cameraFor(world, screen, now);
    drawTerrain(world, cam, time);

    // Entities in depth order.
    const night = phaseOf(time) === 'night';
    const items = [];
    for (const t of world.trees) items.push({ y: t.y, f: () => drawTree(ctx, t, cam, time) });
    for (const r of world.rocks) items.push({ y: r.y, f: () => drawRock(ctx, r, cam) });
    for (const b of world.bushes) items.push({ y: b.y, f: () => drawBush(ctx, b, cam) });
    for (const s of world.structures) items.push({ y: s.y, f: () => (s.kind === 'campfire' ? drawCampfire(ctx, s, cam, time) : drawWall(ctx, s, cam)) });
    for (const w of world.wolves) items.push({ y: w.y, f: () => drawWolf(ctx, w, cam, time, night) });
    items.push({ y: world.state.player.y, f: () => drawPlayer(ctx, world.state.player, cam, time) });
    items.sort((a, b) => a.y - b.y);
    for (const it of items) it.f();

    // Gather progress ring over the resource being worked.
    const p = world.state.player;
    if (p.swingKind === 'gather' && p.gatherT > 0) {
      let target = null;
      let bestD = GATHER_RANGE;
      for (const list of [world.trees, world.rocks, world.bushes]) {
        for (const e of list) {
          const d = Math.hypot(e.x - p.x, e.y - p.y);
          if (d < bestD) { bestD = d; target = e; }
        }
      }
      if (target) {
        const x = target.x - cam.x;
        const y = target.y - cam.y - 26;
        const k = Math.min(1, p.gatherT / GATHER_HIT_TIME);
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, 10, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); ctx.stroke();
      }
    }

    drawNight(world, cam, time);

    if (screen === SCREEN_TITLE) drawTitle(world, best);
    else {
      drawHUD(world);
      if (screen === SCREEN_PAUSED) {
        ctx.fillStyle = 'rgba(8,12,8,0.55)';
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 48px Georgia, serif';
        ctx.fillText('Paused', VIEW_W / 2, 340);
        ctx.font = '20px system-ui, sans-serif';
        ctx.fillText('Press P to keep playing', VIEW_W / 2, 384);
      } else if (screen === SCREEN_OVER) {
        drawOver(world, best);
      }
    }
  }

  return { draw };
}
