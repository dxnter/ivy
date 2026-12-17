import "@dxnter/ui/fonts";
import "@dxnter/ui/tokens.css";
import "@dxnter/ui/base.css";
import {
  LinkProvider,
  platformScript,
  ToastProvider,
  TooltipProvider,
} from "@dxnter/ui";
import monoLatin from "@dxnter/ui/fonts/geist-mono-latin.woff2?url";
import plexLatin from "@dxnter/ui/fonts/ibm-plex-sans-latin.woff2?url";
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
import { packageManagerScript } from "./components/code-block.tsx";
import { RouteError } from "./components/not-found.tsx";
import { isSitePage } from "./lib/links.ts";
import { themeScript } from "./lib/theme.ts";

// The Latin files of both faces, the ones fonts.css loads, fetched with the
// page rather than once its stylesheet has been read, so text is in its own
// face by the first frame more often. Every page shows code.
export const links: Route.LinksFunction = () =>
  [plexLatin, monoLatin].map((href) => ({
    rel: "preload",
    href,
    as: "font",
    type: "font/woff2",
    crossOrigin: "anonymous",
  }));

export function Layout({ children }: { children: ReactNode }) {
  return (
    // The scripts in the head set data-theme, data-ivy-platform and
    // data-package-manager before React hydrates.
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {/* Applies a theme the reader chose before the page paints. */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {/* Marks an Apple device, so shortcuts show ⌘ from the first frame. */}
        <script dangerouslySetInnerHTML={{ __html: platformScript }} />
        {/* Shows the package manager the reader chose in install commands. */}
        <script dangerouslySetInnerHTML={{ __html: packageManagerScript }} />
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
    <LinkProvider
      // A file such as llms.txt is not a route: the browser loads it.
      navigate={(href) =>
        isSitePage(href) ? void navigate(href) : window.location.assign(href)
      }
    >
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
