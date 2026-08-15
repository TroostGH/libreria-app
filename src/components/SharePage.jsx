import React, { useEffect, useState } from "react";
import { fetchShare } from "../lib/share.js";

// Pagina pubblica di sola lettura, aperta con ?share=<id>.
// Mostra solo le frasi e i concetti scelti al momento della condivisione.
export default function SharePage({ id }) {
  const [data, setData] = useState(null);
  const [state, setState] = useState("loading"); // loading | ok | notfound | error

  useEffect(() => {
    (async () => {
      try {
        const d = await fetchShare(id);
        if (!d) {
          setState("notfound");
          return;
        }
        setData(d);
        setState("ok");
      } catch (e) {
        console.error(e);
        setState("error");
      }
    })();
  }, [id]);

  if (state === "loading") {
    return (
      <div className="share-page">
        <p className="share-loading">Carico la condivisione…</p>
      </div>
    );
  }

  if (state !== "ok") {
    return (
      <div className="share-page">
        <div className="share-card">
          <h1>Ops…</h1>
          <p className="share-empty">
            {state === "notfound"
              ? "Questa condivisione non esiste (o è stata rimossa)."
              : "Errore nel caricamento della condivisione."}
          </p>
        </div>
      </div>
    );
  }

  const quotes = data.quotes || [];
  const concepts = data.concepts || [];

  return (
    <div className="share-page">
      <div className="share-card">
        <p className="share-kicker">Dalla libreria di Davide</p>
        <h1>{data.title}</h1>
        {data.author && <p className="share-author">{data.author}</p>}

        {quotes.length > 0 && (
          <div className="share-section">
            <h2>Frasi</h2>
            {quotes.map((q, i) => (
              <blockquote key={i} className="share-quote">
                {q}
              </blockquote>
            ))}
          </div>
        )}

        {concepts.length > 0 && (
          <div className="share-section">
            <h2>Concetti</h2>
            {concepts.map((c, i) => (
              <p key={i} className="share-concept">
                {c}
              </p>
            ))}
          </div>
        )}

        {quotes.length === 0 && concepts.length === 0 && (
          <p className="share-empty">Nessun contenuto condiviso.</p>
        )}
      </div>
    </div>
  );
}
