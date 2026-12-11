import "@dxnter/ui/fonts";
import "@dxnter/ui/tokens.css";
import "@dxnter/ui/base.css";
import "./root.css";
import { LinkProvider, ToastProvider, TooltipProvider } from "@dxnter/ui";
import type { ReactNode } from "react";
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useNavigate,
} from "react-router";

import type { Route } from "./+types/root.ts";
import { RouteError } from "./components/not-found.tsx";
import { themeScript } from "./lib/theme.ts";

export function Layout({ children }: { children: ReactNode }) {
  return (
    // The theme script sets data-theme before React hydrates.
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {/* Applies a theme the reader chose before the page paints. */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <link rel="icon" href="/mark.svg" type="image/svg+xml" />
        <Meta />
        <Links />
        {/* In development StyleX serves its CSS from a virtual module; a
            build appends it to the stylesheet above. */}
        {import.meta.env.DEV && (
          <>
            <link rel="stylesheet" href="/virtual:stylex.css" />
            <script type="module" src="/@id/virtual:stylex:runtime" />
          </>
        )}
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  const navigate = useNavigate();
  return (
    <LinkProvider navigate={(href) => void navigate(href)}>
      <TooltipProvider>
        <ToastProvider>
          <Outlet />
        </ToastProvider>
      </TooltipProvider>
    </LinkProvider>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  return (
    <RouteError
      notFound={isRouteErrorResponse(error) && error.status === 404}
    />
  );
}
