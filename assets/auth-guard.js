// English Practice Tests — free account required to start a test.
// Firebase Authentication (existing free project, Spark plan).
// The config below is public by design for a Firebase web app.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signOut,
  GoogleAuthProvider,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

export const firebaseConfig = {
  apiKey: "AIzaSyDbbH1-79s-5rLG_78b-LnSdfPYLCpw3Ck",
  authDomain: "lingualink-d4ff1.firebaseapp.com",
  projectId: "lingualink-d4ff1",
  storageBucket: "lingualink-d4ff1.firebasestorage.app",
  messagingSenderId: "119922711251",
  appId: "1:119922711251:web:a9af7d80831991c6e19226",
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
auth.languageCode = "en";
export const googleProvider = new GoogleAuthProvider();

// Site root, derived from this file's location (assets/).
// Works on GitHub Pages (/english-tests/) and locally.
export const siteRoot = new URL("../", import.meta.url);

// Current page path relative to the site root (e.g. "ielts/").
export function relativePath(url = new URL(window.location.href)) {
  if (url.origin !== window.location.origin) return null;
  if (!url.pathname.startsWith(siteRoot.pathname)) return null;
  return url.pathname.slice(siteRoot.pathname.length);
}

// Validate a ?return= parameter: same-site relative path only.
// Refuses external URLs, absolute paths, ".." and the login page itself.
export function safeReturn(raw) {
  if (!raw || typeof raw !== "string") return "";
  let value = raw.trim();
  try {
    value = decodeURIComponent(value);
  } catch {
    return "";
  }
  if (!value) return "";
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return ""; // scheme (http:, javascript:, ...)
  if (value.startsWith("/") || value.startsWith("\\") || value.includes("\\")) return "";
  if (/[\u0000-\u001f\u007f]/.test(value)) return "";
  const pathPart = value.split(/[?#]/)[0];
  if (pathPart.split("/").includes("..")) return "";
  if (pathPart === "login" || pathPart.startsWith("login/")) return "";
  if (!/^[A-Za-z0-9._~/-]*(\?[^#]*)?(#.*)?$/.test(value)) return "";
  return value;
}

export function returnUrl(raw) {
  const safe = safeReturn(raw);
  return new URL(safe, siteRoot).href;
}

export function loginUrl(ret) {
  const url = new URL("login/", siteRoot);
  const safe = safeReturn(ret);
  if (safe) url.searchParams.set("return", safe);
  return url.href;
}

// Auth state: undefined = not known yet, null = signed out, otherwise the user.
let currentUser;
const waiters = [];
onAuthStateChanged(auth, (user) => {
  currentUser = user;
  // Exposed for the test pages: prefill name/email and tag the results email.
  window.__etAccount = user
    ? { name: (user.displayName || "").trim(), email: user.email || "" }
    : null;
  while (waiters.length) waiters.shift()(user);
  document.dispatchEvent(new CustomEvent("et-auth-changed", { detail: { user } }));
});

export function firstAuthState() {
  if (currentUser !== undefined) return Promise.resolve(currentUser);
  return new Promise((resolve) => waiters.push(resolve));
}

function isProtected(rel) {
  if (!rel) return false;
  return (
    rel === "ielts" || rel.startsWith("ielts/") ||
    rel === "toefl" || rel.startsWith("toefl/")
  );
}

function injectStyles() {
  if (document.getElementById("et-auth-style")) return;
  const style = document.createElement("style");
  style.id = "et-auth-style";
  style.textContent = `
    .et-auth-box { display: flex; align-items: center; justify-content: center; gap: 10px; margin-top: 14px; flex-wrap: wrap; }
    .et-auth-name { font-size: 0.92rem; color: #e2e8f0; max-width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .et-auth-btn { font: inherit; font-size: 0.92rem; padding: 7px 16px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.55); background: transparent; color: #fff; cursor: pointer; white-space: nowrap; text-decoration: none; }
    .et-auth-btn:hover, .et-auth-btn:focus-visible { background: rgba(255,255,255,0.14); }
  `;
  document.head.appendChild(style);
}

function firstName(user) {
  const name = (user.displayName || "").trim();
  if (name) return name.split(/\s+/)[0];
  return (user.email || "").split("@")[0];
}

// Discreet Sign in / name + Sign out box inside the page header.
function renderAuthBox(user) {
  const header = document.querySelector("header");
  if (!header) return;
  injectStyles();
  let box = document.getElementById("etAuthBox");
  if (!box) {
    box = document.createElement("div");
    box.id = "etAuthBox";
    box.className = "et-auth-box";
    header.appendChild(box);
  }
  box.textContent = "";
  if (!user) {
    const link = document.createElement("a");
    link.className = "et-auth-btn";
    link.href = loginUrl(relativePath() || "");
    link.textContent = "Sign in";
    box.appendChild(link);
    return;
  }
  const name = document.createElement("span");
  name.className = "et-auth-name";
  name.textContent = "Hello, " + firstName(user);
  name.title = user.email || "";
  const out = document.createElement("button");
  out.type = "button";
  out.className = "et-auth-btn";
  out.textContent = "Sign out";
  out.addEventListener("click", async () => {
    out.disabled = true;
    try {
      await signOut(auth);
    } catch {
      out.disabled = false;
      return;
    }
    if (isProtected(relativePath() || "")) {
      window.location.replace(siteRoot.href);
    }
  });
  box.append(name, out);
}

// Prefill the test start form with the account name/email (still editable).
function prefillStartForm(user) {
  if (!user) return;
  const nameInput = document.getElementById("student-name");
  const emailInput = document.getElementById("student-email");
  if (nameInput && !nameInput.value && user.displayName) nameInput.value = user.displayName;
  if (emailInput && !emailInput.value && user.email) emailInput.value = user.email;
}

function guardTest(rel) {
  firstAuthState().then((user) => {
    if (!user) {
      window.location.replace(loginUrl(rel + window.location.hash));
      return;
    }
    document.documentElement.classList.remove("et-auth-pending");
    renderAuthBox(user);
    prefillStartForm(user);
  });
  document.addEventListener("et-auth-changed", (event) => {
    if (event.detail.user) {
      renderAuthBox(event.detail.user);
      prefillStartForm(event.detail.user);
    }
  });
}

function guardHome() {
  firstAuthState().then(renderAuthBox);
  document.addEventListener("et-auth-changed", (event) => renderAuthBox(event.detail.user));

  // Intercept clicks to the tests when signed out.
  document.addEventListener(
    "click",
    (event) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest ? event.target.closest("a[href]") : null;
      if (!link) return;
      let target;
      try {
        target = new URL(link.href, window.location.href);
      } catch {
        return;
      }
      const rel = relativePath(target);
      if (!isProtected(rel)) return;
      if (currentUser) return; // signed in: normal click
      event.preventDefault();
      const ret = rel + target.search + target.hash;
      if (currentUser === null) {
        window.location.href = loginUrl(ret);
        return;
      }
      // Auth state not known yet: wait for Firebase, then decide.
      const openInNewTab = link.target === "_blank";
      firstAuthState().then((user) => {
        if (user) {
          if (openInNewTab) window.open(target.href, "_blank", "noopener");
          else window.location.href = target.href;
        } else {
          window.location.href = loginUrl(ret);
        }
      });
    },
    true
  );
}

// Auto-start, except on the login page (which imports this module for the config).
const rel = relativePath() || "";
if (isProtected(rel)) {
  guardTest(rel);
} else if (rel === "" || rel === "index.html") {
  guardHome();
}
