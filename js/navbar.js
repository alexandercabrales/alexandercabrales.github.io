// js/navbar.js — mobile menu toggle only. The nav itself is plain HTML in each page.
// Loaded in <head> without defer so the "js" class is set before first paint;
// CSS collapses the mobile menu only when this class is present.
document.documentElement.classList.add("js");

document.addEventListener("DOMContentLoaded", () => {
  const toggle = document.getElementById("menu-toggle");
  const links = document.getElementById("nav-links");
  if (!toggle || !links) return;

  toggle.addEventListener("click", () => {
    const open = links.classList.toggle("show");
    toggle.setAttribute("aria-expanded", String(open));
  });
});
