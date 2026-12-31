import { Icon } from "../Icon";
import { useEffect, useState } from "react";
import { type Category, type Listing, inr } from "../data";
import { fetchListings, ApiError } from "../apiClient";
import { BottomNav, TicketCard } from "../components";
import type { Screen } from "../App";

const cats: ("All" | Category)[] = ["All", "Movies", "Concerts", "Sports", "Events", "Travel"];

export default function Home({ go }: { go: (s: Screen) => void }) {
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

  const feed = all.filter((l) => cat === "All" || l.category === cat);
  if (lowest) feed.sort((a, b) => a.price - b.price);
  const pick = lowest ? undefined : feed.find((l) =>
    l.timeBucket === "tonight" && l.status !== "sold" && Date.parse(l.eventAt) > Date.now()
  );
  const remaining = feed.filter((l) => l !== pick);
  const count = Math.max(1, pick?.seats.length ?? 0);

  return (
    <div className="screen">
      <header className="home-brand">
        <span className="auth-mark"><Icon name="ticket" /></span>
        <h1>SwapMyShow</h1>
      </header>
      <button className="home-search" onClick={() => go({ name: "search" })}>
        <Icon name="search" /> Search movies, events or venues
      </button>
      <div className="chip-row home-cats" aria-label="Category">
        {cats.map((c) => (
          <button key={c} aria-pressed={cat === c} onClick={() => setCat(c)}
            className={`chip ${cat === c ? "on" : ""}`}>
            {c}
          </button>
        ))}
      </div>
      {pick && (
        <button className="featured" onClick={() => go({ name: "listing", id: pick.id })}>
          <div className={`scene poster-cat-${pick.category.toLowerCase()}`}>
            <span>✦ Tonight’s pick</span>
            <h2>{pick.title}</h2>
            <div>{[pick.when, pick.venue, pick.city].filter(Boolean).join(" · ")}</div>
          </div>
          <div className="stub">
            <strong>{inr(pick.price)}</strong>
            {pick.paid > pick.price && <s>{inr(pick.paid)}</s>}
            <span>{count} ticket{count > 1 && "s"}</span>
            <span className="view">View <Icon name="arrow" /></span>
          </div>
        </button>
      )}
      {loading && <p role="status" className="muted">Finding tickets…</p>}
      {remaining.length > 0 && (
        <div className="row between feed-head">
          <h3>{pick ? "More tickets" : "Available tickets"}</h3>
          {feed.length > 1 && (
            <button aria-pressed={lowest} onClick={() => setLowest(!lowest)}>
              {lowest ? "Lowest first ↑" : "Sort by price ↕"}
            </button>
          )}
        </div>
      )}
      <div className="listing-grid">
        {remaining.map((l) => (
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
            Have a ticket you can&apos;t use? List it in under a minute.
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
