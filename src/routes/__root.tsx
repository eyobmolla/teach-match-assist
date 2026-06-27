import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="container" style={{ padding: "80px 0", textAlign: "center" }}>
      <h1>404</h1>
      <p className="muted">The page you're looking for doesn't exist.</p>
      <Link to="/" className="btn btn--primary">Back to home</Link>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="container" style={{ padding: "80px 0", textAlign: "center" }}>
      <h1>Something went wrong</h1>
      <p className="muted">Try refreshing, or head back home.</p>
      <div className="row" style={{ justifyContent: "center" }}>
        <button onClick={() => { router.invalidate(); reset(); }} className="btn btn--primary">Try again</button>
        <a href="/" className="btn btn--ghost">Go home</a>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "TutorBridge — On-Demand Home Tutoring" },
      { name: "description", content: "Match with vetted local tutors, schedule sessions, and manage payments — all in one place." },
      { property: "og:title", content: "TutorBridge — On-Demand Home Tutoring" },
      { property: "og:description", content: "Match with vetted local tutors, schedule sessions, and manage payments — all in one place." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "stylesheet", href: appCss }],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head><HeadContent /></head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function SiteHeader() {
  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Link to="/" className="brand">
          <span className="brand__mark">T</span> TutorBridge
        </Link>
        <nav className="nav">
          <Link to="/tutors" activeProps={{ "data-status": "active" } as any}>Find a tutor</Link>
          <Link to="/dashboard">Dashboard</Link>
          <Link to="/auth" className="btn btn--primary btn--sm">Sign in</Link>
        </nav>
      </div>
    </header>
  );
}

function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container row-between">
        <span>© {new Date().getFullYear()} TutorBridge. All rights reserved.</span>
        <span className="muted">Made for families and educators.</span>
      </div>
    </footer>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      router.invalidate();
      if (event !== "SIGNED_OUT") queryClient.invalidateQueries();
    });
    return () => sub.subscription.unsubscribe();
  }, [router, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <SiteHeader />
      <main>
        <Outlet />
      </main>
      <SiteFooter />
    </QueryClientProvider>
  );
}
