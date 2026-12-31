import { Icon } from "../Icon";
import { useEffect, useState } from "react";
import type { Listing } from "../data";
import { inr, savePct } from "../data";
import { fetchListing, fetchSavedListings, startSwap, toggleSaved } from "../apiClient";
import { SellerCard, Verified } from "../components";
import type { Screen } from "../App";

export default function ListingDetail({
  id, userId, from,
  go,
}: {
  id: number;
  userId?: number;
  from?: Screen;
  go: (s: Screen) => void;
}) {
  const [l, setL] = useState<Listing | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(true);
  const [saved, setSaved] = useState(false);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    let active = true;
    fetchSavedListings().then(items => active && setSaved(items.some(item => item.id === id)))
      .catch(() => {})
      .finally(() => active && setSaving(false));
    fetchListing(id)
      .then((listing) => active && setL(listing))
      .catch(() => active && setError("This listing couldn’t be loaded."));
    return () => {
      active = false;
    };
  }, [id]);

  const openChat = async () => {
    if (!l || starting) return;
    setStarting(true);
    try {
      const swap = await startSwap(l.id);
      go({ name: "chat", swapId: swap.id });
    } catch {
      setError("Couldn’t open this chat. Please try again.");
      setStarting(false);
    }
  };

  const save = async () => {
    if (!l) return;
    setError("");
    setSaving(true);
    const next = !saved;
    setSaved(next);
    try {
      const result = await toggleSaved(l.id);
      setSaved(result);
    } catch {
      setSaved(!next);
      setError("Couldn’t update your saved tickets.");
    } finally {
      setSaving(false);
    }
  };

  if (!l) {
    return (
      <div className="screen no-nav">
        <header className="top">
          <button className="icon-btn back" aria-label="Back" onClick={() => go(from ?? { name: "home" })}>
            ←
          </button>
          <h3>Listing</h3>
          <span style={{ width: 40 }} />
        </header>
        <p className="small muted" style={{ textAlign: "center", marginTop: 40 }}>
          {error || "Loading…"}
        </p>
      </div>
    );
  }

  const pct = savePct(l);
  const showSave = Number.isFinite(pct) && pct > 0 && pct < 90;

  return (
    <div className="screen no-nav listing-screen">
      <header className="top">
        <button className="icon-btn back" aria-label="Back" onClick={() => go(from ?? { name: "home" })}>
          ←
        </button>
        <h3>Listing</h3>
        <span style={{ width: 40 }} />
      </header>

      <div className="listing-layout">
        <div className="listing-main">
          <div className="ticket listing-hero" style={{ padding: 0, overflow: "hidden", ["--notch-y" as never]: "50%" }}>
            <div className={`poster poster-lg poster-cat-${l.category.toLowerCase()}`} aria-hidden>
              {l.screenshotUrl ? (
                <img src={l.screenshotUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              ) : <><Icon name="ticket" /><span className="event-cat">{l.category}</span></>}
            </div>
            <div className="listing-hero-body">
              <h1>{l.title}</h1>
              <div className="listing-facts">
                <div>
                  <span className="muted">Venue</span>
                  <strong>{l.venue || "Venue TBA"}{l.city ? ` · ${l.city}` : ""}</strong>
                </div>
                <div>
                  <span className="muted">When</span>
                  <strong>{new Date(l.eventAt).toLocaleString("en-IN", {dateStyle:"medium", timeStyle:"short"})}</strong>
                </div>
              </div>
              <div className="row" style={{ gap: 6, flexWrap: "wrap", marginTop: 10 }}>
                {l.seats.length > 0 && (
                  <span className="badge badge-plain">
                    Seats <span className="seat-code">{l.seats.join("–")}</span>
                  </span>
                )}
                <span className="badge badge-plain">
                  {Math.max(l.seats.length, 1)} ticket
                  {Math.max(l.seats.length, 1) > 1 ? "s" : ""}
                </span>
                {l.seller.verified && <Verified label="Verified seller" />}
              </div>
              <hr className="tear" />
              <div className="row between">
                <div>
                  <span className="was">{inr(l.paid)}</span>{" "}
                  <span className="price" style={{ fontSize: 24 }}>
                    {inr(l.price)}
                  </span>
                </div>
                {showSave && <span className="badge badge-trust">save {pct}%</span>}
              </div>
            </div>
          </div>
        </div>

        <aside className="listing-aside">
          {userId === l.sellerId ? (
            <button className="btn btn-primary" onClick={() => go({name:"post", editId:id})}>Edit your listing</button>
          ) : <>
          <SellerCard listing={l} />

          <div
            className="ticket small"
            style={{ background: "var(--purple-soft)", borderColor: "var(--purple-border)" }}
          >
            <strong style={{ fontFamily: "var(--display)" }}>How the swap works</strong>
            <p style={{ margin: "4px 0 0", color: "var(--ink-2)" }}>
              Agree on the price in chat. Confirm receipt only after {l.seller.name.split(" ")[0]} transfers the ticket.
            </p>
          </div>

          <div className="stack listing-cta">
            <button className="btn btn-primary" onClick={openChat} disabled={starting}>
              <Icon name="messages" /> {starting ? "Opening chat…" : "Contact seller"}
            </button>
            <button
              className="btn btn-outline"
              disabled={saving}
              onClick={save}
              aria-pressed={saved}
            >
              {saved ? "♥ Saved" : "♡ Save"}
            </button>
            <p className="small muted" style={{ textAlign: "center", margin: 0 }}>
              Payments take place outside SwapMyShow.
            </p>
          </div>
          {error && <p role="alert" className="chat-note">{error}</p>}
          </>}
        </aside>
      </div>
    </div>
  );
}
