const hhPlacements = [
  { id: 'upi-elabuga-01', vacancyId: 'example-upi-vacancy', channel: 'hh.ru', city: 'Елабуга', title: 'Младший специалист по отчётности' },
  { id: 'upi-chelny-02', vacancyId: 'example-upi-vacancy', channel: 'hh.ru', city: 'Набережные Челны', title: 'Специалист по производственной отчётности' },
  { id: 'ssr-backend', vacancyId: 'example-ssr-backend-vacancy', channel: 'hh.ru', city: 'Елабуга', title: 'Младший backend-разработчик' },
  { id: 'ssr-qa', vacancyId: 'example-ssr-qa-vacancy', channel: 'hh.ru', city: 'Набережные Челны', title: 'Младший специалист по тестированию' },
];

export const examplePlacements = [
  ...hhPlacements,
  ...hhPlacements.filter(ad => ad.id !== 'upi-chelny-02').map(ad => ({
    ...ad,
    id: ad.id + '-avito',
    channel: 'Авито',
  })),
];

export const publicationPlatforms = [
  { id: 'hh', channel: 'hh.ru' },
  { id: 'avito', channel: 'Авито' },
] as const;

export function cities(value = '') {
  return [...new Set(value.split(',').map(city => city.trim()).filter(Boolean))];
}

function placementSearchText(title: string, city: string) {
  return [title, city].map(part => part.trim()).filter(Boolean).join(' ');
}

export function headHunterVacancyUrl(title: string, city: string) {
  return `https://hh.ru/search/vacancy?text=${encodeURIComponent(placementSearchText(title, city))}`;
}

export function avitoVacancyUrl(title: string, city: string) {
  return `https://www.avito.ru/all/vakansii?q=${encodeURIComponent(placementSearchText(title, city))}`;
}

export function placementExternalLink(ad: { channel: string; title: string; city: string }) {
  if (ad.channel === 'hh.ru') return { href: headHunterVacancyUrl(ad.title, ad.city), label: 'Открыть на hh.ru' };
  if (ad.channel === 'Авито') return { href: avitoVacancyUrl(ad.title, ad.city), label: 'Открыть на Авито' };
  return null;
}


export function readSavedPlacements(vacancyId: string): typeof examplePlacements {
  try {
    const saved = JSON.parse(localStorage.getItem('hrm.vacancy-workspace.' + vacancyId) ?? '{}');
    return Array.isArray(saved.placements) ? saved.placements : [];
  } catch {
    return [];
  }
}
