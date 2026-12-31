import { Icon } from "../Icon";
import { useEffect, useState } from "react";
import { type Category, type Listing } from "../data";
import { fetchListings, ApiError } from "../apiClient";
import { BottomNav, TicketCard } from "../components";
import type { Screen } from "../App";

const cats: ("All" | Category)[] = ["All", "Movies", "Concerts", "Sports", "Events", "Travel"];

export default function Home({ go }: { go: (s: Screen) => void }) {
  const [city, setCity] = useState("");
  const [loading, setLoading] = useState(true);
  const [lowest, setLowest] = useState(false);
  const [cat, setCat] = useState<(typeof cats)[number]>("All");
  const [all, setAll] = useState<Listing[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchListings()
      .then((ls) => active && setAll(ls))
      .catch((e) =>
        active && setError(e instanceof ApiError ? e.code : "load_failed")
      )
      .finally(() => { if (active) setLoading(false); });
    return () => {
      active = false;
    };
  }, []);

  const cities = [...new Set(all.map(l => l.city).filter((v): v is string => !!v))].sort();
  const feed = all.filter(l => (cat === "All" || l.category === cat) && (!city || l.city === city));
  feed.sort((a,b) => lowest ? a.price - b.price : Date.parse(a.eventAt) - Date.parse(b.eventAt));

  return (
    <div className="screen">
      <header className="home-brand">
        <span className="auth-mark"><Icon name="ticket" /></span>
        <h1>SwapMyShow</h1>
        {cities.length > 0 && (
          <label className="city-choice">
            <Icon name="pin" />
            <select aria-label="Filter by city" value={city} onChange={e => setCity(e.target.value)}>
              <option value="">All cities</option>
              {cities.map(c => <option key={c}>{c}</option>)}
            </select>
          </label>
        )}
      </header>
      <button className="home-search" onClick={() => go({ name: "search" })}>
        <Icon name="search" /> Search movies, events or venues
      </button>
      <section className="market-banner">
        <h2>Plans changed?</h2>
        <p>Find someone for your tickets.</p>
        <button onClick={() => go({ name: "post" })}>List tickets <Icon name="arrow" /></button>
      </section>
      <div className="chip-row home-cats" aria-label="Category">
        {cats.map((c) => (
          <button key={c} aria-pressed={cat === c} onClick={() => setCat(c)}
            className={`chip ${cat === c ? "on" : ""}`}>
            {c}
          </button>
        ))}
      </div>
      {loading && <p role="status" className="muted">Finding tickets…</p>}
      {feed.length > 0 && (
        <div className="row between feed-head">
          <h3>Upcoming tickets</h3>
          {feed.length > 1 && (
            <button aria-pressed={lowest} onClick={() => setLowest(!lowest)}>
              {lowest ? "Lowest first ↑" : "Sort by price"}
            </button>
          )}
        </div>
      )}
      <div className="listing-grid">
        {feed.map((l) => (
          <TicketCard
            key={l.id}
            listing={l}
            onOpen={() => go({ name: "listing", id: l.id })}
          />
        ))}
      </div>
      {!loading && feed.length === 0 && (
        <div className="ticket empty-card">
          <strong>
            {error
              ? "Couldn't load listings."
              : cat === "All"
                ? "No swaps yet."
                : `No ${cat.toLowerCase()} swaps yet.`}
          </strong>
          <p className="small muted" style={{ margin: "6px 0 12px" }}>
            Have a ticket you can&apos;t use? List it here.
          </p>
          <button
            className="btn btn-outline btn-small"
            style={{ margin: "0 auto" }}
            onClick={() => go({ name: "post" })}
          >
            List your ticket
          </button>
        </div>
      )}

      <BottomNav active="home" go={go} />
    </div>
  );
}
