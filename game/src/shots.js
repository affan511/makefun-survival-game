// The screenshot scenes behind ?shot=day|harvest|night|dusk. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot — gather, build, eat, and at night hold by the campfire and fight the
// wolves that come close — so the frame is what a short game really looks like, and
// the same seed always gives the same frame.
import { CAMPFIRE_LIGHT, GATHER_RANGE, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_PLAY } from './render.js';

export { autopilot };

const SAMPLE = STEP;

/** Nearest thing of a kind, or null. */
function nearest(list, x, y, maxD, ok) {
  let best = null;
  let bestD = maxD;
  for (const e of list) {
    if (ok && !ok(e)) continue;
    const d = Math.hypot(e.x - x, e.y - y);
    if (d < bestD) { bestD = d; best = e; }
  }
  return best;
}

/**
 * One autopilot decision for this step. `goal` steers what it values:
 * - 'day': gather everything, build a campfire and a wall.
 * - 'harvest': berries and stone only, no building.
 * - 'night'/'dusk': build the fire first, then hold by it and fight.
 */
function autopilot(world, goal) {
  const st = world.state;
  const p = st.player;
  const cmd = { mx: 0, my: 0, interact: false, eat: false, build: null };
  if (st.over) return cmd;

  const night = st.phase === 'night' || st.phase === 'dusk';
  const fire = world.structures.find((s) => s.kind === 'campfire');
  const wolf = nearest(world.wolves, p.x, p.y, 260, null);

  // Eat before the belly is empty.
  if (p.hunger < 45 && p.inv.berry > 0) cmd.eat = true;

  // A wolf in reach gets the axe.
  if (wolf && Math.hypot(wolf.x - p.x, wolf.y - p.y) < 76) {
    cmd.interact = true;
    return cmd;
  }

  // At night, hold by the fire: the wolves cannot enter its light.
  if (night && fire) {
    const dFire = Math.hypot(fire.x - p.x, fire.y - p.y);
    if (dFire > 90) {
      cmd.mx = (fire.x - p.x) / dFire;
      cmd.my = (fire.y - p.y) / dFire;
      return cmd;
    }
    if (wolf) {
      cmd.mx = (wolf.x - p.x) / (Math.hypot(wolf.x - p.x, wolf.y - p.y) || 1);
      cmd.my = (wolf.y - p.y) / (Math.hypot(wolf.x - p.x, wolf.y - p.y) || 1);
    }
    return cmd;
  }

  // Build before anything else when the kit is ready.
  if (goal !== 'harvest') {
    if (!fire && p.inv.wood >= 5 && p.inv.stone >= 3) { cmd.build = 'campfire'; return cmd; }
    if (fire && p.inv.wood >= 4 && !world.structures.some((s) => s.kind === 'wall')) {
      cmd.build = 'wall';
      return cmd;
    }
  }

  // Otherwise work the nearest resource the goal values, keeping the campfire in
  // frame once it is built: prefer resources near the fire when there are any.
  const nearFire = (list, ok) => {
    if (!fire) return null;
    let best = null;
    let bestD = 420;
    for (const e of list) {
      if (ok && !ok(e)) continue;
      const d = Math.hypot(e.x - fire.x, e.y - fire.y);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  };
  let target = null;
  if (goal === 'harvest') {
    target = nearFire(world.bushes, (b) => b.picks > 0)
      || nearest(world.bushes, p.x, p.y, 1200, (b) => b.picks > 0)
      || nearest(world.rocks, p.x, p.y, 1200, (r) => r.hp > 0);
  } else {
    // Balance the kit for the campfire first: wood, then stone, then berries.
    const need = p.inv.wood < 6 ? 'tree' : p.inv.stone < 3 ? 'rock' : p.inv.berry < 2 ? 'bush' : 'tree';
    const lists = {
      tree: world.trees, rock: world.rocks, bush: world.bushes,
    };
    const oks = {
      tree: (t) => t.hp > 0, rock: (r) => r.hp > 0, bush: (b) => b.picks > 0,
    };
    target = nearFire(lists[need], oks[need])
      || nearest(lists[need], p.x, p.y, 1200, oks[need])
      || nearest(world.trees, p.x, p.y, 1200, (t) => t.hp > 0)
      || nearest(world.bushes, p.x, p.y, 1200, (b) => b.picks > 0)
      || nearest(world.rocks, p.x, p.y, 1200, (r) => r.hp > 0);
  }
  if (!target) return cmd;
  const d = Math.hypot(target.x - p.x, target.y - p.y);
  if (d <= GATHER_RANGE) {
    cmd.interact = true;
    return cmd;
  }
  cmd.mx = (target.x - p.x) / d;
  cmd.my = (target.y - p.y) / d;
  return cmd;
}

/** Seconds each scene plays forward from a fresh world. */
const SCENES = {
  day: { seconds: 30, goal: 'day' },
  harvest: { seconds: 32, goal: 'harvest' },
  night: { seconds: 98, goal: 'night' },
  dusk: { seconds: 79, goal: 'dusk' },
};

/**
 * Set `world` to the named scene and return the screen to draw over it and the best
 * score to show. Any unknown name is the day scene.
 */
export function stageShot(name, world) {
  const scene = SCENES[name] ?? SCENES.day;
  world.reset();
  const steps = Math.floor(scene.seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    if (world.step(SAMPLE, autopilot(world, scene.goal)) & EVENT_OVER) break;
  }
  return { screen: SCREEN_PLAY, best: 0 };
}
