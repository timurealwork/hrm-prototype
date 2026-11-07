'use client';
import { Button, Color, Size, Type } from '@games-alabuga/ui-kit-dev-redesign';

const stageColors = new Map<string, Color>([
  ['Первый контакт', Color.Brand],
  ['Собеседование', Color.Brand],
  ['Оффер', Color.Positive],
  ['Архив', Color.Danger],
]);

export function stageColor(stage: string) {
  return stageColors.get(stage) ?? Color.Inverse;
}

export function StageLabel({ stage }: { stage: string }) {
  return <Button asChild type={Type.Flat} size={Size.Xs} color={stageColor(stage)} scaling={false}
    children={<span>{stage || '—'}</span>} />;
}
