(function (root) {
  const icons = [
    ["guardian", "守護戦士"], ["samurai", "武士"], ["monk", "武闘家"], ["cleric", "施療神官"],
    ["druid", "森呪遣い"], ["priest", "神祇官"], ["assassin", "暗殺者"], ["swashbuckler", "盗剣士"],
    ["bard", "吟遊詩人"], ["sorcerer", "妖術師"], ["summoner", "召喚術師"], ["enchanter", "付与術師"]
  ];
  const colors = ["#d4975d", "#4f7e82", "#8f6bb2", "#b85b62", "#405875", "#252d2d", "#e6d4b4", "#ffffff"];
  const iconRoot = typeof document !== "undefined" && document.currentScript
    ? new URL("../img/lhzjobicons/", document.currentScript.src).href : "img/lhzjobicons/";
  const scriptUrl = typeof document !== "undefined" && document.currentScript ? document.currentScript.src : "";
  const menus = new WeakMap();
  let menuSequence = 0;

  function icon(value) { return icons.some(([id]) => id === value) ? value : "guardian"; }
  function color(value) { return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : colors[0]; }
  function name(value) { return String(value || "").trim().slice(0, 30); }
  function fallbackName(user) { return name(user?.displayName || user?.email?.split("@")[0] || "冒険者"); }
  function from(user, data = {}) {
    data ||= {};
    return { accountName: name(data.accountName) || fallbackName(user), avatarIcon: icon(data.avatarIcon), avatarColor: color(data.avatarColor) };
  }
  function variant(value) {
    const hex = color(value).slice(1);
    const rgb = [0, 2, 4].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255)
      .map((part) => part <= .04045 ? part / 12.92 : ((part + .055) / 1.055) ** 2.4);
    return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722 > .35 ? "dark" : "light";
  }
  function iconUrl(value, background) {
    const suffix = `${variant(background)}/${icon(value)}.png`;
    return iconRoot.endsWith("/") ? iconRoot + suffix : `${iconRoot}/${suffix}`;
  }
  function avatar(element, profile) {
    if (!element) return;
    const data = from(null, profile);
    element.style.backgroundColor = data.avatarColor;
    let image = element.querySelector("img");
    if (!image) { image = document.createElement("img"); image.alt = ""; element.append(image); }
    image.src = iconUrl(data.avatarIcon, data.avatarColor);
  }
  function closeAccountMenu(state, focus = false) {
    if (!state || !state.menu || state.menu.hidden) return;
    state.menu.hidden = true;
    state.element.setAttribute("aria-expanded", "false");
    if (focus) state.element.focus();
  }

  function openAccountMenu(state, last = false) {
    if (!state) return;
    state.menu.hidden = false;
    state.element.setAttribute("aria-expanded", "true");
    const items = state.menu.querySelectorAll("[role=menuitem]:not([hidden])");
    items[last ? items.length - 1 : 0]?.focus();
  }

  function menuIndex(index, key, count) {
    if (key === "Home") return 0;
    if (key === "End") return count - 1;
    if (key === "ArrowDown") return (index + 1) % count;
    if (key === "ArrowUp") return (index - 1 + count) % count;
    return index;
  }

  function updateThemeItem(button) {
    if (!root.ThemeToggle || !button) return;
    button.textContent = root.ThemeToggle.getCurrentTheme() === "dark" ? "☀️ ライトテーマに切り替え" : "🌙 ダークテーマに切り替え";
    button.setAttribute("aria-label", button.textContent);
  }

  function accountMenu(element) {
    if (menus.has(element)) return menus.get(element);
    const wrapper = document.createElement("span");
    wrapper.className = "account-dropdown";
    element.before(wrapper);
    wrapper.append(element);
    const menu = document.createElement("div");
    menu.className = "account-menu";
    menu.id = `account-menu-${++menuSequence}`;
    menu.hidden = true;
    menu.setAttribute("role", "menu");
    menu.setAttribute("aria-label", "アカウントメニュー");
    const page = document.createElement("a");
    page.setAttribute("role", "menuitem");
    page.textContent = "マイページ";
    const register = document.createElement("a");
    register.setAttribute("role", "menuitem");
    register.textContent = "新規登録";
    const theme = document.createElement("button");
    theme.type = "button";
    theme.dataset.themeToggle = "";
    theme.setAttribute("role", "menuitem");
    theme.textContent = "カラーテーマ切り替え";
    updateThemeItem(theme);
    const logoutButton = document.createElement("button");
    logoutButton.type = "button";
    logoutButton.setAttribute("role", "menuitem");
    logoutButton.textContent = "ログアウト";
    const status = document.createElement("p");
    status.className = "account-menu-status";
    status.setAttribute("role", "alert");
    status.hidden = true;
    menu.append(page, register, theme, logoutButton, status);
    wrapper.append(menu);
    const state = { element, wrapper, menu, page, register, theme, logoutButton, status };
    menus.set(element, state);
    element.addEventListener("click", (event) => {
      event.preventDefault();
      if (menu.hidden) openAccountMenu(state);
      else closeAccountMenu(state);
    }, true);
    element.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === " ") {
        event.preventDefault();
        openAccountMenu(state, event.key === "ArrowUp");
      } else if (event.key === "Escape") {
        event.preventDefault();
        closeAccountMenu(state, true);
      }
    });
    menu.addEventListener("keydown", (event) => {
      const items = [page, register, theme, logoutButton].filter((item) => !item.hidden);
      const index = items.indexOf(document.activeElement);
      if (event.key === "Escape") { event.preventDefault(); closeAccountMenu(state, true); }
      else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        items[menuIndex(index, event.key, items.length)].focus();
      } else if (event.key === "Home" || event.key === "End") {
        event.preventDefault();
        items[menuIndex(index, event.key, items.length)].focus();
      } else if (event.key === "Tab") setTimeout(() => closeAccountMenu(state), 0);
    });
    page.addEventListener("click", (event) => {
      closeAccountMenu(state);
      if (!state.user && state.options?.onLogin) { event.preventDefault(); state.options.onLogin("login"); }
    });
    register.addEventListener("click", (event) => {
      closeAccountMenu(state);
      if (state.options?.onLogin) { event.preventDefault(); state.options.onLogin("register"); }
    });
    theme.addEventListener("click", () => {
      if (root.ThemeToggle) root.ThemeToggle.toggleTheme();
    });
    logoutButton.addEventListener("click", async () => {
      if (state.options?.beforeLogout && await state.options.beforeLogout() === false) return;
      logoutButton.disabled = true;
      status.hidden = true;
      try { await logout(); }
      catch (error) {
        console.error("ログアウト", error);
        status.textContent = "ログアウトできませんでした。接続状況を確認してください。";
        status.hidden = false;
      } finally { logoutButton.disabled = false; }
    });
    document.addEventListener("click", (event) => { if (!wrapper.contains(event.target)) closeAccountMenu(state); });
    return state;
  }

  async function logout() {
    const configUrl = new URL("../character-manager/firebase-config.js", scriptUrl).href;
    const [configModule, appModule, authModule] = await Promise.all([
      import(configUrl), import("https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js"), import("https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js")
    ]);
    const app = appModule.getApps().length ? appModule.getApp() : appModule.initializeApp(configModule.firebaseConfig);
    const auth = authModule.getAuth(app);
    await authModule.signOut(auth);
    localStorage.removeItem("lastViewedCharacterUrls");
    localStorage.removeItem("visualizer-account-uid");
    sessionStorage.removeItem("visualizer-login-draft");
    location.assign(new URL("../auth.html?auth=login", scriptUrl).href);
  }

  function accountLink(element, user, profile, href, options = {}) {
    if (!element) return;
    const state = typeof document !== "undefined" ? accountMenu(element) : null;
    if (state) {
      state.user = user;
      state.options = options;
      state.page.href = href;
      state.page.textContent = user ? "マイページ" : "ログイン";
      state.register.hidden = Boolean(user);
      state.logoutButton.hidden = !user;
      if (!user) {
        const url = new URL(href, document.baseURI);
        url.searchParams.set("auth", "register");
        state.register.href = url.href;
      }
      state.theme.hidden = !root.ThemeToggle;
      updateThemeItem(state.theme);
    }
    element.replaceChildren();
    element.href = href;
    element.classList.toggle("has-account", Boolean(user));
    if (!user) {
      element.textContent = "ログイン・登録";
      element.removeAttribute("title");
    } else {
      const data = from(user, profile);
      const picture = document.createElement("span");
      picture.className = "account-avatar";
      picture.setAttribute("aria-hidden", "true");
      avatar(picture, data);
      const label = document.createElement("span");
      label.className = "account-name";
      label.textContent = data.accountName;
      element.append(picture, label);
      element.title = data.accountName;
    }
    if (state) {
      const caret = document.createElement("span");
      caret.className = "account-caret";
      caret.setAttribute("aria-hidden", "true");
      element.append(caret);
      element.setAttribute("role", "button");
      element.setAttribute("aria-haspopup", "menu");
      element.setAttribute("aria-expanded", String(!state.menu.hidden));
      element.setAttribute("aria-controls", state.menu.id);
    }
  }

  const api = { icons, colors, icon, color, name, fallbackName, from, variant, iconUrl, avatar, accountLink, menuIndex, logout };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ProfileUI = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
