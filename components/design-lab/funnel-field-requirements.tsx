'use client';

import { useState } from 'react';
import { CheckBox, Color, IconButton, Size, Table, Text, TextAlign, TextOverflow, TextVariant, TextWeight, Type, type ColumnDef } from '@games-alabuga/ui-kit-dev-redesign';
import { RotateCcw } from 'lucide-react';
import { useHrm } from '@/components/hrm/hrm-prototype-provider';
import { showNotification } from '@/components/hrm/show-notification';
import { funnelConfiguredFields } from '@/lib/hrm/compat';
import { fieldRequirementStart, resetFieldRequirements, setFieldRequirement } from '@/lib/hrm/field-requirements';
import type { HrmState } from '@/lib/hrm/model';

export function FunnelFieldRequirements({ funnelId }: { funnelId: string }) {
  const { state, transact } = useHrm();
  const [query, setQuery] = useState('');
  const funnel = state.funnels.find(item => item.id === funnelId);
  const stages = (funnel?.stages ?? []).filter(stage => !stage.archiveStage).sort((a, b) => a.order - b.order);
  const stageOrder = Object.fromEntries((funnel?.stages ?? []).map(stage => [stage.id, stage.order]));
  const fields = (funnel ? funnelConfiguredFields(state, funnel) : []).map(({ definition, binding }) => {
    const requiredAt = fieldRequirementStart(binding);
    return {
      id: definition.id,
      label: definition.label,
      requiredFrom: requiredAt === undefined ? undefined : stageOrder[requiredAt] ?? 0,
    };
  }).sort((a, b) => a.label.localeCompare(b.label, 'ru'));
  const normalized = query.trim().toLocaleLowerCase('ru-RU');
  const rows = fields.filter(field => field.label.toLocaleLowerCase('ru-RU').includes(normalized));
  const readOnly = !funnel || !!funnel.archived;
  type Row = (typeof rows)[number];

  function save(recipe: (next: HrmState) => void) {
    try { transact(recipe); }
    catch (error) { showNotification((error as Error).message, 'error'); }
  }

  const columns: ColumnDef<Row>[] = [
    {
      accessorKey: 'label',
      header: () => <Text variant={TextVariant.B2} weight={TextWeight.Medium}>Поле</Text>,
      size: 216, minSize: 176, sticky: 'left',
    },
    ...stages.map((stage, index): ColumnDef<Row> => ({
      id: stage.id,
      header: () => <Text variant={TextVariant.B2} weight={TextWeight.Medium}
        align={TextAlign.Center} overflow={TextOverflow.Truncate} title={stage.title}>{stage.title}</Text>,
      size: stage.title.length > 18 ? 196 : 144,
      minSize: 140,
      cell: ({ row }) => {
        const field = row.original;
        const checked = field.requiredFrom !== undefined && field.requiredFrom <= stage.order;
        return <div className="fb-requirement-cell">
          <CheckBox size={Size.Xs} scaling={false} aria-label={field.label + ' · ' + stage.title}
            disabled={readOnly} checked={checked}
            onChange={event => {
              const requiredAt = event.target.checked ? stage.id : stages[index + 1]?.id ?? null;
              save(next => setFieldRequirement(next, funnelId, field.id, requiredAt));
            }} />
        </div>;
      },
    })),
    {
      id: 'reset', header: '', size: 62, minSize: 56, sticky: 'right',
      cell: ({ row }) => <div className="fb-requirement-cell">
        <IconButton size={Size.Xs} type={Type.Ghost} color={Color.Secondary} icon={RotateCcw}
          aria-label={'Сбросить обязательность поля «' + row.original.label + '»'} title="Сбросить обязательность поля"
          disabled={readOnly || row.original.requiredFrom === undefined}
          onClick={() => save(next => setFieldRequirement(next, funnelId, row.original.id, null))} />
      </div>,
    },
  ];

  return <Table className="lab-leads-table" aria-label="Матрица обязательности полей" data={rows} columns={columns} getRowId={field => field.id}
    showToolbar stickyHeader striped enableSorting={false} enableColumnResizing={false}
    enableColumnFilters={false} enableGlobalFilter={false}
    toolbarProps={{
      showSearch: true,
      searchValue: query,
      onSearchChange: setQuery,
      searchPlaceholder: 'Поиск полей',
      actionsPlaceholder: 'Действия',
      actions: [{
        value: 'reset-requirements',
        label: 'Сбросить всё',
        icon: RotateCcw,
        disabled: readOnly || fields.every(field => field.requiredFrom === undefined),
        onClick: () => save(next => resetFieldRequirements(next, funnelId)),
      }],
    }} />;
}
