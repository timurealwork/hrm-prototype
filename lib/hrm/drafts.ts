import type { Draft } from './model.ts';
export const emptyDraft = (): Draft => ({ name: '', phone: '', telegram: '', email: '', city: '', source: '' });
