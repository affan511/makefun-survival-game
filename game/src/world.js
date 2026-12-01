// Emberwild — the world: terrain, resources, building, wolves, hunger and time.
// A fixed-step simulation (STEP seconds per step) driven by a command each step:
// { mx, my, interact, eat, build } — keyboard/mouse and the screenshot autopilot agree on it.
import {
  ATTACK_RANGE, AXE_SWING_TIME, BERRY_HEALTH, BERRY_HUNGER, BUSH_PICKS, BUSH_REGROW,
  CAMPFIRE_HEAL, CAMPFIRE_HEAL_RANGE, CAMPFIRE_LIGHT, COST_CAMPFIRE, COST_WALL,
  DAWN_LENGTH, DAY_FRACTION, DAY_LENGTH, DUSK_LENGTH, GATHER_HIT_TIME, GATHER_RANGE,
  HUNGER_DRAIN, HUNGER_NIGHT_MULT, MAX_HEALTH, MAX_HUNGER, PLAYER_RADIUS, PLAYER_SPEED,
  ROCK_STONE, STARVE_DAMAGE, STEP, TILE, TREE_WOOD, WOLF_BITE_COOLDOWN, WOLF_BITE_RANGE,
  WOLF_DAMAGE, WOLF_HP, WOLF_SCORE, WOLF_SPEED, WORLD_PX, WORLD_TILES,
} from './config.js';
import { createRandom, int, range, tileHash } from './random.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_GATHER = 4;
export const EVENT_BUILD = 8;
export const EVENT_EAT = 16;
export const EVENT_WOLF = 32;

const GRASS = 0;
const WATER = 1;

/** Day phase from the clock: day, dusk, night, dawn. */
export function phaseOf(time) {
  const t = (time % DAY_LENGTH) / DAY_LENGTH;
  if (t < DAY_FRACTION) return 'day';
  if (t < DAY_FRACTION + DUSK_LENGTH) return 'dusk';
  if (t < 1 - DAWN_LENGTH) return 'night';
  return 'dawn';
}

/** How dark the world is, 0 (full day) to 1 (deep night), for the renderer. */
export function darknessOf(time) {
  const t = (time % DAY_LENGTH) / DAY_LENGTH;
  if (t < DAY_FRACTION) return 0;
  if (t < DAY_FRACTION + DUSK_LENGTH) return (t - DAY_FRACTION) / DUSK_LENGTH * 0.55;
  if (t < 1 - DAWN_LENGTH) return 0.58 + 0.06 * Math.sin(((t - DAY_FRACTION - DUSK_LENGTH) / (1 - DAWN_LENGTH - DAY_FRACTION - DUSK_LENGTH)) * Math.PI);
  return 0.55 * (1 - (t - (1 - DAWN_LENGTH)) / DAWN_LENGTH);
}

function tileAt(world, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= WORLD_TILES || ty >= WORLD_TILES) return WATER;
  return world.terrain[ty * WORLD_TILES + tx];
}

function entityAt(world, list, tx, ty) {
  for (const e of list) if (e.tx === tx && e.ty === ty) return e;
  return null;
}

function solidPoint(world, x, y) {
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  if (tileAt(world, tx, ty) === WATER) return true;
  for (const t of world.trees) if (Math.hypot(x - t.x, y - t.y) < 20) return true;
  for (const r of world.rocks) if (Math.hypot(x - r.x, y - r.y) < 20) return true;
  for (const s of world.structures) {
    if (s.kind === 'wall' && Math.hypot(x - s.x, y - s.y) < 22) return true;
    if (s.kind === 'campfire' && Math.hypot(x - s.x, y - s.y) < 15) return true;
  }
  return false;
}

function collides(world, x, y) {
  const r = PLAYER_RADIUS;
  return solidPoint(world, x - r, y) || solidPoint(world, x + r, y)
    || solidPoint(world, x, y - r) || solidPoint(world, x, y + r)
    || solidPoint(world, x - r * 0.7, y - r * 0.7) || solidPoint(world, x + r * 0.7, y - r * 0.7)
    || solidPoint(world, x - r * 0.7, y + r * 0.7) || solidPoint(world, x + r * 0.7, y + r * 0.7);
}

function generate(seed) {
  const rng = createRandom(seed);
  const terrain = new Uint8Array(WORLD_TILES * WORLD_TILES);
  const cx = WORLD_TILES / 2;
  const cy = WORLD_TILES / 2;

  // One or two ponds: water tiles in a noisy disc, kept away from the spawn clearing.
  const ponds = int(rng, 1, 2);
  for (let p = 0; p < ponds; p += 1) {
    const px = range(rng, 10, WORLD_TILES - 10);
    const py = range(rng, 10, WORLD_TILES - 10);
    const pr = range(rng, 4, 7);
    if (Math.hypot(px - cx, py - cy) < pr + 7) continue;
    for (let ty = 0; ty < WORLD_TILES; ty += 1) {
      for (let tx = 0; tx < WORLD_TILES; tx += 1) {
        const d = Math.hypot(tx - px, ty - py) + (tileHash(tx, ty) - 0.5) * 2.2;
        if (d < pr) terrain[ty * WORLD_TILES + tx] = WATER;
      }
    }
  }

  const farFromSpawn = (tx, ty) => Math.hypot(tx - cx, ty - cy) > 5;
  const trees = [];
  const rocks = [];
  const bushes = [];
  const scatter = (list, count, clustered) => {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < count * 40) {
      guard += 1;
      let tx;
      let ty;
      if (clustered && list.length > 0 && rng() < 0.75) {
        const near = list[Math.floor(rng() * list.length)];
        tx = near.tx + int(rng, -3, 3);
        ty = near.ty + int(rng, -3, 3);
      } else {
        tx = int(rng, 2, WORLD_TILES - 3);
        ty = int(rng, 2, WORLD_TILES - 3);
      }
      if (!farFromSpawn(tx, ty)) continue;
      if (terrain[ty * WORLD_TILES + tx] !== GRASS) continue;
      const taken = trees.some((e) => e.tx === tx && e.ty === ty)
        || rocks.some((e) => e.tx === tx && e.ty === ty)
        || bushes.some((e) => e.tx === tx && e.ty === ty);
      if (taken) continue;
      list.push({ tx, ty, x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2, hp: 0, picks: 0, regrow: 0 });
      placed += 1;
    }
  };
  scatter(trees, 150, true);
  scatter(rocks, 55, true);
  scatter(bushes, 30, false);
  for (const t of trees) t.hp = TREE_WOOD;
  for (const r of rocks) r.hp = ROCK_STONE;
  for (const b of bushes) b.picks = BUSH_PICKS;

  // A few stars for the night sky, fixed to the world seed.
  const stars = [];
  for (let i = 0; i < 90; i += 1) stars.push({ x: rng(), y: rng() * 0.6, r: range(rng, 0.6, 1.8), tw: range(rng, 0, Math.PI * 2) });

  return { terrain, trees, rocks, bushes, stars, rng };
}

export function createWorld(seed) {
  const world = {
    seed,
    terrain: null,
    trees: [],
    rocks: [],
    bushes: [],
    structures: [],
    wolves: [],
    stars: [],
    rng: null,
    state: null,
  };

  function reset() {
    const g = generate(seed);
    world.terrain = g.terrain;
    world.trees = g.trees;
    world.rocks = g.rocks;
    world.bushes = g.bushes;
    world.structures = [];
    world.wolves = [];
    world.stars = g.stars;
    world.rng = g.rng;
    const spawn = (WORLD_TILES / 2) * TILE + TILE / 2;
    world.state = {
      player: {
        x: spawn, y: spawn, dir: 1, hp: MAX_HEALTH, hunger: MAX_HUNGER,
        inv: { wood: 0, stone: 0, berry: 0 },
        swingT: 0, swingKind: null, hurtT: 0, gatherT: 0, gatherTarget: null,
      },
      time: 0,
      day: 1,
      phase: 'day',
      score: 0,
      gathered: 0,
      built: 0,
      slain: 0,
      spawnedNight: 0,
      over: false,
      overReason: '',
      messages: [],
      campfires: 0,
    };
  }

  function say(text) {
    const messages = world.state.messages;
    messages.push({ text, ttl: 3.2 });
    if (messages.length > 4) messages.shift();
  }

  function nearestResource(px, py) {
    let best = null;
    let bestD = GATHER_RANGE;
    const consider = (e, kind) => {
      const d = Math.hypot(e.x - px, e.y - py);
      if (d < bestD) { bestD = d; best = { ...e, kind, d }; }
    };
    for (const t of world.trees) if (t.hp > 0) consider(t, 'tree');
    for (const r of world.rocks) if (r.hp > 0) consider(r, 'rock');
    for (const b of world.bushes) if (b.picks > 0) consider(b, 'bush');
    return best;
  }

  function nearestWolf(px, py) {
    let best = null;
    let bestD = ATTACK_RANGE;
    for (const w of world.wolves) {
      const d = Math.hypot(w.x - px, w.y - py);
      if (d < bestD) { bestD = d; best = w; }
    }
    return best;
  }

  function nearestCampfire(px, py) {
    let bestD = Infinity;
    for (const s of world.structures) {
      if (s.kind !== 'campfire') continue;
      bestD = Math.min(bestD, Math.hypot(s.x - px, s.y - py));
    }
    return bestD;
  }

  function tryBuild(kind) {
    const st = world.state;
    const p = st.player;
    const cost = kind === 'campfire' ? COST_CAMPFIRE : COST_WALL;
    if (kind === 'campfire' && st.campfires >= 3) { say('Three campfires are enough.'); return 0; }
    if (p.inv.wood < cost.wood || (cost.stone ?? 0) > p.inv.stone) {
      say(kind === 'campfire' ? `Campfire needs ${cost.wood} wood, ${cost.stone} stone.` : `Wall needs ${cost.wood} wood.`);
      return 0;
    }
    // Place on the tile in front of the player, or a neighbouring tile — never the
    // player's own tile, or the new structure would trap them inside its solid edge.
    const ptx = Math.floor(p.x / TILE);
    const pty = Math.floor(p.y / TILE);
    const ftx = ptx + (p.dir === 1 ? 1 : p.dir === -1 ? -1 : 0);
    const fty = pty + (p.dir === 2 ? 1 : p.dir === -2 ? -1 : 0);
    const spots = [[ftx, fty], [ptx, pty - 1], [ptx, pty + 1], [ptx - 1, pty], [ptx + 1, pty], [ftx, fty - 1], [ftx, fty + 1]];
    for (const [tx, ty] of spots) {
      if (tx < 1 || ty < 1 || tx >= WORLD_TILES - 1 || ty >= WORLD_TILES - 1) continue;
      if (tileAt(world, tx, ty) !== GRASS) continue;
      if (entityAt(world, world.trees, tx, ty) || entityAt(world, world.rocks, tx, ty)
        || entityAt(world, world.bushes, tx, ty) || entityAt(world, world.structures, tx, ty)) continue;
      p.inv.wood -= cost.wood;
      p.inv.stone -= cost.stone ?? 0;
      world.structures.push({ kind, tx, ty, x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 });
      st.built += 1;
      if (kind === 'campfire') st.campfires += 1;
      say(kind === 'campfire' ? 'Campfire built — its light keeps wolves back.' : 'Wooden wall raised.');
      return EVENT_BUILD;
    }
    say('No room to build here.');
    return 0;
  }

  function step(dt, cmd) {
    const st = world.state;
    if (st.over) return 0;
    let events = 0;
    const p = st.player;

    // Clock.
    st.time += dt;
    const day = Math.floor(st.time / DAY_LENGTH) + 1;
    const phase = phaseOf(st.time);
    if (phase !== st.phase) {
      st.phase = phase;
      if (phase === 'dusk' && st.spawnedNight !== day) {
        st.spawnedNight = day;
        // The pack comes in at dusk, closing in from just beyond sight.
        const count = 2 + Math.min(day - 1, 2);
        for (let i = 0; i < count; i += 1) {
          const ang = world.rng() * Math.PI * 2;
          const x = Math.max(60, Math.min(WORLD_PX - 60, p.x + Math.cos(ang) * 720));
          const y = Math.max(60, Math.min(WORLD_PX - 60, p.y + Math.sin(ang) * 720));
          world.wolves.push({ x, y, hp: WOLF_HP, biteCd: 0, state: 'hunt', wob: world.rng() * Math.PI * 2 });
        }
        say(count === 1 ? 'A wolf howls as dusk falls…' : `${count} wolves howl as dusk falls…`);
        events |= EVENT_WOLF;
      }
      if (phase === 'day' && world.wolves.length > 0) {
        for (const w of world.wolves) w.state = 'flee';
        say('Dawn breaks. The wolves melt away.');
      }
    }
    st.day = day;

    // Hunger.
    const night = phase === 'night' || phase === 'dusk';
    p.hunger = Math.max(0, p.hunger - HUNGER_DRAIN * (night ? HUNGER_NIGHT_MULT : 1) * dt);
    if (p.hunger <= 0) {
      p.hp -= STARVE_DAMAGE * dt;
      if (Math.floor(st.time * 2) !== Math.floor((st.time - dt) * 2)) say('You are starving!');
    }

    // Campfire warmth.
    if (p.hp < MAX_HEALTH && nearestCampfire(p.x, p.y) < CAMPFIRE_HEAL_RANGE) {
      p.hp = Math.min(MAX_HEALTH, p.hp + CAMPFIRE_HEAL * dt);
    }

    // Eating.
    if (cmd.eat && p.inv.berry > 0 && (p.hunger < MAX_HUNGER || p.hp < MAX_HEALTH)) {
      p.inv.berry -= 1;
      p.hunger = Math.min(MAX_HUNGER, p.hunger + BERRY_HUNGER);
      p.hp = Math.min(MAX_HEALTH, p.hp + BERRY_HEALTH);
      say('Ate a berry. (+25 hunger)');
      events |= EVENT_EAT;
    }

    // Building.
    if (cmd.build) events |= tryBuild(cmd.build);

    // Movement (axis separated, so the player slides along obstacles).
    const len = Math.hypot(cmd.mx, cmd.my);
    if (len > 0.01) {
      const nx = cmd.mx / len;
      const ny = cmd.my / len;
      if (Math.abs(nx) > 0.01) p.dir = nx > 0 ? 1 : -1;
      else if (Math.abs(ny) > 0.01) p.dir = ny > 0 ? 2 : -2;
      const stepX = nx * PLAYER_SPEED * dt;
      const stepY = ny * PLAYER_SPEED * dt;
      if (!collides(world, p.x + stepX, p.y)) p.x += stepX;
      if (!collides(world, p.x, p.y + stepY)) p.y += stepY;
      p.x = Math.max(PLAYER_RADIUS, Math.min(WORLD_PX - PLAYER_RADIUS, p.x));
      p.y = Math.max(PLAYER_RADIUS, Math.min(WORLD_PX - PLAYER_RADIUS, p.y));
    }

    // Interact: fight a wolf in reach first, otherwise work the nearest resource.
    // Gathering is real work: each unit takes GATHER_HIT_TIME of steady swinging.
    if (p.swingT > 0) p.swingT -= dt;
    if (cmd.interact) {
      const wolf = nearestWolf(p.x, p.y);
      if (wolf && p.swingT <= 0) {
        p.swingT = AXE_SWING_TIME;
        p.swingKind = 'wolf';
        wolf.hp -= 1;
        const d = Math.hypot(wolf.x - p.x, wolf.y - p.y) || 1;
        wolf.x += ((wolf.x - p.x) / d) * 42;
        wolf.y += ((wolf.y - p.y) / d) * 42;
        if (wolf.hp <= 0) {
          world.wolves = world.wolves.filter((w) => w !== wolf);
          st.slain += 1;
          say(`Wolf driven off! (+${WOLF_SCORE})`);
        }
        events |= EVENT_GATHER;
      } else if (!wolf) {
        const target = nearestResource(p.x, p.y);
        if (target) {
          // Keep the axe swinging while the work accumulates.
          if (p.swingT <= 0) { p.swingT = AXE_SWING_TIME; p.swingKind = 'gather'; }
          p.gatherT += dt;
          if (p.gatherT >= GATHER_HIT_TIME) {
            p.gatherT = 0;
            const apply = target.kind === 'tree'
              ? world.trees.find((e) => e.tx === target.tx && e.ty === target.ty)
              : target.kind === 'rock'
                ? world.rocks.find((e) => e.tx === target.tx && e.ty === target.ty)
                : world.bushes.find((e) => e.tx === target.tx && e.ty === target.ty);
            if (apply) {
              if (target.kind === 'bush') {
                apply.picks -= 1;
                apply.regrow = BUSH_REGROW;
                p.inv.berry += 2;
                st.gathered += 2;
                say('+2 Berries');
                if (apply.picks <= 0) say('Bush picked bare — it will fruit again.');
              } else {
                apply.hp -= 1;
                if (target.kind === 'tree') { p.inv.wood += 1; st.gathered += 1; say('+1 Wood'); }
                else { p.inv.stone += 1; st.gathered += 1; say('+1 Stone'); }
                if (apply.hp <= 0) {
                  if (target.kind === 'tree') {
                    world.trees = world.trees.filter((e) => e !== apply);
                    say('Tree felled!');
                  } else {
                    world.rocks = world.rocks.filter((e) => e !== apply);
                    say('Rock broken apart!');
                  }
                }
              }
              events |= EVENT_GATHER;
            }
          }
        } else {
          p.gatherT = 0;
        }
      }
    } else {
      p.gatherT = 0;
    }

    // Bushes fruit again.
    for (const b of world.bushes) {
      if (b.picks < BUSH_PICKS && b.regrow > 0) {
        b.regrow -= dt;
        if (b.regrow <= 0) b.picks = BUSH_PICKS;
      }
    }

    // Wolves hunt.
    for (const w of world.wolves) {
      if (w.biteCd > 0) w.biteCd -= dt;
      const dx = p.x - w.x;
      const dy = p.y - w.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (w.state === 'flee') {
        const ex = w.x < WORLD_PX / 2 ? -1 : 1;
        const ey = w.y < WORLD_PX / 2 ? -1 : 1;
        w.x += (Math.abs(dx) > Math.abs(dy) ? ex : 0) * WOLF_SPEED * 1.4 * dt;
        w.y += (Math.abs(dx) > Math.abs(dy) ? 0 : ey) * WOLF_SPEED * 1.4 * dt;
        if (w.x < 40 || w.x > WORLD_PX - 40 || w.y < 40 || w.y > WORLD_PX - 40) {
          world.wolves = world.wolves.filter((v) => v !== w);
        }
        continue;
      }
      // Wolves will not step inside a campfire's light.
      const stepX = (dx / dist) * WOLF_SPEED * dt;
      const stepY = (dy / dist) * WOLF_SPEED * dt;
      const nx = w.x + stepX;
      const ny = w.y + stepY;
      let insideFire = false;
      for (const s of world.structures) {
        if (s.kind === 'campfire' && Math.hypot(nx - s.x, ny - s.y) < CAMPFIRE_LIGHT) { insideFire = true; break; }
      }
      if (!insideFire) {
        w.x = nx;
        w.y = ny;
      } else {
        // Pace the edge of the light, looking for a way in.
        w.wob += dt * 1.5;
        w.x += Math.cos(w.wob) * 26 * dt;
        w.y += Math.sin(w.wob) * 26 * dt;
      }
      if (dist < WOLF_BITE_RANGE && w.biteCd <= 0 && p.hurtT <= 0) {
        w.biteCd = WOLF_BITE_COOLDOWN;
        p.hp -= WOLF_DAMAGE;
        p.hurtT = 0.5;
        const kx = (p.x - w.x) / dist;
        const ky = (p.y - w.y) / dist;
        if (!collides(world, p.x + kx * 26, p.y + ky * 26)) { p.x += kx * 26; p.y += ky * 26; }
        say(`Bitten! (-${WOLF_DAMAGE} health)`);
        events |= EVENT_HIT;
      }
    }
    if (p.hurtT > 0) p.hurtT -= dt;

    // Messages age out.
    for (const m of st.messages) m.ttl -= dt;
    st.messages = st.messages.filter((m) => m.ttl > 0);

    // Score.
    st.score = (st.day - 1) * 100 + st.gathered * 2 + st.built * 25 + st.slain * WOLF_SCORE;

    // Game over.
    if (p.hp <= 0) {
      p.hp = 0;
      st.over = true;
      st.overReason = p.hunger <= 0 ? 'starved' : 'slain';
      events |= EVENT_OVER;
    }
    return events;
  }

  reset();
  return {
    get state() { return world.state; },
    get terrain() { return world.terrain; },
    get trees() { return world.trees; },
    get rocks() { return world.rocks; },
    get bushes() { return world.bushes; },
    get structures() { return world.structures; },
    get wolves() { return world.wolves; },
    get stars() { return world.stars; },
    reset, step,
    phaseOf: () => world.state.phase,
    darknessOf: () => darknessOf(world.state.time),
    timeOfDay: () => (world.state.time % DAY_LENGTH) / DAY_LENGTH,
  };
}
