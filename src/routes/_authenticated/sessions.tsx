import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import {
  listMySessions,
  completeSession,
  cancelSession,
  requestSession,
} from "@/lib/sessions.functions";
import { getMyAccount } from "@/lib/account.functions";
import { listMyStudents } from "@/lib/students.functions";
import { markSessionPaid } from "@/lib/admin.functions";
import { formatCurrency, formatDateTime } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/sessions")({
  component: SessionsPage,
});

function SessionsPage() {
  const router = useRouter();
  const sessionsFn = useServerFn(listMySessions);
  const accountFn = useServerFn(getMyAccount);
  const completeFn = useServerFn(completeSession);
  const cancelFn = useServerFn(cancelSession);
  const payFn = useServerFn(markSessionPaid);

  const account = useQuery({ queryKey: ["account"], queryFn: () => accountFn() });
  const sessions = useQuery({ queryKey: ["sessions"], queryFn: () => sessionsFn() });

  const complete = useMutation({
    mutationFn: (id: string) => completeFn({ data: { session_id: id } }),
    onSuccess: () => router.invalidate(),
  });
  const cancel = useMutation({
    mutationFn: (id: string) => cancelFn({ data: { session_id: id } }),
    onSuccess: () => router.invalidate(),
  });
  const pay = useMutation({
    mutationFn: (id: string) => payFn({ data: { session_id: id } }),
    onSuccess: () => router.invalidate(),
  });

  const isTutor = !!account.data?.isTutor;
  const isAdmin = !!account.data?.isAdmin;

  return (
    <>
      <div className="row-between" style={{ marginBottom: 24 }}>
        <div>
          <div className="section__eyebrow">Schedule ledger</div>
          <h1 style={{ margin: 0 }}>Sessions</h1>
        </div>
        {account.data?.isParent && <RequestSessionButton onCreated={() => router.invalidate()} />}
      </div>

      {sessions.isLoading ? (
        <div className="card"><div className="skeleton" style={{ width: "60%" }} /></div>
      ) : (sessions.data?.length ?? 0) === 0 ? (
        <div className="empty">
          <h3>No sessions yet</h3>
          <p>Browse the <Link to="/tutors">tutor directory</Link> to request your first session.</p>
        </div>
      ) : (
        <table className="table">
          <thead>
            <tr><th>When</th><th>Tutor</th><th>Student</th><th>Status</th><th>Billing</th><th>Amount</th><th></th></tr>
          </thead>
          <tbody>
            {sessions.data?.map((s) => {
              const amount = (s.hourly_rate_snapshot * s.duration_minutes) / 60;
              return (
                <tr key={s.id}>
                  <td>{formatDateTime(s.date_time)}<div className="muted text-sm">{s.duration_minutes} min</div></td>
                  <td>{s.tutor_name}</td>
                  <td>{s.student_name}</td>
                  <td>
                    <span className={
                      s.status === "COMPLETED" ? "chip chip--success" :
                      s.status === "CANCELLED" ? "chip chip--danger" : "chip chip--primary"
                    }>{s.status}</span>
                  </td>
                  <td>
                    <span className={s.billing_status === "PAID" ? "chip chip--success" : "chip chip--warning"}>
                      {s.billing_status}
                    </span>
                  </td>
                  <td>{formatCurrency(amount)}</td>
                  <td>
                    {isTutor && s.status === "SCHEDULED" && (
                      <button className="btn btn--primary btn--sm" disabled={complete.isPending}
                        onClick={() => complete.mutate(s.id)}>Mark complete</button>
                    )}
                    {s.status === "SCHEDULED" && (
                      <button className="btn btn--ghost btn--sm" style={{ marginLeft: 6 }}
                        disabled={cancel.isPending} onClick={() => cancel.mutate(s.id)}>Cancel</button>
                    )}
                    {isAdmin && s.status === "COMPLETED" && s.billing_status === "UNPAID" && (
                      <button className="btn btn--accent btn--sm" disabled={pay.isPending}
                        onClick={() => pay.mutate(s.id)}>Mark paid</button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </>
  );
}

function RequestSessionButton({ onCreated }: { onCreated: () => void }) {
  const [open, setOpen] = useState(false);
  const [tutorId, setTutorId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [dt, setDt] = useState("");
  const [duration, setDuration] = useState(60);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const studentsFn = useServerFn(listMyStudents);
  const requestFn = useServerFn(requestSession);
  const students = useQuery({ queryKey: ["students"], queryFn: () => studentsFn(), enabled: open });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await requestFn({ data: { tutor_id: tutorId, student_id: studentId, date_time: dt, duration_minutes: duration, notes } });
      setOpen(false);
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to request session");
    }
  };

  if (!open) return <button className="btn btn--primary" onClick={() => setOpen(true)}>Request a session</button>;

  return (
    <div className="card card--pad-lg" style={{ width: "100%", maxWidth: 520 }}>
      <h3>Request a session</h3>
      {error && <div className="alert alert--error">{error}</div>}
      <form onSubmit={submit}>
        <div className="field">
          <label>Tutor ID</label>
          <input className="input" required value={tutorId} onChange={(e) => setTutorId(e.target.value)}
            placeholder="Paste tutor ID from directory" />
          <span className="hint">Copy from the tutor's profile URL on <a href="/tutors">/tutors</a>.</span>
        </div>
        <div className="field">
          <label>Student</label>
          <select className="select" required value={studentId} onChange={(e) => setStudentId(e.target.value)}>
            <option value="">Select a student…</option>
            {students.data?.map((s) => <option key={s.id} value={s.id}>{s.student_name}</option>)}
          </select>
          {students.data?.length === 0 && <span className="hint">Add a student first in My profile.</span>}
        </div>
        <div className="field">
          <label>Date & time</label>
          <input className="input" type="datetime-local" required value={dt} onChange={(e) => setDt(e.target.value)} />
        </div>
        <div className="field">
          <label>Duration (minutes)</label>
          <input className="input" type="number" min={15} max={480} value={duration} onChange={(e) => setDuration(Number(e.target.value))} />
        </div>
        <div className="field">
          <label>Notes (optional)</label>
          <textarea className="textarea" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} />
        </div>
        <div className="row">
          <button className="btn btn--primary">Send request</button>
          <button type="button" className="btn btn--ghost" onClick={() => setOpen(false)}>Cancel</button>
        </div>
      </form>
    </div>
  );
}
