# North Pole Post

A Secret Santa organizer for your family. Add each person, mark the couples, and draw names. Everyone gives once and receives once. Both partners in a couple are excluded from drawing each other, and nobody draws their own name. If the group has no possible draw, the organizer asks you to adjust the list.

## Run it privately

From the project directory, start a local server with Python 3.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open [the organizer](http://127.0.0.1:8000/) in your browser. Return using the same address and browser profile to pick up where you left off. The family list, couples, and current draw stay in that browser's local storage. Clearing site data or closing a private browsing session can erase them.

## Hand out the envelopes

After the draw, copy each giver's personal link and send it directly to them. When they open the link, they can reveal who they are shopping for. The part after the `#` carries just that envelope and stays in the browser when the page loads. Anyone with the complete link can open it. A new draw leaves previously shared envelopes readable.

A link works wherever its website is accessible. Localhost links point to the recipient's own device, and an owner-only website requires access to that host. To keep the website private, download each person's self-contained HTML envelope and send the file directly. They can open it in a browser, even offline.

## Publish to GitHub Pages later

The site is ready for [coreyphillips.github.io/secret-santa/](https://coreyphillips.github.io/secret-santa/). A personal GitHub Pages site is public when published, including when its source repository is private. Keep Pages disabled until you're ready to share the website. Publishing uploads the static files in `dist/`. Your organizer's browser storage stays on its original host. [GitHub Pages visibility and plan requirements](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site)

1. In the `coreyphillips/secret-santa` repository, open **Settings > Pages** and select **GitHub Actions** as the source.
2. In **Actions**, select **Publish to GitHub Pages**, choose **Run workflow**, and run it from the intended branch.
3. Open the deployment URL once the workflow succeeds. Run the workflow again whenever you want to publish an update.
