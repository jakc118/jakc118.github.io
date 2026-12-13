(function () {
  'use strict';
  var translations = window.lisaTranslations || {};
  var preferenceKey = 'lisa-display-settings-v1';
  var textRegistry = new Map();
  var attributeRegistry = new Map();
  var originalText = new WeakMap();
  var originalAttributes = new WeakMap();
  var currentLanguage = 'en';
  var localizableAttributes = ['aria-label', 'placeholder', 'title', 'alt'];

  function getSavedLanguage() {
    try { var saved = JSON.parse(window.localStorage.getItem(preferenceKey) || '{}'); return saved && saved.language === 'sw' ? 'sw' : 'en'; }
    catch (_) { return 'en'; }
  }
  function translateKey(value) {
    if (currentLanguage !== 'sw' || typeof value !== 'string') return value;
    if (Object.prototype.hasOwnProperty.call(translations, value)) return translations[value];
    var destination = value.match(/^Destination hostname: (.+?)(?: · port (\d+))?$/);
    if (destination) {
      var destinationKey = destination[2] ? 'Destination hostname: {host} · port {port}' : 'Destination hostname: {host}';
      return translations[destinationKey].replace('{host}', destination[1]).replace('{port}', destination[2] || '');
    }
    var defaultPort = value.match(/^(\d+) \(protocol default\)$/);
    if (defaultPort) return translations['{port} (protocol default)'].replace('{port}', defaultPort[1]);
    var template = 'Possible {brand} impersonation: this address resembles a brand in Lisa’s small list but is not on its listed domain. It may be legitimate. Verify the official address independently before sharing information.';
    var match = value.match(/^Possible (.+) impersonation: this address resembles a brand in Lisa’s small list but is not on its listed domain\. It may be legitimate\. Verify the official address independently before sharing information\.$/);
    if (match && translations[template]) return translations[template].replace('{brand}', match[1]);
    return value;
  }
  function render(template, values) {
    return translateKey(String(template)).replace(/\{([A-Za-z0-9_]+)\}/g, function (token, key) {
      return values && Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : token;
    });
  }
  function setText(element, template, values) {
    if (!element) return;
    textRegistry.set(element, {template:String(template), values:values || {}});
    var value = render(template, values || {});
    if (element.textContent !== value) element.textContent = value;
  }
  function setAttributeText(element, name, template, values) {
    if (!element) return;
    var attrs = attributeRegistry.get(element);
    if (!attrs) { attrs = new Map(); attributeRegistry.set(element, attrs); }
    attrs.set(name, {template:String(template), values:values || {}});
    var value = render(template, values || {});
    if (element.getAttribute(name) !== value) element.setAttribute(name, value);
  }
  function hasRegisteredAncestor(element) {
    for (var node = element; node; node = node.parentElement) if (textRegistry.has(node)) return true;
    return false;
  }
  function translateTextNode(node) {
    if (!node || !node.parentElement || hasRegisteredAncestor(node.parentElement)) return;
    if (!originalText.has(node)) originalText.set(node, node.nodeValue);
    var source = originalText.get(node);
    var leading = (source.match(/^\s*/) || [''])[0];
    var trailing = (source.match(/\s*$/) || [''])[0];
    var content = source.slice(leading.length, source.length - trailing.length);
    var value = leading + translateKey(content) + trailing;
    if (node.nodeValue !== value) node.nodeValue = value;
  }
  function translateAttributes(element) {
    if (!element || element.nodeType !== 1) return;
    var dynamic = attributeRegistry.get(element);
    for (var i = 0; i < localizableAttributes.length; i++) {
      var name = localizableAttributes[i];
      if (dynamic && dynamic.has(name)) {
        var entry = dynamic.get(name), dynamicValue = render(entry.template, entry.values);
        if (element.getAttribute(name) !== dynamicValue) element.setAttribute(name, dynamicValue);
        continue;
      }
      if (!element.hasAttribute(name)) continue;
      var saved = originalAttributes.get(element);
      if (!saved) { saved = {}; originalAttributes.set(element, saved); }
      if (!Object.prototype.hasOwnProperty.call(saved, name)) saved[name] = element.getAttribute(name);
      var value = translateKey(saved[name]);
      if (element.getAttribute(name) !== value) element.setAttribute(name, value);
    }
  }
  function walk(node) {
    if (!node) return;
    if (node.nodeType === 3) { translateTextNode(node); return; }
    if (node.nodeType !== 1 && node.nodeType !== 9 && node.nodeType !== 11) return;
    if (node.nodeType === 1) translateAttributes(node);
    for (var child = node.firstChild; child; child = child.nextSibling) walk(child);
  }
  function repaintRegistered() {
    textRegistry.forEach(function (entry, element) {
      if (!element.isConnected) { textRegistry.delete(element); return; }
      var value = render(entry.template, entry.values);
      if (element.textContent !== value) element.textContent = value;
    });
    attributeRegistry.forEach(function (attrs, element) {
      if (!element.isConnected) { attributeRegistry.delete(element); return; }
      attrs.forEach(function (entry, name) {
        var value = render(entry.template, entry.values);
        if (element.getAttribute(name) !== value) element.setAttribute(name, value);
      });
    });
  }
  function setLanguage(language) {
    currentLanguage = language === 'sw' ? 'sw' : 'en';
    document.documentElement.lang = currentLanguage;
    walk(document.documentElement);
    repaintRegistered();
    document.dispatchEvent(new CustomEvent('lisa:languagechange', {detail:{language:currentLanguage}}));
  }
  function onMutations(records) {
    records.forEach(function (record) {
      if (record.type === 'characterData') translateTextNode(record.target);
      else if (record.type === 'childList') record.addedNodes.forEach(walk);
      else if (record.type === 'attributes') translateAttributes(record.target);
    });
  }
  currentLanguage = getSavedLanguage();
  window.lisaI18n = {
    getLanguage:function () { return currentLanguage; },
    setLanguage:setLanguage,
    setText:setText,
    setAttributeText:setAttributeText,
    releaseText:function (element) { textRegistry.delete(element); },
    translate:translateKey
  };
  document.documentElement.lang = currentLanguage;
  walk(document.documentElement);
  new MutationObserver(onMutations).observe(document.documentElement, {subtree:true, childList:true, characterData:true, attributes:true, attributeFilter:localizableAttributes});
})();
