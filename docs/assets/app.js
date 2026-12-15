(function () {
  'use strict';

  var root = document.documentElement;
  var themeToggle = document.getElementById('theme-toggle');
  var storageKey = 'qlmd-theme';
  var media = window.matchMedia('(prefers-color-scheme: dark)');

  function storedTheme() {
    try {
      var value = localStorage.getItem(storageKey);
      return value === 'light' || value === 'dark' ? value : null;
    } catch (error) {
      return null;
    }
  }

  function effectiveTheme() {
    if (root.dataset.theme === 'light' || root.dataset.theme === 'dark') return root.dataset.theme;
    return media.matches ? 'dark' : 'light';
  }

  function updateThemeButton() {
    if (!themeToggle) return;
    var dark = effectiveTheme() === 'dark';
    var label = dark ? '切换到亮色主题' : '切换到暗色主题';
    themeToggle.setAttribute('aria-label', label);
    themeToggle.setAttribute('title', label);
    themeToggle.setAttribute('aria-pressed', String(dark));
  }

  if (themeToggle) {
    updateThemeButton();
    themeToggle.addEventListener('click', function () {
      var next = effectiveTheme() === 'dark' ? 'light' : 'dark';
      root.dataset.theme = next;
      try { localStorage.setItem(storageKey, next); } catch (error) { /* ignore */ }
      updateThemeButton();
    });
    if (media.addEventListener) media.addEventListener('change', updateThemeButton);
    else if (media.addListener) media.addListener(updateThemeButton);
  }

  // Add a hoverable anchor to section headings for deep links.
  document.querySelectorAll('.content h2[id], .content h3[id]').forEach(function (heading) {
    var anchor = document.createElement('a');
    anchor.className = 'heading-anchor';
    anchor.href = '#' + heading.id;
    anchor.setAttribute('aria-label', '链接到本节');
    anchor.textContent = '#';
    heading.appendChild(anchor);
  });

  // Add copy buttons to code blocks.
  document.querySelectorAll('.code-block').forEach(function (block) {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'copy-button';
    button.textContent = '复制';
    button.setAttribute('aria-label', '复制代码');
    button.addEventListener('click', function () {
      var code = block.querySelector('code');
      if (!code) return;
      var text = code.innerText;
      var done = function (message) {
        button.textContent = message;
        window.setTimeout(function () { button.textContent = '复制'; }, 1500);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { done('已复制'); }, function () { done('复制失败'); });
      } else {
        done('复制失败');
      }
    });
    block.appendChild(button);
  });

  // Scroll spy for the sidebar and mobile table of contents.
  var tocLinks = Array.prototype.slice.call(document.querySelectorAll('.toc a[href^="#"], .mobile-toc a[href^="#"]'));
  var seen = Object.create(null);
  var targets = [];
  tocLinks.forEach(function (link) {
    var id = link.getAttribute('href').slice(1);
    if (seen[id]) return;
    var section = document.getElementById(id);
    if (!section) return;
    seen[id] = true;
    targets.push({ id: id, section: section });
  });

  function updateCurrentSection() {
    if (!targets.length) return;
    var offset = (document.querySelector('.site-header')?.offsetHeight || 64) + 96;
    var current = targets[0].id;
    for (var i = 0; i < targets.length; i++) {
      if (targets[i].section.getBoundingClientRect().top <= offset) current = targets[i].id;
      else break;
    }
    if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
      current = targets[targets.length - 1].id;
    }
    tocLinks.forEach(function (link) {
      if (link.getAttribute('href') === '#' + current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () {
      ticking = false;
      updateCurrentSection();
      var backToTop = document.querySelector('.back-to-top');
      if (backToTop) backToTop.classList.toggle('visible', window.scrollY > 640);
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  updateCurrentSection();

  // Close the mobile TOC after choosing a section.
  var mobileToc = document.querySelector('.mobile-toc');
  if (mobileToc) {
    mobileToc.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () { mobileToc.open = false; });
    });
  }

  // Keep theme preference in sync if the user switches system theme while on auto.
  if (!storedTheme()) {
    root.removeAttribute('data-theme');
    updateThemeButton();
  }
})();
