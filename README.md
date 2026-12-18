# Tactical Awareness

A tiny offline play aid for **Infinity N5** core rules: turn tracker, Order Expenditure wizard, searchable rules reference, weapons chart and curated quick-reference charts, including **Action Categories** (how special actions work and how targets react). Named after the Tactical Awareness Special Skill and using the **Tactical Order** token as its logo. (The repo and GitHub Pages URL are still `order-expenditure`.)

- **Stack:** Preact + TypeScript + Vite, hand-written CSS, hand-rolled service worker + manifest. No backend, no tracking, no external fonts.
- **Size:** ~315 KB gzipped total including all rules text, weapons data and icons (JS 21 KB gz, CSS 4.4 KB gz, rules data 165 KB gz).
- **State:** stored locally in `localStorage` (`oe:v1`). Nothing leaves the device.
- **UI:** English, dark, touch-friendly; works on phone (≤ 390 px), tablet and desktop.

## Running

```powershell
npm install
npm run dev            # dev server with hot reload
npm run build          # type-check + production build into dist/
npm run preview        # serve dist/ on http://localhost:4173
```

### Publish to GitHub Pages

This repo ships `.github/workflows/deploy.yml`, which builds the app and deploys `dist/` to GitHub Pages on every push to `main`.

1. Repo **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Push to `main` (or run the workflow manually from the Actions tab).
3. The app is served at `https://<user>.github.io/order-expenditure/`.

The Vite `base` is `./`, so the build works from any sub-path. GitHub Pages serves over HTTPS, so the service worker and "Add to Home screen" work there.

### Use on a tablet / phone

1. Build (`npm run build`).
2. Serve the `dist/` folder over **HTTPS** (or `localhost`). The offline service worker only registers in a secure context, so over plain `http://192.168.x.x` the app still works but won't install/keep an offline cache.
   - Quick local test: `npx vite preview --host --port 4173` and open `http://<pc-ip>:4173/` on the tablet (UI works; offline caching needs HTTPS).
   - For real offline use, drop `dist/` on any static HTTPS host (GitHub Pages, Netlify, Cloudflare Pages, a LAN box with a TLS cert…).
3. Open the page in the browser and choose **Add to Home screen / Install app**. After the first load everything is cached; it then works with no network.

> **After rebuilding:** bump `VERSION` in `public/sw.js` (e.g. `oe-v4`) so already-installed clients replace their cached assets. Navigations are network-first (cached shell is the offline fallback), so a new build is picked up on the next online load; the version bump makes the new service worker clean up the old cache.

## What's inside

| Tab | Contents |
| --- | --- |
| **Play** | Pre-game setup (first player, Orders per player, Command Tokens, player names), then the 5-phase turn tracker (Tactical → Impetuous → Orders → States → End of the Turn) with checklists, per-turn Order counters, Command Tokens (4 per player per game), d20 roller and the **Activation chooser**: single Trooper (Regular / Irregular / Tactical / Lieutenant Special Order), group activations — **Coordinated Order** (1 Order + 1 Command Token, up to 4 Troopers) and **Fireteam Order** — plus free **Impetuous** activations in the Impetuous Phase. Group activations open a briefing screen (cost, Requirements, Effects, optional note such as Spearhead or Fireteam Leader), then all activations open the **Order Expenditure** wizard. Before step 1 it asks for the **Order structure** — **Basic Short + Basic Short**, **Basic Short + Short**, or **Long Skill** — then shows the matching rule sequence rail (Long Skill skips the Second Skill and second ARO check, showing steps 1 → 2 → 5), the available actions for each declaration and each ARO check (each option has a **Rule →** shortcut, plus **Read more** for an inline rule excerpt and **Open rule →** for the full rulebook section; the chosen action is optionally recorded), and kind-specific reminders; the structure can be changed at any time before finishing. Cancelling refunds the Order / Command Token; closing with ✕ keeps it spent. Briefings include an **AROs** section and the wizard's ARO steps repeat it: group activations are still one Order, so each eligible reactive Trooper gets one ARO and picks only one activated Trooper as its target (only that one rolls Face to Face; the others make Normal Rolls); Fireteam members each react but must declare the same Fireteam ARO; Impetuous activations get AROs exactly as a normal Order. |
| **Rules** | Instant search across the full rulebook text, 23 Game States, 175 weapons and the common-mistakes list; browse by chapter; view any rulebook page by number (`#/ref/page/39`); weapons chart with range bands/MODs (`#/ref/weapons?w=Combi%20Rifle`). |
| **Charts** | **Action Categories** (`#/charts/actions`) — step-by-step references for special actions and how targets react: Long Skills (with the full list), Speculative Attack, Intuitive Attack, Template Weapons (Direct & Impact), Close Combat (including multiple Troopers), Berserk and Group Activations (Coordinated, Fireteam, Impetuous). Plus Skills & AROs, Ammunition, Hacking programs, Hacking devices, Retreat!, Fireteams; every entry has page links to the full rulebook. |

All rule citations link to the full extracted rulebook section (`#/ref/section/<id>`).

## Project layout

```
public/
  data/content.json     curated content (setup, turn phases, wizard steps, gotchas, states, actions, charts)
  data/rules.json       extracted rulebook sections (generated)
  data/tables.json      extracted weapons chart (generated)
  icons/                app icons + in-app logo, generated from the Tactical Order token (scripts/make_icons.py)
  manifest.webmanifest, sw.js
scripts/
  extract_rules.py      PDF -> public/data/rules.json
  extract_tables.py     PDF -> public/data/tables.json
  make_icons.py         generates the PNG icons + logo.png from scripts/assets/tactical-order-token.jpg (Tactical Order token, rulebook p. 11)
src/
  app.tsx               shell + Play / Rules / Charts tabs
  screens/              Play.tsx (tracker, Setup, Wizard, DiceTray, Settings), Reference.tsx, Charts.tsx
  components/RuleText.tsx
  lib/                  types, data loading, search index, store (localStorage), hash router
  styles.css
```

## Regenerating the data

Requires Python 3 with `pymupdf` (and `Pillow` for icons), and the two source PDFs in the repo root (`its-rules-….pdf` and `eng-n5-update-5-3.pdf`).

```powershell
$env:PYTHONIOENCODING='utf-8'
python scripts/extract_rules.py
python scripts/extract_tables.py
python scripts/make_icons.py
```

`rules.json` and `tables.json` are generated from the PDFs; `content.json` is hand-written and can be edited directly. Page numbers in the app match printed rulebook page numbers.

## Notes

- Rules text is embedded so the aid works offline at the table, for personal, non-commercial use. Infinity and its rules are © Corvus Belli; the extracted text is a reference aid, not a replacement for the rulebook.
- The wizard is a checklist/decision aid, not a rules engine: it never rolls automatically, never enforces legality, and makes no assumptions about your army list.
- No army-list import in this version; the state model is kept small and could anticipate it later.
