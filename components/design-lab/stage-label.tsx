'use client';
import { Button, Color, Size, Type } from '@games-alabuga/ui-kit-dev-redesign';

const stageColors = new Map<string, Color>([
  ['Первый контакт', Color.Brand],
  ['Собеседование', Color.Brand],
  ['Оффер', Color.Positive],
  ['Архив', Color.Danger],
]);

const configuredColors: Partial<Record<string, Color>> = {
  generic: Color.Inverse, brand: Color.Brand, info: Color.Info, positive: Color.Positive,
  warning: Color.Warning, danger: Color.Danger,
};

export function stageColor(stage: string, color?: string) {
  if (color) return configuredColors[color] ?? Color.Inverse;
  return stageColors.get(stage) ?? Color.Inverse;
}

export function StageLabel({ stage, color = stageColor(stage) }: { stage: string; color?: Color }) {
  return <Button asChild type={Type.Flat} size={Size.Xs} color={color} scaling={false}
    children={<span>{stage || '—'}</span>} />;
}
