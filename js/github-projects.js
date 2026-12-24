// js/github-projects.js — fills the GitHub cards on projects.html from the public GitHub API.
// Edit this list to choose what shows. Use repo names exactly as they appear on GitHub.
const GITHUB_PROJECTS = {
  // Shown first, in this order. All other repos follow, most recently pushed first.
  pinned: ["alexandercabrales.github.io"],
  // Never shown. Forks and archived repos are always left out.
  hidden: ["alexandercabrales"],
};

// How it works: the cards marked data-repo in projects.html are the static fallback.
// They stay if this script never runs, and come back if GitHub can't be reached.
(() => {
  const USER = "alexandercabrales";
  const PAGES_URL = "https://alexandercabrales.com/"; // where this account's GitHub Pages sites live
  const API_URL = `https://api.github.com/users/${USER}/repos?per_page=100&sort=pushed`;
  const CACHE_KEY = "github-projects-v1";
  const CACHE_MS = 4 * 60 * 60 * 1000;
  const TIMEOUT_MS = 8000;

  const list = document.getElementById("github-repos");
  if (!list) return;

  const fallbackCards = [...list.querySelectorAll("[data-repo]")];
  let shownCards = fallbackCards;

  // Swaps only the repo cards; the hand-written cards after them stay put.
  function show(cards) {
    shownCards.forEach((card) => card.remove());
    list.prepend(...cards);
    shownCards = cards;
  }

  // ---------- Data ----------
  function readCache() {
    try {
      const { savedAt, repos } = JSON.parse(localStorage.getItem(CACHE_KEY));
      if (!repos.every((repo) => typeof repo.name === "string")) return null;
      const age = Date.now() - savedAt;
      return { repos, fresh: age >= 0 && age < CACHE_MS };
    } catch {
      return null; // nothing saved, unreadable, or storage is blocked
    }
  }

  function writeCache(repos) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: Date.now(), repos }));
    } catch {
      // Storage is full or blocked: the page still works, it just asks GitHub again next time.
    }
  }

  async function fetchRepos() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const response = await fetch(API_URL, { signal: controller.signal });
      if (!response.ok) throw new Error(`GitHub API returned ${response.status}`);
      const data = await response.json();
      return data
        .filter((repo) => !repo.fork && !repo.archived)
        .map(({ name, description, language, pushed_at, html_url, homepage, has_pages }) => (
          { name, description, language, pushed_at, html_url, homepage, has_pages }
        ));
    } finally {
      clearTimeout(timer);
    }
  }

  function applyConfig(repos) {
    const lower = (names) => names.map((name) => name.toLowerCase());
    const pinned = lower(GITHUB_PROJECTS.pinned);
    const hidden = lower(GITHUB_PROJECTS.hidden);
    const rank = ({ name }) => {
      const index = pinned.indexOf(name.toLowerCase());
      return index === -1 ? pinned.length : index;
    };
    return repos
      .filter(({ name }) => !hidden.includes(name.toLowerCase()))
      .sort((a, b) => rank(a) - rank(b) || (Date.parse(b.pushed_at) || 0) - (Date.parse(a.pushed_at) || 0));
  }

  // The repo's own homepage if it has a real one, otherwise its GitHub Pages address.
  function liveUrl({ name, homepage, has_pages }) {
    if (homepage) {
      try {
        const url = new URL(/^https?:\/\//i.test(homepage) ? homepage : `https://${homepage}`);
        if (!/^(www\.)?github\.com$/.test(url.hostname)) return url.href;
      } catch {
        // Not a usable address: fall through.
      }
    }
    if (!has_pages) return null;
    return name.toLowerCase() === `${USER}.github.io` ? PAGES_URL : `${PAGES_URL}${name}/`;
  }

  // ---------- Cards (API text is only ever added as text, never as HTML) ----------
  function element(tag, className, ...children) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.append(...children);
    return node;
  }

  function link(text, url, repoName) {
    const node = element("a", "", text);
    node.href = url;
    node.target = "_blank";
    node.rel = "noopener noreferrer";
    node.setAttribute("aria-label", `${text}: ${repoName}`);
    return node;
  }

  // Lets long names wrap after a dot, dash or underscore instead of mid-word.
  function breakable(name) {
    const parts = name.match(/^[._-]+|[^._-]+[._-]*/g) || [name];
    return parts.flatMap((part) => [part, document.createElement("wbr")]).slice(0, -1);
  }

  function repoCard(repo) {
    const card = element("li", "card", element("h3", "", ...breakable(repo.name)));

    const meta = [];
    if (repo.language) meta.push(repo.language);
    const pushed = new Date(repo.pushed_at || NaN);
    if (!Number.isNaN(pushed.getTime())) {
      const date = pushed.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
      const time = element("time", "", date);
      time.dateTime = repo.pushed_at;
      if (meta.length) meta.push(" · ");
      meta.push("Updated ", time);
    }
    if (meta.length) card.append(element("p", "card-meta", ...meta));

    if (repo.description) card.append(element("p", "", repo.description));

    const links = element("p", "card-link", link("Source on GitHub", repo.html_url, repo.name));
    const live = liveUrl(repo);
    if (live) links.append(" ", link("Live site", live, repo.name));
    card.append(links);
    return card;
  }

  function placeholderCard() {
    const card = element("li", "card card-placeholder", ...Array.from({ length: 5 }, () => element("span", "")));
    card.setAttribute("aria-hidden", "true");
    return card;
  }

  // Returns false when there is nothing to show, so the caller can try the next source.
  function showRepos(repos) {
    try {
      const cards = applyConfig(repos).map(repoCard);
      if (!cards.length) return false;
      show(cards);
      return true;
    } catch {
      return false; // unexpected data
    }
  }

  // ---------- Fresh cache → GitHub → older cache → static fallback ----------
  async function load() {
    const cache = readCache();
    if (cache?.fresh && showRepos(cache.repos)) return;

    const placeholders = Math.max(1, fallbackCards.length, cache ? applyConfig(cache.repos).length : 0);
    list.setAttribute("aria-busy", "true");
    show(Array.from({ length: placeholders }, placeholderCard));

    try {
      const repos = await fetchRepos();
      if (!showRepos(repos)) throw new Error("No repos to show");
      writeCache(repos);
    } catch (error) {
      console.warn("GitHub projects: showing saved cards instead.", error);
      if (!cache || !showRepos(cache.repos)) show(fallbackCards);
    } finally {
      list.removeAttribute("aria-busy");
    }
  }

  load();
})();
