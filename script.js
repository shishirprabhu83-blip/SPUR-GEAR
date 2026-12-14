/**
 * ForgeAI — Platform Controller & Modular Assistant Registry
 * ------------------------------------------------------------
 * To add a new design bot to the platform, append a new object
 * to BOTS_CATALOG below. The UI, filters, spotlight hover, and
 * launch modal automatically adapt to new entries.
 */

const BOT_ICONS = {
  gear: `
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3"></circle>
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
    </svg>
  `,
  spring: `
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M7 4h10"></path>
      <path d="M7 20h10"></path>
      <path d="M7 7c0-1.2 10-1.2 10 0s-10 2.2-10 3.4 10 1.2 10 2.4-10 2.2-10 3.4 10 1.2 10 2.4"></path>
    </svg>
  `,
  bearing: `
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9"></circle>
      <circle cx="12" cy="12" r="4"></circle>
      <circle cx="12" cy="5.5" r="1"></circle>
      <circle cx="12" cy="18.5" r="1"></circle>
      <circle cx="5.5" cy="12" r="1"></circle>
      <circle cx="18.5" cy="12" r="1"></circle>
    </svg>
  `,
  clutch: `
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="8"></circle>
      <circle cx="12" cy="12" r="2.5"></circle>
      <path d="M12 2v2"></path>
      <path d="M12 20v2"></path>
      <path d="m4.93 4.93 1.41 1.41"></path>
      <path d="m17.66 17.66 1.41 1.41"></path>
    </svg>
  `,
};

const BOTS_CATALOG = [
  {
    id: "spur-gear-bot",
    name: "Spur Gear Design Bot",
    category: "Power Transmission",
    status: "active",
    badgeText: "Available",
    icon: "gear",
    description:
      "Automates spur gear sizing, module calculation, Lewis bending stress, Buckingham dynamic load, and wear checks using Design Data Handbook procedures.",
    tags: ["Module Sizing", "Lewis & Wear", "9-Step Solution"],
    url: "spur-gear.html",
    specs: {
      Standards: "AGMA / IS 4460 (DDH)",
      Inputs: "Power, RPM, Ratio, Material",
      Outputs: "Module, Face Width, Gear Geometry",
    },
  },
];

/* =========================================================
   DOM References
   ========================================================= */
const navbar = document.getElementById("navbar");
const themeToggle = document.getElementById("themeToggle");
const botsGrid = document.getElementById("botsGrid");
const botCountLabel = document.getElementById("botCountLabel");
const filterButtons = document.querySelectorAll(".filter-pill");
const scrollLeftBtn = document.getElementById("scrollLeftBtn");
const scrollRightBtn = document.getElementById("scrollRightBtn");
const heroLaunchBtn = document.getElementById("heroLaunchBtn");

const botModal = document.getElementById("botModal");
const modalCloseBtn = document.getElementById("modalCloseBtn");
const modalStatusBadge = document.getElementById("modalStatusBadge");
const modalCategory = document.getElementById("modalCategory");
const modalTitle = document.getElementById("modalTitle");
const modalDesc = document.getElementById("modalDesc");
const modalSpecs = document.getElementById("modalSpecs");
const modalActions = document.getElementById("modalActions");

let activeFilter = "all";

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
   Render Bot Cards Dynamically
   ========================================================= */
function renderBots(filter = "all") {
  const filteredBots = BOTS_CATALOG.filter((bot) => {
    if (filter === "all") return true;
    return bot.status === filter;
  });

  botCountLabel.textContent = `${filteredBots.length} ${
    filteredBots.length === 1 ? "Assistant" : "Assistants"
  }`;

  botsGrid.innerHTML = "";

  filteredBots.forEach((bot) => {
    const isActive = bot.status === "active";
    const card = document.createElement("article");
    card.className = `bot-card ${isActive ? "bot-card--active" : "bot-card--coming-soon"}`;
    card.setAttribute("data-bot-id", bot.id);

    card.innerHTML = `
      <div>
        <div class="bot-card-top">
          <div class="bot-icon-box">
            ${BOT_ICONS[bot.icon] || BOT_ICONS.gear}
          </div>
          <span class="bot-status ${isActive ? "bot-status--active" : "bot-status--soon"}">
            ${bot.badgeText}
          </span>
        </div>

        <div class="bot-body">
          <span class="bot-category">${bot.category}</span>
          <h4 class="bot-title">${bot.name}</h4>
          <p class="bot-desc">${bot.description}</p>
          <div class="bot-tags">
            ${bot.tags.map((tag) => `<span class="bot-tag">${tag}</span>`).join("")}
          </div>
        </div>
      </div>

      <div class="bot-footer">
        <button
          type="button"
          class="bot-btn ${isActive ? "bot-btn--primary" : "bot-btn--soon"}"
          data-open-bot="${bot.id}"
        >
          <span>${isActive ? "Open Bot" : "Preview Roadmap"}</span>
          <span aria-hidden="true">${isActive ? "→" : "·"}</span>
        </button>
      </div>
    `;

    // Cursor spotlight tracking for Linear/Vercel sheen
    card.addEventListener("mousemove", (e) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--mouse-x", `${e.clientX - rect.left}px`);
      card.style.setProperty("--mouse-y", `${e.clientY - rect.top}px`);
    });

    botsGrid.appendChild(card);
  });
}

/* =========================================================
   Launch / Preview Modal
   ========================================================= */
function openBotModal(botId) {
  const bot = BOTS_CATALOG.find((item) => item.id === botId);
  if (!bot) return;

  // If the active bot has an external or local route configured, open it in a new tab
  if (bot.status === "active" && bot.url && bot.url !== "#") {
    const win = window.open(bot.url, "_blank", "noopener");
    if (!win) {
      window.location.href = bot.url;
    }
    return;
  }

  const isActive = bot.status === "active";

  modalStatusBadge.textContent = bot.badgeText;
  modalStatusBadge.className = `bot-status ${isActive ? "bot-status--active" : "bot-status--soon"}`;
  modalCategory.textContent = bot.category;
  modalTitle.textContent = bot.name;
  modalDesc.textContent = bot.description;

  modalSpecs.innerHTML = Object.entries(bot.specs)
    .map(
      ([label, value]) => `
      <div class="modal-spec-item">
        <span class="modal-spec-label">${label}</span>
        <span class="modal-spec-val">${value}</span>
      </div>
    `
    )
    .join("");

  if (isActive) {
    modalActions.innerHTML = `
      <button type="button" class="bot-btn bot-btn--primary" id="modalLaunchConfirm">
        <span>Launch Workspace</span>
        <span aria-hidden="true">↗</span>
      </button>
      <button type="button" class="bot-btn bot-btn--soon" id="modalDismissBtn">
        <span>Back to Suite</span>
      </button>
    `;

    const confirmBtn = document.getElementById("modalLaunchConfirm");
    confirmBtn.addEventListener("click", () => {
      confirmBtn.innerHTML = `<span>Bot URL ready to link in script.js</span>`;
      confirmBtn.disabled = true;
    });
  } else {
    modalActions.innerHTML = `
      <button type="button" class="bot-btn bot-btn--soon" id="modalDismissBtn">
        <span>In Active Development · Close</span>
      </button>
    `;
  }

  document.getElementById("modalDismissBtn").addEventListener("click", closeBotModal);

  botModal.hidden = false;
  requestAnimationFrame(() => {
    botModal.classList.add("is-open");
    botModal.setAttribute("aria-hidden", "false");
  });
}

function closeBotModal() {
  botModal.classList.remove("is-open");
  botModal.setAttribute("aria-hidden", "true");
  setTimeout(() => {
    botModal.hidden = true;
  }, 240);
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

  filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      filterButtons.forEach((b) => {
        b.classList.remove("is-active");
        b.setAttribute("aria-selected", "false");
      });
      btn.classList.add("is-active");
      btn.setAttribute("aria-selected", "true");
      activeFilter = btn.dataset.filter;
      renderBots(activeFilter);
    });
  });

  scrollLeftBtn.addEventListener("click", () => {
    botsGrid.scrollBy({ left: -340, behavior: "smooth" });
  });

  scrollRightBtn.addEventListener("click", () => {
    botsGrid.scrollBy({ left: 340, behavior: "smooth" });
  });

  // Delegate clicks on dynamically rendered bot cards
  botsGrid.addEventListener("click", (e) => {
    const trigger = e.target.closest("[data-open-bot]");
    if (trigger) {
      openBotModal(trigger.dataset.openBot);
    }
  });

  // Hero & Nav Primary Launch buttons target the active Spur Gear Design Bot
  heroLaunchBtn.addEventListener("click", () => openBotModal("spur-gear-bot"));
  document.querySelectorAll("[data-launch-primary]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      openBotModal("spur-gear-bot");
    });
  });

  modalCloseBtn.addEventListener("click", closeBotModal);
  botModal.addEventListener("click", (e) => {
    if (e.target === botModal) closeBotModal();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !botModal.hidden) {
      closeBotModal();
    }
  });
}

/* =========================================================
   Bootstrap
   ========================================================= */
document.addEventListener("DOMContentLoaded", () => {
  initTheme();
  initImageFallbacks();
  renderBots(activeFilter);
  initScrollEffects();
  initEvents();
});
