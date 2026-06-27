import { createFileRoute, notFound, Link } from "@tanstack/react-router";
import { getPublicTutor } from "@/lib/tutors.functions";
import { formatCurrency, initialsOf } from "@/lib/format";

export const Route = createFileRoute("/tutors/$id")({
  loader: async ({ params }) => {
    const tutor = await getPublicTutor({ data: { id: params.id } });
    if (!tutor) throw notFound();
    return { tutor };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.tutor.full_name} — TutorBridge` },
          { name: "description", content: loaderData.tutor.headline || `Book a session with ${loaderData.tutor.full_name} on TutorBridge.` },
          { property: "og:title", content: `${loaderData.tutor.full_name} — TutorBridge` },
          { property: "og:description", content: loaderData.tutor.headline || `Book ${loaderData.tutor.full_name} on TutorBridge.` },
        ]
      : [],
  }),
  notFoundComponent: () => (
    <div className="container" style={{ padding: "60px 0", textAlign: "center" }}>
      <h1>Tutor not found</h1>
      <Link to="/tutors" className="btn btn--primary">Back to directory</Link>
    </div>
  ),
  errorComponent: ({ error }) => (
    <div className="container" style={{ padding: "60px 0", textAlign: "center" }}>
      <h1>Couldn't load this tutor</h1>
      <p className="muted">{error.message}</p>
    </div>
  ),
  component: TutorDetail,
});

function TutorDetail() {
  const { tutor } = Route.useLoaderData();
  return (
    <section className="section">
      <div className="container">
        <Link to="/tutors" className="muted text-sm">&larr; Back to directory</Link>
        <div className="card card--pad-lg" style={{ marginTop: 16 }}>
          <div className="row" style={{ alignItems: "flex-start" }}>
            <div className="avatar" style={{ width: 72, height: 72, fontSize: "1.5rem" }}>
              {initialsOf(tutor.full_name)}
            </div>
            <div style={{ flex: 1, minWidth: 240 }}>
              <h1 style={{ margin: 0 }}>{tutor.full_name}</h1>
              <p className="muted" style={{ marginTop: 4 }}>{tutor.headline}</p>
              <div className="tutor-card__chips" style={{ marginTop: 10 }}>
                {tutor.subjects.map((s: string) => <span key={s} className="chip chip--primary">{s}</span>)}
              </div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div className="metric__label">Rate</div>
              <div className="metric__value" style={{ color: "var(--c-primary)" }}>{formatCurrency(tutor.hourly_rate)}/hr</div>
              <Link to="/dashboard" className="btn btn--primary" style={{ marginTop: 10 }}>Request a session</Link>
            </div>
          </div>

          <hr />

          <div className="grid grid-2">
            <div>
              <h3>About</h3>
              <p>{tutor.bio || "No bio yet."}</p>
            </div>
            <div>
              <h3>Service areas</h3>
              <div className="tutor-card__chips">
                {tutor.locations.length === 0 ? <span className="muted">Multiple areas</span>
                  : tutor.locations.map((l: string) => <span key={l} className="chip">{l}</span>)}
              </div>
              <h3 style={{ marginTop: 20 }}>Availability</h3>
              <div className="tutor-card__chips">
                {tutor.availability.length === 0 ? <span className="muted">Contact for availability</span>
                  : tutor.availability.map((a: string) => <span key={a} className="chip chip--accent">{a}</span>)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
