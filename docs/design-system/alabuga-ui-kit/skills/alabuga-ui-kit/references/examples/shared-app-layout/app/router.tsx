import { createBrowserRouter, Navigate } from "react-router-dom";
import { DirectionsPage } from "../pages/directions/DirectionsPage";
import { demoDirections } from "../pages/directions/directions.mock";
import { NotFoundPage } from "../pages/NotFoundPage";
import { RequestsPage } from "../pages/requests/RequestsPage";
import { demoRequests } from "../pages/requests/requests.mock";
import { ApplicationLayout } from "./ApplicationLayout";
import { paths } from "./navigation";
import type { PageHandle } from "./navigation";

export const router = createBrowserRouter([
  {
    element: <ApplicationLayout withTopNavigation />,
    handle: { layout: { size: 960 } } satisfies PageHandle,
    children: [
      { index: true, element: <Navigate to={paths.requests} replace /> },
      {
        path: paths.requests,
        element: <RequestsPage rows={demoRequests} />,
        handle: {
          layout: { container: "fill" },
          section: paths.requests,
          sidebarItem: paths.requests,
        } satisfies PageHandle,
      },
      {
        path: paths.directions,
        element: <DirectionsPage initialDirections={demoDirections} />,
        handle: {
          layout: { size: 960 },
          section: paths.directions,
          sidebarItem: paths.directions,
        } satisfies PageHandle,
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);
