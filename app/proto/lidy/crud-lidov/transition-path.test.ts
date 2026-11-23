import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getForwardTransitionPath, shiftCardsForStageInsertion } from '../../../../lib/hrm/transition-path.ts';

test('вставка в плотную схему раздвигает ближайшие карточки в обе стороны по нужной оси', () => {
  const cards = Array.from({ length: 3 }, (_, row) => Array.from({ length: 18 }, (_, column) => ({
    id: `${row}:${column}`, x: column * 96, y: row * 68, width: 64, height: 32,
  }))).flat();
  const inserted = { x: 8 * 96 + 48, y: 68, width: 64, height: 32 };
  const horizontal = shiftCardsForStageInsertion(inserted, cards, 'x');
  assert.ok(horizontal.get('1:8')!.x < 8 * 96);
  assert.ok(horizontal.get('1:9')!.x > 9 * 96);
  assert.ok(horizontal.has('1:7') && horizontal.has('1:10'));
  assert.ok([...horizontal.keys()].every(id => id.startsWith('1:')));
  assert.ok(!horizontal.has('1:0') && !horizontal.has('1:17'));
  const transpose = ({ x, y, width, height }: typeof inserted) => ({ x: y, y: x, width: height, height: width });
  const vertical = shiftCardsForStageInsertion(transpose(inserted), cards.map(card => ({ id: card.id, ...transpose(card) })), 'y');
  assert.deepEqual([...vertical], [...horizontal].map(([id, { x, y }]) => [id, { x: y, y: x }]));
  const row = cards.filter(card => card.y === inserted.y).map(card => ({ ...card, ...horizontal.get(card.id) }));
  row.splice(9, 0, { ...inserted, id: 'inserted' });
  assert.ok(row.slice(1).every((card, index) => card.x >= row[index].x + row[index].width + 24));
  assert.equal(shiftCardsForStageInsertion({ ...inserted, y: -100 }, cards, 'x').size, 0);
});

test('при переносе этапа вниз свободная диагональная связь рисуется без обхода', () => {
  const source = { x: 206, y: 506 };
  const card = { x: 266, y: 494, width: 120, height: 26 };
  const aligned = getForwardTransitionPath(source, { x: 410, y: 506 }, [card]);
  assert.ok(aligned[2] < card.y);

  const moved = { x: 346, y: 575 };
  assert.deepEqual(getForwardTransitionPath(source, moved, [card]), getForwardTransitionPath(source, moved, []));
});

test('если диагональ пересекает карточку над выходом, связь огибает её снизу', () => {
  const source = { x: 466, y: 575 };
  const target = { x: 672, y: 424 };
  const card = { x: 447, y: 494, width: 121, height: 26 };
  const [path, labelX, labelY] = getForwardTransitionPath(source, target, [card]);

  assert.notEqual(path, getForwardTransitionPath(source, target, [])[0]);
  assert.match(path, /^M466,575 .* 672,424$/);
  assert.ok(labelX > source.x && labelX < target.x);
  assert.equal(labelY, source.y);
});

test('верхний обход учитывает карточки, появившиеся на новой траектории', () => {
  const source = { x: 0, y: 100 };
  const target = { x: 400, y: 100 };
  const blocker = { x: 100, y: 80, width: 60, height: 40 };
  const above = { x: 120, y: 40, width: 60, height: 25 };

  assert.equal(getForwardTransitionPath(source, target, [blocker])[2], 56);
  assert.equal(getForwardTransitionPath(source, target, [blocker, above])[2], 16);
});
