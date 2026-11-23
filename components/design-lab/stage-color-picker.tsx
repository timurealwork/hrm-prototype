'use client';

import { useRef, useState } from 'react';
import { Button, Color, Popover, Size, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { Popover as Palette } from 'radix-ui';
import { stageColors } from '@/lib/hrm/funnel-editor';
import type { StageDefinition } from '@/lib/hrm/model';
import { stageAccent } from './kanban-column';

export function StageColorPicker({ stage, index, onChange }: {
  stage: StageDefinition; index: number; onChange: (color: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const accent = stageAccent(stage.color, index);

  return <Palette.Root open={open} onOpenChange={setOpen}>
    <Palette.Trigger asChild>
      <Button ref={trigger} type={Type.Flat} color={Color.Inverse} size={Size.Xs} scaling={false} className="fe-color-trigger"
        aria-label={`Цвет этапа ${stage.title}`} title="Выбрать цвет">
        <span className="lab-kanban-stage-icon" style={{ background: accent }} aria-hidden="true" />
      </Button>
    </Palette.Trigger>
    <Palette.Portal container={trigger.current?.closest('.alabuga-lab')}>
      <Palette.Content align="start" sideOffset={6} aria-label="Цвет этапа">
        <Popover.Surface className="fe-color-palette">
          <div className="fe-color-options" role="group" aria-label="Предзаданные цвета">
            {stageColors.map(option => <Button key={option.value} type={Type.Flat} size={Size.Xs} color={Color.Inverse} scaling={false}
              className="fe-color-swatch" aria-label={option.label} title={option.label} aria-pressed={accent === stageAccent(option.value, index)}
              onClick={() => { onChange(option.value); setOpen(false); }}>
              <span className="lab-kanban-stage-icon" style={{ background: stageAccent(option.value, index) }} aria-hidden="true" />
            </Button>)}
          </div>
        </Popover.Surface>
      </Palette.Content>
    </Palette.Portal>
  </Palette.Root>;
}
