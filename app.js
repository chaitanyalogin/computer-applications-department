"use strict";

document.documentElement.classList.add("js");

const keys = { theme: "comp-app-theme", saved: "comp-app-saved" };

function readStorage(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // The controls still work when the browser blocks persistent storage.
  }
}

function setupHeader() {
  const menu = document.querySelector(".menu-toggle");
  const nav = document.querySelector("#site-nav");
  const theme = document.querySelector(".theme-toggle");
  let preference = readStorage(keys.theme, "system");
  const systemTheme = matchMedia("(prefers-color-scheme: dark)");

  function showTheme() {
    const dark = preference === "dark" || (preference === "system" && systemTheme.matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    const label = dark ? "Switch to light mode" : "Switch to dark mode";
    theme.setAttribute("aria-label", label);
    theme.title = label;
    theme.firstElementChild.textContent = dark ? "☀" : "☾";
    return dark;
  }

  showTheme();
  systemTheme.addEventListener("change", showTheme);
  theme.hidden = false;
  theme.addEventListener("click", () => {
    preference = showTheme() ? "light" : "dark";
    writeStorage(keys.theme, preference);
    showTheme();
  });

  menu.hidden = false;
  function showMenu(open) {
    nav.classList.toggle("open", open);
    menu.setAttribute("aria-expanded", String(open));
  }
  menu.addEventListener("click", () => showMenu(!nav.classList.contains("open")));
  document.querySelector(".site-header").addEventListener("keydown", (event) => {
    if (event.key === "Escape" && nav.classList.contains("open")) {
      showMenu(false);
      menu.focus();
    }
  });
}

function setupEvents() {
  const stored = readStorage(keys.saved, []);
  const saved = new Set(Array.isArray(stored) ? stored : []);
  const grid = document.querySelector("#event-grid");
  const cards = Array.from(grid?.querySelectorAll("[data-event]") ?? []);
  const saveButtons = document.querySelectorAll("[data-save]");
  const search = document.querySelector("#event-search");
  const category = document.querySelector("#event-category");
  const order = document.querySelector("#event-order");
  const savedOnly = document.querySelector("#saved-only");
  const counter = document.querySelector("#event-count");
  const empty = document.querySelector("#event-empty");

  function filterEvents() {
    if (!grid) return;
    const query = search.value.trim().toLowerCase();
    const direction = order.value === "latest" ? -1 : 1;
    cards.sort((a, b) => direction * a.dataset.date.localeCompare(b.dataset.date));
    let visible = 0;
    for (const card of cards) {
      const name = card.querySelector("h3").textContent;
      const detail = card.querySelector(".event-body > p:not(.category)").textContent;
      const matchesCategory = !category.value || card.dataset.category === category.value;
      const matchesSaved = !savedOnly.checked || saved.has(card.dataset.event);
      card.hidden = !matchesCategory || !matchesSaved || !`${name} ${detail}`.toLowerCase().includes(query);
      if (!card.hidden) visible += 1;
      grid.append(card);
    }
    counter.textContent = `${visible} ${visible === 1 ? "event" : "events"}`;
    empty.hidden = visible > 0;
  }

  function updateSave(button) {
    const selected = saved.has(button.dataset.save);
    const title = button.closest("article").querySelector("h3").textContent;
    button.textContent = selected ? "Saved" : "Save";
    button.setAttribute("aria-label", selected ? `Remove ${title} from saved events` : `Save ${title}`);
    button.setAttribute("aria-pressed", String(selected));
  }

  for (const button of saveButtons) {
    button.hidden = false;
    updateSave(button);
    button.addEventListener("click", () => {
      const id = button.dataset.save;
      if (saved.has(id)) saved.delete(id);
      else saved.add(id);
      writeStorage(keys.saved, [...saved]);
      updateSave(button);
      if (savedOnly?.checked) {
        if (!saved.has(id)) savedOnly.focus();
        filterEvents();
      }
    });
  }

  if (!grid) return;
  document.querySelector(".filters").hidden = false;
  counter.hidden = false;
  search.addEventListener("input", filterEvents);
  for (const field of [category, order, savedOnly]) field.addEventListener("change", filterEvents);
  filterEvents();
}

function setupGallery() {
  const gallery = document.querySelector(".gallery");
  if (!gallery) return;
  const slides = Array.from(gallery.querySelectorAll(".gallery-slide"));
  const controls = gallery.querySelector(".gallery-controls");
  const position = gallery.querySelector("#gallery-position");
  let active = 0;

  function showSlide(index) {
    active = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => { slide.hidden = i !== active; });
    const caption = slides[active].querySelector("figcaption strong").textContent;
    position.textContent = `${active + 1} of ${slides.length}: ${caption}`;
  }

  controls.hidden = false;
  controls.querySelectorAll("[data-direction]").forEach((button) => {
    button.addEventListener("click", () => showSlide(active + Number(button.dataset.direction)));
  });
  gallery.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      showSlide(active + (event.key === "ArrowLeft" ? -1 : 1));
    }
  });
  showSlide(0);
}

function setupContact() {
  const form = document.querySelector("#contact-form");
  if (!form) return;
  const { name, email, topic, message } = Object.fromEntries(
    ["name", "email", "topic", "message"].map((field) => [field, form.elements.namedItem(field)])
  );
  const preview = document.querySelector("#message-preview");
  const status = document.querySelector("#contact-status");
  const fields = [
    [name, () => name.value.trim() ? "" : "Enter your name."],
    [email, () => email.validity.valid ? "" : "Enter a valid email address."],
    [topic, () => topic.value ? "" : "Select a topic."],
    [message, () => message.value.trim().length >= 10 ? "" : "Enter a message of at least 10 characters."],
  ];

  function setError(field, detail) {
    document.getElementById(field.getAttribute("aria-describedby")).textContent = detail;
    if (detail) field.setAttribute("aria-invalid", "true");
    else field.removeAttribute("aria-invalid");
  }

  form.hidden = false;
  form.noValidate = true;
  for (const [field, validate] of fields) {
    field.addEventListener("input", () => {
      if (field.hasAttribute("aria-invalid")) setError(field, validate());
      preview.hidden = true;
      status.textContent = "";
    });
  }
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    let firstError;
    for (const [field, validate] of fields) {
      const detail = validate();
      setError(field, detail);
      if (detail && !firstError) firstError = field;
    }
    preview.hidden = Boolean(firstError);
    if (firstError) {
      status.textContent = "Check the highlighted fields.";
      firstError.focus();
      return;
    }
    document.querySelector("#preview-details").textContent = `${name.value.trim()} (${email.value.trim()}) · ${topic.value}`;
    document.querySelector("#preview-message").textContent = message.value.trim();
    status.textContent = "Your enquiry preview is ready.";
  });
}

setupHeader();
setupEvents();
setupGallery();
setupContact();
