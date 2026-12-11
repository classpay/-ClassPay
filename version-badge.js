// Muestra la versión abajo a la derecha en todas las páginas. Script independiente: va en la raíz, junto a index.html.
(function () {
  if (document.getElementById('cp-version')) return;
  var el = document.createElement('div');
  el.id = 'cp-version';
  el.textContent = 'v.1.2 - Matteo Graziani (2ºESO A)';
  el.style.cssText = 'position:fixed;right:max(12px,env(safe-area-inset-right));bottom:max(10px,env(safe-area-inset-bottom));z-index:10;' +
    'font:500 11px/1 Inter,-apple-system,system-ui,sans-serif;color:rgb(var(--muted,110 110 115) / .85);pointer-events:none;user-select:none;-webkit-user-select:none';
  document.body.appendChild(el);
})();
