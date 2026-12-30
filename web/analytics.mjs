const canonical = new URL("https://madflojo.github.io/bloody-brilliant-bot-names/");
const measurementId = "G-FDXTSW0M43";

function referrerOrigin() {
  try {
    const referrer = new URL(document.referrer);
    return ["https:", "http:"].includes(referrer.protocol) ? referrer.origin : "";
  } catch {
    return "";
  }
}

function loadAnalytics() {
  const disableKey = `ga-disable-${measurementId}`;
  window.dataLayer = [];
  function gtag() { window.dataLayer.push(arguments); }
  gtag("consent", "default", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
  gtag("set", {
    ads_data_redaction: true,
    page_location: canonical.href,
    page_referrer: referrerOrigin(),
    cookie_prefix: "botnames_analytics",
    cookie_path: canonical.pathname,
    cookie_domain: "none",
    cookie_flags: "SameSite=Lax;Secure",
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });

  const tag = document.createElement("script");
  tag.async = true;
  tag.referrerPolicy = "no-referrer";
  tag.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
  tag.addEventListener("load", () => {
    gtag("js", new Date());
    gtag("config", measurementId, { send_page_view: false });
    gtag("event", "page_view", {
      send_to: measurementId,
      event_callback: () => { window[disableKey] = true; },
      event_timeout: 1000,
    });
  }, { once: true });
  document.head.append(tag);
}

if (location.origin === canonical.origin && location.pathname === canonical.pathname
    && !navigator.globalPrivacyControl && !["1", "yes"].includes(navigator.doNotTrack)) {
  if (navigator.onLine) loadAnalytics();
  else window.addEventListener("online", loadAnalytics, { once: true });
}
