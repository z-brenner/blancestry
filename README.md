# Lewis & Bohnsack Family Tree

A family tree for the Lewis and Bohnsack family. It covers 68 people across 16 generations and shows the evidence behind each one.

The whole site is one static page. It has no server, no database, no tracking and no outside requests. The font, the styles, the data and the script are all inside `docs/index.html`. A second page, `docs/family.html`, holds the same tree in plain words with no script at all.

## How it goes online

GitHub Pages serves the site from the `gh-pages` branch at `https://z-brenner.github.io/blancestry/`. That branch holds a copy of the `docs` folder and nothing else.

To publish a new version, rebuild, commit, and then copy `docs` to `gh-pages`:

```
node build.mjs
git add -A && git commit -m "Update the tree"
git push origin main
git push origin `git subtree split --prefix docs main`:gh-pages --force
```

If the site ever stops updating, open Settings, then Pages, and check that the source is "Deploy from a branch" with `gh-pages` and `/ (root)`.

The share image and the link preview point at the address above. If the site moves, rebuild with the new address:

```
SITE_URL=https://your-address.example/ node build.mjs
```

## Change the tree

All of the family data lives in `src/data.js`.

* `P` holds the people. Each person has an ahnentafel number. Sabrina is 1. A person's father is twice their number and their mother is twice their number plus one.
* `S` holds the sources, each with a status from the last check.
* `LINKS` holds the evidence for each step of the Mayflower line.
* `EVENTS` holds the gold marks on the timeline.
* `SIBLINGS` holds Sabrina's sisters and brothers. They share every ancestor, so they stand beside her at the start of the tree.
* `FAMILIES`, `NEXT_STEPS` and `ALSO_RELATED` hold the words on the family cards and in the Mayflower section.
* `PLACES` holds the longitude and latitude of every stop on a family's route. The map reads it.

After a change, rebuild the page:

```
node build.mjs
```

The build stops with a clear message if the data has a mistake, such as a missing source, a child born before a parent, or a living person with a date.

## The map

The "Four families" section has a map of the lower 48 states with the path each family followed. Picking a family zooms the map to its stops, numbers them in order and draws the path. Stops that crowd each other on screen step apart, and a thin line ties each one back to its true spot.

The outline of the country is stored in `src/art/map.js`, so the normal build needs nothing extra. Redraw it only when `PLACES` changes:

```
npm install
node scripts/make-map.mjs
```

The outline comes from the `us-atlas` package, which is built from public US Census Bureau files. The build stops if a route names a place that is not on the map.

The share image, the PNG icons and the home-screen icons are drawn from the built page. Redraw them when the tree or the favicon changes. This step needs Python, Playwright and Chrome.

```
python3 scripts/make-images.py
```

## For AI assistants

Family members can ask ChatGPT, Claude or Gemini about the tree.

* `docs/family.html` is the whole tree in plain words: every person, the Mayflower line with the strength of each link, the four families and every source. It has no script, so an assistant can read it directly. `src/plain.js` writes it during the build.
* The card at the top of the main page copies a ready-made question that points at that page. The ChatGPT and Claude buttons also open the assistant with the question filled in. Gemini has no dependable way to do that, so its button copies the question and opens the app for pasting. These link formats are not official and were last checked in December 2026.
* If an assistant cannot open links, "Copy the whole record" under "See what gets copied" copies the record itself, about 68,000 characters.
* The question carries only the page address, never a name.
* The record tells assistants to answer from the page only, not to guess about living people, and not to call the Mayflower line proven.
* Both pages ask search engines not to index them.

## On a phone

The page is built for one thumb.

* The fan chart comes first. Names inside it are drawn large enough to read, so fewer fit on a small screen.
* The family tree turns into an outline below 700 pixels wide. Parents hang under each person, so the page only scrolls down.
* A person's card slides up from the bottom. Pull it down, tap outside it, or press the phone's back button to close it.
* Every card has its own address, such as `#p12`. The share button on a card sends that address.
* The four families sit in one row that swipes sideways.
* Long lists start short. A button opens the rest.
* `manifest.webmanifest` lets a phone add the site to its home screen with the family icon.

One rule runs through the whole design. Anything you can tap is a raised tile with a darker bottom edge. Anything that only tells you something is flat.

## Privacy

* The page asks search engines not to index it. Link previews still work. Remove the `robots` line in `src/index.template.html` to allow indexing.
* Living people appear by name only. The build fails if a living person has a date, in the tree or in the plain record.
* There are no street addresses, phone numbers or contact details.
* This repository and the site are public, so the names in `src/data.js` are public too. GitHub Pages cannot limit a site to invited people on a free account.

## Reading comfort

Several family members have dyslexia, so the page follows common dyslexia style guidance. It uses the Lexend typeface, large text, short lines, dark ink on a soft cream background, no italics and no all-caps. Icons sit beside every label and most detail is tucked behind a tap. Buttons are at least 40 pixels tall. The "A A" button in the top bar makes all text larger, including the labels inside the charts. The page honors the reduced motion setting.

## Credits

Lexend is used under the SIL Open Font License. The code is under the MIT License. See `LICENSE`.
