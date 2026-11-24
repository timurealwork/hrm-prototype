import { taskScheduleIssues } from './task-schedule.ts';
import {
  blockCatalog,
  entryNodes,
  fields,
  operators,
  ports,
  inputPorts,
  executionKind,
  operatorsForType,
  defaultOutputPorts,
  hasOutputBranches,
  outputBranch,
  waitDurationSeconds,
  type Automation,
  type BlockKind,
  type BlockConfig,
  type ConditionGroup,
  type Issue,
  type ProcessField,
} from './model.ts';
import { validateFieldValue } from '../hrm/custom-fields.ts';
import { fieldWaitIssue } from './field-wait.ts';
import { fieldActivationIssue } from './field-activation.ts';

export function validateConditions(group: ConditionGroup, depth = 0, processFields: ProcessField[] = fields, stageIds?: string[]): string[] {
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
    if (rule.type === 'group') return validateConditions(rule, depth + 1, processFields, stageIds);
    const field = processFields.find((item) => item.value === rule.field);
    if (!field || !operators.some((item) => item.value === rule.operator) || !operatorsForType(field.type).includes(rule.operator))
      return ['Выберите поле и оператор.'];
    if (['filled', 'empty'].includes(rule.operator)) return [];
    if (!rule.value.trim()) return ['Укажите значение условия.'];
    // Runtime reads the funnel stage for this field even when the field catalog maps the same key to the employment enum.
    if (rule.field === 'stage' || field.type === 'stage') {
      if (stageIds && (['in', 'notin'].includes(rule.operator) ? rule.value.split(',').map(value => value.trim()) : [rule.value]).some(value => !stageIds.includes(value))) return ['Этап в условии удалён или недоступен; выберите существующий этап.'];
      return [];
    }
    if (
      ['gt', 'gte', 'lt', 'lte'].includes(rule.operator) &&
      (['number', 'money'].includes(field.type) && !Number.isFinite(Number(rule.value)))
    )
      return ['Числовое сравнение требует числовое поле и значение.'];
    if (field.type === 'number' && !Number.isFinite(Number(rule.value)))
      return ['Укажите числовое значение.'];
    if (field.definition && ['date', 'datetime', 'time', 'boolean', 'enum', 'choice', 'email', 'url'].includes(field.type)) {
      const values = ['in', 'notin'].includes(rule.operator) ? rule.value.split(',').map(value => value.trim()) : [rule.value];
      for (const value of values) {
        const error = validateFieldValue({ ...field.definition, multiple: false, required: false }, field.type === 'boolean' ? value === 'true' ? true : value === 'false' ? false : value : value, false);
        if (error) return [error];
      }
    }
    return [];
  });
}
export function connectionIssue(
  process: Automation,
  source: string,
  target: string,
  branch: string,
  excluding?: string,
  targetPort?: string,
): string {
  const from = process.nodes.find((node) => node.id === source);
  const to = process.nodes.find((node) => node.id === target);
  if (!from || !to) return 'У связи отсутствует блок.';
  if (source === target) return 'Блок нельзя соединить с самим собой.';
  if (!ports(from).some((port) => port.id === branch) || to.kind === 'start')
    return 'Несовместимые точки подключения.';
  if (!inputPorts(to).some(port => port.id === (targetPort ?? 'input'))) return 'Вход отсутствует или недоступен для этого типа блока.';
  const others = process.edges.filter((edge) => edge.id !== excluding);
  if (others.some((edge) => edge.source === source && edge.target === target && edge.branch === branch))
    return 'Такая связь уже существует.';
  if (
    (from.kind !== 'parallel-split' || !!from.outputs) &&
    others.some((edge) => edge.source === source && edge.branch === branch)
  )
    return 'Этот выход уже подключён. Измените существующую связь.';
  if (targetPort && to.kind === 'parallel-join' && to.inputs && others.some(edge => edge.target === target && (edge.targetPort ?? 'input') === targetPort)) return 'Этот вход уже подключён.';
  const visited = new Set<string>();
  function reaches(id: string): boolean { if (id === source) return true; if (visited.has(id)) return false; visited.add(id); return others.filter(edge => edge.source === id).some(edge => reaches(edge.target)); }
  if (reaches(target)) return 'Обнаружен цикл. Обратная связь недопустима.';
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
  if (process.entryNodeId) {
    const entry = starts[0];
    if (entry && !['lead', 'start', 'trigger', 'automation', 'lead-created', 'field-changed', 'stage-changed'].includes(entry.kind)) add('Выберите событийный блок как точку запуска.', entry.id);
    if (entry && process.edges.some(edge => edge.target === entry.id)) add('Точка запуска не может иметь входящие связи.', entry.id);
    if (entry?.kind === 'lead' && !entry.config.activation && !entry.config.groups?.some(group => group.condition?.children.length || group.actions.length)) add('Выберите триггер точки запуска.', entry.id);
  }
  for (const node of process.nodes) if (node.kind === 'lead' && node.config.activation?.event === 'lead-created' && starts[0]?.id !== node.id) add('«Создан лид» доступен только в точке запуска.', node.id);
  if (starts.length !== 1)
    add('Укажите одну точку запуска — начало или триггер без входящих связей.', starts[0]?.id);
  if (!process.nodes.some((node) => node.kind === 'end')) add('Добавьте блок «Завершение».');
  for (const edge of process.edges) {
    const message = connectionIssue(process, edge.source, edge.target, edge.branch, edge.id, edge.targetPort);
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
    if (node.kind === 'parallel-split' && node.outputs && node.outputs.length < 2) fail('добавьте минимум два выхода.');
    if (node.kind === 'parallel-join' && node.inputs && node.inputs.length < 2) fail('добавьте минимум два входа.');
    for (const list of [inputPorts(node), ports(node)]) {
      if (new Set(list.map(port => port.id)).size !== list.length || list.some(port => !port.id || !port.title.trim())) fail('порты должны иметь уникальные ID и названия.');
    }
    if (node.inputs?.length && ['start', 'lead-created', 'field-changed', 'stage-changed'].includes(node.kind)) fail('точка запуска не принимает входы.');
    if (node.outputs?.length && node.kind === 'end') fail('завершение не имеет выходов.');
    if (node.inputs && !node.inputs.length && inputPorts({ ...node, inputs: undefined }).length && node.id !== starts[0]?.id) fail('добавьте минимум один вход.');
    if (node.outputs && !node.outputs.length && defaultOutputPorts(node).length) fail('добавьте минимум один выход.');
    if (hasOutputBranches(node)) for (const port of ports(node)) {
      if (!defaultOutputPorts(node).some(branch => branch.id === outputBranch(node, port.id))) fail(`выберите результат для выхода «${port.title}».`);
    }
    if (node.kind === 'lead') for (const group of node.config.groups ?? []) {
      if (group.outputPortId && !ports(node).some(port => port.id === group.outputPortId && outputBranch(node, port.id) !== 'default')) fail(`выход группы «${group.title}» удалён; выберите существующий выход.`);
    }
    if (node.kind === 'parallel-join' && node.inputs) for (const port of node.inputs) if (!process.edges.some(edge => edge.target === node.id && (edge.targetPort ?? 'input') === port.id)) fail(`подключите вход «${port.title}».`);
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
  const originalKind = kind;
  kind = executionKind(kind);
  const fail = (message: string) => messages.push(message);
  const validField = (field?: string) => processFields.some((item) => item.value === field);
  if (kind === 'lead') {
    if (config.standard && !config.groups?.length) fail('добавьте группу действий.');
    if (config.onNoMatch && !['else', 'wait'].includes(config.onNoMatch)) fail('выберите поведение при невыполненных условиях.');
    if (config.activation) {
      if (!['lead-created', 'field-changed', 'stage-changed'].includes(config.activation.event)) fail('выберите поддерживаемый триггер.');
      for (const message of configIssues('trigger', config.activation, stageIds, processFields)) fail(`Триггер: ${message}`);
      if (config.activation.event === 'field-changed' && config.activation.field === 'stage') fail('для этапа используйте триггер «Смена этапа».');
      if (config.activation.fieldMode && !['filled', 'changed'].includes(config.activation.fieldMode)) fail('выберите режим проверки поля.');
      if (config.activation.event === 'field-changed' && config.activation.fieldCondition) {
        const field = processFields.find(item => item.value === config.activation?.field);
        const issue = field && fieldActivationIssue(config.activation, field);
        if (issue) fail(`Триггер: ${issue}`);
      }
    }
    if (config.groupMode && !['first', 'all'].includes(config.groupMode)) fail('выберите режим выполнения групп.');
    if (!config.groups?.length) fail('добавьте группу действий.');
    const groups = config.groups ?? [];
    if (new Set(groups.map(group => group.id)).size !== groups.length || groups.some(group => !group.id)) fail('идентификаторы групп должны быть уникальными.');
    if (new Set(groups.map(group => group.outputId)).size !== groups.length || groups.some(group => !group.outputId || group.outputId === 'default')) fail('выходы групп должны быть уникальными.');
    for (const group of groups) {
      if (!group.title.trim()) fail('назовите группу и её выход.');
      if (group.condition?.children.length) for (const message of validateConditions(group.condition, 0, processFields, stageIds)) fail(`${group.title}: ${message}`);
      for (const [index, action] of group.actions.entries()) {
        const actionKind = action.action === 'task' || action.action === 'notify' ? action.action : 'action';
        for (const message of configIssues(actionKind, action, stageIds, processFields)) fail(`${group.title}, действие ${index + 1}: ${message}`);
      }
    }
  }
  if (kind === 'end') {
    if (config.finishMode === 'funnel' && (!config.targetFunnelId || !config.targetStageId)) fail('выберите целевую воронку и этап.');
    if (config.finishMode === 'process' && !config.targetProcessId) fail('выберите целевой процесс.');
  }
  if (originalKind === 'wait-field') {
    const issue = fieldWaitIssue(config, processFields.find(field => field.value === config.field));
    if (issue) fail(issue);
  }
  if (originalKind === 'parallel-join' && config.joinMode && !['and', 'or'].includes(config.joinMode)) fail('выберите И или ИЛИ.');
  if (kind === 'trigger') {
    if (!config.event) fail('выберите событие.');
    if (config.event === 'stage-changed') {
      if (config.fromStageId && !stageIds.includes(config.fromStageId)) fail('исходный этап события удалён или недоступен.');
      if (config.stageId && !stageIds.includes(config.stageId)) fail('целевой этап события удалён или недоступен.');
    }
    if (['field-changed', 'field-filled'].includes(config.event ?? '') && !validField(config.field))
      fail('выберите поле события.');
    if (config.event === 'time' && !Number.isFinite(Date.parse(config.scheduledAt ?? '')))
      fail('укажите время запуска.');
  }
  if (kind === 'condition')
    for (const message of config.condition ? validateConditions(config.condition, 0, processFields, stageIds) : ['Настройте условие.'])
      fail(message);
  if (kind === 'switch') {
    if (!validField(config.field)) fail('выберите поле.');
    if (!config.cases?.length || config.cases.some((item) => !item.title.trim() || !item.value.trim()))
      fail('заполните варианты ветвления.');
    if (new Set(config.cases?.map((item) => item.value)).size !== config.cases?.length)
      fail('значения вариантов повторяются.');
    if (config.field === 'stage' && config.cases?.some(item => !stageIds.includes(item.value))) fail('этап варианта удалён или недоступен.');
  }
  if (kind === 'action') {
    if (!config.action) fail('выберите действие.');
    if (config.action === 'set-field') {
      if (!validField(config.field)) fail('выберите поле.');
      if (config.field === 'age' && (config.typedValue !== undefined ? typeof config.typedValue !== 'number' || !Number.isFinite(config.typedValue) : !config.value?.trim() || !Number.isFinite(Number(config.value))))
        fail('возраст должен быть числом.');
      if (config.field === 'stage' && !stageIds.includes(config.value ?? ''))
        fail('выберите существующий этап.');
      const definition = processFields.find(field => field.value === config.field)?.definition;
      if (definition && (config.typedValue !== undefined || definition.source === 'custom')) {
        const error = validateFieldValue(definition, config.typedValue !== undefined ? config.typedValue : config.value, false);
        if (error) fail(error);
      }
    }
    if (config.action === 'assign-owner' && !config.owner?.trim()) fail('укажите ответственного.');
    if (['task', 'notify'].includes(config.action ?? '') && !config.message?.trim() && !config.subject?.trim())
      fail('введите текст действия.');
    if (originalKind === 'notify' && (!config.recipient?.trim() || !config.subject?.trim() || !config.message?.trim())) fail('укажите получателя, заголовок и текст уведомления.');
    if (originalKind === 'task') {
      if (!config.subject?.trim() || !config.owner?.trim() || !config.creator?.trim()) fail('укажите название, постановщика и исполнителя задачи.');
      if (config.plannedMinutes !== undefined && (!Number.isFinite(config.plannedMinutes) || config.plannedMinutes < 0)) fail('плановое время не может быть отрицательным.');
      for (const date of [config.startsAt, config.endsAt]) if (date && !Number.isFinite(Date.parse(date))) fail('укажите корректную дату задачи.');
      if (config.startsAt && config.endsAt && config.startsAt > config.endsAt) fail('окончание задачи раньше начала.');
    }
    if (originalKind === 'task' || config.action === 'task') {
      const schedule = taskScheduleIssues(config);
      if (schedule.creation) fail(`«Когда создать задачу». ${schedule.creation}`);
      if (schedule.deadline) fail(`«Крайний срок». ${schedule.deadline}`);
    }
  }
  if (
    (kind === 'stage-transition' || config.action === 'stage-transition') &&
    !stageIds.includes(config.stageId ?? '')
  )
    fail('целевой этап отсутствует в воронке.');
  if (kind === 'trigger' && config.event === 'stage-changed') {
    if (config.fromStageId && !stageIds.includes(config.fromStageId)) fail('исходный этап отсутствует.');
    if (config.stageId && !stageIds.includes(config.stageId)) fail('целевой этап отсутствует.');
  }
  for (const text of [config.message, config.subject]) for (const match of text?.matchAll(/\{\{([^}]+)\}\}/g) ?? []) if (!['lead.id', 'process.name', 'run.id'].includes(match[1]) && !validField(match[1])) fail(`поле подстановки «${match[1]}» отсутствует.`);
  if (kind === 'wait') {
    if (!['duration', 'date', 'condition', 'event'].includes(config.waitMode ?? '')) fail('выберите режим ожидания.');
    if (config.waitMode === 'date' && !Number.isFinite(Date.parse(config.scheduledAt ?? ''))) fail('укажите дату ожидания.');
    if (config.waitMode === 'condition') for (const message of config.condition ? validateConditions(config.condition, 0, processFields, stageIds) : ['Настройте условие ожидания.']) fail(message);
    if (config.waitMode === 'duration') {
      const duration = waitDurationSeconds(config);
      if (duration === undefined || !Number.isFinite(duration) || duration <= 0
        || config.durationSeconds !== undefined && !Number.isSafeInteger(duration))
        fail('укажите положительную длительность ожидания.');
    }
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
      for (const message of configIssues(action.action === 'task' || action.action === 'notify' ? action.action : 'action', action, stageIds, processFields))
        fail(`Действие ${index + 1}: ${message}`);
  }
  return messages;
}
