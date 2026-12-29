/**
 * Keeps ground enemies from walking into each other. Arcade colliders between
 * two patrollers never set `blocked`, so they would push head-on forever.
 * Instead each enemy is told which side a neighbour is on and steers away.
 */
export interface CrowdMember {
  x: number;
  y: number;
}

/** -1 neighbour to the left, 1 to the right, 2 on both sides, 0 clear. */
export type CrowdSide = -1 | 0 | 1 | 2;

export function crowdSides(members: readonly CrowdMember[], gapX: number, gapY: number): CrowdSide[] {
  return members.map((me, i) => {
    let left = false;
    let right = false;
    members.forEach((other, j) => {
      if (i === j || Math.abs(other.x - me.x) >= gapX || Math.abs(other.y - me.y) >= gapY) return;
      // Exactly stacked: break the tie by order so the pair splits apart.
      const toRight = other.x > me.x || (other.x === me.x && j > i);
      if (toRight) right = true;
      else left = true;
    });
    return left && right ? 2 : right ? 1 : left ? -1 : 0;
  });
}
