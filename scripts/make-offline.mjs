import { readFile, writeFile } from "node:fs/promises";

const project = new URL("../", import.meta.url);
const distribution = new URL("dist/", project);
const read = (file, encoding) => readFile(new URL(file, distribution), encoding);
const asDataUrl = (type, bytes) => "data:" + type + ";base64," + Buffer.from(bytes).toString("base64");

async function embedModule(file) {
  let source = await read(file, "utf8");
  // Data URLs have no directory, so inline the local module graph from its leaves.
  const imports = [...source.matchAll(/\bfrom "(\.\/[\w-]+\.js)"/g)];
  for (const match of imports) {
    const dependency = await embedModule(match[1]);
    source = source.replace(match[0], 'from "' + dependency + '"');
  }
  return asDataUrl("text/javascript", source);
}

const [template, css, gift, favicon, app] = await Promise.all([
  read("index.html", "utf8"), read("style.css", "utf8"),
  read("assets/gifts.webp"), read("favicon.svg"), embedModule("app.js"),
]);
const html = template
  .replace('<link rel="stylesheet" href="./style.css">', () => "<style>" + css + "</style>")
  .replace('href="./favicon.svg"', () => 'href="' + asDataUrl("image/svg+xml", favicon) + '"')
  .replace('src="./app.js"', () => 'src="' + app + '"')
  .replaceAll('src="./assets/gifts.webp"', () => 'src="' + asDataUrl("image/webp", gift) + '"');
const destination = new URL("North Pole Post.html", project);
await writeFile(destination, html);
console.log("Created North Pole Post.html. Open it in your browser.");
