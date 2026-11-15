import { blockCatalog, type BlockKind } from './model.ts';

export type LibraryCategory = { title: string; kinds: readonly BlockKind[] };

export type LibraryView = {
  mode: 'browse' | 'list';
  /** Home-only direct add/drag kinds (e.g. «Блок процесса» / lead). Empty in list mode. */
  primaryKinds: BlockKind[];
  /** Browse: section navigators. List: categories that still have matching kinds. */
  categories: LibraryCategory[];
};

/** Trim, lowercase (ru-RU), and fold ё→е so library search matches typed variants. */
export function normalizeLibraryQuery(query: string): string {
  return query.trim().toLocaleLowerCase('ru-RU').replaceAll('ё', 'е');
}

export function matchesLibraryTitle(title: string, query: string): boolean {
  const normalizedQuery = normalizeLibraryQuery(query);
  if (!normalizedQuery) return true;
  return normalizeLibraryQuery(title).includes(normalizedQuery);
}

/**
 * Derive visible library categories.
 * - Browse (empty/whitespace query, no section): primary «Блок процесса» kinds for direct add/drag
 *   + navigators for other sections (not the primary category itself).
 * - List: category and/or query → only categories that still have matching kinds.
 */
export function filterLibraryCategories(
  categories: readonly LibraryCategory[],
  query: string,
  selectedCategory: string | null,
): LibraryView {
  if (!selectedCategory && !normalizeLibraryQuery(query)) {
    const primary = categories.find((category) => category.title === 'Блок процесса');
    return {
      mode: 'browse',
      primaryKinds: primary ? [...primary.kinds] : [],
      categories: categories.filter((category) => category.title !== 'Блок процесса'),
    };
  }
  const scoped = categories.filter(
    (category) => !selectedCategory || category.title === selectedCategory,
  );
  return {
    mode: 'list',
    primaryKinds: [],
    categories: scoped
      .map((category) => ({
        title: category.title,
        kinds: category.kinds.filter((kind) =>
          matchesLibraryTitle(blockCatalog[kind].title, query),
        ),
      }))
      .filter((category) => category.kinds.length > 0),
  };
}
