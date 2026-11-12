import { useTestimonials } from "../../lib/testimonials";

const TONES = ["a", "b", "c", "d", "e", "f", "g", "h"];

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function noteDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "recently";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export function Testimonials() {
  const { items, remove } = useTestimonials();

  // No invented social proof: the section exists only once a visitor adds a note.
  if (items.length === 0) return null;

  return (
    <section className="mk-sec" aria-labelledby="testimonials-title">
      <div className="wrap">
        <div className="mk-sec-head">
          <div>
            <p className="eyebrow">On this device</p>
            <h2 id="testimonials-title" className="mk-h2">
              What people noticed
            </h2>
          </div>
          <p className="mk-sec-note">
            {items.length === 1 ? "One note" : `${items.length} notes`} added in this browser. Nothing
            is sent to a server.
          </p>
        </div>

        <div className="mk-testi">
          {items.map((q, i) => {
            const tone = TONES[i % TONES.length];
            return (
              <figure key={q.id} className={`mk-quote card mk-quote-${tone}`}>
                <span className="mk-quote-mark" aria-hidden="true">
                  &ldquo;
                </span>
                <blockquote>{q.text}</blockquote>
                <figcaption>
                  <span className={`mk-avatar mk-avatar-${tone}`} aria-hidden="true">
                    {initials(q.name)}
                  </span>
                  <span className="mk-quote-who">
                    <b>{q.name}</b>
                    <span>Added {noteDate(q.createdAt)}</span>
                  </span>
                  <button
                    type="button"
                    className="xsmall link"
                    style={{ marginLeft: "auto" }}
                    onClick={() => remove(q.id)}
                    aria-label={`Remove note by ${q.name}`}
                  >
                    Remove
                  </button>
                </figcaption>
              </figure>
            );
          })}
        </div>

        <p className="mk-testi-caption">
          Saved locally. Clearing this site&rsquo;s data in your browser removes these notes.
        </p>
      </div>
    </section>
  );
}
