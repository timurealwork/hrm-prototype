import {
  createAutomation,
  createNode,
  type Automation,
  type BlockKind,
  type ConditionGroup,
  type ProcessField,
  type TestLead,
} from './model.ts';

const hiringFields: ProcessField[] = [
  { value: 'phone', label: 'Телефон', type: 'text' },
  { value: 'telegram', label: 'Telegram', type: 'text' },
  { value: 'resume', label: 'Резюме', type: 'text' },
  { value: 'passport', label: 'Паспорт', type: 'text' },
  { value: 'medicalCertificate', label: 'Медицинская справка', type: 'text' },
];

export function hiringAutomationExample(): Automation {
  const process = createAutomation();
  const stages = ['Новый лид', 'Ожидаем резюме', 'Ожидаем документы', 'Проверка документов'].map(
    (title, order) => ({ id: `hiring-example:${order}`, title, order }),
  );
  const position = { x: 0, y: 0 };
  const rules = [
    { title: 'Контактные данные', mode: 'or', fields: ['phone', 'telegram'] },
    { title: 'Получение резюме', mode: 'and', fields: ['resume'] },
    { title: 'Сбор документов', mode: 'and', fields: ['passport', 'medicalCertificate'] },
  ] as const;
  process.name = 'Найм сотрудника — автоматизация заполнения данных';
  process.example = { stages, startStageId: stages[0].id, fields: hiringFields };
  process.nodes = [
    createNode('start', position),
    ...rules.map(({ title, mode, fields }, index) => ({
      ...createNode('automation', position),
      title,
      config: {
        triggerMode: mode,
        triggers: fields.map((field) => ({ id: crypto.randomUUID(), event: 'field-filled' as const, field })),
        actions: [{ id: crypto.randomUUID(), action: 'stage-transition' as const, stageId: stages[index + 1].id }],
      },
    })),
    createNode('end', position),
  ];
  process.edges = process.nodes.slice(1).map((node, index) => ({
    id: crypto.randomUUID(), source: process.nodes[index].id, target: node.id, branch: 'next', title: '',
  }));
  return autoLayout(process);
}

export function demoAutomation(stageIds: string[]): Automation {
  const process = createAutomation();
  process.name = 'Проверка нового кандидата';
  process.nodes = [];
  process.edges = [];
  const add = (kind: BlockKind, title: string, x: number, y: number) => {
    const node = createNode(kind, { x, y });
    node.title = title;
    process.nodes.push(node);
    return node;
  };
  const link = (source: string, target: string, branch = 'next') =>
    process.edges.push({ id: crypto.randomUUID(), source, target, branch, title: '' });
  const start = add('start', 'Начало', 360, 0);
  const trigger = add('trigger', 'Создан новый лид', 360, 160);
  const contacts = add('condition', 'Есть контактные данные?', 360, 320);
  contacts.config.condition = {
    id: crypto.randomUUID(),
    type: 'group',
    mode: 'or',
    children: ['phone', 'email'].map((field) => ({
      id: crypto.randomUUID(),
      type: 'rule',
      field,
      operator: 'filled',
      value: '',
    })),
  };
  const missing = add('action', 'Запросить контакты', 0, 500);
  missing.config = { action: 'task', message: 'Связаться с кандидатом и заполнить контакты' };
  const resume = add('condition', 'Есть резюме?', 600, 500);
  resume.config.condition!.children[0] = {
    id: crypto.randomUUID(),
    type: 'rule',
    field: 'resume',
    operator: 'filled',
    value: '',
  };
  const request = add('action', 'Запросить резюме', 960, 680);
  request.config = { action: 'task', message: 'Запросить резюме кандидата' };
  const transition = add('stage-transition', 'Передать на следующий этап', 360, 680);
  transition.config.stageId = stageIds[1] ?? stageIds[0];
  const split = add('parallel-split', 'Подготовить обработку', 360, 840);
  const assign = add('action', 'Назначить HR', 180, 1000);
  assign.config = { action: 'assign-owner', owner: 'Анна Смирнова' };
  const notify = add('action', 'Сообщить о кандидате', 540, 1000);
  notify.config = { action: 'notify', message: 'Кандидат готов к следующему этапу' };
  const join = add('parallel-join', 'Дождаться обеих веток', 360, 1160);
  split.config.joinId = join.id;
  const check = add('condition', 'HR назначен?', 360, 1320);
  check.config.condition!.children[0] = {
    id: crypto.randomUUID(),
    type: 'rule',
    field: 'owner',
    operator: 'filled',
    value: '',
  };
  const issue = add('action', 'Проверить назначение', 720, 1480);
  issue.config = { action: 'task', message: 'Проверить назначение HR' };
  const end = add('end', 'Завершение', 360, 1660);
  link(start.id, trigger.id);
  link(trigger.id, contacts.id);
  link(contacts.id, missing.id, 'false');
  link(missing.id, end.id);
  link(contacts.id, resume.id, 'true');
  link(resume.id, request.id, 'false');
  link(request.id, end.id);
  link(resume.id, transition.id, 'true');
  link(transition.id, split.id);
  link(split.id, assign.id);
  link(split.id, notify.id);
  link(assign.id, join.id);
  link(notify.id, join.id);
  link(join.id, check.id);
  link(check.id, end.id, 'true');
  link(check.id, issue.id, 'false');
  link(issue.id, end.id);
  return process;
}
export function autoLayout(process: Automation): Automation {
  const incoming = new Map(
    process.nodes.map((node) => [node.id, process.edges.filter((edge) => edge.target === node.id).length]),
  );
  const ranks = new Map<string, number>();
  const queue = process.nodes.filter((node) => incoming.get(node.id) === 0).map((node) => node.id);
  for (let index = 0; index < queue.length; index++) {
    const id = queue[index];
    for (const edge of process.edges.filter((item) => item.source === id)) {
      ranks.set(edge.target, Math.max(ranks.get(edge.target) ?? 0, (ranks.get(id) ?? 0) + 1));
      incoming.set(edge.target, (incoming.get(edge.target) ?? 1) - 1);
      if (incoming.get(edge.target) === 0) queue.push(edge.target);
    }
  }
  const rows = new Map<number, number>();
  const heights = new Map<number, number>();
  for (const node of process.nodes) {
    const rank = ranks.get(node.id) ?? 0;
    const height =
      node.kind === 'automation'
        ? 160 + (Math.min(node.config.triggers?.length ?? 0, 4) + Math.min(node.config.actions?.length ?? 0, 3)) * 24
        : 180;
    heights.set(rank, Math.max(heights.get(rank) ?? 0, height));
  }
  const rowY = new Map<number, number>();
  let y = 0;
  for (const rank of [...heights.keys()].sort((a, b) => a - b)) {
    rowY.set(rank, y);
    y += heights.get(rank)! + 80;
  }
  return {
    ...process,
    nodes: process.nodes.map((node) => {
      const rank = ranks.get(node.id) ?? 0;
      const column = rows.get(rank) ?? 0;
      rows.set(rank, column + 1);
      return { ...node, position: { x: column * 340, y: rowY.get(rank) ?? 0 } };
    }),
  };
}
export function demoLeads(stageId: string): TestLead[] {
  return [
    {
      id: 'ready',
      name: 'Кандидат с резюме',
      fields: {
        name: 'Мария Иванова',
        phone: '+7 900 100-20-30',
        email: 'maria@example.test',
        age: 25,
        resume: 'resume.pdf',
        documents: 'Паспорт',
        owner: '',
        status: 'Новый',
      },
      stageId,
      tasks: [],
      notifications: [],
    },
    {
      id: 'no-contacts',
      name: 'Без контактов',
      fields: {
        name: 'Иван Петров',
        phone: '',
        email: '',
        age: 22,
        resume: '',
        documents: '',
        owner: '',
        status: 'Новый',
      },
      stageId,
      tasks: [],
      notifications: [],
    },
    {
      id: 'no-resume',
      name: 'Без резюме',
      fields: {
        name: 'Анна Соколова',
        phone: '+7 900 100-40-50',
        email: '',
        age: 28,
        resume: '',
        documents: '',
        owner: '',
        status: 'Новый',
      },
      stageId,
      tasks: [],
      notifications: [],
    },
  ];
}
