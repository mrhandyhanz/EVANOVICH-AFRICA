# QA report — I Know Evanovich Africa Foundation website

Date: 16 December 2026
Scope: rebuild of the seven original pages, three policy pages, a 404 page, robots, sitemap, and the shared layout.

## Fix pass — 31 December 2026

Scope: fix inactive buttons and other defects found on the published GitHub Pages site and in the new Eleventy site.

### Root cause of the inactive buttons

- GitHub Pages was still serving the old static HTML from an earlier deployment. The new Eleventy site builds to `_site/`, which is ignored by Git, and the old root files were moved to `legacy/`. The Pages build for the new commit was stuck in "building" and never published the new site.
- The new templates also used root-only paths (`/assets/...`, `/about/`). On the project site `https://mrhandyhanz.github.io/EVANOVICH-AFRICA/`, those paths point to the wrong place, so CSS, JavaScript, images and navigation would fail and every JS button would be inactive.

### Changes made

| Issue | Fix |
|---|---|
| Live site served old pages with dead `href="#"` buttons, dead hero buttons and a broken donation/contact form | Added `.github/workflows/deploy.yml` to build and deploy `_site/` to GitHub Pages on every push to `main` (needs Pages source set to **GitHub Actions**) |
| Root-only paths break on the GitHub Pages project sub-path | Added a `BASE_PATH` build setting and a `url()` template helper in `.eleventy.js`. Every internal link, asset, image variant, favicon and gallery/lightbox path now uses it. Canonical, Open Graph, JSON-LD, sitemap and robots use the live address `https://mrhandyhanz.github.io/EVANOVICH-AFRICA` |
| "Support Healthcare / Clean Water / Nutrition / Education" buttons went to the donate page but ignored the chosen program | Donation script now reads `?program=...` and preselects that program in the form |
| Donation builder: after typing a custom amount, choosing a preset amount was ignored because the custom field was not cleared | Choosing a preset amount now clears the custom field |
| Donation builder: a custom amount of `0` or a negative number was shown as a valid gift | Custom amount is used only when it is a positive number |
| Donation builder: "Card" could be chosen although the page says card is not available | Card option is disabled and labelled "Card (not available yet)" |
| Contact form put the visitor's name and email into HTML without escaping | Added HTML escaping for all visitor text shown in status messages |
| About page button "See our transparency work" went to the top of Stories instead of the transparency section | Link now goes to `/stories/#transparency` |
| `robots.txt` disallow path was root-only | Uses `basePath` now |
| Quality scripts assumed a root build | `check-build.mjs` and `qa-browser.mjs` now accept `BASE_PATH`, check that every root-relative URL uses it, and test the program preselect on the donate page |

### Verification

- Root build (`npm run build`) and `npm run qa`: pass (11 pages, 476 links, 51 images, HTML validation clean).
- Sub-path build (`BASE_PATH=/EVANOVICH-AFRICA/ npm run build` and `BASE_PATH=/EVANOVICH-AFRICA/ npm run qa`): pass.
- Browser checks (`qa-browser.mjs`) on the built site served at a local `/EVANOVICH-AFRICA/` path: all 11 pages load, all images load, no console errors, no horizontal overflow; mobile menu, counters, slider, gallery filters, lightbox, contact form, donation builder and program CTA pass.
- Extra browser checks: custom amount → preset switch, zero custom amount rejection, disabled Card option, and `?program=education` preselection pass.
- Live site: the workflow deployed the site and the Pages source is now **GitHub Actions**. Browser checks against `https://mrhandyhanz.github.io/EVANOVICH-AFRICA/` pass for all 11 pages and all interactions. Additional live checks pass for `?program=nutrition` preselection, custom-to-preset amount switching and the disabled Card option.

## 1. Result

| Check | Tool | Result |
|---|---|---|
| Production build (`npm run build`) | Eleventy 3.1.8 | Pass — 13 files written |
| Links, images, metadata, JSON-LD, content rules | `scripts/check-build.mjs` | Pass — 476 internal links, 51 images, 11 pages |
| HTML validity | `html-validate` 9 | Pass — 0 errors |
| JavaScript syntax | `node --check` | Pass |
| Rendered pages at 1440 px and 390 px | Playwright / Chromium 131 | Pass — all 11 pages, no console errors, no horizontal overflow, all images load |
| Interactions | Playwright | Pass — mobile menu, counters, slider, gallery filter, lightbox, contact form, donation builder, program CTA |
| Rendered look | Screenshots in `qa/` | Reviewed on desktop and mobile for home, about, programs, stories, gallery, donate, contact, 404, policy pages |

Measured on the built site, mobile viewport (390×844), Google Fonts blocked to remove third-party time:

- Home initial load: 123 KB (6 requests)
- Programs initial load: 171 KB (8 requests)
- Gallery initial load: 606 KB (20 requests; 20 thumbnails)
- CSS 34.5 KB, JS 18.7 KB, both uncompressed

These are transfer sizes on the local test server, not a network speed measurement.

## 2. Issues found in the original site and what changed

### Critical

| Issue | Resolution |
|---|---|
| All 27 local image references were broken (`Images/` vs `images.`, missing `images/gallery/` folder) | Assets renamed to `src/assets/images/original/`, lower-case paths, one generated variant set, every reference checked by the build script |
| `index.html` had 4 Markdown fences, 2 DOCTYPEs, 2 `<html>`, 2 `<head>`, 2 `<body>`, 2 closing tags | All pages rebuilt from one Nunjucks layout; no duplicated structure remains |
| `about.html` and `contact.html` ended with `<!-- reuse footer -->` | One shared footer component on every page |
| Placeholder phone `+256 XXX XXX XXX` on 6 pages | Removed. Phone is a config field; it is hidden when empty |
| Rickroll YouTube embed (`dQw4w9WgXcQ`) on the home page | Removed. No video embed remains |
| Two unused video files (19.6 MB) and an empty `okey` file in the image folder | Removed from assets; originals otherwise kept |
| Donation form had no action and pretended to process payments | Rebuilt as an honest gift builder that prepares an email; the page states clearly that online payment is not enabled |
| Contact form had no action and no validation | Client-side validation, clear error messages, honest "not sent yet" hand-off with a pre-filled email; optional endpoint ready in config |
| 12 dead `href="#"` links; two hero buttons with no action | Every link and button now points to a real page, anchor or action |
| Header oversized (130 px top bar + 55 px nav = 185 px) | One compact sticky bar, 68 px |

### Design, accessibility and content

| Issue | Resolution |
|---|---|
| Header and nav copy-pasted 7 times; gallery used different markup and logo | One header and one footer component; one navigation source (`site.json`) |
| No active-page state | `aria-current="page"` plus gold highlight |
| Gold text on white (`stat-card h2`, `impact-card h3`) failed contrast | Dark ochre `#8a5a28` on white/cream for numbers and links; gold kept on dark backgrounds only |
| Several images without `alt`; empty alt on decorative images | Every informative image has a descriptive alt written from the actual photograph |
| 68 tiny icons loaded from an external icon font | 18 inline SVG icons, no icon font request |
| Empty search-engine metadata | Unique title and description per page, canonical, Open Graph, Twitter card, favicon set, NGO JSON-LD with known data only |
| No policy or trust pages | Privacy policy, terms, donation and refund policy (drafts, clearly marked), transparency section, 404 page |
| Fake trust claims: "Registered NGO", "Independent Audit Logs", "4 Major Audits Completed", "Fully registered NGO" | Removed. These appear only when the foundation supplies verified values (registration number) or real documents (transparency list shows status) |
| No gallery filtering or lightbox | Both implemented and tested |
| Duplicate CSS rules (1,996 lines with repeats) | Rewritten as one readable stylesheet with design tokens |
| Tailwind CDN loaded but almost unused | Removed |
| Images: 29 MB, no sizes, no lazy loading, no width/height | WebP at 400/800/1200 px + JPEG fallback, `srcset`/`sizes`, `loading="lazy"`, `decoding="async"`, explicit dimensions, `fetchpriority="high"` on the hero image |

## 3. Outstanding issues and limits of this check

1. **Real network speed was not measured.** Only local transfer sizes were collected.
2. **Fonts come from Google Fonts.** The site depends on an external request. Hosting Inter locally would remove it and help privacy. Not done because no font files were supplied.
3. **The domain in config is an assumption.** `https://evanovichafrica.org` comes from the email domain. Confirm it before launch; canonical, Open Graph, sitemap and robots.txt all use it.
4. **No real form delivery.** The contact form prepares an email until `contactForm.endpoint` is set.
5. **No real payment.** The donation page does not accept money. This is deliberate.
6. **Unused image variants are published.** All 67 photographs are optimized and copied (20 MB total in `_site`), although about 30 are used. This does not change per-page load, only disk size.
7. **Content claims kept from the original site** need foundation confirmation: the statistics (1,200 meals, 15 boreholes, 450 children, 300 families), the three field stories and their dates and places, the Sarah quote, office hours (Monday to Friday, 8:00–17:00) and the email address. The page shows a note under the figures: "Figures are supplied by the foundation from its field records. Detailed reports are being prepared for publication."
8. **Photo consent.** The photographs show real children and families. The foundation must confirm it has permission to publish each one before going live.
9. **Policy texts are drafts.** They contain `[to confirm]` items and need organisational and, where appropriate, legal review.
10. **Browser coverage.** Only Chromium 131 was tested. Safari, Firefox and real Android devices were not tested.

## 4. Missing organisational information

Fill these in `src/data/site.json`:

- phone number
- street address (a map will be added only after this is confirmed)
- NGO registration number and authority
- official social media links (add only verified accounts)
- bank or mobile money details for donations

Also needed:

- verified leadership names, roles and photos (the About page lists roles only)
- verified organisational history with dates
- field photographs that show healthcare work (none exist in the current asset set, so the Healthcare program uses a care photograph from a community visit)
- photographs of water points and school projects taken by the foundation team (the current water and education photos show water collection and classroom life)

## 5. Features that need an external integration

| Feature | What is ready | What is needed |
|---|---|---|
| Contact form delivery | Validation, error/success states, `contactForm.endpoint` | A form-to-email endpoint that accepts POST JSON, for example Formspree, Basin or a serverless function |
| Online donations | Gift builder, amount/frequency/method selection, honest notice | An account with MTN Mobile Money, Airtel Money, Flutterwave, Paystack, PayPal or Stripe; hosted checkout links or a server endpoint |
| Analytics | No scripts | A chosen tool, if wanted, plus a note in the privacy policy |
| Map | Not shown | Confirmed street address |

## 6. Build and deployment

```bash
npm install
npm run build     # writes _site/
npm run qa        # check-build.mjs + html-validate
```

Deploy the `_site/` folder as described in README.md. Build machines need ImageMagick (`magick`). The generated photo files are committed, so a host can also run `npx eleventy` without ImageMagick.

## 7. Files changed

- New: `src/` (templates, data, CSS, JS, optimized images), `scripts/`, `public/`, `.eleventy.js`, `.htmlvalidate.json`, `package.json`, `README.md`, `QA-REPORT.md`, `.gitignore`
- Moved to `legacy/`: `index.html`, `about.html`, `programs.html`, `stories.html`, `gallery.html`, `donate.html`, `contact.html`, `style.css`, `main.js`
- Moved to `src/assets/images/original/`: contents of the old `images.` folder, plus 5 photographs found in the sibling `i know Evanvoich Africa` folder that were not already in the project
- Removed: `VID-20260421-WA0060.mp4`, `VID-20260421-WA0069.mp4`, `okey`
