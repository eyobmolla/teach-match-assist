import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { listPublicTutors, getDirectoryFacets } from "@/lib/tutors.functions";
import { formatCurrency, initialsOf } from "@/lib/format";

const SearchSchema = z.object({
  subject: z.string().optional().catch(""),
  location: z.string().optional().catch(""),
  maxRate: z.coerce.number().int().optional().catch(undefined),
});

export const Route = createFileRoute("/tutors")({
  validateSearch: (s) => SearchSchema.parse(s),
  loaderDeps: ({ search }) => ({ subject: search.subject ?? "", location: search.location ?? "", maxRate: search.maxRate }),
  loader: async ({ deps }) => {
    const [tutors, facets] = await Promise.all([
      listPublicTutors({ data: deps }),
      getDirectoryFacets(),
    ]);
    return { tutors, facets };
  },
  head: () => ({
    meta: [
      { title: "Browse tutors — TutorBridge" },
      { name: "description", content: "Browse vetted local tutors by subject, neighborhood and rate. Book instantly with TutorBridge." },
      { property: "og:title", content: "Browse tutors — TutorBridge" },
      { property: "og:description", content: "Browse vetted local tutors by subject, neighborhood and rate." },
    ],
  }),
  component: TutorsPage,
});

function TutorsPage() {
  const { tutors, facets } = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const [subject, setSubject] = useState(search.subject ?? "");
  const [location, setLocation] = useState(search.location ?? "");
  const [maxRate, setMaxRate] = useState<string>(search.maxRate ? String(search.maxRate) : "");

  const apply = (e: React.FormEvent) => {
    e.preventDefault();
    navigate({
      search: {
        subject: subject || undefined,
        location: location || undefined,
        maxRate: maxRate ? Number(maxRate) : undefined,
      },
    });
  };

  return (
    <section className="section">
      <div className="container">
        <div className="section__head">
          <div className="section__eyebrow">Directory</div>
          <h1>Find a tutor near you</h1>
          <p className="muted">Showing {tutors.length} approved tutors.</p>
        </div>

        <form className="filter-bar" onSubmit={apply}>
          <div className="field" style={{ margin: 0 }}>
            <label>Subject</label>
            <input
              className="input"
              list="subjects-list"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Algebra"
            />
            <datalist id="subjects-list">
              {facets.subjects.map((s: string) => <option key={s} value={s} />)}
            </datalist>
          </div>
          <div className="field" style={{ margin: 0 }}>
            <label>Location</label>
            <input
              className="input"
              list="locations-list"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Neighborhood"
            />
            <datalist id="locations-list">
              {facets.locations.map((l: string) => <option key={l} value={l} />)}
            </datalist>
          </div>
          <div className="field" style={{ margin: 0 }}>
            <label>Max $/hr</label>
            <input className="input" type="number" min={0} value={maxRate} onChange={(e) => setMaxRate(e.target.value)} placeholder="Any" />
          </div>
          <button className="btn btn--primary">Search</button>
        </form>

        {tutors.length === 0 ? (
          <div className="empty">
            <h3>No tutors yet match your filters.</h3>
            <p>Try broadening your search or check back soon — new tutors join weekly.</p>
          </div>
        ) : (
          <div className="grid grid-cards">
            {tutors.map((t: import("@/lib/tutors.functions").PublicTutor) => (
              <Link
                key={t.id}
                to="/tutors/$id"
                params={{ id: t.id }}
                className="card tutor-card"
                style={{ color: "inherit" }}
              >
                <div className="tutor-card__head">
                  <div className="avatar">{initialsOf(t.full_name)}</div>
                  <div>
                    <h3 className="card__title">{t.full_name}</h3>
                    <div className="card__meta">{t.headline || "Tutor"}</div>
                  </div>
                  <div className="tutor-card__rate">{formatCurrency(t.hourly_rate)}/hr</div>
                </div>
                <div className="tutor-card__chips">
                  {t.subjects.slice(0, 4).map((s: string) => (<span key={s} className="chip chip--primary">{s}</span>))}
                </div>
                <p className="muted text-sm" style={{ margin: 0 }}>
                  {t.locations.slice(0, 3).join(" · ") || "Multiple areas"}
                </p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
