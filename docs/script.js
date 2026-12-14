/**
 * ForgeAI — Landing Page Controller
 * ------------------------------------------------------------
 * One assistant: the Spur Gear Design Bot (spur-gear.html).
 * Animations and the page transition live in fx.js / fx.css.
 */

const BOT_URL = "spur-gear.html";

/* =========================================================
   DOM References
   ========================================================= */
const navbar = document.getElementById("navbar");
const themeToggle = document.getElementById("themeToggle");
const heroLaunchBtn = document.getElementById("heroLaunchBtn");

/* =========================================================
   Theme Management (Dark Default + Persistent Toggle)
   ========================================================= */
function initTheme() {
  const savedTheme = localStorage.getItem("forgeai-theme");
  const initialTheme = savedTheme === "light" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", initialTheme);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme") || "dark";
  const next = current === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem("forgeai-theme", next);
}

/* =========================================================
   Graceful Image Fallback Handling
   ========================================================= */
function initImageFallbacks() {
  const trackedImages = document.querySelectorAll("#heroBgImg, #heroKleLogo, #creditsKleLogo");
  trackedImages.forEach((img) => {
    const markMissing = () => img.classList.add("is-missing");
    if (img.complete && img.naturalWidth === 0) {
      markMissing();
    }
    img.addEventListener("error", markMissing);
  });
}

/* =========================================================
   Launch the bot (same tab).
   fx.js handles [data-fx-nav] clicks with the page transition;
   this is only the fallback when fx.js is not loaded.
   ========================================================= */
function launchBot() {
  if (!window.ForgeFX) {
    window.location.href = BOT_URL;
  }
}

/* =========================================================
   Scroll Effects & Reveal Observer
   ========================================================= */
function initScrollEffects() {
  const onScroll = () => {
    if (window.scrollY > 36) {
      navbar.classList.add("is-scrolled");
    } else {
      navbar.classList.remove("is-scrolled");
    }
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  const revealEls = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window)) {
    revealEls.forEach((el) => el.classList.add("is-visible"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const delay = Number(entry.target.dataset.delay || 0);
          setTimeout(() => {
            entry.target.classList.add("is-visible");
          }, delay);
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -30px 0px" }
  );

  revealEls.forEach((el) => observer.observe(el));
}

/* =========================================================
   Event Listeners
   ========================================================= */
function initEvents() {
  themeToggle.addEventListener("click", toggleTheme);
  heroLaunchBtn.addEventListener("click", launchBot);
}

/* =========================================================
   Bootstrap
   ========================================================= */
document.addEventListener("DOMContentLoaded", () => {
  initTheme();
  initImageFallbacks();
  initScrollEffects();
  initEvents();
});
