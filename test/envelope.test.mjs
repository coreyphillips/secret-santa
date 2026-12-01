import assert from "node:assert/strict";
import { resolveObjectURL } from "node:buffer";
import test from "node:test";
import { createGiftHash } from "../dist/draw.js";
import { downloadEnvelope } from "../dist/envelope.js";

test("downloaded envelope uses a safe filename and reveals an escaped recipient offline", async t => {
  const giver = 'Zoë / <img src=x> & "Me"';
  const recipient = "</h2><script>alert('hi')</script>🎄";
  const hash = await createGiftHash(giver, recipient);
  let anchor;
  let file;
  t.mock.timers.enable({ apis: ["setTimeout"] });
  globalThis.document = {
    body: { append(element) { anchor = element; } },
    createElement(tag) {
      assert.equal(tag, "a");
      return {
        click() { file = resolveObjectURL(this.href); },
        remove() { assert.equal(this, anchor); },
      };
    },
  };
  t.after(() => { delete globalThis.document; });
  await downloadEnvelope(giver, hash);
  assert.equal(anchor.download, "secret-santa-zoë-img-src-x-me.html");
  assert.equal(file.type, "text/html;charset=utf-8");
  const html = await file.text();
  assert.match(html, /<h1>For Zoë \/ &lt;img src=x&gt; &amp; &quot;Me&quot;<\/h1>/);
  assert.match(html, /<details>\s*<summary>[\s\S]*?<\/summary>[\s\S]*?&lt;\/h2&gt;&lt;script&gt;alert\(&#39;hi&#39;\)&lt;\/script&gt;🎄[\s\S]*?<\/details>/);
  assert.doesNotMatch(html, /<script\b|<details\s+open|https?:\/\/|#gift=/i);
  t.mock.timers.tick(30_000);
  assert.equal(resolveObjectURL(anchor.href), undefined);
});

test("refuses a mismatched giver or damaged link before downloading", async () => {
  const hash = await createGiftHash("Jamie", "Sky");
  await assert.rejects(downloadEnvelope("Robin", hash), /different family member/);
  await assert.rejects(downloadEnvelope("Jamie", hash.slice(0, -5)), /invalid/);
});
