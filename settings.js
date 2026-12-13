(function () {
  'use strict';
  var key = 'lisa-display-settings-v1';
  var defaults = { name: 'Lisa', colour: 'purple', size: 'normal', theme: 'light', ai: true, motion: false, language: 'en' };
  var colours = {
    purple: ['#8565ff', '#6a49d3', '#eeebff'],
    blue: ['#2770c8', '#1559a5', '#e8f2ff'],
    green: ['#19845a', '#116d49', '#e6f6ec']
  };
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch (e) {}
  var state = {
    name: typeof saved.name === 'string' && saved.name.trim() ? saved.name.trim().slice(0, 24) : defaults.name,
    colour: Object.prototype.hasOwnProperty.call(colours, saved.colour) ? saved.colour : defaults.colour,
    size: ['normal', 'large', 'larger'].indexOf(saved.size) >= 0 ? saved.size : defaults.size,
    theme: ['light', 'dark', 'system'].indexOf(saved.theme) >= 0 ? saved.theme : defaults.theme,
    ai: typeof saved.ai === 'boolean' ? saved.ai : defaults.ai,
    motion: typeof saved.motion === 'boolean' ? saved.motion : defaults.motion,
    language: saved.language === 'sw' ? 'sw' : 'en'
  };
  var header = document.querySelector('main header');
  var brand = document.querySelector('.brand');
  if (!header || !brand) return;
  var logo = brand.querySelector('.logo');
  brand.textContent = '';
  if (logo) brand.appendChild(logo);
  var brandName = document.createElement('span');
  brand.appendChild(brandName);
  var panel = document.createElement('details');
  panel.className = 'lisa-settings';
  panel.innerHTML = '<summary>Settings</summary><div class="settings-content">' +
    '<p>Personalise Lisa on this device. These changes do not change the app for anyone else.</p>' +
    '<label>Display name <input id="lisa-setting-name" maxlength="24" autocomplete="off"></label>' +
    '<label>Colour <select id="lisa-setting-colour"><option value="purple">Purple</option><option value="blue">Blue</option><option value="green">Green</option></select></label>' +
    '<label>Text size <select id="lisa-setting-size"><option value="normal">Normal</option><option value="large">Large</option><option value="larger">Larger</option></select></label>' +
    '<label>Language <select id="lisa-setting-language"><option value="en">English</option><option value="sw">Kiswahili</option></select></label>' +
    '<label>Theme <select id="lisa-setting-theme"><option value="light">Light</option><option value="dark">Dark</option><option value="system">Match phone</option></select></label>' +
    '<label class="settings-check"><input type="checkbox" id="lisa-setting-ai"> Show optional AI explanations</label>' +
    '<p>AI is used only if you tap Explain. It sends the result and generic warnings, not the link or domain, to Pollinations AI, which can see your IP address.</p>' +
    '<label class="settings-check"><input type="checkbox" id="lisa-setting-motion"> Reduce motion</label>' +
    '<p>Website changes appear when Lisa reloads. For a new Android app version, check downloads. Updates may require reinstalling the test app.</p>' +
    '<div class="settings-actions"><a class="settings-link" href="https://github.com/jakc118/jakc118.github.io/releases">Check app downloads</a><button id="lisa-setting-reset" type="button">Reset settings</button></div>' +
    '<p>The phone’s app icon cannot be changed here.</p><p id="lisa-settings-status" role="status" aria-live="polite"></p></div>';
  header.insertAdjacentElement('afterend', panel);
  var name = panel.querySelector('#lisa-setting-name');
  var colour = panel.querySelector('#lisa-setting-colour');
  var size = panel.querySelector('#lisa-setting-size');
  var language = panel.querySelector('#lisa-setting-language');
  var status = panel.querySelector('#lisa-settings-status');
  var theme = panel.querySelector('#lisa-setting-theme');
  var ai = panel.querySelector('#lisa-setting-ai');
  var motion = panel.querySelector('#lisa-setting-motion');
  var systemDark = window.matchMedia('(prefers-color-scheme: dark)');
  function render() {
    brandName.textContent = state.name;
    name.value = state.name; colour.value = state.colour; size.value = state.size;
    language.value = state.language;
    theme.value = state.theme; ai.checked = state.ai; motion.checked = state.motion;
    var dark = state.theme === 'dark' || (state.theme === 'system' && systemDark.matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.documentElement.classList.toggle('reduce-motion', state.motion);
    window.lisaSettingsAiEnabled = state.ai;
    document.querySelectorAll('[data-lisa-ai-box]').forEach(function (el) { el.hidden = !state.ai; });
    var palette = colours[state.colour];
    document.documentElement.style.setProperty('--accent', palette[0]);
    var darkText = {purple:'#d2c6ff', blue:'#a6d1ff', green:'#a5e9c8'};
    document.documentElement.style.setProperty('--accent-text', dark ? darkText[state.colour] : palette[1]);
    document.documentElement.style.setProperty('--soft', palette[2]);
    document.body.style.fontSize = ({normal:'16px', large:'18px', larger:'20px'})[state.size];
    if (window.lisaI18n) window.lisaI18n.setLanguage(state.language);
  }
  function persist() {
    try {
      localStorage.setItem(key, JSON.stringify(state));
      if (window.lisaI18n) window.lisaI18n.setText(status, 'Saved on this device.');
      else status.textContent = 'Saved on this device.';
    } catch (e) {
      if (window.lisaI18n) window.lisaI18n.setText(status, 'Could not save settings on this device.');
      else status.textContent = 'Could not save settings on this device.';
    }
  }
  name.addEventListener('input', function () { state.name = name.value.slice(0, 24); brandName.textContent = state.name.trim() || defaults.name; persist(); });
  name.addEventListener('blur', function () { state.name = state.name.trim() || defaults.name; render(); persist(); });
  colour.addEventListener('change', function () { state.colour = colour.value; render(); persist(); });
  size.addEventListener('change', function () { state.size = size.value; render(); persist(); });
  language.addEventListener('change', function () { state.language = language.value === 'sw' ? 'sw' : 'en'; render(); persist(); });
  theme.addEventListener('change', function () { state.theme = theme.value; render(); persist(); });
  ai.addEventListener('change', function () { state.ai = ai.checked; render(); persist(); });
  motion.addEventListener('change', function () { state.motion = motion.checked; render(); persist(); });
  if (systemDark.addEventListener) systemDark.addEventListener('change', function () { if (state.theme === 'system') render(); });
  else if (systemDark.addListener) systemDark.addListener(function () { if (state.theme === 'system') render(); });
  panel.querySelector('#lisa-setting-reset').addEventListener('click', function () { state = Object.assign({}, defaults); render(); persist(); });
  render();
})();
