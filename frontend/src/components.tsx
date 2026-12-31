import { Icon } from "./Icon";
import type { Listing } from "./data";
import { inr, savePct } from "./data";
import type { Screen } from "./App";
import { useUnread } from "./unread";

/* ---------- badges ---------- */

export const Verified = ({ label = "Verified" }: { label?: string }) => (
  <span className="badge badge-trust">✓ {label}</span>
);

export const Countdown = ({ value }: { value: string }) => (
  <span className="badge badge-urgent">⏳ {value}</span>
);

/* ---------- ticket listing ---------- */

export function TicketCard({
  listing,
  onOpen,
  trailing,
}: {
  listing: Listing;
  onOpen?: () => void;
  trailing?: React.ReactNode;
}) {
  const l = listing;
  const date = new Date(l.eventAt);
  const pct = savePct(l);
  const showSave = Number.isFinite(pct) && pct > 0 && pct < 90;
  return (
    <button className="event-card" onClick={onOpen} type="button">
      <time className="date-block" dateTime={l.eventAt}>
        <span>{date.toLocaleDateString("en-IN", { month: "short" })}</span>
        <strong>{date.getDate()}</strong>
      </time>
      <div className="event-body">
        <div className="event-title">{l.title}</div>
        <div className="event-venue">
          {l.venue || "Venue TBA"}
          {l.city ? ` · ${l.city}` : ""}
        </div>
        <div className="event-when">
          {date.toLocaleTimeString("en-IN", {hour:"numeric", minute:"2-digit"})} · {l.category}
        </div>
        <div className="event-meta">
          {l.seats.length || 1} {l.seats.length > 1 ? "tickets" : "ticket"}
          {l.seller.verified && <Verified label="Verified seller" />}
        </div>
        <div className="event-foot">
          <div className="event-price-block">
            {l.paid > l.price && <span className="was">{inr(l.paid)}</span>}
            <span className="price">{inr(l.price)}</span>
          </div>
          <div className="event-foot-right">
            {l.status === "sold" ? (
              <span className="badge badge-sold">Sold</span>
            ) : (
              <>
                {showSave && <span className="event-save">{pct}% off</span>}

              </>
            )}
          </div>
        </div>
      </div>
      {trailing}
    </button>
  );
}

/* ---------- seller trust card (direction 1c) ---------- */

export function SellerCard({ listing }: { listing: Listing }) {
  const s = listing.seller;
  return (
    <div
      className="ticket row"
      style={{
        background: "var(--trust-bg)",
        borderColor: "var(--brand-border)",
      }}
    >
      <div className="avatar">{s.name[0]}</div>
      <div style={{ flex: 1 }}>
        <div className="row" style={{ gap: 6 }}>
          <strong style={{ fontFamily: "var(--display)" }}>{s.name}</strong>
          {s.verified && <Verified />}
        </div>
        <div className="small muted">
          ★ {s.rating.toFixed(1)} · {s.swaps} swaps
        </div>
      </div>
    </div>
  );
}

/* ---------- 3-step swap tracker (direction 1d) ---------- */

export function SwapTracker({ step }: { step: 1 | 2 | 3 }) {
  const steps = ["Agree", "Transfer", "Rate"] as const;
  return (
    <div className="tracker swap-tracker" aria-label={`Swap progress: step ${step} of 3`}>
      {steps.flatMap((label, i) => {
        const n = i + 1;
        const state = n < step ? "done" : n === step ? "now" : "";
        const nodes = [];
        if (i > 0) {
          nodes.push(
            <div
              key={`bar-${label}`}
              className={`bar ${n <= step ? "done" : ""}`}
            />
          );
        }
        nodes.push(
          <div key={label} className={`step ${state}`}>
            <div className="dot">{n < step ? "✓" : n}</div>
            <span>{label}</span>
          </div>
        );
        return nodes;
      })}
    </div>
  );
}

/* ---------- bottom navigation ---------- */

export function BottomNav({
  active,
  go,
}: {
  active: "home" | "search" | "post" | "messages" | "profile";
  go: (s: Screen) => void;
}) {
  const unread = useUnread();
  return (
    <nav className="bottom-nav" aria-label="Main">
      <button className={active === "home" ? "on" : ""} onClick={() => go({ name: "home" })}>
        <span className="nav-icon"><Icon name="home" /></span>
        <span>Home</span>
      </button>
      <button
        className={active === "search" ? "on" : ""}
        onClick={() => go({ name: "search" })}
      >
        <span className="nav-icon"><Icon name="search" /></span>
        <span>Search</span>
      </button>
      <button className={active === "post" ? "nav-post on" : "nav-post"} onClick={() => go({ name: "post" })}>
        <span className="nav-icon"><Icon name="post" /></span>
        <span>Sell</span>
      </button>
      <button
        className={active === "messages" ? "on" : ""}
        onClick={() => go({ name: "messages" })}
      >
        <span className="nav-icon" style={{ position: "relative" }}>
          <Icon name="messages" />
          {unread > 0 && (
            <span className="nav-badge" aria-label={`${unread} unread`}>
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </span>
        <span>Messages</span>
      </button>
      <button
        className={active === "profile" ? "on" : ""}
        onClick={() => go({ name: "profile" })}
      >
        <span className="nav-icon"><Icon name="profile" /></span>
        <span>My tickets</span>
      </button>
    </nav>
  );
}
