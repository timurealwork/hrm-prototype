import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router-dom";
import { UIKitProvider } from "@games-alabuga/ui-kit";
import "@games-alabuga/ui-kit/styles.css";
import { router } from "./app/router";

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Missing application root element");

createRoot(rootElement).render(
  <UIKitProvider withThemeProvider>
    <RouterProvider router={router} />
  </UIKitProvider>
);
