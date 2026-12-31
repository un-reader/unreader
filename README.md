# Un-Reader BBS
![logo](static/apple-touch-icon.png)

A retro, brutalist, e-ink style Bulletin Board System (BBS) designed for ultra-low latency, crisp legibility, and high modularity. Built to run smoothly on everything from standard desktop browsers to low-refresh-rate e-readers like Kindles.


---

## Live Instances

* **Primary:** [unreader-2lz0.onrender.com](https://unreader-2lz0.onrender.com)
* **Backup:** [unreader.duckdns.org](https://unreader.duckdns.org/) *(more mirrors coming later)*
* ~~**Netlify:** [unreader.netlify.app](https://unreader.netlify.app)~~ *(currently broken — please do not use)*

---

## Key Features

### Core Community & Navigation
* **Unified Dashboard Portal:** Central entrypoint handling authentication, live session tracking, and display preferences.
* **Chat Space:** Direct messages, private member-only group chats (with invite, leave, and owner controls), and public rooms featuring instant profile popups.
* **Topic Rooms:** Dynamically categorized custom discussion tags.
* **Neighbourhood Forum:** Classic message board for structured posts and nested comment trees.

### Moderation & Administration
* **Moderation Console:** Admin search tools, system bans, timeouts, and live auditor activity logs.
* **Inline Mod Mode:** Floating controls across Chat, Topics, and Neighbourhood that let authorized moderators purge or restore posts directly in-line.

### Customization & E-Ink Display
* **Display Adaptability:** Synchronized themes including Dark Mode, Bold High-Contrast, and Monospace Typography *(rewired back in by @SuprUsr124)*.
* **Profile Picture Editor:** Draw or import custom avatars directly in the built-in editor.
* **Message Backgrounds:** Apply greyscale patterns (`dots`, `graph`, `ruled`, `stripes`, `checkerboard`, `crosshatch`, `confetti`) to your own message bubbles — or toggle everyone else's off for clean, plain-paper reading.
* **Screensaver *(Prototype)*:** Turn your idle Kindle into a low-refresh dashboard with 13 widgets (clock, weather, quote, moon phase, calendar, countdown, to-do, world clock, sunrise/sunset, latest commit, notes, pictures), custom pattern/image backgrounds, and shareable community setups. Zero animations; repaints only when text changes.
  > *Note: Tested in desktop browsers only so far, not yet on physical Kindle hardware — expect some rough edges.*

### Mini-Apps & Games
* **Portal-Inspired 2D Platformer:** Browser-based mini-game with physics and level progression (`portal-2d` table, `/api/portal2d/*`).
* **ROT13 Encrypter:** Tiny, e-ink-friendly text encoder that rotates letters 13 places with live output and one-click copy.

---

## Architecture & Self-Hosting

* **App Architecture & File Mapping:** See [file_mapping_list.md](file_mapping_list.md) for the full list of apps and files.
* **Self-Hosting Guide:** See [hosting.md](hosting.md) to spin up your own release for testing.

---

## Running Tests

Run the database-free test suite with:
```bash
npm test
```

For Oasis route tests, point `OASIS_TEST_DB_URL` at a **disposable** PostgreSQL database and run:
```bash
OASIS_TEST_DB_URL="postgres://user:pass@host:port/test_db" npm run test:oasis-db
```
> *Warning: These tests create and remove temporary users automatically. Never point `OASIS_TEST_DB_URL` at a production database.*

---

## Team & Credits

### Core Developers
* **[tock-dev](https://github.com/tock-dev)** — Core developer & project maintainer.
* **[KodiGamingYT](https://github.com/KodiGamingYT)** — Redesigned the homepage dashboard (`index.html`) with unified styling, preferences, and modular portal cards. Also added a Windows 10 VM streaming system (self-hosted), built a GitHub client, and contributed to Dark Mode.
* **[SuprUsr124](https://github.com/SuprUsr123)** — Beta tester and maintainer. Fixed Dark Mode, rewrote the Pokédex, ported *Oregon Trail*, *Reversi* to the web for Kindles, and made a Portal fangame called *Portal: The Kindle Version*, added to the economy system with a game called Oasis Steward (this name is so god awful) and kept the site alive with bug fixes and QoL updates.
* **[Blockwobble](https://github.com/Blockwobble)** — Games, miscellaneous features, and emotional support.
* **[yumyum96](https://github.com/codeiscool72)** — Built the screensaver prototype and the XP/karma system (complete with an economy).

### Ex-Members
* ~~**[HackerAUG](https://github.com/HackerAUG)**~~ — Removed from the team after threatening to delete the project.

### Third-Party Assets & Libraries
* **[Twemoji](https://github.com/twitter/twemoji)** — Chat emoji rendering. Library is MIT-licensed ([license](static/assets/TWEMOJI-LICENSE)); artwork is CC BY 4.0 ([license](static/assets/TWEMOJI-GRAPHICS-LICENSE)).
* **Unicode Emoji 14.0 Data** — Searchable emoji picker built from Unicode's fully-qualified emoji test data ([source](https://unicode.org/Public/emoji/14.0/emoji-test.txt) | [terms of use](https://www.unicode.org/terms_of_use.html)).
