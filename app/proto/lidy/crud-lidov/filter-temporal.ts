/** Календарная дата без зависимости от часового пояса браузера. */
export function validFilterDate(value: string): boolean {
  const time = Date.parse(value + 'T00:00:00Z');
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(time)
    && new Date(time).toISOString().slice(0, 10) === value;
}

/** Минуты суток либо минуты Unix. Даты без смещения задаются по Москве. */
export function filterMinute(type: 'time' | 'datetime', value: string): number | undefined {
  if (type === 'time') {
    const match = /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d(?:\.\d+)?)?$/.exec(value);
    return match ? Number(match[1]) * 60 + Number(match[2]) : undefined;
  }
  if (!/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)?$/.test(value)
    || !validFilterDate(value.slice(0, 10))) return undefined;
  const zoned = /(?:Z|[+-]\d{2}:\d{2})$/.test(value) ? value : value + '+03:00';
  const time = Date.parse(zoned);
  return Number.isFinite(time) ? Math.floor(time / 60_000) : undefined;
}

export function dateTimeFilterInput(value: string): string {
  const minute = filterMinute('datetime', value);
  return minute === undefined ? '' : new Date(minute * 60_000 + 3 * 60 * 60_000).toISOString().slice(0, 16);
}

export function dateTimeFilterValue(input: string): string {
  return input ? input + ':00+03:00' : '';
}
