// Mock-only behaviour: theme switch and the left navigation drawer. Not app code.
(function () {
  var root = document.documentElement;
  var q = new URLSearchParams(location.search);
  var saved = null;
  try { saved = localStorage.getItem('pp-theme'); } catch (e) {}
  root.dataset.theme = q.get('theme') || saved || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
  if (q.get('nav') === 'open') document.body.classList.add('nav-open');

  var btn = document.getElementById('nav-toggle');
  function setNav(open) {
    document.body.classList.toggle('nav-open', open);
    btn.setAttribute('aria-expanded', String(open));
    (open ? document.querySelector('.nav a') : btn).focus();
  }
  btn.addEventListener('click', function () { setNav(!document.body.classList.contains('nav-open')); });
  document.querySelectorAll('[data-nav-close]').forEach(function (el) {
    el.addEventListener('click', function () { setNav(false); });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && document.body.classList.contains('nav-open')) setNav(false);
  });
  document.querySelectorAll('[data-theme-toggle]').forEach(function (el) {
    el.addEventListener('click', function () {
      root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem('pp-theme', root.dataset.theme); } catch (e) {}
    });
  });
})();
