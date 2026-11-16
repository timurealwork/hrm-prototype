'use client';

import type { ReactNode } from 'react';
import { Card, Color, IconButton, Size, Text, TextColor, TextShade, TextVariant, TextWeight, Type } from '@games-alabuga/ui-kit-dev-redesign';
import { Plus, type LucideIcon } from 'lucide-react';
import './automation-node.css';

export type AutomationNodePort = { id: string; title: string; handle: ReactNode };

export type AutomationNodeProps = {
  title: string;
  description?: string;
  icon: LucideIcon;
  selected?: boolean;
  issue?: boolean;
  state?: string;
  actions?: ReactNode;
  inputs?: AutomationNodePort[];
  outputs?: AutomationNodePort[];
  showPorts?: boolean;
  onAddInput?: () => void;
  onAddOutput?: () => void;
  locked?: boolean;
  /** Optional status row. Omitted nodes keep the original card. */
  meta?: ReactNode;
};

/** Figma 193:2286. Handles are slots so the surface is independent of the canvas library. */
export function AutomationNode({
  title, description, icon: Icon, selected = false, issue = false, state,
  actions, inputs = [], outputs = [], showPorts = false, onAddInput, onAddOutput, locked = false, meta,
}: AutomationNodeProps) {
  return <Card size={Size.Xs} className="automation-node" data-selected={selected} data-issue={issue} data-state={state || undefined}>
    <div className="automation-node-heading">
      <span className="automation-node-icon"><Icon size={24} aria-hidden="true" /></span>
      <div className="automation-node-text">
        <Text variant={TextVariant.B2} weight={TextWeight.Medium} color={TextColor.Basic} shade={TextShade.Primary} title={title}>{title}</Text>
        {description && <Text variant={TextVariant.B2} color={TextColor.Basic} shade={TextShade.Secondary} title={description}>{description}</Text>}
      </div>
      {actions}
      {!showPorts && <>{inputs.map(port => port.handle)}{outputs.map(port => port.handle)}</>}
    </div>
    {meta ? <div className="automation-node-meta">{meta}</div> : null}
    {showPorts && <div className="automation-node-ports">
      <div className="automation-node-port-column" data-direction="input">
        {inputs.length > 0 && <Text className="automation-node-port-label" variant={TextVariant.B3} color={TextColor.Basic} shade={TextShade.Secondary}>Вход</Text>}
        {inputs.map((port, index) => <div className="automation-node-port-row" key={port.id}>
          <Text className="automation-node-port-title" variant={TextVariant.B3} color={TextColor.Basic} shade={TextShade.Complementary} title={port.title}>{port.title || `Вход ${index + 1}`}</Text>
          {port.handle}
        </div>)}
        {onAddInput && <AddPort direction="input" disabled={locked} onClick={onAddInput} />}
      </div>
      <div className="automation-node-port-column" data-direction="output">
        {outputs.length > 0 && <Text className="automation-node-port-label" variant={TextVariant.B3} color={TextColor.Basic} shade={TextShade.Secondary}>Выход</Text>}
        {outputs.map((port, index) => <div className="automation-node-port-row" key={port.id}>
          <Text className="automation-node-port-title" variant={TextVariant.B3} color={TextColor.Basic} shade={TextShade.Complementary} title={port.title}>{port.title || `Выход ${index + 1}`}</Text>
          {port.handle}
        </div>)}
        {onAddOutput && <AddPort direction="output" disabled={locked} onClick={onAddOutput} />}
      </div>
    </div>}
    {issue && <Text className="automation-node-error" variant={TextVariant.C2} color={TextColor.Danger}>Требует настройки</Text>}
    {state && <Text className="automation-node-state" variant={TextVariant.C2}>{state}</Text>}
  </Card>;
}

function AddPort({ direction, disabled, onClick }: { direction: 'input' | 'output'; disabled: boolean; onClick: () => void }) {
  const label = direction === 'input' ? 'Добавить вход' : 'Добавить выход';
  return <div className="automation-node-add-port nodrag nopan" onPointerDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()} onDoubleClick={event => event.stopPropagation()}>
    <IconButton icon={Plus} size={Size.Sm} type={Type.Flat} color={Color.Secondary} disabled={disabled} aria-label={label} title={label} onClick={onClick} />
  </div>;
}
