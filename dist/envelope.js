import { readGiftHash } from "./draw.js";

function escapeHtml(text) {
  const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return text.replace(/[&<>"']/g, character => entities[character]);
}

function envelopeHtml(giverName, recipientName) {
  const giver = escapeHtml(giverName);
  const recipient = escapeHtml(recipientName);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="referrer" content="no-referrer">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
  <title>A Secret Santa envelope for ${giver}</title>
  <style>
    * { box-sizing: border-box }
    body {
      min-height: 100vh; min-height: 100svh; margin: 0; display: grid;
      place-items: center; padding: clamp(1rem, 5vw, 3rem);
      background: #16392f; color: #223d31; font: 1rem/1.5 system-ui, sans-serif;
    }
    main {
      width: min(100%, 32rem); text-align: center; overflow-wrap: anywhere;
      background: #fff8e8; padding: clamp(2.2rem, 8vw, 4.25rem) clamp(1.5rem, 6vw, 3rem);
      border: 1px solid #a8894d; outline: 1px solid #b3975a; outline-offset: -0.55rem;
      box-shadow: 0 1.25rem 3rem #0b241c55;
    }
    .seal {
      display: grid; place-items: center; width: 3.5rem; height: 3.5rem; margin: 0 auto 1.4rem;
      border-radius: 50%; color: #fff3d2; background: #8b3441;
      outline: 1px solid #d8ab86; outline-offset: -0.28rem; font: 2.1rem/1 Georgia, serif;
    }
    .label { font-size: .875rem; font-weight: 650; text-transform: uppercase; letter-spacing: .16em }
    h1, h2 { font: normal clamp(2rem, 8vw, 3.4rem)/1.12 Georgia, serif; margin: .5rem 0 0 }
    details { margin: 2rem auto 0 }
    summary {
      display: inline-block; padding: .8rem 1.5rem; border-radius: .3rem;
      cursor: pointer; color: #fff8e8; background: #234b3b; font-weight: 600; list-style: none;
    }
    summary::-webkit-details-marker { display: none }
    summary:focus-visible { outline: 3px solid #8b3441; outline-offset: .25rem }
    summary:hover { background: #16392f }
    summary .close, details[open] summary .open { display: none }
    details[open] summary .close { display: inline }
    .slip { border-top: 1px solid #cfb98a; margin-top: 2rem; padding-top: 1.5rem }
    .slip p { margin: 0 }
    h2 { color: #8b3441 }
  </style>
</head>
<body>
  <main>
    <span class="seal" aria-hidden="true">❄</span>
    <span class="label">Secret Santa</span>
    <h1>For ${giver}</h1>
    <details>
      <summary><span class="open">Reveal my recipient</span><span class="close">Hide my recipient</span></summary>
      <div class="slip">
        <p>You’re giving a gift to</p>
        <h2>${recipient}</h2>
      </div>
    </details>
  </main>
</body>
</html>`;
}

export async function downloadEnvelope(giverName, hash) {
  const assignment = await readGiftHash(hash);
  if (assignment.giverName !== giverName) {
    throw new Error("This gift link belongs to a different family member.");
  }
  const slug = giverName.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
  const fileName = "secret-santa-" + ([...slug].slice(0, 48).join("") || "gift") + ".html";
  const file = new Blob([envelopeHtml(giverName, assignment.recipientName)], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  try {
    link.href = url;
    link.download = fileName;
    link.hidden = true;
    document.body.append(link);
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
}
