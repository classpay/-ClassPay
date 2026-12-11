/*
 * ClassPay · logo según el tema
 * Modo claro  → public/logo-web.png       (CNJ NEGRO)
 * Modo oscuro → public/logo-web-dark.png  (CNJ BLANCO)
 *
 * Es un script único: va en la RAÍZ del sitio (junto a index.html), sin carpeta.
 * Se carga con <script src="logo-theme.js"></script> al final del <body>.
 * Cambia automáticamente todas las imágenes de logo (también las que la app dibuja después)
 * cada vez que el usuario alterna entre modo claro y oscuro, y elimina cualquier recuadro de fondo del logo.
 */
(function () {
  var script = document.currentScript;
  var base = new URL('.', script && script.src ? script.src : location.href).href; // funciona en GitHub Pages (/-ClassPay/)
  var LIGHT = base + 'public/logo-web.png';
  var DARK = base + 'public/logo-web-dark.png';
  var root = document.documentElement;

  // sin recuadro beige ni relleno detrás del logo
  var st = document.createElement('style');
  st.textContent = 'img[data-logo]{background:none!important;padding:0!important;border-radius:0!important;box-shadow:none!important}';
  document.head.appendChild(st);

  // precarga de ambas versiones: el cambio de tema es instantáneo
  [LIGHT, DARK].forEach(function (u) { new Image().src = u; });

  function isLogo(img) {
    var s = img.getAttribute('src') || '';
    return /(^|\/)public\/logo-web(-dark)?\.png(\?|$)/.test(s) || /\/public\/logo-web(-dark)?\.png(\?|$)/.test(img.src || '');
  }
  function apply() {
    var want = root.classList.contains('dark') ? DARK : LIGHT;
    var imgs = document.getElementsByTagName('img');
    for (var i = 0; i < imgs.length; i++) {
      var img = imgs[i];
      if (!isLogo(img)) continue;
      img.setAttribute('data-logo', '');
      if (img.src !== want) img.src = want;
    }
  }

  var queued = false;
  function schedule() { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; apply(); }); }

  new MutationObserver(apply).observe(root, { attributes: true, attributeFilter: ['class'] });          // cambio de tema
  new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true }); // logos que la app dibuja después
  apply();
})();
