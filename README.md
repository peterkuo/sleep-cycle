# Sleep Cycle Calc

A calm, offline-first static web app for planning bedtimes and wake-up times around **90-minute sleep cycles** — with one-tap **`.ics` calendar bedtime reminders**, no accounts, no ads, and zero background battery drain.

**Planned live URL (pending GH publisher):** `https://peterkuo.github.io/sleep-cycle/`

## Features

- **Three calculation modes:**
  - **Wake at** — pick a wake-up time (default `07:00`) to reverse-calculate ideal bedtimes for 6, 5, 4, or 3 full cycles.
  - **Sleep at** — pick a planned bedtime to find optimal wake-up windows.
  - **Sleep now** — updates every minute to show when to wake up if you go to bed right now.
- **Adjustable fall-asleep buffer & cycle length:** quick 10 / 15 / 20 / 30 min fall-asleep pills, plus custom 80–110 min cycle length inside **? Help**.
- **Interactive SVG cycle timeline:** highlights your selected cycle count and optimal wake window with zero external charting libraries.
- **Bedtime reminders that actually work offline:**
  - **Add to Calendar (`.ics`)** — generates a standard RFC 5545 `.ics` file locally with a `VALARM` alert (at time, 15 min, or 30 min before) and optional daily repeat. Works on Apple Calendar, Google Calendar, and Outlook.
  - **Live in-page reminder** — optional countdown with a gentle Web Audio chime while the tab remains open (note: mobile browsers may pause tabs when locked; use `.ics` for reliable system alerts).
- **Shareable schedules & deep links:** copy or share a readable summary with `#mode=...&time=...&latency=...&cycles=...`.
- **Calm Paper Light & Night themes:** follows system preference or switches manually in **? Help**.
- **Privacy & backup:** all preferences stay in local storage on your device. Export or import JSON backups anytime in **? Help**.
- **18 languages & RTL support:** Automatic follows your browser’s primary language (English fallback), or pick manually in **? Help**.

## Non-medical notice

Sleep cycle calculations (90-minute average, 80–110 min typical adult range) are estimates for everyday planning only and are not medical advice.

## Page views

When published on the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/sleep-cycle/`. Requests exclude URL parameters, fragments, user inputs, and actions. Local previews, offline launches, and downloaded HTML files skip counting.

## Updates and offline use

Browser tabs check for a new release when opened or reloaded. An installed Home Screen app keeps a separate copy and updates only when you select **? → Check for updates and install**.

Save a fixed offline copy anytime via **Ctrl+S / ⌘S** or **? → Download offline HTML**. The downloaded HTML file works offline and never updates itself.

- **iPhone / iPad:** Open in Safari → Share → Add to Home Screen → Add.
- **Android:** Open in Chrome → ⋮ menu → Install or Add to Home screen.

## Version history

Expand **? → Version history** while online to open or download older releases in isolated tabs.

## Development

Requires Node.js 22.15+ (or 24+) and Git. Run from the project root:

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

Open [the local preview](http://127.0.0.1:4173/). All 18 localized directory names are configured in `tools/directory-names.json`.

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
