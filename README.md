# Bohnsack & Lewis Family Tree

A family tree for the Bohnsack and Lewis family. It covers 67 people across 16 generations and shows the evidence behind each one.

The whole site is one static page. It has no server, no database, no tracking and no outside requests. The font, the styles, the data and the script are all inside `docs/index.html`.

## Put it online with GitHub Pages

1. Open the repository on GitHub and go to Settings, then Pages.
2. Under Build and deployment, set Source to "Deploy from a branch".
3. Choose the `main` branch and the `/docs` folder, then save.

The site appears at `https://z-brenner.github.io/blancestry/` after a minute or two. The share image and the link preview already point at that address.

## Put it online with Cloudflare

Sign in to the Cloudflare account you want to use, then deploy.

```
npx wrangler login
npx wrangler deploy
```

`wrangler.jsonc` serves the same `docs` folder. `docs/_headers` adds security headers and a no-index header on Cloudflare.

If the Cloudflare address becomes the main address, rebuild with it so that link previews use it:

```
SITE_URL=https://your-address.example/ node build.mjs
```

## Change the tree

All of the family data lives in `src/data.js`.

* `P` holds the people. Each person has an ahnentafel number. Sabrina is 1. A person's father is twice their number and their mother is twice their number plus one.
* `S` holds the sources, each with a status from the last check.
* `LINKS` holds the evidence for each step of the Mayflower line.
* `EVENTS` holds the gold marks on the timeline.

After a change, rebuild the page:

```
node build.mjs
```

The build stops with a clear message if the data has a mistake, such as a missing source, a child born before a parent, or a living person with a date.

The share image and the PNG icons are drawn from the built page. Redraw them when the tree or the favicon changes. This step needs Python, Playwright and Chrome.

```
python3 scripts/make-images.py
```

## Privacy

* The page asks search engines not to index it. Link previews still work. Remove the `robots` line in `src/index.template.html` to allow indexing.
* Living people appear by name only. The build fails if a living person has a date.
* There are no street addresses, phone numbers or contact details.
* This repository is public, so the names in `src/data.js` are public too. Make the repository private, or put the Cloudflare site behind Cloudflare Access, if the family would like it limited to invited people.

## Reading comfort

Several family members have dyslexia, so the page follows common dyslexia style guidance. It uses the Lexend typeface, large text, short lines, dark ink on a soft cream background, no italics and no all-caps. Icons sit beside every label and most detail is tucked behind a tap. The "A A" button in the top bar makes all text larger.

## Credits

Lexend is used under the SIL Open Font License. The code is under the MIT License. See `LICENSE`.
