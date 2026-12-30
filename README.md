# Kinetic Edu public website, Phase 1 (v2: robotics-lab redesign)

A static site: HTML, one CSS file, a little vanilla JavaScript, and one lazy-loaded 3D scene. No build step, no framework, no account needed to view it. It follows `kinetic-edu-public-website-spec-v1.md` with the overrides listed under "Where this differs from the spec".

**This is a draft for your review. Do not put it on a public address until the gate checklist below is done.**

## Adding a photo

1. Put the original somewhere outside the site folder (originals are not published).
2. Run `python3 tools/make-photo.py ORIGINAL.jpg short-name --focus 0.5,0.5 --crop 4x3:1200 16x9:1600` (needs Pillow). `--focus` is where the subject sits, as fractions of width and height; add `--og` to also make the link-preview image from it. It writes `assets/img/photos/short-name-RATIO-WIDTH.webp` and `.jpg` and prints a `<picture>` snippet.
3. Paste the snippet over the placeholder `<img>`, write a real `alt` (what is in the picture, in one sentence), and on a gallery card add `data-thumb` (the 4:3 WebP) and `data-full` (the 16:9 WebP) so the ring and the lightbox get the right size.
4. Keep the rules: hands and robots only unless the family chose "With face"; never stock photos of children. If a photo is stock, keep its license on file and make sure it allows commercial use.

Done so far: `robot-car-sensor` (hands fitting a sensor board onto a robot car) is the lead photo in the home collage, the Obstacle-Stop Bot card on the home page and in the gallery, and the link-preview image.

## What changed in v2.2

- First real photo in place (see **Adding a photo**), `tools/make-photo.py`, link-preview image is now a JPG of that photo, gallery cards can carry `data-thumb` / `data-full`.

## What changed in v2.1

- **Project gallery page** (`projects.html`): all twelve projects on a 3D ring, with age and stage filters and a lightbox. "Projects" in the header and the footer now goes there; the home page keeps its six-project preview with a link to the full gallery. Six new placeholder drawings were added for the new projects.

## What changed in v2

- **Look**: a deep-blue "lab at night" canvas with a faint blueprint grid. Content sits on rounded **floating sheets** (light for reading and forms, dark for showcase parts) that rise and settle as you scroll. The header is a floating glass pill.
- **3D hero**: a friendly robot built from simple shapes, five glowing orbs (one per growth-path stage), and a drifting network of nodes with signals running along it. It follows the pointer, blinks, and cheers when clicked. Floating glass panels (starting point, badge, next step) drift around it.
- **Depth and motion**: cards tilt toward the pointer, the growth path climbs in steps, sheets enter on scroll. Motion is scarce on purpose: one orchestrated hero, then quiet.
- **Placeholder photos and videos**: every spot a real photo or video will go has a clearly labeled placeholder (see the replacement guide below).
- **Fonts are now hosted in this folder**, so no request goes to Google and the site works offline.

## What is in this folder

| File or folder | What it is |
|---|---|
| `index.html` | Home page: 3D hero, who it is for, growth path, how it starts, programs and hours, projects, "see what a lab feels like", Gesture Commander, safety, schedule, sign-up forms, FAQ |
| `start.html` | Starting-point quiz (quick version by default, `?mode=full` for the longer one) |
| `projects.html` | Project gallery: a 3D ring of twelve project photos you can spin (drag, sideways scroll, arrow keys or buttons), filters by age and growth-path stage, a lightbox for each project, and the full grid below |
| `games.html` | Games page for signed-in families |
| `endless-canopy.html` | Bird-flight game for signed-in families. `assets/js/endless-canopy.js` is the member gate and Play button, `endless-canopy-game.js` draws the game |
| `functions/api/endless-canopy.js`, `shared/member-gate.js` | Give the game's engine to active members only, checked on the server. The engine (`games/endless-canopy/engine.bin`), its Rust source and build script are never published |
| `homeschool.html` | Homeschool page with a plain-language California options guide |
| `privacy.html` | Privacy and photo policy (draft, needs attorney review) |
| `thank-you.html` | Shown after a form is sent; changes by `?intent=reserve`, `interest` or `trial` |
| `404.html` | Not-found page |
| `assets/css/styles.css` | All styling. Colors, spacing, sheet radius and the light/dark surface tokens are at the top. `assessment.css` styles the quiz |
| `assets/js/main.js` | Shared behavior plus the **CONFIG block** at the top (the only place to wire up forms, contact details, analytics) |
| `assets/js/hero3d.js` | The 3D hero scene. A **SETTINGS block** at the top changes node count, signal count, sharpness cap, eye color, orb colors |
| `assets/js/fx.js` | Card tilt, hero parallax, and video play/pause (videos only play while on screen) |
| `assets/js/home.js`, `assessment.js` | Sign-up tabs; quiz logic (scoring rules in a config block at the top) |
| `assets/js/gallery.js`, `assets/css/gallery.css` | The project ring and lightbox on `projects.html`. A **SETTINGS block** at the top of the script sets the self-turning speed, flick friction and glide |
| `assets/vendor/three.min.js` | three.js r159 (MIT licence, notice in `LICENSE-three-MIT.txt`). Loaded only after the page is idle |
| `assets/vendor/three-r180/` | three.js r180 (MIT), used only by Endless Canopy and loaded when Play is pressed |
| `assets/fonts/` | Unbounded (headings) and Lexend (body), SIL Open Font License (licence files included) |
| `assets/img/hero-robot.webp` | Still picture of the 3D robot. Shown first, and kept when WebGL or JavaScript is off |
| `assets/img/ph/` | Placeholder photos (SVG) and video posters (JPG) |
| `assets/video/` | Placeholder videos, each as MP4 and WebM |
| `assets/img/` | Favicon, app icons, link-preview image (`og/og-default.jpg`), real photos in `photos/` |
| `tools/make-photo.py` | Turns one photo into the WebP + JPG crops the pages use (see **Adding a photo**) |
| `emails/E1` to `E12` | Plain-text email drafts (E7 to E8 only apply once progress tracking exists) |
| `docs/admin-sheet-setup.md` | How to set up the Google Sheet and Form that receive sign-ups |
| `docs/assessment-test-cases.md`, `run-assessment-tests.js` | 19 test profiles for the quiz; run with `node docs/run-assessment-tests.js` |
| `robots.txt`, `sitemap.xml`, `site.webmanifest` | Search and install files (domain still a placeholder) |

## See it on your computer

Double-click `index.html`. Fonts, the 3D scene and videos all work from a file. For a more realistic preview, open Terminal in this folder and run `python3 -m http.server 8000`, then visit http://localhost:8000. The 404 page's base address only applies on a real host.

## Replace the placeholders

Placeholders are visible on purpose, so nothing fake goes live by accident. Each photo or video below is a drop-in swap: keep the same file name and shape, or change the path in `index.html`.

| Placeholder | Replace with | Shape |
|---|---|---|
| `assets/img/ph/ph-project-*.svg` (11 left; the obstacle-stop bot has its photo) | Photo of a kid's finished project: line-follower car, maze mouse, tilt-remote car, train-a-robot, gesture station, dance bot, night light, robot arm, sumo bots, weather station, drawing bot. The first six are on the home page; all twelve are in the gallery | 4:3, at least 1200×900 |
| `assets/img/ph/ph-lab-detail.svg` | Close-up of hands assembling a robot | 1:1 |
| `assets/img/ph/ph-lab-wide.svg` | Wide shot of a lab in action | 16:9 |
| `assets/img/ph/ph-founder.svg` | Your own portrait, natural light | 4:5, at least 960×1200 |
| `assets/video/ph-hero-loop.mp4` + `.webm`, `poster-hero-loop.jpg` | A 10-second silent loop of a kid steering a robot car (no faces if you prefer) | 16:9, 1080p, under 1.5 MB |
| `assets/video/ph-lab-preview.mp4` + `.webm`, `poster-lab-preview.jpg` | 20 to 40 seconds of lab footage **with captions** | 16:9, 1080p |
| `assets/video/ph-gesture-demo.mp4` + `.webm`, `poster-gesture-demo.jpg` | Gesture Commander demo, hands only | 16:9, 1080p |

Also delete the yellow `[PLACEHOLDER: …]` caption under each one when the real file is in. Two spare placeholders are not used on any page yet: `ph-venue.svg` (for a venue card once you have a venue) and `ph-hero-loop-poster.svg`. Real video should keep a poster image and have captions. Photos of children need the consent step in the privacy policy.

The 3D robot poster (`hero-robot.webp`) is a picture of the live scene. If you change the scene in `hero3d.js`, make a new poster, or delete the `<img class="hero__poster">` and accept a blank hero when WebGL is off.

## Motion, comfort and fallbacks

- **Calm mode** (button in the top bar and in the footer) turns off the 3D movement, floating panels, tilt and scroll animations, and pauses videos. The choice is remembered on this device.
- **System "reduce motion"** does the same automatically. The 3D scene draws a single still frame.
- **No WebGL or no JavaScript**: the still robot picture shows instead, and all content and forms work.
- The 3D library loads after the page is idle, so the first view stays fast (about 380 KB before it starts).
- Floating panels hold still while you point at them, so buttons inside are easy to press.

## Put it online (your action, after the gate checklist)

Any of these work with no build settings. Choose "no build command" and "publish directory = this folder":

1. **Cloudflare Pages**: free, fast, includes cookie-free analytics.
2. **Netlify**: free tier; drag the folder into the dashboard. Also supports Netlify Forms (`FORM_MODE: 'netlify'`).
3. **GitHub Pages**: free; push the folder to a repository and enable Pages.

After the site is live on its real domain, do one find-and-replace of `kineticedu.example` with the real domain in all `.html` files, `sitemap.xml` and `robots.txt` (canonical links, link-preview tags, sitemap).

## Connect the sign-up forms

Open `assets/js/main.js`. The CONFIG block is at the top.

| Setting | What to do |
|---|---|
| `FORM_MODE: 'google'` (default) | Create a Google Form using `docs/admin-sheet-setup.md`, paste its public link into `GOOGLE_FORM_URL`. The site shows a button (and an embedded form on wide screens). |
| `FORM_MODE: 'formspree'` | Create a Formspree form, paste its address into `FORMSPREE_ENDPOINT`. The built-in forms on the page then send there. |
| `FORM_MODE: 'netlify'` | Host on Netlify; the built-in forms submit through Netlify Forms. |
| `ASSESSMENT_ENDPOINT` | Optional. If set, the quiz offers "Save my plan" and posts the result as JSON. Leave empty and nothing is stored. |
| `CONTACT_EMAIL`, `PHONE_SMS` | Footer contact details and the "Text us" button. |
| `ANALYTICS_PROVIDER` | `'none'` (default), `'cloudflare'`, `'goatcounter'` or `'plausible'`. Pick one only after updating `privacy.html`. |

Until a form tool is connected, the page shows a yellow "connect a form tool" notice and submitting says plainly that nothing was sent. The forms never pretend a request went through.

## Where to edit things

- **Text**: edit the `.html` files directly. Find placeholders by searching for `[PLACEHOLDER`.
- **Brand name**: the visible name is injected from `BRAND_NAME` in CONFIG wherever you see `data-brand`. It is also written plainly in page titles, the footer, the privacy page, the manifest, the link-preview image and the emails. Search for "Kinetic Edu" if you ever rename.
- **Header, footer and mobile bar**: there are no includes, so these are repeated in each `.html` file. Change one and copy it to the others.
- **A new section**: copy an existing `<section class="section">` (light sheet), `section--ink` (dark sheet) or `section--canvas` (no sheet). Components switch their colors automatically to suit the sheet they sit on.
- **Projects in the gallery**: `projects.html` has one `<article class="card project-card">` per project, and the 3D ring is built from those cards, so there is one place to edit. To add a project, copy a card and give it a unique `id`, `data-stages` (any of `build code sense think create`) and `data-ages` (`min-max`). To remove one, delete its card. The ring sizes itself to however many cards there are; the first six cards also appear on the home page, copied by hand.
- **Pilot date and price**: the schedule row in `index.html` (`data-date="2026-11-07"`). Rows hide themselves once their date passes, and a "no dates right now" message appears when none are left.
- **FAQ search markup**: `index.html` includes machine-readable FAQ data (JSON-LD in the head) built from the visible questions that have no placeholders. If you change FAQ answers, update that block too, or delete it.
- **Colors and sheets**: tokens at the top of `assets/css/styles.css`.

## Where this differs from the spec

1. **Ages are 5 to 14**, not the spec's range. Pro Track shows ages 13 to 14 as "Coming soon". The quiz accepts age 15 and routes it to the Pro Track band so nobody is turned away silently.
2. **Only Saturday Labs are open.** Homeschool Workshops, After-School Clubs, Pro Track and Host a Lab show "Coming soon" and send visitors to the interest list.
3. **No yellow in the header or mobile bar.** The spec asks for a yellow button there and also "one yellow button per screen". Yellow is kept for the single main button in the page body; the header button and mobile bar are teal.
4. **The word "LLC" is not on the public site**, and there is no mention of a microschool.
5. **Parent and Kid login are left out** of the header and footer, because the portal is Phase 3. `PORTAL_URL` is ready in CONFIG.
6. **Nothing unverifiable is claimed.** No licensed, insured, background-checked, ratio or first-aid statements appear as fact. They are visible placeholders until each is true.
7. **Pilot pricing** ($75 per child, 3 hours, Sat Nov 7, 2026, 9:30 am to 12:30 pm) is your decision from our planning chat, not the spec. Standing Saturday Lab prices are still placeholders.
8. **Dark, 3D look and self-hosted fonts** (Unbounded and Lexend) replace the lighter v1 look and the Google-hosted Space Grotesk. This was your request after the first version; the spec's colors and brand stay.

## Member portal: admin, consent and booking

- **Admin.** Admin rights go to the one verified email set in `isAdmin()` in `firestore.rules` and `ADMIN_EMAILS` in `assets/js/kinetic-firebase.js`; change both together.
- **Parent consent.** Nothing about a family is saved until a parent ticks both consent boxes in the portal (parent or guardian and 18+, and agreement to what is stored). The rules refuse family profiles without consent, and refuse bookings, assignments and merch requests from accounts without a consented profile. If you change the consent wording in `portal.html`, change `CONSENT_VERSION` in `assets/js/kinetic-firebase.js`.
- **Child avatar.** In the Family Profile tab a parent can save one cartoon avatar, shown next to their name. The browser shrinks it to 256 x 256 and saves it in Firestore at `avatars/{uid}` as a data URL, so Firebase Storage is not needed. The rules require consent, a small image and the cartoon box ticked. Publish `firestore.rules` before this goes live.
- **Booking is paused.** Upcoming sessions show "Reservations open soon". To open reservations after the gate checklist below is done, set `BOOKING_OPEN = true` in `assets/js/kinetic-firebase.js` and change `bookingOpen()` in `firestore.rules` to return `true`, then deploy the rules.
- **Email sign-in.** Turn on Email/Password under Firebase Authentication > Sign-in method, or the email form shows a not-enabled message.

## Gate checklist: before anyone can reserve or pay

Do not publish the reservation form or take any payment until all of these are true:

- [ ] Business name filed (fictitious business name statement) and publication done, or the legal entity set up
- [ ] Liability insurance in force and the venue's requirements met
- [ ] Local business license or permit, as required by the city
- [ ] AB 506 child-safety requirements checked for a for-profit workshop (not confirmed yet)
- [ ] Waiver and photo-consent forms reviewed by someone qualified
- [ ] Venue booked, so the placeholder can be replaced with a real address
- [ ] Every safety fact on the site is true, or its placeholder is removed along with the claim
- [ ] `privacy.html` reviewed by an attorney

You can publish the **interest list and the starting-point quiz** before the reservation form is ready. Until the checklist is done, delete the "Reserve a spot" tab button, the booking form and the "Reserve this date" button from `index.html`, and keep the interest form.

## Open items that need your decision or facts

- The footer and contact settings use `Dhosco.bot@gmail.com` as a stand-in. Replace it with a business email on your own domain when you have one.
- The hero and footer say "mobile lab that comes to Tracy & Mountain House", which comes from the spec. Phase 1 is a venue-based Saturday lab. Decide whether "mobile" still fits.
- Track names on the site (Little Builders, Robot Engineers, Cutebot Pro Track) differ from the earlier curriculum draft (Little Explorers, Robot Makers, Robot Engineers). Pick one set.
- Camera and data wording for the Gesture Commander activity is a placeholder: say exactly what the camera sees, and whether anything is recorded or stored.
- Founder story, real photos and real videos are still to come (see the replacement table).

## Checks already run

- The gallery page at widths 320, 390, 1366 and 1920: ring, buttons, keyboard, drag, filters, lightbox and Calm mode, no sideways scrolling, no console errors, and a clean axe-core (WCAG 2.2 AA) scan at every width.
- Six pages at widths 320, 375, 768, 1024, 1280 and 1920, with animations on and off: no sideways scrolling, no console errors.
- Automated accessibility scan (axe-core, WCAG 2.2 AA rules) on all six pages at desktop and phone width: no violations. Text contrast was also measured from rendered pixels on the dark panels; the weak spots found were fixed.
- 3D hero: renders with WebGL, falls back to the still picture without WebGL or JavaScript, honors Calm mode and system reduce-motion, pauses when off screen.
- Placeholder videos play (WebM tested; MP4 is for all other browsers), the pause button works, and videos stop when scrolled away.
- Form behavior: required-field messages, "choose at least one" on the interest form, tab switching, URL-based preselection, honest "not connected" message, honeypot and no-JavaScript fallback.
- Quiz: quick and full flows, adjusting the result, saving with and without an endpoint, and 19 scored test profiles (carried over from v1; the quiz page now uses the new look).
- Wording check: none of the banned words (tuition, academy, enroll, campus and similar) appear. The only "school" mentions are the disclaimer, the child's own school, and the California options guide. No "first" or "only" claims.
- The enrichment disclaimer is in the footer of every page. No request goes to any outside host.

Not yet done: a screen-reader pass with real assistive technology; the 3D scene was only tested with software rendering (it should be smoother on real graphics hardware, but check it on an older phone); and a test of the live forms (needs a connected form tool).
