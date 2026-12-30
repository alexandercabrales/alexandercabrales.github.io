# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Hosting
- Static site on GitHub Pages; deploys on push to master. No server code.
- Cloudflare in front (SSL Full strict, caching); domain registered at Gandi.
- Never edit or delete the CNAME file. Don't suggest DNS changes without asking.
- Backend needs → Cloudflare Workers. GitHub Pages never runs them; the contact form's Worker source is in `contact-worker/` and is deployed by hand.
- No secrets in client code. Bust cache with versioned asset URLs.
- Work on a branch; merge to master only after I've previewed it.

## Commands
- No build, lint, or test tooling — plain HTML/CSS/JS, no package.json.
- Preview locally: `npx serve .`

## Architecture
- Five content pages at the repo root: `index.html` (intro + About sections `#strengths`, `#growing`, `#goals`, `#hobbies`), `projects.html` (`#featured`, `#web`, `#hardware`, `#setup`), `resume.html` (key points + `#recommendations`), `music.html`, `contact.html`.
- Three case study pages, also at the root: `case-study-lease-automation.html`, `case-study-sharepoint-copilot.html`, `case-study-website.html`. They are reached from the first cards in `projects.html#featured` and from each other, not from the nav. They share the content pages' chrome, but Projects is marked `aria-current="true"` (its section, not the current page) and `main` also has the class `case-study`.
- The other root `.html` files (`strengths`, `weaknessness`, `goals`, `hobbies`, `computers`, `github`, `personalwebsites`, `recommendation`) are redirect stubs (meta refresh + link, `noindex`) that keep old URLs working. Don't add content or nav to them; if a target section's `id` changes, update the stub.
- All styling lives in `assets/stylesheets/main.css`; pages have no `<style>` blocks or `style=""` attributes. `url()` paths in the CSS are relative to the CSS file (`../images/…`). Theme colors and the font stack are CSS variables in `:root` (Studio gold: off-white page, near-black ink, gold `--gold` for fills only and `--gold-ink` for links/focus, since plain gold fails contrast as text). Reusable pieces: `.cards`/`.card` (+ `.card-meta`, `.card-link`), `.button`/`.button-secondary` inside `.actions`, `.lead`. Case study pieces: `.status` (+ `.status-progress` for unfinished work), `.results` (highlighted box on `--gold-tint`), `.table`, `.diagram` with `.flow` steps, `.compare` (before/after images). The music page is a dark panel (`#showcase.music-player`) that keeps its retro sampler look.
- Cache busting: pages load `main.css?v=YYYYMMDD` and `navbar.js?v=YYYYMMDD`. When either file changes, bump the `v=` value in every content page and case study page. `github-projects.js?v=YYYYMMDD` and `contact-form.js?v=YYYYMMDD` work the same way but are only loaded by `projects.html` and `contact.html`.
- Every content page shares the same chrome: `<head>` (title `Page – Alexander Cabrales`), a slim `header.site-header` > `.header-inner` holding the site name (linking home) and `nav#navbar`, the page's only `<h1>` in `#showcase` (a plain title block; on the music page it is the player's `<main>`), content in `main.container.content`, `footer.site-footer`.
- The nav is plain HTML copied into every content page; the current page's link has `aria-current="page"`. Changing the nav = edit it in all five content pages and the three case study pages identically. `js/navbar.js` (loaded in `<head>`, not deferred) only adds a `js` class to `<html>` and toggles the mobile menu + `aria-expanded`; without JS the mobile menu stays open.
- Adding a page = copy an existing content page, change title/h1/content, set `aria-current`, and add the link to the nav in every content page and case study page.
- Adding a case study = copy an existing one, change title/description/h1/content, and add a card to `projects.html#featured` whose link has an `aria-label` naming the case study. Leave the nav alone.
- Case studies about work stay general: no employer name, internal system names, real document details, or links to work scripts. Figures and claims come from Alex; don't invent or recalculate them without telling him.
- `music.html` is a self-contained player: track list is `.track-btn` buttons with `data-src="music/trackN.mp3"`, driven by an inline script controlling a single `<audio id="audio">` (auto-advances, wraps). To add a track, put the mp3 in `music/`, then copy an existing `<li>` in `#trackList` (not the first one, which is marked as the current track) and fill in `data-src`, `.track-num`, `.track-title` and `.track-time`. `.track-time` is the real length as `m:ss`; the script uses it until the file's metadata loads. The script updates the "Track 01/12" total itself.
- GitHub cards: `js/github-projects.js` fills `#github-repos` (in `projects.html#web`) from the public GitHub API, leaving out forks and archived repos. `pinned` (shown first, in order) and `hidden` are at the top of the file. Results are cached in localStorage for 4 hours. The cards marked `data-repo` in `projects.html` are the static fallback, shown when GitHub fails (and no saved results exist) or JavaScript is off; they don't update themselves, so edit them by hand when a repo worth showing is added. The other cards in that list are hand-written and always stay. Card text comes from each repo's description and homepage on GitHub, so change it there, not in the HTML.
- Contact form: `js/contact-form.js` checks the form in `contact.html` and posts JSON to the Worker in `contact-worker/`, which verifies Turnstile and sends the email. The Worker's address is the form's `action`. Field limits and the email pattern are in both files, so change them together. The Worker lives in the Cloudflare account for cabralescritique.com, not this site's; setup is in `contact-worker/README.md`. `TURNSTILE_SECRET` and `DESTINATION_EMAIL` are Worker secrets: never write their values in a file, and keep Alex's email address off the pages.
- Documents (resume, recommendation letters, project PDFs) live in `assets/images/` alongside images. When a new resume version is added, update the link in `resume.html`.
- Footer copyright year is hardcoded per page, case studies included.

## CI
- No GitHub Actions workflows; GitHub Pages deploys directly from master.

## Scope
- Website files: root .html pages, assets/, js/, music/. The contact form's Worker: contact-worker/.
