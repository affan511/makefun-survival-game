// Emberwild — tuning and constants. One place for every number the rules use.
export const TILE = 48;
export const WORLD_TILES = 64;
export const WORLD_PX = WORLD_TILES * TILE;
export const STEP = 1 / 60;

export const DAY_LENGTH = 120; // seconds in one full day/night cycle
export const DAY_FRACTION = 0.625; // how much of the cycle is daylight
export const DUSK_LENGTH = 0.075; // fraction of the cycle dusk lasts
export const DAWN_LENGTH = 0.05; // fraction of the cycle dawn lasts

export const PLAYER_SPEED = 195;
export const PLAYER_RADIUS = 15;
export const GATHER_RANGE = 72;
export const ATTACK_RANGE = 78;
export const GATHER_HIT_TIME = 0.9; // seconds of steady work per gathered unit
export const AXE_SWING_TIME = 0.32;

export const COST_CAMPFIRE = { wood: 5, stone: 3 };
export const COST_WALL = { wood: 4 };
export const CAMPFIRE_LIGHT = 170; // wolves will not enter this radius
export const CAMPFIRE_HEAL = 1.0; // hp per second while standing in the light
export const CAMPFIRE_HEAL_RANGE = 130;

export const TREE_WOOD = 3; // hits on a tree, one wood per hit
export const ROCK_STONE = 3; // hits on a rock, one stone per hit
export const BUSH_PICKS = 2; // picks on a bush, two berries per pick
export const BUSH_REGROW = 30; // seconds before a picked bush fruits again
export const BERRY_HUNGER = 25;
export const BERRY_HEALTH = 4;

export const WOLF_HP = 2; // axe hits to kill a wolf
export const WOLF_SPEED = 132;
export const WOLF_DAMAGE = 12;
export const WOLF_BITE_RANGE = 30;
export const WOLF_BITE_COOLDOWN = 1.0;
export const WOLF_SCORE = 10;

export const HUNGER_DRAIN = 0.55; // hunger per second in daylight
export const HUNGER_NIGHT_MULT = 1.5;
export const STARVE_DAMAGE = 2; // hp per second while hunger is empty
export const MAX_HEALTH = 100;
export const MAX_HUNGER = 100;

export const BEST_KEY = 'emberwild-best';
export const VIEW_W = 1280;
export const VIEW_H = 720;
