// Special-move projectiles: Kara's ember wave and Rin's tide surge. A projectile is a
// small fast box with an owner; it dies on a hit, on a block, or when it leaves the
// roof. The pool is allocated once at boot — nothing here allocates while fighting.

import { FIELD, PROJECTILE } from './config.js';

const POOL_SIZE = 4;

export function createProjectiles() {
  const shots = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    shots.push({ active: false, owner: 0, x: 0, y: 0, vx: 0, life: 0, kind: 'kara' });
  }

  function spawn(owner, kind, x, y, direction) {
    for (const shot of shots) {
      if (shot.active) continue;
      shot.active = true;
      shot.owner = owner;
      shot.kind = kind;
      shot.x = x;
      shot.y = y;
      shot.vx = direction * PROJECTILE.speed;
      shot.life = PROJECTILE.life;
      return shot;
    }
    return null;
  }

  function box(shot) {
    return { x: shot.x - PROJECTILE.width / 2, y: shot.y - PROJECTILE.height / 2, width: PROJECTILE.width, height: PROJECTILE.height };
  }

  function update(step) {
    for (const shot of shots) {
      if (!shot.active) continue;
      shot.x += shot.vx * step;
      shot.life -= step;
      if (shot.life <= 0 || shot.x < -60 || shot.x > FIELD.width + 60) shot.active = false;
    }
  }

  function clear() {
    for (const shot of shots) shot.active = false;
  }

  return { shots, spawn, box, update, clear };
}
