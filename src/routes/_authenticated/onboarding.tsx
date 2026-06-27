import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { getMyAccount, upsertTutorProfile } from "@/lib/account.functions";
import { listMyStudents, createStudent } from "@/lib/students.functions";

export const Route = createFileRoute("/_authenticated/onboarding")({
  component: OnboardingPage,
});

function OnboardingPage() {
  const accountFn = useServerFn(getMyAccount);
  const account = useQuery({ queryKey: ["account"], queryFn: () => accountFn() });

  return (
    <>
      <div className="section__eyebrow">Profile</div>
      <h1 style={{ marginBottom: 24 }}>My profile</h1>

      <div className="grid grid-2">
        <StudentSection />
        <TutorSection initial={account.data?.tutorProfile ?? null} />
      </div>
    </>
  );
}

function StudentSection() {
  const router = useRouter();
  const listFn = useServerFn(listMyStudents);
  const createFn = useServerFn(createStudent);
  const list = useQuery({ queryKey: ["students"], queryFn: () => listFn() });
  const create = useMutation({
    mutationFn: (input: { student_name: string; grade_level: string; location: string; subjects_needed: string[] }) =>
      createFn({ data: input }),
    onSuccess: () => router.invalidate(),
  });

  const [name, setName] = useState("");
  const [grade, setGrade] = useState("");
  const [loc, setLoc] = useState("");
  const [subjects, setSubjects] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    await create.mutateAsync({
      student_name: name,
      grade_level: grade,
      location: loc,
      subjects_needed: subjects.split(",").map((s) => s.trim()).filter(Boolean),
    });
    setName(""); setGrade(""); setLoc(""); setSubjects("");
  };

  return (
    <div className="card card--pad-lg">
      <h2>Students</h2>
      <p className="muted">Add a student to schedule sessions for them.</p>

      {list.data?.length ? (
        <ul style={{ paddingLeft: 16, marginBottom: 16 }}>
          {list.data.map((s) => (
            <li key={s.id}>
              <strong>{s.student_name}</strong> — {s.grade_level || "—"} · {s.location || "—"}
            </li>
          ))}
        </ul>
      ) : null}

      <form onSubmit={submit}>
        <div className="field"><label>Student name</label>
          <input className="input" required value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div className="field"><label>Grade level</label>
          <input className="input" value={grade} onChange={(e) => setGrade(e.target.value)} placeholder="e.g. 9th grade" /></div>
        <div className="field"><label>Location / neighborhood</label>
          <input className="input" value={loc} onChange={(e) => setLoc(e.target.value)} /></div>
        <div className="field"><label>Subjects needed</label>
          <input className="input" value={subjects} onChange={(e) => setSubjects(e.target.value)} placeholder="Algebra, Spanish" />
          <span className="hint">Comma-separated.</span>
        </div>
        <button className="btn btn--primary" disabled={create.isPending}>Add student</button>
      </form>
    </div>
  );
}

type TutorInput = {
  headline: string; bio: string; subjects: string[]; locations: string[]; availability: string[]; hourly_rate: number;
};
function TutorSection({ initial }: { initial: { id: string; status: string } | null }) {
  const router = useRouter();
  const upsertFn = useServerFn(upsertTutorProfile);
  const upsert = useMutation({
    mutationFn: (input: TutorInput) => upsertFn({ data: input }),
    onSuccess: () => router.invalidate(),
  });

  const [headline, setHeadline] = useState("");
  const [bio, setBio] = useState("");
  const [subjects, setSubjects] = useState("");
  const [locations, setLocations] = useState("");
  const [availability, setAvailability] = useState("");
  const [rate, setRate] = useState<number>(40);
  const [err, setErr] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    try {
      await upsert.mutateAsync({
        headline,
        bio,
        subjects: subjects.split(",").map((s) => s.trim()).filter(Boolean),
        locations: locations.split(",").map((s) => s.trim()).filter(Boolean),
        availability: availability.split(",").map((s) => s.trim()).filter(Boolean),
        hourly_rate: Number(rate),
      });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to save");
    }
  };

  return (
    <div className="card card--pad-lg">
      <h2>Apply to teach</h2>
      <p className="muted">Submit your tutor profile. An admin will review and approve it before it appears in the directory.</p>

      {initial && (
        <div className={initial.status === "APPROVED" ? "alert alert--success" : "alert alert--info"}>
          Your tutor profile status: <strong>{initial.status}</strong>
        </div>
      )}
      {err && <div className="alert alert--error">{err}</div>}
      {upsert.isSuccess && <div className="alert alert--success">Profile saved.</div>}

      <form onSubmit={submit}>
        <div className="field"><label>Headline</label>
          <input className="input" required minLength={3} maxLength={120} value={headline}
            onChange={(e) => setHeadline(e.target.value)} placeholder="Patient math tutor · 10+ years" /></div>
        <div className="field"><label>Bio</label>
          <textarea className="textarea" required minLength={20} maxLength={2000} value={bio}
            onChange={(e) => setBio(e.target.value)} placeholder="Tell families about your experience and approach…" /></div>
        <div className="field"><label>Subjects (comma-separated)</label>
          <input className="input" required value={subjects} onChange={(e) => setSubjects(e.target.value)}
            placeholder="Algebra, Geometry, Calculus" /></div>
        <div className="field"><label>Service locations (comma-separated)</label>
          <input className="input" required value={locations} onChange={(e) => setLocations(e.target.value)}
            placeholder="Downtown, Westside" /></div>
        <div className="field"><label>Availability (comma-separated)</label>
          <input className="input" value={availability} onChange={(e) => setAvailability(e.target.value)}
            placeholder="Weekday evenings, Sat mornings" /></div>
        <div className="field"><label>Hourly rate (USD)</label>
          <input className="input" type="number" min={0} max={1000} required value={rate}
            onChange={(e) => setRate(Number(e.target.value))} /></div>
        <button className="btn btn--primary" disabled={upsert.isPending}>
          {initial ? "Update profile" : "Submit for approval"}
        </button>
      </form>
    </div>
  );
}
