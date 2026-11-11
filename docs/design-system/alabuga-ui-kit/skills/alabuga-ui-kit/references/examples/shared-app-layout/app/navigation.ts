import { FileText, Layers } from "lucide-react";

export const paths = {
  requests: "/requests",
  directions: "/directions",
} as const;

export const pageNavigation = [
  { id: paths.requests, label: "Заявки", icon: FileText },
  { id: paths.directions, label: "Направления", icon: Layers },
];

export const topNavigation = pageNavigation.map(({ id, label }) => ({
  value: id,
  label,
}));

type ContentLayout =
  | { container: "fill"; size?: never }
  | { container?: never; size: number };

export type PageHandle = {
  layout?: ContentLayout;
  section?: (typeof topNavigation)[number]["value"];
  sidebarItem?: (typeof pageNavigation)[number]["id"];
};
