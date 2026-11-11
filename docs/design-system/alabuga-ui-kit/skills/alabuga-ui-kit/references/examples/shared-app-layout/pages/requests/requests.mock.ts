import type { RequestRow } from "./requests.model";

// Demonstration only. Replace this source with product data at the route boundary.
export const demoRequests: RequestRow[] = [
  { id: "DEMO-1", title: "Доступ в систему", status: "new" },
  { id: "DEMO-2", title: "Замена оборудования", status: "active" },
  { id: "DEMO-3", title: "Настройка почты", status: "new" },
];
export const demoArchive: RequestRow[] = [];
