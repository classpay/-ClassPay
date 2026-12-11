/*
 * ClassPay · logo según el tema  (script único: va en la RAÍZ del sitio, junto a index.html, sin carpeta)
 * Modo claro  → logo NEGRO   (public/logo-web.png  /  public/logo-web-sm.png  en la cabecera)
 * Modo oscuro → logo BLANCO  (public/logo-web-dark.png  /  public/logo-web-sm-dark.png)
 * Se carga con <script src="logo-theme.js"></script> al final del <body>.
 * Cambia todas las imágenes de logo (también las que la app dibuja después) al alternar el tema
 * y elimina cualquier recuadro/fondo detrás del logo.
 */
(function () {
  var script = document.currentScript;
  var base = new URL('.', script && script.src ? script.src : location.href).href; // válido en GitHub Pages (/-ClassPay/)
  var root = document.documentElement;
  var RE = /\/public\/logo-web(-sm)?(-dark)?\.png(\?|$)/;

  function file(sm, dark) { return base + 'public/logo-web' + (sm ? '-sm' : '') + (dark ? '-dark' : '') + '.png'; }

  // sin recuadro crema ni relleno detrás del logo
  var st = document.createElement('style');
  st.textContent = '.logo-chip,img[data-logo]{background:none!important;padding:0!important;border-radius:0!important;box-shadow:none!important}';
  document.head.appendChild(st);

  [[0, 0], [0, 1], [1, 0], [1, 1]].forEach(function (v) { new Image().src = file(v[0], v[1]); }); // precarga

  function apply() {
    var dark = root.classList.contains('dark');
    var imgs = document.getElementsByTagName('img');
    for (var i = 0; i < imgs.length; i++) {
      var img = imgs[i], m = RE.exec(img.src || '');
      if (!m) continue;
      img.setAttribute('data-logo', '');
      img.classList.remove('logo-chip');
      var want = file(!!m[1], dark);
      if (img.src !== want) img.src = want;
    }
  }
  var queued = false;
  function schedule() { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; apply(); }); }

  new MutationObserver(apply).observe(root, { attributes: true, attributeFilter: ['class'] });   // al cambiar de tema
  new MutationObserver(schedule).observe(root, { childList: true, subtree: true });              // logos dibujados después
  apply();
})();
