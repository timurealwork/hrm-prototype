export const directionCategories = [
  { value: "ux-ui", label: "UX/UI" },
  { value: "frontend", label: "Frontend" },
  { value: "backend", label: "Backend" },
] as const;

export type DirectionCategory = (typeof directionCategories)[number]["value"];

export type Direction = {
  id: string;
  title: string;
  description: string;
  category: DirectionCategory;
  detail?: { title: string; description: string };
};

export type DirectionDraft = Pick<
  Direction,
  "title" | "description" | "category"
>;

export function filterDirections(
  directions: readonly Direction[],
  category: DirectionCategory,
  search: string,
  onlyWithDetail: boolean
): Direction[] {
  const query = search.trim().toLocaleLowerCase();
  return directions.filter(
    (direction) =>
      direction.category === category &&
      (!onlyWithDetail || direction.detail !== undefined) &&
      `${direction.title} ${direction.description}`
        .toLocaleLowerCase()
        .includes(query)
  );
}
