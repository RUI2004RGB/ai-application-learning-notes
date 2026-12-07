const sections = [...document.querySelectorAll(".doc-section")];
const tocLinks = [...document.querySelectorAll(".toc a")];
const completeButtons = [...document.querySelectorAll(".complete-button")];
const progressBar = document.querySelector("#reading-progress-bar");
const globalProgress = document.querySelector("#global-progress");
const globalProgressBar = document.querySelector("#global-progress-bar");
const themeToggle = document.querySelector("#theme-toggle");
const menuToggle = document.querySelector("#menu-toggle");
const sidebar = document.querySelector("#sidebar");
const searchModal = document.querySelector("#search-modal");
const searchInput = document.querySelector("#search-input");
const searchResults = document.querySelector("#search-results");
const searchTrigger = document.querySelector(".search-trigger");
const searchClose = document.querySelector("#search-close");
const trackedSections = [...document.querySelectorAll(".doc-section[data-track]")];

const STORAGE_KEY = "ai-course-notes-progress-v2";
const THEME_KEY = "ai-course-notes-theme";

function loadProgress() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

let progress = loadProgress();

function saveProgress() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  updateProgressUI();
}

function updateProgressUI() {
  completeButtons.forEach((button) => {
    const completed = Boolean(progress[button.dataset.section]);
    button.classList.toggle("is-complete", completed);
    button.textContent = completed ? "已完成 ✓" : "标记完成";
  });

  tocLinks.forEach((link) => {
    const id = link.getAttribute("href").slice(1);
    link.classList.toggle("completed", Boolean(progress[id]));
  });

  const completedCount = trackedSections.filter((section) => progress[section.id]).length;
  const percent = Math.round((completedCount / trackedSections.length) * 100);
  globalProgress.textContent = `${percent}%`;
  globalProgressBar.style.width = `${percent}%`;
}

completeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const id = button.dataset.section;
    progress[id] = !progress[id];
    saveProgress();
  });
});

document.querySelector("#reset-progress")?.addEventListener("click", () => {
  if (!Object.keys(progress).length) return;
  if (window.confirm("确定要清除所有学习进度吗？")) {
    progress = {};
    saveProgress();
  }
});

function updateScrollState() {
  const scrollable = document.documentElement.scrollHeight - window.innerHeight;
  const readingPercent = scrollable > 0 ? (window.scrollY / scrollable) * 100 : 0;
  progressBar.style.width = `${Math.min(100, readingPercent)}%`;

  let activeId = sections[0]?.id;
  sections.forEach((section) => {
    if (window.scrollY >= section.offsetTop - 150) activeId = section.id;
  });

  tocLinks.forEach((link) => {
    link.classList.toggle("active", link.getAttribute("href") === `#${activeId}`);
  });
}

window.addEventListener("scroll", updateScrollState, { passive: true });
window.addEventListener("resize", updateScrollState);

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem(THEME_KEY, theme);
  themeToggle.setAttribute("aria-label", theme === "dark" ? "切换浅色模式" : "切换深色模式");
}

const savedTheme = localStorage.getItem(THEME_KEY);
const preferredDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
setTheme(savedTheme || (preferredDark ? "dark" : "light"));

themeToggle.addEventListener("click", () => {
  setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
});

menuToggle.addEventListener("click", () => {
  sidebar.classList.toggle("is-open");
  menuToggle.setAttribute("aria-expanded", sidebar.classList.contains("is-open"));
});

tocLinks.forEach((link) => {
  link.addEventListener("click", () => {
    sidebar.classList.remove("is-open");
    menuToggle.setAttribute("aria-expanded", "false");
  });
});

document.addEventListener("click", (event) => {
  if (window.innerWidth <= 850 && sidebar.classList.contains("is-open") && !sidebar.contains(event.target) && !menuToggle.contains(event.target)) {
    sidebar.classList.remove("is-open");
    menuToggle.setAttribute("aria-expanded", "false");
  }
});

document.querySelectorAll(".copy-button").forEach((button) => {
  button.addEventListener("click", async () => {
    const code = button.closest(".code-block").querySelector("code").innerText;
    try {
      await navigator.clipboard.writeText(code);
      button.textContent = "已复制";
      setTimeout(() => (button.textContent = "复制"), 1600);
    } catch {
      button.textContent = "复制失败";
      setTimeout(() => (button.textContent = "复制"), 1600);
    }
  });
});

const searchEntries = sections.map((section) => ({
  id: section.id,
  title: section.dataset.title,
  text: section.innerText.replace(/\s+/g, " ").trim().slice(0, 1600),
}));

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  })[character]);
}

function highlight(text, query) {
  const safeText = escapeHtml(text);
  const safeQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return safeText.replace(new RegExp(safeQuery, "gi"), (match) => `<mark>${match}</mark>`);
}

function runSearch(query) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    searchResults.innerHTML = '<p class="search-hint">试试搜索：大模型、DeepSeek、项目、Skills。</p>';
    return;
  }

  const matches = searchEntries
    .map((entry) => {
      const combined = `${entry.title} ${entry.text}`.toLowerCase();
      const index = combined.indexOf(normalized);
      return { ...entry, index };
    })
    .filter((entry) => entry.index !== -1);

  if (!matches.length) {
    searchResults.innerHTML = `<p class="search-hint">没有找到“${escapeHtml(query)}”</p>`;
    return;
  }

  searchResults.innerHTML = matches
    .map((entry) => {
      const localIndex = entry.text.toLowerCase().indexOf(normalized);
      const start = Math.max(0, localIndex - 45);
      const snippet = entry.text.slice(start, start + 115);
      return `
        <a class="search-result" href="#${entry.id}">
          <strong>${highlight(entry.title, query)}</strong>
          <span>${highlight(start > 0 ? `…${snippet}` : snippet, query)}</span>
        </a>
      `;
    })
    .join("");

  searchResults.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", closeSearch);
  });
}

function openSearch() {
  searchModal.classList.add("is-open");
  searchModal.setAttribute("aria-hidden", "false");
  searchInput.focus();
}

function closeSearch() {
  searchModal.classList.remove("is-open");
  searchModal.setAttribute("aria-hidden", "true");
  searchInput.value = "";
  runSearch("");
}

searchTrigger.addEventListener("click", openSearch);
searchClose.addEventListener("click", closeSearch);
searchInput.addEventListener("input", (event) => runSearch(event.target.value));
searchModal.addEventListener("click", (event) => {
  if (event.target === searchModal) closeSearch();
});

document.addEventListener("keydown", (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    openSearch();
  }
  if (event.key === "Escape") {
    if (searchModal.classList.contains("is-open")) {
      closeSearch();
    } else if (sidebar.classList.contains("is-open")) {
      sidebar.classList.remove("is-open");
      menuToggle.setAttribute("aria-expanded", "false");
    }
  }
});

updateProgressUI();
updateScrollState();
