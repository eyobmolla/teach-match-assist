import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "TutorBridge — On-Demand Home Tutoring" },
      { name: "description", content: "Match with vetted local tutors, schedule sessions, and manage payments — all in one place." },
    ],
  }),
  component: Home,
});

function Home() {
  return (
    <>
      <section className="hero">
        <div className="container hero__inner">
          <div>
            <div className="section__eyebrow">On-demand tutoring</div>
            <h1>Find the right tutor. Book in minutes. Track every session.</h1>
            <p className="lead">
              TutorBridge connects families with vetted local tutors across math, sciences, languages and more.
              We handle matching, scheduling, and payouts — you focus on learning.
            </p>
            <div className="row">
              <Link to="/tutors" className="btn btn--primary">Browse tutors</Link>
              <Link to="/auth" className="btn btn--ghost">Get started free</Link>
            </div>
          </div>
          <div className="hero__visual">
            <div>
              <div style={{ opacity: 0.85, fontSize: "0.85rem", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                This week
              </div>
              <h3 style={{ marginTop: 8 }}>3 sessions scheduled</h3>
              <p style={{ opacity: 0.9, margin: 0 }}>Algebra II · Spanish · Biology — all confirmed by your tutor.</p>
            </div>
            <div className="hero__stat">
              <div><strong>1,200+</strong><span>Vetted tutors</span></div>
              <div><strong>40k</strong><span>Sessions completed</span></div>
              <div><strong>4.9★</strong><span>Family rating</span></div>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section__head">
            <div className="section__eyebrow">How it works</div>
            <h2>From request to results in three steps</h2>
          </div>
          <div className="grid grid-3">
            <div className="card">
              <h3 className="card__title">1. Tell us what you need</h3>
              <p className="muted">Subject, grade level, neighborhood, and times that work for your family.</p>
            </div>
            <div className="card">
              <h3 className="card__title">2. Match with a vetted tutor</h3>
              <p className="muted">Our matching engine filters by subject mastery, location and availability — instantly.</p>
            </div>
            <div className="card">
              <h3 className="card__title">3. Learn, track, pay seamlessly</h3>
              <p className="muted">Sessions are logged automatically. Tutors are paid monthly. You see invoices anytime.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="card card--pad-lg" style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: 32, alignItems: "center" }}>
            <div>
              <div className="section__eyebrow">For tutors</div>
              <h2>Grow your tutoring business — without the admin</h2>
              <p className="muted">
                Set your rate and availability, get matched with serious families, and let TutorBridge handle scheduling,
                completion tracking, and monthly payouts.
              </p>
              <Link to="/auth" className="btn btn--accent">Apply to teach</Link>
            </div>
            <div className="stack">
              <div className="row" style={{ gap: 10 }}>
                <span className="chip chip--primary">Math</span>
                <span className="chip chip--primary">Sciences</span>
                <span className="chip chip--primary">Languages</span>
                <span className="chip chip--primary">Test prep</span>
              </div>
              <div className="metric card">
                <div className="metric__label">Avg. tutor earnings / month</div>
                <div className="metric__value">$2,140</div>
                <div className="metric__delta">+18% YoY</div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
