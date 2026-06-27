import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { getMyAccount } from "@/lib/account.functions";
import { getAdminMetrics, listPendingTutors, approveTutor } from "@/lib/admin.functions";
import { listMyStudents } from "@/lib/students.functions";
import { listMySessions, getMyTutorPayout } from "@/lib/sessions.functions";
import { formatCurrency, formatDateTime } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: Dashboard,
});

function Dashboard() {
  const accountFn = useServerFn(getMyAccount);
  const account = useQuery({ queryKey: ["account"], queryFn: () => accountFn() });

  if (account.isLoading) return <div className="card"><div className="skeleton" style={{ width: "40%" }} /></div>;
  if (account.error || !account.data) return <div className="alert alert--error">Couldn't load your account.</div>;

  const a = account.data;
  const [tab, setTab] = useState<"admin" | "tutor" | "parent">(
    a.isAdmin ? "admin" : a.isTutor ? "tutor" : "parent",
  );

  return (
    <>
      <div className="row-between" style={{ marginBottom: 16 }}>
        <div>
          <div className="section__eyebrow">Welcome back</div>
          <h1 style={{ margin: 0 }}>{a.profile?.full_name || a.profile?.email || "Your dashboard"}</h1>
          <p className="muted" style={{ margin: "4px 0 0" }}>
            Roles: {a.roles.length ? a.roles.join(", ") : "PARENT"}
          </p>
        </div>
      </div>

      <div className="tabs">
        {a.isAdmin && (
          <button className="tab" aria-selected={tab === "admin"} onClick={() => setTab("admin")}>Admin</button>
        )}
        {a.isTutor && (
          <button className="tab" aria-selected={tab === "tutor"} onClick={() => setTab("tutor")}>Tutor</button>
        )}
        <button className="tab" aria-selected={tab === "parent"} onClick={() => setTab("parent")}>Parent</button>
      </div>

      {tab === "admin" && a.isAdmin && <AdminPanel />}
      {tab === "tutor" && a.isTutor && <TutorPanel />}
      {tab === "parent" && <ParentPanel />}
    </>
  );
}

function AdminPanel() {
  const router = useRouter();
  const metricsFn = useServerFn(getAdminMetrics);
  const pendingFn = useServerFn(listPendingTutors);
  const approveFn = useServerFn(approveTutor);

  const metrics = useQuery({ queryKey: ["admin", "metrics"], queryFn: () => metricsFn() });
  const pending = useQuery({ queryKey: ["admin", "pending"], queryFn: () => pendingFn() });
  const approve = useMutation({
    mutationFn: (tutor_id: string) => approveFn({ data: { tutor_id } }),
    onSuccess: () => router.invalidate(),
  });

  return (
    <>
      <div className="grid grid-3">
        <div className="card metric">
          <div className="metric__label">Approved tutors</div>
          <div className="metric__value">{metrics.data?.approvedTutors ?? "—"}</div>
        </div>
        <div className="card metric">
          <div className="metric__label">Pending approvals</div>
          <div className="metric__value">{metrics.data?.pendingTutors ?? "—"}</div>
        </div>
        <div className="card metric">
          <div className="metric__label">Total sessions</div>
          <div className="metric__value">{metrics.data?.totalSessions ?? "—"}</div>
        </div>
        <div className="card metric">
          <div className="metric__label">Revenue (completed)</div>
          <div className="metric__value">{metrics.data ? formatCurrency(metrics.data.completedRevenue) : "—"}</div>
        </div>
      </div>

      <h2 style={{ marginTop: 32 }}>Tutor approvals</h2>
      {pending.data?.length === 0 ? (
        <div className="empty">No tutors waiting for approval.</div>
      ) : (
        <table className="table">
          <thead>
            <tr><th>Name</th><th>Subjects</th><th>Rate</th><th>Applied</th><th></th></tr>
          </thead>
          <tbody>
            {pending.data?.map((t) => (
              <tr key={t.id}>
                <td>
                  <strong>{t.full_name || t.email}</strong>
                  <div className="muted text-sm">{t.headline}</div>
                </td>
                <td>{t.subjects.slice(0, 3).join(", ")}</td>
                <td>{formatCurrency(t.hourly_rate)}/hr</td>
                <td className="muted text-sm">{formatDateTime(t.created_at)}</td>
                <td>
                  <button
                    className="btn btn--primary btn--sm"
                    disabled={approve.isPending}
                    onClick={() => approve.mutate(t.id)}
                  >
                    Approve
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

function TutorPanel() {
  const payoutFn = useServerFn(getMyTutorPayout);
  const sessionsFn = useServerFn(listMySessions);
  const payout = useQuery({ queryKey: ["tutor", "payout"], queryFn: () => payoutFn() });
  const sessions = useQuery({ queryKey: ["sessions"], queryFn: () => sessionsFn() });
  const upcoming = (sessions.data ?? []).filter((s) => s.status === "SCHEDULED").slice(0, 5);

  return (
    <>
      <div className="grid grid-3">
        <div className="card metric">
          <div className="metric__label">Pending payout (this month)</div>
          <div className="metric__value">{payout.data ? formatCurrency(payout.data.pending) : "—"}</div>
        </div>
        <div className="card metric">
          <div className="metric__label">Paid this month</div>
          <div className="metric__value">{payout.data ? formatCurrency(payout.data.paid_this_month) : "—"}</div>
        </div>
        <div className="card metric">
          <div className="metric__label">Completed sessions</div>
          <div className="metric__value">{payout.data?.total_sessions ?? "—"}</div>
        </div>
      </div>

      <h2 style={{ marginTop: 32 }}>Upcoming sessions</h2>
      {upcoming.length === 0 ? (
        <div className="empty">No sessions scheduled yet. Once parents request you, sessions appear here.</div>
      ) : (
        <table className="table">
          <thead><tr><th>When</th><th>Student</th><th>Duration</th><th>Rate</th></tr></thead>
          <tbody>
            {upcoming.map((s) => (
              <tr key={s.id}>
                <td>{formatDateTime(s.date_time)}</td>
                <td>{s.student_name}</td>
                <td>{s.duration_minutes} min</td>
                <td>{formatCurrency(s.hourly_rate_snapshot)}/hr</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

function ParentPanel() {
  const studentsFn = useServerFn(listMyStudents);
  const sessionsFn = useServerFn(listMySessions);
  const students = useQuery({ queryKey: ["students"], queryFn: () => studentsFn() });
  const sessions = useQuery({ queryKey: ["sessions"], queryFn: () => sessionsFn() });

  const unpaid = (sessions.data ?? []).filter((s) => s.status === "COMPLETED" && s.billing_status === "UNPAID");
  const upcoming = (sessions.data ?? []).filter((s) => s.status === "SCHEDULED");
  const outstanding = unpaid.reduce(
    (a, s) => a + (s.hourly_rate_snapshot * s.duration_minutes) / 60,
    0,
  );

  return (
    <>
      <div className="grid grid-3">
        <div className="card metric">
          <div className="metric__label">Students</div>
          <div className="metric__value">{students.data?.length ?? "—"}</div>
        </div>
        <div className="card metric">
          <div className="metric__label">Upcoming sessions</div>
          <div className="metric__value">{upcoming.length}</div>
        </div>
        <div className="card metric">
          <div className="metric__label">Outstanding balance</div>
          <div className="metric__value">{formatCurrency(outstanding)}</div>
        </div>
      </div>

      <h2 style={{ marginTop: 32 }}>Your students</h2>
      {students.data?.length === 0 ? (
        <div className="empty">Add a student profile to start booking sessions. Visit My profile.</div>
      ) : (
        <div className="grid grid-cards">
          {students.data?.map((s) => (
            <div key={s.id} className="card">
              <h3 className="card__title">{s.student_name}</h3>
              <div className="card__meta">{s.grade_level || "Grade not set"} · {s.location || "No location"}</div>
              <div className="tutor-card__chips" style={{ marginTop: 8 }}>
                {(s.subjects_needed ?? []).map((x) => <span key={x} className="chip">{x}</span>)}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
