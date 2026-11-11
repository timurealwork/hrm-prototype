import { Outlet, useMatches, useNavigate } from "react-router-dom";
import {
  AppLayout,
  Header,
  Sidebar,
  Size,
  TabsOverflow,
} from "@games-alabuga/ui-kit";
import { pageNavigation, topNavigation } from "./navigation";
import type { PageHandle } from "./navigation";

interface ApplicationLayoutProps {
  withTopNavigation?: boolean;
  withSidebar?: boolean;
}

export function ApplicationLayout({
  withTopNavigation = false,
  withSidebar = false,
}: ApplicationLayoutProps) {
  const navigate = useNavigate();
  // React Router exposes handle as unknown. Local routes validate it with satisfies.
  const metadata = useMatches().reduce<PageHandle>(
    (current, match) => ({
      ...current,
      ...(match.handle as PageHandle | undefined),
    }),
    {}
  );
  // The caller chooses each navigation level independently.
  const sidebarItems = withSidebar ? pageNavigation : [];

  function navigateTo(path: string) {
    void navigate(path);
  }

  const menuItems = [
    ...(withTopNavigation
      ? topNavigation.map((item) => ({
          key: `top:${item.value}`,
          label: item.label,
          onClick: () => navigateTo(item.value),
        }))
      : []),
    ...sidebarItems
      .filter(
        (item) =>
          !withTopNavigation ||
          !topNavigation.some((tab) => tab.value === item.id)
      )
      .map((item) => ({
        key: `side:${item.id}`,
        label: item.label,
        onClick: () => navigateTo(item.id),
      })),
  ];

  return (
    <AppLayout
      container={metadata.layout?.container}
      size={metadata.layout?.size}
      header={
        <Header
          title="Платформа"
          showThemeSwitcher
          showNotification={false}
          showMenuButton={menuItems.length > 0}
          menuItems={menuItems}
        >
          {withTopNavigation && (
            <TabsOverflow
              items={topNavigation}
              value={metadata.section ?? ""}
              onValueChange={navigateTo}
              size={Size.Sm}
              indicatorOffset={9}
            />
          )}
        </Header>
      }
      sidebar={
        sidebarItems.length > 0 ? (
          <Sidebar
            items={sidebarItems}
            activeItemId={metadata.sidebarItem}
            onItemClick={navigateTo}
          />
        ) : undefined
      }
    >
      <Outlet />
    </AppLayout>
  );
}
