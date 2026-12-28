import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import Book from "./Book.jsx";
import {
  reduceMotion,
  findCard,
  cardRect,
  animateOpen,
  animateClose,
  animateFadeIn,
  animateFadeOut,
  lockPageScroll,
  unlockPageScroll,
} from "../lib/bookFlip.js";
import StarRating from "./StarRating.jsx";
import { deriveStatusAndYear, deriveYearOnly } from "../lib/books.js";
import { createShare, shareUrl } from "../lib/share.js";

const STATUSES = [
  { v: "toread", l: "Da leggere" },
  { v: "reading", l: "In lettura" },
  { v: "finished", l: "Finito" },
  { v: "abandoned", l: "Abbandonato" },
];

export default function BookDetail({
  book,
  animateFromShelf = false,
  onClose,
  onSave,
  onDelete,
}) {
  const [draft, setDraft] = useState(book);

  // ── Animazione apertura/chiusura (copertina che si apre) ──────────────────
  const backdropRef = useRef(null);
  const modalRef = useRef(null);
  const flipWrapRef = useRef(null);
  const openAnimsRef = useRef([]);
  const closingRef = useRef(false);
  // Posizione della card sullo scaffale: dove sta la copertina animata.
  const [coverRect, setCoverRect] = useState(() =>
    animateFromShelf && !reduceMotion() ? cardRect(findCard(book.id)) : null
  );
  const [closing, setClosing] = useState(null); // null | "flip" | "fade"
  const [newQuote, setNewQuote] = useState("");
  const [newConcept, setNewConcept] = useState("");
  const [newNozione, setNewNozione] = useState("");
  // Auto-save status shown where the old "Salva" button used to be.
  const [saveState, setSaveState] = useState("idle"); // idle | saving | saved | error
  const titleRef = useRef(null);

  // ── Condivisione ─────────────────────────────────────────────────────────
  // Un clic su "Condividi" salva subito uno snapshot con TUTTE le frasi e i
  // concetti su Firestore, mostra il link pubblico (?share=<id>) e lo copia.
  const [shareLink, setShareLink] = useState(null);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);

  // La sezione "Nozioni" resta solo per i libri che ne hanno già:
  // i libri nuovi hanno solo Frasi e Concetti.
  const showNozioni = (book.nozioni || []).length > 0;

  // Refs holding the latest values so debounced timers and event handlers
  // never read stale state.
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const pendingRef = useRef({ newQuote, newConcept, newNozione });
  pendingRef.current = { newQuote, newConcept, newNozione };
  const timerRef = useRef(null);
  const dirtyRef = useRef(false);
  const firstRef = useRef(true);
  const requestCloseRef = useRef(null);

  useEffect(() => {
    // Esc closes the modal (auto-saving any pending edits first).
    const onKey = (e) => {
      if (e.key === "Escape") requestCloseRef.current?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Auto-grow the title field so long titles wrap onto multiple lines
  // instead of being clipped on a single line.
  useLayoutEffect(() => {
    const el = titleRef.current;
    if (!el) return;
    el.style.height = "auto";
    // scrollHeight non include i bordi: li aggiungo (box-sizing: border-box).
    const borders = el.offsetHeight - el.clientHeight;
    el.style.height = `${el.scrollHeight + borders}px`;
  }, [draft.title]);

  // Libreria bloccata sotto finché il libro è aperto.
  useLayoutEffect(() => {
    lockPageScroll();
    return () => unlockPageScroll();
  }, []);

  // Apertura: parte prima che il browser disegni, così non c'è nessuno "scatto".
  useLayoutEffect(() => {
    const backdrop = backdropRef.current;
    const modal = modalRef.current;
    if (!backdrop || !modal || reduceMotion()) return;
    const wrap = flipWrapRef.current;
    let anims;
    if (coverRect && wrap) {
      anims = animateOpen({ backdrop, modal, wrap, card: coverRect });
      Promise.all(anims.map((a) => a.finished))
        .then(() => {
          modal.style.transformOrigin = "";
          if (!closingRef.current) setCoverRect(null);
        })
        .catch(() => {});
    } else {
      anims = animateFadeIn({ backdrop, modal });
    }
    openAnimsRef.current = anims;
    return () => anims.forEach((a) => a.cancel());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Chiusura: la scheda si stringe sulla card e la copertina si richiude.
  useLayoutEffect(() => {
    if (!closing) return;
    const backdrop = backdropRef.current;
    const modal = modalRef.current;
    const wrap = flipWrapRef.current;
    let done;
    if (closing === "flip" && wrap && coverRect) {
      done = animateClose({ backdrop, modal, wrap, card: coverRect });
    } else {
      done = animateFadeOut({ backdrop, modal });
    }
    done.catch(() => {}).then(() => onClose());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closing]);

  function startCloseAnimation() {
    if (closingRef.current) return;
    closingRef.current = true;
    // Ferma l'apertura se si chiude mentre è ancora in corso.
    openAnimsRef.current.forEach((a) => a.cancel());
    openAnimsRef.current = [];
    // Sblocca prima la libreria, così la card torna nella sua posizione reale.
    unlockPageScroll();
    if (reduceMotion()) {
      onClose();
      return;
    }
    const card = cardRect(findCard(draftRef.current.id));
    if (card) {
      setCoverRect(card);
      setClosing("flip");
    } else {
      setClosing("fade");
    }
  }

  // ── Auto-save ──────────────────────────────────────────────────────────
  // Every change to the book persists automatically (debounced 600ms), so
  // there is no "Salva" button anymore. The very first render is skipped, so
  // simply opening a book — or opening the empty "add" form — writes nothing
  // until you actually edit something.
  useEffect(() => {
    if (firstRef.current) {
      firstRef.current = false;
      return;
    }
    dirtyRef.current = true;
    setSaveState("saving");
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(async () => {
      try {
        await onSave(draftRef.current);
        dirtyRef.current = false;
        setSaveState("saved");
      } catch (e) {
        console.error("Auto-save fallito:", e);
        setSaveState("error");
      } finally {
        timerRef.current = null;
      }
    }, 600);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [draft]);

  // Close the modal, flushing any pending change immediately and committing
  // text still sitting in the "Aggiungi…" fields so nothing typed is lost.
  function requestClose() {
    if (closingRef.current) return;
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    let next = { ...draftRef.current };
    let changed = dirtyRef.current;
    const commit = (field, value) => {
      const v = (value || "").trim();
      if (!v) return;
      next = { ...next, [field]: [...(next[field] || []), v] };
      changed = true;
    };
    commit("quotes", pendingRef.current.newQuote);
    commit("concepts", pendingRef.current.newConcept);
    commit("nozioni", pendingRef.current.newNozione);
    if (changed) onSave(next);
    dirtyRef.current = false;
    startCloseAnimation();
  }
  requestCloseRef.current = requestClose;

  function update(patch) {
    setDraft((d) => ({ ...d, ...patch }));
  }

  // When dates change, recompute status+year live (preserving "abandoned").
  function updateDates(patch) {
    setDraft((d) => deriveStatusAndYear({ ...d, ...patch }));
  }

  function pushTo(field, value, setter) {
    const v = value.trim();
    if (!v) return;
    update({ [field]: [...(draft[field] || []), v] });
    setter("");
  }

  function removeAt(field, idx) {
    const next = [...(draft[field] || [])];
    next.splice(idx, 1);
    update({ [field]: next });
  }

  // Replace the text of an existing entry (frase / concetto / nozione) in place.
  function updateAt(field, idx, value) {
    const next = [...(draft[field] || [])];
    next[idx] = value;
    update({ [field]: next });
  }

  // ── Helpers condivisione ─────────────────────────────────────────────────
  async function copyLink(url) {
    try {
      await navigator.clipboard.writeText(url);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2500);
    } catch {
      // clipboard non disponibile: il link resta visibile, si copia a mano
    }
  }

  async function handleShare() {
    const quotes = draft.quotes || [];
    const concepts = draft.concepts || [];
    if (quotes.length + concepts.length === 0) {
      alert("Non c'è niente da condividere: aggiungi prima frasi o concetti.");
      return;
    }
    setShareBusy(true);
    try {
      const id = await createShare({
        title: draft.title,
        author: draft.author,
        quotes,
        concepts,
      });
      const url = shareUrl(id);
      setShareLink(url);
      copyLink(url);
    } catch (e) {
      console.error("Condivisione fallita:", e);
      alert("Condivisione fallita: " + (e.message || e));
    } finally {
      setShareBusy(false);
    }
  }

  return (
    <>
    <div className="modal-backdrop" ref={backdropRef} onClick={requestClose}>
      <div className="modal" ref={modalRef} onClick={(e) => e.stopPropagation()}>
        <div className="topbar">
          <div>{draft.year ? `SCAFFALE ${draft.year}` : "DA LEGGERE"}</div>
          <div className="actions">
            <span
              className={`save-status ${saveState}`}
              role="status"
              aria-live="polite"
            >
              {saveState === "saving"
                ? "Salvataggio…"
                : saveState === "error"
                ? "Errore di salvataggio"
                : saveState === "saved"
                ? "Salvato ✓"
                : "Salvataggio automatico"}
            </span>
            <button
              className="btn"
              onClick={handleShare}
              disabled={shareBusy}
              title="Crea un link pubblico con tutte le frasi e i concetti"
            >
              {shareBusy ? "Creo il link…" : "Condividi"}
            </button>
            <button className="btn danger" onClick={() => onDelete(draft)}>
              Elimina
            </button>
            <button
              className="btn icon-close"
              onClick={requestClose}
              aria-label="Chiudi"
              title="Chiudi"
            >
              ×
            </button>
          </div>
        </div>

        <div className="field book-field">
          <label htmlFor="book-title">Titolo</label>
          <textarea
            id="book-title"
            ref={titleRef}
            className="book-title-input"
            placeholder="Titolo del libro"
            rows={1}
            value={draft.title || ""}
            onChange={(e) => update({ title: e.target.value })}
          />
        </div>
        <div className="field book-field">
          <label htmlFor="book-author">Autore</label>
          <input
            id="book-author"
            className="book-author-input"
            placeholder="Autore"
            value={draft.author || ""}
            onChange={(e) => update({ author: e.target.value })}
          />
        </div>

        <div className="fields-grid">
          <div className="field">
            <label>Scaffale (auto)</label>
            <div className="value">
              {draft.year && draft.year > 0
                ? draft.year
                : "Da leggere"}
            </div>
          </div>
          <div className="field">
            <label>Status (auto, salvo "Abbandonato")</label>
            <select
              value={draft.status || "toread"}
              onChange={(e) =>
                setDraft((d) => deriveYearOnly({ ...d, status: e.target.value }))
              }
            >
              {STATUSES.map((s) => (
                <option key={s.v} value={s.v}>
                  {s.l}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Valutazione</label>
            <StarRating
              value={draft.rate || 0}
              onChange={(v) => update({ rate: v })}
            />
          </div>
          <div className="field">
            <label>Pagine</label>
            <input
              type="number"
              value={draft.pages || ""}
              onChange={(e) =>
                update({ pages: e.target.value ? Number(e.target.value) : 0 })
              }
            />
          </div>
          <div className="field">
            <label>Costo €</label>
            <input
              type="number"
              step="0.01"
              value={draft.cost || ""}
              onChange={(e) =>
                update({ cost: e.target.value ? Number(e.target.value) : 0 })
              }
            />
          </div>
          <div className="field">
            <label>Data inizio</label>
            <input
              type="date"
              value={draft.dateStart || ""}
              onChange={(e) => updateDates({ dateStart: e.target.value })}
            />
          </div>
          <div className="field">
            <label>Data fine</label>
            <input
              type="date"
              value={draft.dateEnd || ""}
              onChange={(e) => updateDates({ dateEnd: e.target.value })}
            />
          </div>
          <div className="field">
            <label>% completato</label>
            <input
              type="number"
              min="0"
              max="100"
              value={draft.percentCompleted || ""}
              onChange={(e) =>
                update({
                  percentCompleted: e.target.value
                    ? Number(e.target.value)
                    : 0,
                })
              }
            />
          </div>
        </div>

        {/* BARRA CONDIVISIONE (appare dopo il clic su "Condividi") */}
        {shareLink && (
          <div className="share-bar">
            <input
              className="share-link-input"
              readOnly
              value={shareLink}
              onFocus={(e) => e.target.select()}
            />
            <button className="btn primary" onClick={() => copyLink(shareLink)}>
              {shareCopied ? "Copiato ✓" : "Copia link"}
            </button>
            <button
              className="btn icon-close"
              onClick={() => setShareLink(null)}
              aria-label="Nascondi link"
              title="Nascondi link"
            >
              ×
            </button>
          </div>
        )}

        {/* QUOTES */}
        <div className="section">
          <h3>Frasi migliori ({(draft.quotes || []).length})</h3>
          {(draft.quotes || []).length === 0 && (
            <p className="empty">Nessuna frase ancora. Aggiungi le tue preferite qui sotto.</p>
          )}
          {(draft.quotes || []).map((q, i) => (
            <EditableEntry
              key={i}
              value={q}
              quote
              onSave={(v) => updateAt("quotes", i, v)}
              onRemove={() => removeAt("quotes", i)}
            />
          ))}
          <textarea
            placeholder="Aggiungi una frase…"
            value={newQuote}
            onChange={(e) => setNewQuote(e.target.value)}
          />
          <div className="add-row">
            <button
              className="btn"
              onClick={() => pushTo("quotes", newQuote, setNewQuote)}
            >
              + Aggiungi frase
            </button>
          </div>
        </div>

        {/* CONCEPTS */}
        <div className="section">
          <h3>Concetti ({(draft.concepts || []).length})</h3>
          {(draft.concepts || []).length === 0 && (
            <p className="empty">Annota qui i concetti chiave del libro.</p>
          )}
          {(draft.concepts || []).map((q, i) => (
            <EditableEntry
              key={i}
              value={q}
              onSave={(v) => updateAt("concepts", i, v)}
              onRemove={() => removeAt("concepts", i)}
            />
          ))}
          <textarea
            placeholder="Aggiungi un concetto…"
            value={newConcept}
            onChange={(e) => setNewConcept(e.target.value)}
          />
          <div className="add-row">
            <button
              className="btn"
              onClick={() => pushTo("concepts", newConcept, setNewConcept)}
            >
              + Aggiungi concetto
            </button>
          </div>
        </div>

        {/* NOZIONI — solo per i libri che ne hanno già (i nuovi non la mostrano) */}
        {showNozioni && (
          <div className="section">
            <h3>Nozioni principali ({(draft.nozioni || []).length})</h3>
            {(draft.nozioni || []).map((q, i) => (
              <EditableEntry
                key={i}
                value={q}
                onSave={(v) => updateAt("nozioni", i, v)}
                onRemove={() => removeAt("nozioni", i)}
              />
            ))}
            <textarea
              placeholder="Aggiungi una nozione…"
              value={newNozione}
              onChange={(e) => setNewNozione(e.target.value)}
            />
            <div className="add-row">
              <button
                className="btn"
                onClick={() => pushTo("nozioni", newNozione, setNewNozione)}
              >
                + Aggiungi nozione
              </button>
            </div>
          </div>
        )}

        {/* GIUDIZIO */}
        <div className="section">
          <h3>Il tuo giudizio</h3>
          <textarea
            className="giudizio-textarea"
            placeholder="Cosa ne pensi del libro? Cosa ti ha lasciato?"
            value={draft.giudizio || ""}
            onChange={(e) => update({ giudizio: e.target.value })}
          />
        </div>
      </div>
    </div>
    {coverRect && (
      <div
        className={"book-flip-wrap" + (closing ? " closing" : "")}
        ref={flipWrapRef}
        aria-hidden="true"
        style={{
          left: coverRect.left,
          top: coverRect.top,
          width: coverRect.width,
          height: coverRect.height,
          // apertura: prospettiva più marcata; chiusura: invariata
          perspective: `${Math.round(coverRect.width * (closing ? 3.5 : 2.4))}px`,
        }}
      >
        <div className="books-row flip-leaf">
          <Book book={draft} />
          <div className="flip-shade" />
          <div className="flip-inside" />
        </div>
      </div>
    )}
    </>
  );
}

// A single entry (frase / concetto / nozione). Shows the text with a pencil
// (modifica) and × (elimina) button; the pencil swaps it into an inline
// textarea with Salva / Annulla so existing entries can be edited, not just
// deleted and retyped.
function EditableEntry({ value, quote, onSave, onRemove }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(value);

  // Re-sync if the underlying value changes from outside (e.g. after a
  // sibling entry is removed and the list re-indexes).
  useEffect(() => {
    setText(value);
  }, [value]);

  function commit() {
    const v = text.trim();
    if (!v) return; // never save an empty entry
    onSave(v);
    setEditing(false);
  }

  function cancel() {
    setText(value);
    setEditing(false);
  }

  if (editing) {
    return (
      <div className={`item${quote ? " quote" : ""} editing`}>
        <textarea
          className="item-edit"
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) commit();
            if (e.key === "Escape") {
              e.stopPropagation(); // cancel the edit, don't close the modal
              cancel();
            }
          }}
        />
        <div className="item-edit-actions">
          <button className="btn small primary" onClick={commit}>
            Salva
          </button>
          <button className="btn small ghost" onClick={cancel}>
            Annulla
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`item${quote ? " quote" : ""}`}>
      <span className="item-text">{value}</span>
      <div className="item-actions">
        <button
          className="edit"
          title="Modifica"
          aria-label="Modifica"
          onClick={() => setEditing(true)}
        >
          ✎
        </button>
        <button
          className="remove"
          title="Elimina"
          aria-label="Elimina"
          onClick={onRemove}
        >
          ×
        </button>
      </div>
    </div>
  );
}
