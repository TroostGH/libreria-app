import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";

// Inserisce l'animazione di apertura (src/intro) direttamente dentro
// index.html: così parte subito, senza aspettare il bundle dell'app.
function inlineIntro() {
  const read = (f) => readFileSync(new URL(`./src/intro/${f}`, import.meta.url), "utf8");
  return {
    name: "inline-intro",
    transformIndexHtml(html) {
      return html
        .replace("<!-- INTRO_CSS -->", `<style>${read("intro.css")}</style>`)
        .replace("<!-- INTRO_JS -->", `<script>${read("intro.js")}</script>`);
    },
  };
}

export default defineConfig({
  plugins: [react(), inlineIntro()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    open: false,
  },
});
