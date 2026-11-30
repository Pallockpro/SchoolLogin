const tabs = document.querySelectorAll(".tab");
const panelHint = document.querySelector(".panel__hint");
const panelStatus = document.getElementById("panel-status");
const lastOpenedEl = document.getElementById("last-opened");

const WINDOW_PREFIX = "schoollogin_";

function focusOrOpenSite(site, url) {
  window.open(url, WINDOW_PREFIX + site, "noopener");
}

function selectTab(tab) {
  tabs.forEach((t) => t.setAttribute("aria-selected", t === tab ? "true" : "false"));
}

function recordOpened(site) {
  try {
    localStorage.setItem("lastOpenedSite", site);
    localStorage.setItem("lastOpenedAt", Date.now().toString());
  } catch (e) {}
  renderLastOpened();
}

function siteLabel(site) {
  return site === "skyward" ? "Skyward" : "Securly Flex";
}

function renderLastOpened() {
  let site, stamp;
  try {
    site = localStorage.getItem("lastOpenedSite");
    stamp = localStorage.getItem("lastOpenedAt");
  } catch (e) {
    return;
  }
  if (!site || !stamp) return;

  const minutesAgo = Math.round((Date.now() - Number(stamp)) / 60000);
  const when =
    minutesAgo < 1
      ? "just now"
      : minutesAgo === 1
      ? "1 minute ago"
      : minutesAgo < 60
      ? `${minutesAgo} minutes ago`
      : new Date(Number(stamp)).toLocaleString();

  lastOpenedEl.textContent = `Last opened: ${siteLabel(site)}, ${when}`;
  lastOpenedEl.hidden = false;
}

tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    const site = tab.dataset.site;
    const url = tab.dataset.url;

    focusOrOpenSite(site, url);
    selectTab(tab);
    recordOpened(site);

    panelHint.hidden = true;
    panelStatus.hidden = false;
    panelStatus.textContent = `${siteLabel(site)} is open in its own tab. Click this tab again any time to jump back to it.`;
  });
});

renderLastOpened();
