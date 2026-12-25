# Un-Reader BBS

A retro, brutalist, e-ink style Bulletin Board System (BBS) designed for ultra-low latency, crisp legibility, and high modularity. Un-Reader provides a classic, text-heavy community experience optimized for standard browsers as well as low-refresh-rate devices like e-readers.

---

## Usage

go to: https://unreader-2lz0.onrender.com, https://unreader.netlify.app (Broken, please don't use.) or https://unreader.duckdns.org/ (More backups set up later.)

## Key Features

- **Unified Dashboard Portal**: The central entrypoint that handles authentication, live session tracking, and display preferences.
- **Chat Space**: Direct-message channels, private member-only group chats (invite, leave, owner controls) and public chats with instant profile popups.
- **Topic Rooms**: Dynamically categorized custom discussion tags.
- **Neighbourhood Forum**: Classic message board for structured posts and nested comment trees.
- **Moderation Console**: Admin search tools, system bans, timeouts, and live auditor activity logs.
- **Inline Mod Mode**: Dedicated float controls across Chat, Topics, and Neighbourhood allowing authorized moderators to purge/restore posts inline.
- **Display Adaptability**: Direct theme synchronization including Dark Mode, Bold High-Contrast, and Monospace Typography. (@SuprUsr123 rewired them back now, god that took so long to implement them back in)
- **Profile Picture Editor**: Draw or import custom profile pictures with a built-in editor.
- **Message Backgrounds**: Pick a greyscale pattern (dots, graph, ruled, stripes, checkerboard, crosshatch, confetti) for your own message bubbles, and switch everyone else's off with one setting if you want plain paper.
- **ROT13 Encrypter**: A tiny e-ink-friendly encoder that rotates letters 13 places, with live output and a copy button.
- **Screensaver (prototype)**: Leave the Kindle on and it becomes your display — 13 widgets (clock, weather, quote, moon, calendar, countdown, to-do, world clock, sunrise/sunset, latest commit, notes, pictures), your own pattern or picture backgrounds, and setups you can publish for other people to apply. No animation; repaints only when the text changes. Prototype: tested in a desktop browser, not yet on real Kindle hardware — expect rough edges.
- **Portal-Inspired 2D Platformer**: A mini-game that runs directly in the browser, complete with physics and level progression. (`portal-2d` table, `/api/portal2d/*`)

---

## App Architecture & File Mapping

Visit [File Mapping List](file_mapping_list.md) if you want to see full list of apps and files.

## Tests

Run the database-free tests with `npm test`. Oasis route tests use a real PostgreSQL database; point `OASIS_TEST_DB_URL` at a disposable test database and run `npm run test:oasis-db`. The route tests create temporary users and remove them afterward, so do not point this command at a production database.

---

## Development Team

Brought to life by a small team of dedicated developers:

- **[tock-dev](https://github.com/tock-dev)**
- **[KodiGamingYT](https://github.com/KodiGamingYT)**
- **[SuprUsr124](https://github.com/SuprUsr123)**
- **[Blockwobble](https://github.com/Blockwobble)**
- **[yumyum96](https://github.com/codeiscool72)**
---

## Ex-members:

- ~**[HackerAUG](https://github.com/HackerAUG)**~ Removed from dev team after some drama. He kinda just threatened us to delete the entire project.
---

## Credits

Special thanks and appreciation to:

- **[Twemoji](https://github.com/twitter/twemoji)** — Emoji rendering for chat; the library is MIT-licensed and the emoji artwork is CC BY 4.0 ([library license](static/assets/TWEMOJI-LICENSE), [artwork license](static/assets/TWEMOJI-GRAPHICS-LICENSE)).
- **Unicode Emoji 14.0 data** — The searchable picker list uses Unicode's fully-qualified emoji test data ([source](https://unicode.org/Public/emoji/14.0/emoji-test.txt); [terms of use](https://www.unicode.org/terms_of_use.html)).

- **[KodiGamingYT](https://github.com/KodiGamingYT)** — Designed and developed the updated homepage dashboard (`index.html`), introducing unified styling, preferences, and modular portal cards.
On another note, he added a virtual machine streaming system (Still only Windows 10 hosted at his server). Worked on Dark Mode (Fixed by SuprUsr124) and a GitHub client.

- **[SuprUsr124](https://github.com/SuprUsr123)** — Beta Tester, Maintainer (tock almost left the site 4 dead, at least he got his mac back and fixed bugs) (oh that was mb sorry guys - tock), Oregon Trail (Kindle Web Port), Reversi (Kindle Web Port), Portal: The Kindle Version (a remake), Rewrote Pokedex, fixed Dark Mode, and very minor additions.

- **[Blockwobble](https://github.com/Blockwobble)** - Emotional support, dev or sum, i made games and stuff

- **[yumyum96](https://github.com/codeiscool72)** - she forgor 💀 (all jokes aside she worked on the screensaver and did the XP/karma system, complete with an economy)


## HOW TO HOST YOUR OWN RELEASE
Visit [Hosting](hosting.md) to host your own version for testing.
