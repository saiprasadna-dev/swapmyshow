import { Icon } from "../Icon";
import { useEffect, useMemo, useState } from "react";
import { type Category, type Listing } from "../data";
import { fetchListings } from "../apiClient";
import { BottomNav, TicketCard } from "../components";
import type { Screen } from "../App";

const cats: Category[] = ["Movies", "Concerts", "Sports", "Events", "Travel"];
const whens = ["Tonight", "Next 7 days", "Any"] as const;

export default function Search({ go }: { go: (s: Screen) => void }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<Category | null>(null);
  const [when, setWhen] = useState<(typeof whens)[number]>("Any");
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [all, setAll] = useState<Listing[]>([]);

  useEffect(() => {
    let active = true;
    fetchListings()
      .then((ls) => active && setAll(ls))
      .catch(() => active && setFailed(true))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const ceiling = all.reduce((n,l) => Math.max(n, Math.ceil(l.price / 50) * 50), 2000);
  const results = useMemo(
    () =>
      all.filter((l) => {
        if (q && ![l.title, l.city, l.venue].join(" ").toLowerCase().includes(q.trim().toLowerCase())) return false;
        if (cat && l.category !== cat) return false;
        if (when === "Tonight" && l.timeBucket !== "tonight") return false;
        if (when === "Next 7 days" && Date.parse(l.eventAt) >= Date.now() + 7 * 86400000) return false;
        if (maxPrice !== null && l.price > maxPrice) return false;
        if (verifiedOnly && !l.seller.verified) return false;
        return true;
      }),
    [all, q, cat, when, maxPrice, verifiedOnly]
  );

  return (
    <div className="screen">
      <header className="top">
        <div>
          <div className="small muted">Find a ticket</div>
          <h2>Search</h2>
        </div>
        <button className="linklike" onClick={() => { setQ(""); setCat(null); setWhen("Any"); setMaxPrice(null); setVerifiedOnly(false); }}>Reset filters</button>
      </header>

      <div className="search-bar">
        <Icon name="search" />
        <input
          placeholder="Search events, venues…"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);

          }}
          aria-label="Search events and venues"
        />
      </div>

      <div className="search-filters">
        <div>
          <div className="small muted" style={{ marginBottom: 6 }}>
            Category
          </div>
          <div className="chip-row">
            {cats.map((c) => (
              <button
                key={c} aria-pressed={cat === c}
                className={`chip ${cat === c ? "on" : ""}`}
                onClick={() => setCat(cat === c ? null : c)}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="small muted" style={{ marginBottom: 6 }}>
            When
          </div>
          <div className="chip-row">
            {whens.map((w) => (
              <button
                key={w} aria-pressed={when === w}
                className={`chip ${when === w ? "on-purple" : ""}`}
                onClick={() => setWhen(w)}
              >
                {w}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="row between" style={{ marginBottom: 4 }}>
            <span className="small muted">Max price</span>
            <span className="price">{maxPrice === null ? "Any" : "₹" + maxPrice}</span>
          </div>
          <input
            type="range"
            min={100}
            max={ceiling}
            step={50}
            value={maxPrice ?? ceiling}
            onChange={(e) => setMaxPrice(Number(e.target.value))}
            aria-label="Maximum price"
          />
        </div>

        <button
          className="ticket row between"
          onClick={() => setVerifiedOnly(!verifiedOnly)}
          aria-pressed={verifiedOnly}
        >
          <span style={{ fontWeight: 600, fontSize: 14 }}>
            ✓ Verified sellers only
          </span>
          <span className={`toggle ${verifiedOnly ? "on" : ""}`} />
        </button>
      </div>

      {loading ? <p role="status">Loading tickets…</p> : failed ? <p role="alert">Couldn’t load tickets. Reopen Search to try again.</p> : (
        <>
          <div className="section-label" aria-live="polite">
            {results.length} result{results.length === 1 ? "" : "s"}
          </div>
          <div className="listing-grid">
            {results.map((l) => (
              <TicketCard
                key={l.id}
                listing={l}
                onOpen={() => go({ name: "listing", id: l.id, from: { name: "search" } })}
              />
            ))}
          </div>
          {results.length === 0 && (
            <p className="small muted" style={{ textAlign: "center" }}>
              No matching tickets. Try another search or reset the filters.
            </p>
          )}
        </>
      )}

      <BottomNav active="search" go={go} />
    </div>
  );
}
