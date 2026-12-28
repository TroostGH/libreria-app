import React, { useEffect, useMemo, useState } from "react";
import Shelf from "./components/Shelf.jsx";
import BookDetail from "./components/BookDetail.jsx";
import SharePage from "./components/SharePage.jsx";
import {
  fetchAllBooks,
  saveBook,
  deleteBook,
  emptyBook,
} from "./lib/books.js";
import { hasFirebaseConfig } from "./firebase.js";

function groupByYear(books) {
  // year 0 -> "Da leggere"
  const map = new Map();
  for (const b of books) {
    const y = b.year || 0;
    if (!map.has(y)) map.set(y, []);
    map.get(y).push(b);
  }
  return map;
}

// Ordering: status=reading first, then most recent (by start, falling back
// to end date), then alphabetical for items with no dates.
function shelfSort(a, b) {
  const ar = a.status === "reading" ? 1 : 0;
  const br = b.status === "reading" ? 1 : 0;
  if (ar !== br) return br - ar;
  const ka = a.dateStart || a.dateEnd || "";
  const kb = b.dateStart || b.dateEnd || "";
  if (ka && kb) return kb.localeCompare(ka); // descending
  if (ka) return -1;
  if (kb) return 1;
  return (a.title || "").localeCompare(b.title || "");
}

function yearStats(books) {
  let pages = 0;
  let days = 0;
  for (const b of books) {
    if (b.status !== "finished") continue;
    if (b.pages && b.daysReading) {
      pages += b.pages;
      days += b.daysReading;
    }
  }
  if (!days) return null;
  return Math.round(pages / days);
}

const OPEN_BOOK_KEY = "libri:libroAperto";
function readOpenBook() {
  try {
    return sessionStorage.getItem(OPEN_BOOK_KEY);
  } catch {
    return null;
  }
}

export default function App() {
  // Pagina pubblica di condivisione: ?share=<id> mostra solo frasi/concetti
  // condivisi, senza caricare la libreria.
  const shareId = new URLSearchParams(window.location.search).get("share");
  if (shareId) return <SharePage id={shareId} />;

  return <Library />;
}

function Library() {
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState(null); // book being viewed/edited
  // true se il libro è stato aperto con un clic sullo scaffale: in quel caso
  // la scheda si apre con l'animazione della copertina.
  const [fromShelf, setFromShelf] = useState(false);
  const [collapsed, setCollapsed] = useState({}); // { [yearOrZero]: true }
  const [query, setQuery] = useState("");

  useEffect(() => {
    (async () => {
      try {
        // Allow a one-off force-reseed via ?seed=force. After the seed we
        // strip the query so a refresh doesn't redo it endlessly.
        const params = new URLSearchParams(window.location.search);
        const force = params.get("seed") === "force";
        const all = await fetchAllBooks({ force });
        setBooks(all);
        // Se Android aveva tolto l'app dalla memoria mentre era aperto un
        // libro, al rientro lo riapriamo invece di tornare alla home.
        const openId = readOpenBook();
        const open = openId && all.find((b) => b.id === openId);
        if (open) {
          setFromShelf(false);
          setSelected(open);
        }
        if (force) {
          params.delete("seed");
          const cleanUrl =
            window.location.pathname +
            (params.toString() ? `?${params.toString()}` : "") +
            window.location.hash;
          window.history.replaceState({}, "", cleanUrl);
          // eslint-disable-next-line no-alert
          alert(
            `Re-seed completato: ${all.length} libri ricaricati con tutte le note.`
          );
        }
      } catch (e) {
        console.error(e);
        setError(String(e.message || e));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // Ricorda il libro aperto per questa sessione (vedi sopra).
  useEffect(() => {
    try {
      if (selected?.id) sessionStorage.setItem(OPEN_BOOK_KEY, selected.id);
      else if (!loading) sessionStorage.removeItem(OPEN_BOOK_KEY);
    } catch {}
  }, [selected, loading]);

  // Avvisa l'animazione di apertura (src/intro) che i libri sono pronti.
  useEffect(() => {
    if (loading) return;
    window.__libriPronto = true;
    window.dispatchEvent(new Event("libri:pronto"));
  }, [loading]);

  const filteredBooks = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return books;
    return books.filter((b) => {
      const t = (b.title || "").toLowerCase();
      const a = (b.author || "").toLowerCase();
      return t.includes(q) || a.includes(q);
    });
  }, [books, query]);

  const grouped = useMemo(() => groupByYear(filteredBooks), [filteredBooks]);
  const years = useMemo(
    () => [...grouped.keys()].filter((y) => y > 0).sort((a, b) => b - a),
    [grouped]
  );

  const stats = useMemo(() => {
    const finished = books.filter((b) => b.status === "finished");
    const totPages = finished.reduce((s, b) => s + (b.pages || 0), 0);
    const totCost = books.reduce((s, b) => s + (b.cost || 0), 0);
    const reading = books.filter((b) => b.status === "reading").length;
    return {
      tot: books.length,
      finished: finished.length,
      pages: totPages,
      cost: totCost,
      reading,
    };
  }, [books]);

  // Persist a book and refresh the list. This is called automatically by the
  // detail view (auto-save) on every edit, so it must NOT close the modal —
  // closing is handled separately by onClose.
  async function handleSave(book) {
    if (!book.id) book.id = `book-${Date.now()}`;
    const saved = await saveBook(book);
    setBooks((bs) => {
      const idx = bs.findIndex((b) => b.id === saved.id);
      if (idx >= 0) {
        const next = [...bs];
        next[idx] = saved;
        return next;
      }
      return [...bs, saved];
    });
    return saved;
  }

  async function handleDelete(book) {
    const ok = window.confirm(`Eliminare "${book.title}" dalla libreria?`);
    if (!ok) return;
    await deleteBook(book.id);
    setBooks((bs) => bs.filter((b) => b.id !== book.id));
    setSelected(null);
  }

  function openFromShelf(book) {
    setFromShelf(true);
    setSelected(book);
  }

  function handleAdd(year) {
    const b = emptyBook(year);
    if (year === 0) b.status = "toread";
    setFromShelf(false);
    setSelected(b);
  }

  function toggleShelf(key) {
    setCollapsed((c) => ({ ...c, [key]: !c[key] }));
  }

  function sublabelFor(yearKey, list) {
    const reading = list.filter((b) => b.status === "reading").length;
    const total = list.length;
    const totLabel = `${total} libr${total === 1 ? "o" : "i"}`;
    if (yearKey === 0) {
      return total > 0 ? `${totLabel} in coda` : "vuoto — aggiungi qui i prossimi libri";
    }
    const ppd = yearStats(list);
    const parts = [totLabel];
    if (reading > 0) parts.push(`${reading} in lettura`);
    if (ppd) parts.push(`${ppd} pag/giorno`);
    return parts.join(" · ");
  }

  if (loading) {
    return (
      <div className="app">
        <header className="app-header">
          <h1>La Mia Libreria</h1>
          <p className="subtitle">Carico gli scaffali…</p>
        </header>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-row">
          <img className="app-logo" src="/logo.png" alt="La Mia Libreria" />
          <div className="header-titles">
            <h1>La Mia Libreria</h1>
            <p className="subtitle">
              {hasFirebaseConfig
                ? "Sincronizzata su tutti i dispositivi"
                : "Modalità locale (Firebase non ancora configurato)"}
            </p>
          </div>
        </div>
        <div className="stats">
          <div className="stat">
            <span className="v">{stats.tot}</span>
            <span className="l">Libri totali</span>
          </div>
          <div className="stat">
            <span className="v">{stats.finished}</span>
            <span className="l">Letti</span>
          </div>
          <div className="stat">
            <span className="v">{stats.reading}</span>
            <span className="l">In lettura</span>
          </div>
          <div className="stat">
            <span className="v">{stats.pages.toLocaleString("it-IT")}</span>
            <span className="l">Pagine</span>
          </div>
          <div className="stat">
            <span className="v">
              €{stats.cost.toFixed(2).replace(".", ",")}
            </span>
            <span className="l">Spesi</span>
          </div>
        </div>

        {error && (
          <p style={{ color: "#f4b4a8", marginTop: 14 }}>
            Errore caricamento: {error}
          </p>
        )}
      </header>

      <div className="search-bar">
        <svg
          className="search-icon"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
          <line
            x1="16.5"
            y1="16.5"
            x2="21"
            y2="21"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
        <input
          type="search"
          placeholder="Cerca per titolo o autore…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Cerca libro per titolo o autore"
        />
        {query && (
          <button
            type="button"
            className="search-clear"
            onClick={() => setQuery("")}
            aria-label="Cancella ricerca"
            title="Cancella ricerca"
          >
            ×
          </button>
        )}
        {query && (
          <span className="search-count">
            {filteredBooks.length} {filteredBooks.length === 1 ? "risultato" : "risultati"}
          </span>
        )}
      </div>

      <nav className="year-nav">
        <button
          onClick={() =>
            document.getElementById("shelf-0")?.scrollIntoView({ behavior: "smooth" })
          }
        >
          Da leggere
        </button>
        {years.map((y) => (
          <button
            key={y}
            onClick={() =>
              document
                .getElementById(`shelf-${y}`)
                ?.scrollIntoView({ behavior: "smooth" })
            }
          >
            {y}
          </button>
        ))}
      </nav>

      {/* "Da leggere" shelf — year 0 is reserved for wishlist.
          During an active search, hide it if no toread book matches. */}
      {(!query || (grouped.get(0) || []).length > 0) && (
        <div id="shelf-0">
          <Shelf
            label="Da leggere"
            sublabel={sublabelFor(0, grouped.get(0) || [])}
            books={(grouped.get(0) || []).slice().sort(shelfSort)}
            onPick={openFromShelf}
            onAdd={query ? undefined : () => handleAdd(0)}
            collapsed={!!collapsed[0]}
            onToggleCollapse={() => toggleShelf(0)}
          />
        </div>
      )}

      {years.map((y) => (
        <div key={y} id={`shelf-${y}`}>
          <Shelf
            label={`${y}`}
            sublabel={sublabelFor(y, grouped.get(y) || [])}
            books={(grouped.get(y) || []).slice().sort(shelfSort)}
            onPick={openFromShelf}
            collapsed={!!collapsed[y]}
            onToggleCollapse={() => toggleShelf(y)}
          />
        </div>
      ))}

      {query && filteredBooks.length === 0 && (
        <div className="no-results">
          Nessun libro corrisponde a “<strong>{query}</strong>”.
        </div>
      )}

      {selected && (
        <BookDetail
          key={selected.id || "nuovo"}
          book={selected}
          animateFromShelf={fromShelf}
          onClose={() => setSelected(null)}
          onSave={handleSave}
          onDelete={handleDelete}
        />
      )}
    </div>
  );
}
