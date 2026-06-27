// Integration-managed protected layout: redirects unauthenticated users to /auth.
import { createFileRoute, Outlet, redirect, Link, useRouter, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
    return { user: data.user };
  },
  component: ProtectedShell,
});

function ProtectedShell() {
  const router = useRouter();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    router.invalidate();
    navigate({ to: "/auth", replace: true });
  };

  return (
    <div className="container" style={{ padding: "24px 24px 64px" }}>
      <div className="row-between" style={{ marginBottom: 24 }}>
        <nav className="nav">
          <Link to="/dashboard">Dashboard</Link>
          <Link to="/sessions">Sessions</Link>
          <Link to="/onboarding">My profile</Link>
        </nav>
        <button className="btn btn--ghost btn--sm" onClick={signOut}>Sign out</button>
      </div>
      <Outlet />
    </div>
  );
}
