# North Pole Post

[Open the family Secret Santa organizer](https://coreyphillips.github.io/secret-santa/). Add each person, mark the couples, and draw names. Everyone gives once and receives once. Both partners in a couple are excluded from drawing each other, and nobody draws their own name. If the group has no possible draw, the organizer asks you to adjust the list.

## Run it privately

[Download the standalone organizer](https://github.com/coreyphillips/secret-santa/raw/refs/heads/main/North%20Pole%20Post.html) and open it in your browser. Keep it in the same location to keep using that browser’s saved exchange. Use **Save file** to give each person their envelope. You can also share the saved envelope through a file-sharing service and give only its recipient access to that link.

If you edit the source, run `npm run offline` with Node.js to rebuild the standalone organizer.

To use the web version locally, start a server with Python 3.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open [the organizer](http://127.0.0.1:8000/) in your browser. Return using the same address and browser profile to pick up where you left off. The family list, couples, and current draw stay in that browser's local storage. Clearing site data or closing a private browsing session can erase them.

## Hand out the envelopes

After the draw, copy each giver's personal link and send it directly to them. When they open the link, they can reveal who they are shopping for. The part after the `#` carries just that envelope and stays in the browser when the page loads. Anyone with the complete link can open it. A new draw leaves previously shared envelopes readable.

A link works wherever its website is accessible. Localhost links point to the recipient's own device, and an owner-only website requires access to that host. To keep the website private, download each person's self-contained HTML envelope and send the file directly. They can open it in a browser, even offline.

## Update GitHub Pages

The public site runs at [coreyphillips.github.io/secret-santa/](https://coreyphillips.github.io/secret-santa/). Each organizer’s family list and draw stay in their own browser. Publishing uploads only the static app in `dist/`.

After pushing changes to `main`, go to **Actions > Publish to GitHub Pages > Run workflow**. Select `main` and run it. The repository uses **GitHub Actions** as its Pages source, and updates publish when you run this workflow.
