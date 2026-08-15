// Condivisione: salva uno snapshot (titolo, autore, frasi e concetti
// selezionati) nella collection "shares" di Firestore e genera un link
// pubblico di sola lettura: https://<host>/?share=<id>
//
// È uno snapshot: se dopo modifichi il libro, la pagina condivisa resta
// com'era al momento della condivisione.

import { db, hasFirebaseConfig } from "../firebase.js";
import { doc, getDoc, setDoc } from "firebase/firestore";

function randomId(len = 10) {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let out = "";
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  for (const b of bytes) out += chars[b % chars.length];
  return out;
}

export async function createShare({ title, author, quotes, concepts }) {
  if (!hasFirebaseConfig || !db) {
    throw new Error("Condivisione disponibile solo con Firebase configurato.");
  }
  const id = randomId();
  await setDoc(doc(db, "shares", id), {
    title: title || "",
    author: author || "",
    quotes: quotes || [],
    concepts: concepts || [],
    createdAt: new Date().toISOString(),
  });
  return id;
}

export async function fetchShare(id) {
  if (!hasFirebaseConfig || !db) return null;
  const snap = await getDoc(doc(db, "shares", id));
  return snap.exists() ? snap.data() : null;
}

export function shareUrl(id) {
  return `${window.location.origin}/?share=${id}`;
}
