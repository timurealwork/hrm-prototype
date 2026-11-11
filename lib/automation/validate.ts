import {
  blockCatalog,
  entryNodes,
  fields,
  operators,
  ports,
  type Automation,
  type BlockKind,
  type BlockConfig,
  type ConditionGroup,
  type Issue,
  type ProcessField,
} from './model.ts';

export function validateConditions(group: ConditionGroup, depth = 0): string[] {
  if (depth > 8) return ['Вложенность условий превышает 8 уровней.'];
  if (
    !group ||
    group.type !== 'group' ||
    !['and', 'or'].includes(group.mode) ||
    !Array.isArray(group.children) ||
    !group.children.length
  )
    return ['Заполните группу условий.'];
  return group.children.flatMap((rule) => {
    if (rule.type === 'group') return validateConditions(rule, depth + 1);
    const field = fields.find((item) => item.value === rule.field);
    if (!field || !operators.some((item) => item.value === rule.operator))
      return ['Выберите поле и оператор.'];
    if (['filled', 'empty'].includes(rule.operator)) return [];
    if (!rule.value.trim()) return ['Укажите значение условия.'];
    if (
      ['gt', 'lt'].includes(rule.operator) &&
      (field.type !== 'number' || !Number.isFinite(Number(rule.value)))
    )
      return ['Числовое сравнение требует числовое поле и значение.'];
    if (field.type === 'number' && !Number.isFinite(Number(rule.value)))
      return ['Укажите числовое значение.'];
    return [];
  });
}
export function connectionIssue(
  process: Automation,
  source: string,
  target: string,
  branch: string,
  excluding?: string,
): string {
  const from = process.nodes.find((node) => node.id === source);
  const to = process.nodes.find((node) => node.id === target);
  if (!from || !to) return 'У связи отсутствует блок.';
  if (source === target) return 'Блок нельзя соединить с самим собой.';
  if (!ports(from).some((port) => port.id === branch) || to.kind === 'start')
    return 'Несовместимые точки подключения.';
  const others = process.edges.filter((edge) => edge.id !== excluding);
  if (others.some((edge) => edge.source === source && edge.target === target && edge.branch === branch))
    return 'Такая связь уже существует.';
  if (
    from.kind !== 'parallel-split' &&
    others.some((edge) => edge.source === source && edge.branch === branch)
  )
    return 'Этот выход уже подключён. Измените существующую связь.';
  return '';
}
export function validateAutomation(
  process: Automation,
  stageIds: string[],
  processFields: ProcessField[] = process.example?.fields ?? fields,
): Issue[] {
  const issues: Issue[] = [];
  function add(message: string, nodeId?: string, edgeId?: string) {
    issues.push({ message, nodeId, edgeId });
  }
  if (!process.name.trim()) add('Введите название процесса.');
  if (new Set(process.nodes.map((node) => node.id)).size !== process.nodes.length)
    add('Идентификаторы блоков повторяются.');
  if (new Set(process.edges.map((edge) => edge.id)).size !== process.edges.length)
    add('Идентификаторы связей повторяются.');
  if (process.sourceStageId && !stageIds.includes(process.sourceStageId))
    add('Этап запуска удалён из воронки.');
  const starts = entryNodes(process);
  if (starts.length !== 1)
    add('Укажите одну точку запуска — начало или триггер без входящих связей.', starts[0]?.id);
  if (!process.nodes.some((node) => node.kind === 'end')) add('Добавьте блок «Завершение».');
  for (const edge of process.edges) {
    const message = connectionIssue(process, edge.source, edge.target, edge.branch, edge.id);
    if (message) add(message, edge.source, edge.id);
  }
  const byId = new Map(process.nodes.map((node) => [node.id, node]));
  const outgoing = (id: string) => process.edges.filter((edge) => edge.source === id);
  const reachable = new Set<string>();
  function visit(id: string) {
    if (reachable.has(id)) return;
    reachable.add(id);
    outgoing(id).forEach((edge) => visit(edge.target));
  }
  starts.forEach((node) => visit(node.id));
  const visiting = new Set<string>();
  const visited = new Set<string>();
  function cycle(id: string) {
    if (visiting.has(id)) {
      add('Обнаружен цикл. Удалите обратную связь перед симуляцией.', id);
      return;
    }
    if (visited.has(id)) return;
    visited.add(id);
    visiting.add(id);
    outgoing(id).forEach((edge) => cycle(edge.target));
    visiting.delete(id);
  }
  process.nodes.forEach((node) => cycle(node.id));

  for (const node of process.nodes) {
    const fail = (message: string) =>
      add(`${node.title || blockCatalog[node.kind].title} — ${message}`, node.id);
    const config = node.config;
    if (!node.title.trim()) fail('введите название блока.');
    if (![node.position.x, node.position.y].every(Number.isFinite)) fail('некорректное положение.');
    if (!reachable.has(node.id)) fail('блок недостижим от начала.');
    for (const port of ports(node))
      if (!outgoing(node.id).some((edge) => edge.branch === port.id))
        fail(`подключите выход «${port.title}».`);
    for (const message of configIssues(node.kind, config, stageIds, processFields)) fail(message);
    if (node.kind === 'parallel-split') {
      if (outgoing(node.id).length < 2) fail('подключите минимум две ветви.');
      if (byId.get(config.joinId ?? '')?.kind !== 'parallel-join') fail('выберите блок объединения ветвей.');
      // Every path of each branch must reach the designated barrier.
      function reachesJoin(id: string, seen: Set<string>): boolean {
        if (id === config.joinId) return true;
        if (seen.has(id) || !byId.has(id)) return false;
        const next = new Set(seen).add(id);
        const links = outgoing(id);
        return links.length > 0 && links.every((edge) => reachesJoin(edge.target, next));
      }
      if (config.joinId && outgoing(node.id).some((edge) => !reachesJoin(edge.target, new Set([node.id]))))
        fail('каждая ветка должна достигать выбранного объединения.');
    }
    if (
      node.kind === 'parallel-join' &&
      !process.nodes.some((other) => other.kind === 'parallel-split' && other.config.joinId === node.id)
    )
      fail('блок не связан с параллельным разветвлением.');
  }
  // Check nesting independently from geometric layout and incoming edge counts.
  const contexts = new Set<string>();
  function checkContext(id: string, stack: string[]) {
    if (stack.length > process.nodes.length) return;
    const key = JSON.stringify([id, stack]);
    if (contexts.has(key)) return;
    contexts.add(key);
    const node = byId.get(id);
    if (!node) return;
    let nextStack = stack;
    if (node.kind === 'parallel-split' && node.config.joinId) nextStack = [...stack, node.config.joinId];
    if (node.kind === 'parallel-join') {
      if (stack.at(-1) !== id) {
        add('Объединение не соответствует текущей параллельной ветке.', id);
        return;
      }
      nextStack = stack.slice(0, -1);
    }
    if (node.kind === 'end' && stack.length) add('Ветка завершается до объединения.', id);
    outgoing(id).forEach((edge) => checkContext(edge.target, nextStack));
  }
  if (!issues.some((issue) => issue.message.includes('цикл')))
    starts.forEach((node) => checkContext(node.id, []));
  return issues;
}

function configIssues(
  kind: BlockKind,
  config: BlockConfig,
  stageIds: string[],
  processFields: ProcessField[],
): string[] {
  const messages: string[] = [];
  const fail = (message: string) => messages.push(message);
  const validField = (field?: string) => fields.some((item) => item.value === field);
  if (kind === 'trigger') {
    if (!config.event) fail('выберите событие.');
    if (['field-changed', 'field-filled'].includes(config.event ?? '') && !validField(config.field))
      fail('выберите поле события.');
    if (config.event === 'time' && !Number.isFinite(Date.parse(config.scheduledAt ?? '')))
      fail('укажите время запуска.');
  }
  if (kind === 'condition')
    for (const message of config.condition ? validateConditions(config.condition) : ['Настройте условие.'])
      fail(message);
  if (kind === 'switch') {
    if (!validField(config.field)) fail('выберите поле.');
    if (!config.cases?.length || config.cases.some((item) => !item.title.trim() || !item.value.trim()))
      fail('заполните варианты ветвления.');
    if (new Set(config.cases?.map((item) => item.value)).size !== config.cases?.length)
      fail('значения вариантов повторяются.');
  }
  if (kind === 'action') {
    if (!config.action) fail('выберите действие.');
    if (config.action === 'set-field') {
      if (!validField(config.field)) fail('выберите поле.');
      if (config.field === 'age' && (!config.value?.trim() || !Number.isFinite(Number(config.value))))
        fail('возраст должен быть числом.');
      if (config.field === 'stage' && !stageIds.includes(config.value ?? ''))
        fail('выберите существующий этап.');
    }
    if (config.action === 'assign-owner' && !config.owner?.trim()) fail('укажите ответственного.');
    if (['task', 'notify'].includes(config.action ?? '') && !config.message?.trim())
      fail('введите текст действия.');
  }
  if (
    (kind === 'stage-transition' || config.action === 'stage-transition') &&
    !stageIds.includes(config.stageId ?? '')
  )
    fail('целевой этап отсутствует в воронке.');
  if (kind === 'wait') {
    if (!['duration', 'event'].includes(config.waitMode ?? '')) fail('выберите режим ожидания.');
    if (config.waitMode === 'duration' && (!Number.isFinite(config.minutes) || config.minutes! <= 0))
      fail('укажите положительное число минут.');
    if (config.waitMode === 'event' && !config.event) fail('выберите ожидаемое событие.');
  }
  if (kind === 'approval' && (!config.owner?.trim() || !config.message?.trim()))
    fail('укажите согласующего и запрос.');
  if (kind === 'automation') {
    if (config.triggerMode !== undefined && !['and', 'or'].includes(config.triggerMode))
      fail('выберите правило объединения триггеров.');
    if (!config.triggers?.length) fail('добавьте хотя бы один триггер.');
    if (!config.actions?.length) fail('добавьте хотя бы одно действие.');
    for (const [index, trigger] of (config.triggers ?? []).entries()) {
      if (config.triggerMode || trigger.event === 'field-filled') {
        if (trigger.event !== 'field-filled' || !processFields.some((field) => field.value === trigger.field))
          fail(`Триггер ${index + 1}: выберите поле для проверки заполненности.`);
      } else {
        for (const message of configIssues('trigger', trigger, stageIds, processFields))
          fail(`Триггер ${index + 1}: ${message}`);
      }
    }
    for (const [index, action] of (config.actions ?? []).entries())
      for (const message of configIssues('action', action, stageIds, processFields))
        fail(`Действие ${index + 1}: ${message}`);
  }
  return messages;
}
