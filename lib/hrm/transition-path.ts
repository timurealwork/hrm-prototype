import type { Rect, XYPosition } from '@xyflow/react';

const clearance = 24;

export function shiftCardsForStageInsertion(rect: Rect, existing: readonly (Rect & { id: string })[], axis: 'x' | 'y'): Map<string, XYPosition> {
  const orient = (card: Rect) => axis === 'x' ? card : { x: card.y, y: card.x, width: card.height, height: card.width };
  const inserted = orient(rect);
  const cards = existing.map(card => ({ id: card.id, ...orient(card) }));
  const midpoint = inserted.x + inserted.width / 2;
  const center = (card: Rect) => card.x + card.width / 2;
  const shifted = new Map<string, XYPosition>();
  for (const direction of [-1, 1]) {
    const side = cards.filter(card => (center(card) < midpoint ? -1 : 1) === direction)
      .sort((a, b) => direction * (center(a) - center(b)));
    const placed = [{ ...inserted, moved: true }];
    for (const card of side) {
      const neighbors = placed.filter(other => card.y < other.y + other.height + clearance && card.y + card.height + clearance > other.y);
      function keepClear(x: number, obstacles: readonly Rect[]) {
        return obstacles.reduce((position, other) => direction < 0
          ? Math.min(position, other.x - card.width - clearance)
          : Math.max(position, other.x + other.width + clearance), x);
      }
      // Preserve the existing layout until an affected card reaches this one.
      const x = keepClear(card.x, neighbors.filter(other => other.moved));
      const moved = x !== card.x;
      const finalX = moved ? keepClear(x, neighbors) : x;
      if (moved) shifted.set(card.id, axis === 'x' ? { x: finalX, y: card.y } : { x: card.y, y: finalX });
      placed.push({ ...card, x: finalX, moved });
    }
  }
  return shifted;
}

function segmentYAtX(from: XYPosition, to: XYPosition, x: number) {
  if (x <= from.x) return from.y;
  if (x >= to.x) return to.y;

  // With facing side ports, React Flow puts both control points at the midpoint X.
  const xRatio = (x - from.x) / (to.x - from.x);
  let lower = 0;
  let upper = 1;
  for (let i = 0; i < 20; i++) {
    const t = (lower + upper) / 2;
    const curveX = 1.5 * t * (1 - t) + t ** 3;
    if (curveX < xRatio) lower = t;
    else upper = t;
  }
  const t = (lower + upper) / 2;
  return from.y + (to.y - from.y) * t * t * (3 - 2 * t);
}

function crossesCard(from: XYPosition, to: XYPosition, card: Rect) {
  const left = Math.max(from.x, card.x);
  const right = Math.min(to.x, card.x + card.width);
  const verticalInsideCard = from.x === to.x && from.x > card.x && from.x < card.x + card.width;
  if (right <= left && !verticalInsideCard) return false;
  // Y is monotone over the segment, so the two ends of the overlap bound it.
  const firstY = verticalInsideCard ? from.y : segmentYAtX(from, to, left);
  const lastY = verticalInsideCard ? to.y : segmentYAtX(from, to, right);
  return Math.max(firstY, lastY) > card.y && Math.min(firstY, lastY) < card.y + card.height;
}

function routeAround(source: XYPosition, target: XYPosition, cards: Rect[], above: boolean) {
  let points = [source, target];
  const bypassed = new Set<Rect>();

  for (;;) {
    const crossed = cards.filter(card => !bypassed.has(card) &&
      points.slice(1).some((to, i) => crossesCard(points[i], to, card)));
    if (crossed.length === 0) return points;
    crossed.forEach(card => bypassed.add(card));

    let left = target.x;
    let right = source.x;
    let laneY = above ? Infinity : -Infinity;
    for (const card of bypassed) {
      const rightEdge = card.x + card.width;
      const cardY = above ? card.y : card.y + card.height;
      const isOnLaneSide = (y: number) => above ? y <= cardY : y >= cardY;
      if ((card.x <= source.x && !isOnLaneSide(source.y)) ||
          (rightEdge >= target.x && !isOnLaneSide(target.y))) return null;
      left = Math.min(left, card.x);
      right = Math.max(right, rightEdge);
      laneY = above ? Math.min(laneY, cardY - clearance) : Math.max(laneY, cardY + clearance);
    }

    const leftGap = Math.max(0, left - source.x);
    const rightGap = Math.max(0, target.x - right);
    const startX = source.x + leftGap - Math.min(clearance, leftGap / 2);
    const endX = target.x - rightGap + Math.min(clearance, rightGap / 2);
    if (startX === source.x) laneY = above ? Math.min(laneY, source.y) : Math.max(laneY, source.y);
    if (endX === target.x) laneY = above ? Math.min(laneY, target.y) : Math.max(laneY, target.y);
    points = [source, { x: startX, y: laneY }, { x: endX, y: laneY }, target];
  }
}

export function getForwardTransitionPath(source: XYPosition, target: XYPosition, cards: Rect[]): [string, number, number] {
  const points = routeAround(source, target, cards, true) ?? routeAround(source, target, cards, false) ?? [source, target];
  const curves = points.slice(1).map((to, i) => {
    const from = points[i];
    const middleX = (from.x + to.x) / 2;
    return `C${middleX},${from.y} ${middleX},${to.y} ${to.x},${to.y}`;
  });
  const [labelStart, labelEnd] = points.length === 2 ? points : points.slice(1, 3);
  return [`M${source.x},${source.y} ${curves.join(' ')}`, (labelStart.x + labelEnd.x) / 2, (labelStart.y + labelEnd.y) / 2];
}

export function getLowerTransitionPath(source: XYPosition, target: XYPosition, lane: number): [string, number, number] | undefined {
  const y = target.y - 22 - lane * 30;
  const start = source.x + 40;
  const end = target.x - 86 + lane * 14;
  if (y <= source.y + 44 || end < start + 24) return;
  const path = [
    `M${source.x},${source.y}`,
    `C${start},${source.y} ${source.x},${y} ${start},${y}`,
    `L${end},${y}`,
    `C${end + 34},${y} ${target.x - 36},${target.y} ${target.x},${target.y}`,
  ].join(' ');
  return [path, (start + end) / 2, y];
}
