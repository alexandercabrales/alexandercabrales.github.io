# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Hosting
- Static site on GitHub Pages; deploys on push to master. No server code.
- Cloudflare in front (SSL Full strict, caching); domain registered at Gandi.
- Never edit or delete the CNAME file. Don't suggest DNS changes without asking.
- Backend needs → Cloudflare Workers, not this repo.
- No secrets in client code. Bust cache with versioned asset URLs.
- Work on a branch; merge to master only after I've previewed it.

## Commands
- No build, lint, or test tooling — plain HTML/CSS/JS, no package.json.
- Preview locally: `npx serve .` (required — see navbar note below; opening files via `file://` breaks the include).

## Architecture
- One standalone HTML page per section at the repo root (`index.html`, `resume.html`, `music.html`, …). Each page links `assets/stylesheets/main.css` **and** has its own inline `<style>` block that redefines layout (header, `.container`, footer). Check both when changing styling.
- Shared navbar: pages contain `<div data-include="navbar.html"></div>`. `js/include.js` fetches the file on `DOMContentLoaded` and injects it; `js/navbar.js` polls every 100ms until `#menu-toggle`/`#nav-links` exist, then wires the mobile toggle and marks the active link. Adding a page = create the HTML (copy an existing page's `<head>` with both deferred scripts) and add a link in `navbar.html`.
- `music.html` is a self-contained player: track list is `.track-btn` buttons with `data-src="music/trackN.mp3"`, driven by an inline script controlling a single `<audio id="audio">` (auto-advances, wraps). New tracks need both the mp3 in `music/` and a button.
- Documents (resume, recommendation letters, project PDFs) live in `assets/images/` alongside images. When a new resume version is added, update the link in `resume.html`.
- Footer copyright year is hardcoded per page.

## CI
- `.github/workflows/`: `claude-code-review.yml` runs Claude code review on PRs; `claude.yml` responds to `@claude` mentions in issues/PRs. Neither builds or deploys the site.

## Scope
- Website files: root .html pages, assets/, js/, music/.
- Leave Python/, C++ Labs/, batchfiles/, Adobe Acrobat Pro Scripts/ alone unless asked.
