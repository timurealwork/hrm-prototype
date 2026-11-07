import type { ConditionOperator } from '@/app/proto/lidy/crud-lidov/conditions';
import type { FilterField } from '@/app/proto/lidy/crud-lidov/filter-model';

export function filterValuePrompt(field: FilterField, operator: ConditionOperator): string {
  if (operator === 'in' || operator === 'notin') return field.type === 'employee' ? 'Выберите сотрудников' : 'Выберите значения';
  switch (field.type) {
    case 'boolean': return 'Выберите ответ';
    case 'enum': case 'choice': return 'Выберите значение';
    case 'employee': return 'Выберите сотрудника';
    case 'number': return 'Введите число';
    case 'date': return 'Выберите дату';
    case 'time': return 'Укажите время';
    case 'datetime': return 'Укажите дату и время';
    case 'masked': return /phone/i.test(field.key) || field.mask?.startsWith('+7') ? 'Введите номер телефона' : 'Введите значение по формату';
    case 'email': return operator === 'contains' || operator === 'notcontains' ? 'Введите адрес почты или его часть' : 'Введите адрес почты';
    case 'url': return operator === 'contains' || operator === 'notcontains' ? 'Введите ссылку или её часть' : 'Введите ссылку';
    default:
      if (field.key === 'name') return operator === 'contains' || operator === 'notcontains' ? 'Введите имя или часть имени' : 'Введите полное имя';
      return operator === 'contains' || operator === 'notcontains' ? 'Введите текст для поиска' : 'Введите точное значение';
  }
}
