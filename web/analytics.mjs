const canonical = new URL("https://madflojo.github.io/bloody-brilliant-bot-names/");
const measurementId = "G-FDXTSW0M43";
const disableKey = `ga-disable-${measurementId}`;
const cookiePrefix = "botnames_analytics";
const preferenceCookie = `${cookiePrefix}_preference`;
const analyticsCookies = [`${cookiePrefix}_ga`, `${cookiePrefix}_ga_${measurementId.slice(2)}`];
const cookieScope = `Path=${canonical.pathname}; SameSite=Lax; Secure`;

function optedIn() {
  return document.cookie.split(";").some(entry => entry.trim() === `${preferenceCookie}=on`);
}

function referrerOrigin() {
  try {
    const referrer = new URL(document.referrer);
    return ["https:", "http:"].includes(referrer.protocol) ? referrer.origin : "";
  } catch {
    return "";
  }
}

function stopMeasurement() {
  window[disableKey] = true;
}

function initializePreference() {
  const section = document.getElementById("analytics-preference");
  const toggle = document.getElementById("analytics-toggle");
  const status = document.getElementById("analytics-status");
  let tag;
  let tagReady = false;
  let retryAfterReconnect = false;
  let viewed = false;
  let enabled = false;
  section.hidden = false;

  function render() {
    toggle.setAttribute("aria-pressed", String(enabled));
    status.textContent = enabled ? "Analytics is on." : "Analytics is off.";
  }

  function refreshChoice() {
    if (!enabled) return;
    try {
      enabled = optedIn();
      if (enabled) return;
      stopMeasurement();
      render();
    } catch {
      storageUnavailable("Analytics is off. Preference storage is unavailable.");
    }
  }

  function sendPageView() {
    refreshChoice();
    if (!enabled || !navigator.onLine || !tagReady || viewed) return;
    viewed = true;
    window[disableKey] = false;
    function gtag() { window.dataLayer.push(arguments); }
    gtag("set", {
      send_page_view: false,
      page_location: canonical.href,
      page_referrer: referrerOrigin(),
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      cookie_prefix: cookiePrefix,
      cookie_path: canonical.pathname,
      cookie_domain: "none",
      cookie_flags: "SameSite=Lax;Secure",
    });
    gtag("js", new Date());
    gtag("config", measurementId);
    gtag("event", "page_view", {
      send_to: measurementId,
      event_callback: stopMeasurement,
      event_timeout: 1000,
    });
  }

  function loadTag() {
    refreshChoice();
    if (!enabled || !navigator.onLine || viewed) return;
    if (tag) {
      sendPageView();
      return;
    }
    stopMeasurement();
    window.dataLayer = [];
    tag = document.createElement("script");
    tag.async = true;
    tag.referrerPolicy = "no-referrer";
    tag.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
    tag.addEventListener("load", () => {
      tagReady = true;
      retryAfterReconnect = false;
      sendPageView();
    }, { once: true });
    tag.addEventListener("error", () => {
      tag = undefined;
      if (retryAfterReconnect) {
        retryAfterReconnect = false;
        loadTag();
      }
    }, { once: true });
    document.head.append(tag);
  }

  function storageUnavailable(message) {
    enabled = false;
    stopMeasurement();
    render();
    status.textContent = message;
  }

  try {
    enabled = optedIn();
  } catch {
    toggle.disabled = true;
    storageUnavailable("Analytics is off. Preference storage is unavailable.");
    return;
  }

  toggle.addEventListener("click", () => {
    try {
      if (enabled) {
        enabled = false;
        stopMeasurement();
        for (const name of [preferenceCookie, ...analyticsCookies]) {
          document.cookie = `${name}=; Max-Age=0; ${cookieScope}`;
        }
        if (optedIn()) throw new Error("Preference cookie could not be cleared");
      } else {
        document.cookie = `${preferenceCookie}=on; Max-Age=15552000; ${cookieScope}`;
        enabled = optedIn();
        if (!enabled) throw new Error("Preference cookie was not saved");
        loadTag();
      }
      render();
    } catch {
      storageUnavailable("Analytics is off on this page. The browser did not save the preference change.");
    }
  });

  window.addEventListener("online", () => {
    retryAfterReconnect = Boolean(tag) && !tagReady;
    loadTag();
  });
  window.addEventListener("pageshow", refreshChoice);
  document.addEventListener("visibilitychange", refreshChoice);
  if (enabled) loadTag();
  render();
}

if (location.origin === canonical.origin && location.pathname === canonical.pathname) {
  initializePreference();
}
