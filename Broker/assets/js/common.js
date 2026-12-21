// ---------- DOM helpers ----------

export function $(sel, root = document) { return root.querySelector(sel); }
export function $$(sel, root = document) { return Array.from(root.querySelectorAll(sel)); }

export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k === "style" && typeof v === "object") {
      Object.assign(node.style, v);
    } else if (k.startsWith("on") && typeof v === "function") {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else if (k === "html") {
      node.innerHTML = v;
    } else {
      node.setAttribute(k, v);
    }
  }
  for (const c of (Array.isArray(children) ? children : [children])) {
    if (c == null) continue;
    node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
  }
  return node;
}

// ---------- Formatting ----------

export function formatIndianCurrency(value) {
  const n = Number(value) || 0;
  if (n <= 0) return "₹0";
  const s = n.toFixed(0);
  if (s.length <= 3) return "₹" + s;
  const last3 = s.slice(-3);
  let rest = s.slice(0, -3);
  const parts = [];
  while (rest.length > 2) {
    parts.unshift(rest.slice(-2));
    rest = rest.slice(0, -2);
  }
  if (rest) parts.unshift(rest);
  return "₹" + parts.join(",") + "," + last3;
}

export function formatShortPrice(value) {
  const n = Number(value) || 0;
  if (n >= 10000000) return "₹" + (n / 10000000).toFixed(1) + " Cr";
  if (n >= 100000) return "₹" + (n / 100000).toFixed(0) + " L";
  return "₹" + n;
}

export function formatDate(millis) {
  if (!millis) return "—";
  const d = new Date(millis);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function formatDateTime(millis) {
  if (!millis) return "—";
  const d = new Date(millis);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

export function daysBetween(fromMs, toMs) {
  return Math.max(0, Math.floor((toMs - fromMs) / (24 * 60 * 60 * 1000)));
}

// ---------- Toast ----------

let _toastRoot = null;

function ensureToastRoot() {
  if (_toastRoot) return _toastRoot;
  _toastRoot = el("div", { class: "toast-root", id: "toast-root" });
  document.body.appendChild(_toastRoot);
  return _toastRoot;
}

export function toast(message, kind = "info", duration = 3000) {
  const root = ensureToastRoot();
  const node = el("div", { class: `toast toast-${kind}` }, message);
  root.appendChild(node);
  requestAnimationFrame(() => node.classList.add("toast-in"));
  setTimeout(() => {
    node.classList.remove("toast-in");
    setTimeout(() => node.remove(), 300);
  }, duration);
}

// ---------- Loading states ----------

export function showLoader(target, text = "Loading…") {
  const node = el("div", { class: "loader" }, [
    el("div", { class: "loader-spinner" }),
    el("div", { class: "loader-text" }, text),
  ]);
  target.innerHTML = "";
  target.appendChild(node);
  return node;
}

export function showEmpty(target, text = "Nothing here yet.") {
  target.innerHTML = "";
  target.appendChild(el("div", { class: "empty" }, text));
}

export function showError(target, text = "Something went wrong.") {
  target.innerHTML = "";
  target.appendChild(el("div", { class: "error-block" }, text));
}

// ---------- Sidebar + topbar ----------

export function renderChrome(activePage, broker) {
  const navItems = [
    { href: "dashboard.html", label: "Dashboard", key: "dashboard" },
    { href: "properties.html", label: "My Properties", key: "properties" },
    { href: "add-property.html", label: "Add Property", key: "add-property" },
    { href: "inquiries.html", label: "Inquiries", key: "inquiries" },
    { href: "analytics.html", label: "Analytics", key: "analytics" },
    { href: "profile.html", label: "My Profile", key: "profile" },
    { href: "plans.html", label: "My Plan", key: "plans" },
  ];

  const sidebar = el("aside", { class: "sidebar" }, [
    el("div", { class: "sidebar-brand" }, [
      el("div", { class: "brand-icon" }, "M"),
      el("div", { class: "brand-text" }, [
        el("div", { class: "brand-name" }, "Meerut Broker"),
        el("div", { class: "brand-sub" }, "Broker Portal"),
      ]),
    ]),
    el("nav", { class: "sidebar-nav" }, navItems.map((it) =>
      el("a", {
        href: it.href,
        class: `nav-item ${activePage === it.key ? "nav-item-active" : ""}`,
      }, it.label)
    )),
    el("div", { class: "sidebar-footer" }, [
      el("button", { class: "btn-logout", id: "btn-logout" }, "Logout"),
    ]),
  ]);

  const topbar = el("header", { class: "topbar" }, [
    el("div", { class: "topbar-title" }, activePage.charAt(0).toUpperCase() + activePage.slice(1)),
    el("div", { class: "topbar-user" }, [
      el("div", { class: "avatar" }, initials(broker?.name || "B")),
      el("div", { class: "user-info" }, [
        el("div", { class: "user-name" }, broker?.name || "Broker"),
        el("div", { class: "user-id" }, broker?.brokerId || ""),
      ]),
    ]),
  ]);

  const appRoot = $("#app");
  if (appRoot) {
    appRoot.innerHTML = "";
    appRoot.appendChild(sidebar);
    appRoot.appendChild(el("div", { class: "main" }, [topbar]));
  }
  return { sidebar, topbar };
}

export function initials(name) {
  if (!name) return "B";
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0] ? p[0].toUpperCase() : "").join("") || "B";
}

// ---------- Misc ----------

export function debounce(fn, ms = 250) {
  let t = null;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

export function qsParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}
