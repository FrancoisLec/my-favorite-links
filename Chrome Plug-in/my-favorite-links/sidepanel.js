// Side panel: same add/edit-current-page form as the popup, but the link
// list below is grouped by folder (collapsible) instead of a flat search
// list, so you can browse several links from the same folder while you work.
import {
  loadData, saveData, newLink, ensureCategory, parseTags,
  domainOf, isValidUrl, matches, faviconUrl, el,
  setupFolderPicker, readFolderPicker, defaultFolder
} from "./store.js";

const $ = id => document.getElementById(id);
const FAV = "__fav__";
let data;
let existing = null;

// Which folders are collapsed, remembered per computer.
const pref = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
const collapsed = new Set(pref.get("sidepanel:collapsed", []));

async function init() {
  data = await loadData();
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const url = tab?.url || "";

  existing = data.links.find(l => l.url === url) || null;
  $("url").value = existing?.url ?? url;
  $("title").value = existing?.title ?? tab?.title ?? "";
  $("tags").value = existing ? existing.tags.join(", ") : "";
  $("fav").checked = !!existing?.fav;
  fillCategories(existing?.category ?? defaultFolder(data));
  setMode();

  renderFolders();
}

// Re-render when the popup, the manager or another computer changes something.
chrome.storage.onChanged.addListener((_, area) => { if (area === "sync") reload(); });
async function reload() {
  data = await loadData();
  renderFolders();
}

// The add/edit form is hidden until "+ Add link" (or "✎ Edit this link") is clicked.
function showForm(show) {
  $("saveForm").hidden = !show;
  $("addBar").hidden = show;
  $("formMsg").textContent = "";
  if (show) {
    status("");
    ($("title").value ? $("tags") : $("title")).focus();
  }
}

function fillCategories(selected) {
  setupFolderPicker($("category"), $("newFolder"), data.categories, selected);
}

function setMode() {
  $("saveBtn").textContent = existing ? "Update" : "Save";
  $("removeBtn").hidden = !existing;
  $("addToggle").textContent = existing ? "✎ Edit this link" : "+ Add link";
  status(existing ? (existing.fav ? "★ Saved in Favorites" : "✓ This page is saved") : "");
}

$("addToggle").addEventListener("click", () => showForm(true));
$("cancelBtn").addEventListener("click", () => showForm(false));
$("saveForm").addEventListener("keydown", e => {
  if (e.key === "Escape") { e.preventDefault(); showForm(false); }
});

function status(msg) { $("status").textContent = msg; }

$("saveForm").addEventListener("submit", async e => {
  e.preventDefault();
  const url = $("url").value.trim();
  if (!isValidUrl(url)) { $("formMsg").textContent = "Invalid URL"; return; }

  const category = ensureCategory(data, readFolderPicker($("category"), $("newFolder")));
  const fields = { url, title: $("title").value.trim() || domainOf(url), category, tags: parseTags($("tags").value), fav: $("fav").checked };

  const isNew = !existing;
  if (existing) Object.assign(existing, fields);
  else {
    existing = newLink(fields);
    data.links.unshift(existing);
  }
  try {
    await saveData(data);
  } catch (err) {
    if (isNew) { data.links.shift(); existing = null; }
    $("formMsg").textContent = "Not saved: " + err.message;
    return;
  }
  fillCategories(category);
  showForm(false);
  setMode();
  status("Saved ✓");
  renderFolders();
});

$("removeBtn").addEventListener("click", async () => {
  if (!existing) return;
  data.links = data.links.filter(l => l.id !== existing.id);
  existing = null;
  await saveData(data);
  showForm(false);
  setMode();
  status("Removed");
  renderFolders();
});

$("openManager").addEventListener("click", () => {
  chrome.tabs.create({ url: chrome.runtime.getURL("manager.html") });
});

$("openAbout").addEventListener("click", () => {
  chrome.tabs.create({ url: chrome.runtime.getURL("about.html") });
});

$("search").addEventListener("input", renderFolders);
$("search").addEventListener("keydown", e => {
  if (e.key === "Enter") {
    const first = $("folders").querySelector(".folder-links:not([hidden]) a");
    if (first) first.click();
  }
});
document.addEventListener("keydown", e => {
  if (e.key === "/" && !e.target.closest("input, textarea")) {
    e.preventDefault();
    $("search").focus();
  }
});

function toggleFolder(key) {
  collapsed.has(key) ? collapsed.delete(key) : collapsed.add(key);
  pref.set("sidepanel:collapsed", [...collapsed]);
  renderFolders();
}

function linkRow(l) {
  return el("li", {},
    el("a", {
      href: l.url,
      title: l.url,
      onclick: e => { e.preventDefault(); chrome.tabs.create({ url: l.url }); }
    },
      el("img", { class: "fav", src: faviconUrl(l.url, 32), alt: "" }),
      el("span", { class: "r-title" }, l.title),
      l.fav && el("span", { class: "r-star", title: "Favorite" }, "★"),
      el("span", { class: "r-domain" }, domainOf(l.url))
    )
  );
}

function group(key, label, links) {
  if (!links.length) return null;
  const isCollapsed = collapsed.has(key);
  return el("div", { class: "folder-group" },
    el("div", { class: "folder-head" + (isCollapsed ? " collapsed" : ""), onclick: () => toggleFolder(key) },
      el("span", { class: "chev" }, "▾"),
      el("span", { class: "f-name" }, label),
      el("span", { class: "f-count" }, links.length)
    ),
    el("ul", { class: "folder-links", hidden: isCollapsed }, links.map(linkRow))
  );
}

function renderFolders() {
  const q = $("search").value;
  const matched = data.links.filter(l => matches(l, q));

  const favs = matched.filter(l => l.fav);
  const groups = [
    favs.length && group(FAV, "★ Favorites", favs),
    ...data.categories.map(c => group(c, c, matched.filter(l => l.category === c)))
  ].filter(Boolean);

  $("folders").replaceChildren(...(groups.length ? groups
    : [el("p", { class: "empty" }, data.links.length ? "No match." : "No links yet — save this page above.")]));
}

init();
