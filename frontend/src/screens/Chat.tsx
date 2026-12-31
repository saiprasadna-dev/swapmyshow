import { useCallback, useEffect, useRef, useState } from "react";
import { inr } from "../data";
import {
  fetchSwap, fetchMessages, sendMessage, advanceSwap, markSwapRead,
  makeOffer, acceptOffer, type SwapView, type ChatMessage,
} from "../apiClient";
import type { AuthUser } from "../authClient";
import { Verified, BottomNav } from "../components";
import type { Screen } from "../App";

const time = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit" });
const date = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });

export default function Chat({ swapId, user, go }: {
  swapId: number;
  user: AuthUser | null;
  go: (s: Screen) => void;
}) {
  const [swap, setSwap] = useState<SwapView | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState(false);
  const [offline, setOffline] = useState(false);
  const [details, setDetails] = useState(false);
  const [offer, setOffer] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [unseen, setUnseen] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const follow = useRef(true);
  const revision = useRef(0);
  const cursor = useRef(0);

  const merge = useCallback((items: ChatMessage[]) => {
    if (!items.length) return;
    setMessages(previous => {
      const known = new Set(previous.map(m => m.id));
      const fresh = items.filter(m => !known.has(m.id));
      return fresh.length ? [...previous, ...fresh].sort((a,b) => a.id - b.id) : previous;
    });
  }, []);

  useEffect(() => {
    let active = true;
    let timer: number;
    async function refresh() {
      const version = revision.current;
      const [info, thread] = await Promise.allSettled([
        fetchSwap(swapId), fetchMessages(swapId, cursor.current),
      ]);
      if (!active) return;
      if (info.status === "fulfilled" && version === revision.current) setSwap(info.value);
      if (thread.status === "fulfilled") {
        merge(thread.value);
        // Only advance from a poll, never from our own send response.
        for (const m of thread.value) cursor.current = Math.max(cursor.current, m.id);
      }
      setOffline(info.status === "rejected" || thread.status === "rejected");
      timer = window.setTimeout(refresh, 3000);
    }
    refresh();
    return () => { active = false; clearTimeout(timer); };
  }, [swapId, merge]);

  const ready = !!swap;
  const latest = () => {
    follow.current = true;
    setUnseen(false);
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  };
  useEffect(() => {
    if (!ready) return;
    if (follow.current && list.current?.clientHeight) latest();
    else setUnseen(true);
  }, [messages, ready]);

  // Keep the newest bubble above the keyboard when the available height changes.
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      if (el.clientHeight && follow.current) latest();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ready]);

  useEffect(() => {
    if (ready && follow.current && list.current?.clientHeight) markSwapRead(swapId).catch(() => {});
  }, [ready, swapId, messages.length, unseen]);

  async function send() {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setSendError(false);
    try {
      const sent = await sendMessage(swapId, body);
      follow.current = true;
      merge([sent]);
      setDraft(current => current === draft ? "" : current);
    } catch {
      setSendError(true);
    } finally {
      setSending(false);
    }
  }

  async function update(request: () => Promise<SwapView>) {
    if (busy) return;
    setBusy(true);
    setActionError("");
    revision.current++;
    try {
      const next = await request();
      setSwap(next);
      setOffer(null);
      if (next.step === "done") go({ name: "confirmed", swapId });
    } catch {
      setActionError("Couldn’t update this swap. Check the latest details and try again.");
    } finally {
      revision.current++;
      setBusy(false);
    }
  }

  if (!swap) return (
    <div className="screen">
      <p role="status">{offline ? "Can’t load this chat. Retrying…" : "Loading chat…"}</p>
      <button className="btn btn-outline" onClick={() => go({name:"messages"})}>Back to messages</button>
      <BottomNav active="messages" go={go} />
    </div>
  );

  const l = swap.listing;
  const seller = swap.role === "seller";
  const other = seller ? swap.buyerName || "Buyer" : l.seller.name;
  const price = inr(swap.agreedPrice);
  const pending = swap.offerPrice != null;
  const ownOffer = pending && swap.offerBy === user?.id;
  const agreeing = swap.step === "agree";
  const done = swap.step === "done";
  const waiting = seller ? swap.sellerMarkedTransferred : swap.buyerConfirmedReceipt;
  const status = done ? "Completed" : agreeing
    ? pending ? ownOffer ? "Offer sent" : "New offer" : "Discuss price"
    : waiting ? "Awaiting confirmation" : seller ? "Transfer ticket" : "Check receipt";
  const replies = seller ? ["Yes, still available", "What time works for you?"]
    : ["Still available?", "Can you confirm the seats?"];

  return (
    <div className="screen chat-screen">
      <div className={details ? "chat-layout show-details" : "chat-layout"}>
        <section className="conversation" aria-label="Conversation">
          <header className="chat-head">
            <button className="icon-btn back" aria-label="Back to messages" onClick={() => go({ name:"messages" })}>←</button>
            <div className="avatar" aria-hidden>{other[0]?.toUpperCase()}</div>
            <div className="chat-who">
              <div className="row"><h3>{other}</h3>{!seller && l.seller.verified && <Verified />}</div>
              <div className="small muted">{seller ? "Buyer" : "Seller"} · {l.title}</div>
            </div>
            <button className="details-toggle" onClick={() => setDetails(true)}>Details</button>
          </header>
          <button className="mobile-deal" onClick={() => setDetails(true)}>
            <span>{status}</span><strong>{inr(swap.offerPrice ?? swap.agreedPrice)} ›</strong>
          </button>
          {offline && <div className="chat-note" role="status">Connection interrupted. Retrying…</div>}
          <div className="chat-scroll" role="log" aria-label="Messages" ref={list}
            onScroll={e => {
              const el = e.currentTarget;
              follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
              if (follow.current) setUnseen(false);
            }}>
            {!messages.length && !offline && (
              <div className="chat-empty">
                <strong>Start a conversation with {other}</strong>
                <p>Ask about the tickets or agree on a price.</p>
              </div>
            )}
            {messages.map((m,i) => {
              const stamp = m.createdAt ? new Date(m.createdAt) : null;
              const previous = messages[i-1]?.createdAt;
              return (
                <div className="message-row" key={m.id}>
                  {stamp && (!previous || date.format(stamp) !== date.format(new Date(previous))) &&
                    <div className="day-label">{date.format(stamp)}</div>}
                  <div className={m.senderId === user?.id ? "bubble me" : "bubble them"}>
                    <span className="bubble-text">{m.body}</span>
                    {stamp && <time className="bubble-time" dateTime={m.createdAt!}>{time.format(stamp)}</time>}
                  </div>
                </div>
              );
            })}
          </div>
          {unseen && <button className="new-messages" onClick={latest}>New messages ↓</button>}
          <footer className="chat-dock">
            {sendError && <p role="alert" className="chat-note">Message not sent. Your draft is still here.</p>}
            {agreeing && !draft && !messages.length && (
              <div className="chip-row chat-quick">
                {replies.map(text => <button className="chip" key={text} onClick={() => {
                  setDraft(text); input.current?.focus();
                }}>{text}</button>)}
              </div>
            )}
            <form className="composer" onSubmit={e => { e.preventDefault(); send(); }}>
              <input ref={input} className="input" placeholder="Write a message…" value={draft}
                onChange={e => setDraft(e.target.value)} aria-label="Message" readOnly={sending} />
              <button type="submit" className="icon-btn composer-send" aria-label="Send message" disabled={!draft.trim() || sending}>
                <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 3 3 10l8 3 3 8L21 3ZM11 13 21 3"/>
                </svg>
              </button>
            </form>
          </footer>
        </section>
        <aside className="deal-panel" aria-label="Ticket details">
          <div className="row between">
            <h3>Ticket details</h3>
            <button className="details-toggle" onClick={() => setDetails(false)}>Back to chat</button>
          </div>
          <div className="deal-title">
            <button className="linklike" onClick={() => go({name:"listing", id:l.id, from:{name:"chat",swapId}})}>{l.title} ↗</button>
            <span>{[l.venue, l.city].filter(Boolean).join(" · ") || "Venue not provided"}</span>
          </div>
          <dl className="confirm-facts">
            <div><dt>When</dt><dd>{date.format(new Date(l.eventAt))} · {time.format(new Date(l.eventAt))}</dd></div>
            <div><dt>Seats</dt><dd>{l.seats.join(", ") || "Not specified"}</dd></div>
            <div><dt>{agreeing ? "Price" : "Agreed price"}</dt><dd className="price">{price}</dd></div>
          </dl>
          <div role="status" className="deal-status">{status}</div>
          {actionError && <p role="alert" className="chat-note">{actionError}</p>}
          <fieldset className="deal-controls" disabled={busy}>
            {agreeing ? <>
              {swap.offerPrice != null && (ownOffer ?
                <p>You offered {inr(swap.offerPrice)}. Waiting for {other}.</p> :
                <button className="btn btn-primary" onClick={() => update(() => acceptOffer(swapId))}>
                  Accept offer of {inr(swap.offerPrice)}
                </button>)}
              {offer === null ? <>
                {!pending && <button className="btn btn-primary" onClick={() => update(() => advanceSwap(swapId,"confirm"))}>
                  Agree to {price}
                </button>}
                <button className="btn btn-outline" onClick={() => setOffer("")}>
                  {pending ? ownOffer ? "Change offer" : "Make counteroffer" : "Make an offer"}
                </button>
              </> : (
                <form onSubmit={e => {
                  e.preventDefault();
                  if (Number(offer) > 0) update(() => makeOffer(swapId, Number(offer)));
                }}>
                  <label htmlFor="offer-price">Your offer (₹)</label>
                  <input id="offer-price" className="input" inputMode="numeric" required
                    value={offer} maxLength={8} onChange={e => setOffer(e.target.value.replace(/\D/g,""))} />
                  <div className="row">
                    <button type="button" className="btn btn-ghost" onClick={() => setOffer(null)}>Cancel</button>
                    <button className="btn btn-primary" disabled={Number(offer) <= 0}>Send offer</button>
                  </div>
                </form>
              )}
              <p>Agree on the price before transferring tickets. Payments happen outside SwapMyShow.</p>
            </> : done ? (
              <button className="btn btn-primary" onClick={() => go({name:"rate",swapId})}>Rate this swap</button>
            ) : waiting ? (
              <p>{seller ? "Ticket sent. Waiting for the buyer to confirm receipt." : "Receipt confirmed. Waiting for the seller to mark the transfer."}</p>
            ) : seller ? <>
              <p>Transfer the ticket to {other} before marking it sent.</p>
              <button className="btn btn-primary" onClick={() => update(() => advanceSwap(swapId,"transfer"))}>Mark ticket sent</button>
            </> : <>
              <p>Only confirm after you receive the ticket from {other}.</p>
              <button className="btn btn-primary" onClick={() => update(() => advanceSwap(swapId,"receipt"))}>I received the ticket</button>
            </>}
          </fieldset>
        </aside>
      </div>
      <BottomNav active="messages" go={go} />
    </div>
  );
}
