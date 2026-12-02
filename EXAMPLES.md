# BareScript Examples

## Library: DOM Utilities

Create a reusable library with common DOM helpers.

```javascript
// ==BareScript==
// @name        bs
// @type        library
// ==/BareScript==

const toCssProperty = (property) => {
  if (property.startsWith('--') || property.includes('-')) return property;
  return property.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
};

const each = (selector, callback, root = document) => {
  root.querySelectorAll(selector).forEach(callback);
};

const parent = (level, callback) => {
  return (element) => {
    let current = element;
    let remaining = Math.max(0, level | 0);

    while (remaining-- > 0 && current) current = current.parentElement;
    if (current) return callback(current);
  };
};

const style = (values) => {
  return (element) => {
    if (!element) return;

    Object.entries(values).forEach(([property, value]) => {
      const cssProperty = toCssProperty(property);

      if (value === null || value === undefined) {
        if (element.style.getPropertyValue(cssProperty)) {
          element.style.removeProperty(cssProperty);
        }
        return;
      }

      const nextValue = String(value);
      if (element.style.getPropertyValue(cssProperty) !== nextValue) {
        element.style.setProperty(cssProperty, nextValue);
      }
    });
  };
};

const hide = (element) => {
  if (!element) return;

  const display = element.style.getPropertyValue('display');
  const priority = element.style.getPropertyPriority('display');
  if (display === 'none' && priority === 'important') return;

  element.style.setProperty('display', 'none', 'important');
};

const blur = style({ filter: 'blur(5px)', pointerEvents: 'none' });
const unblur = style({ filter: 'none', pointerEvents: null });

// Run once, then batch added-node mutations into one animation frame.
const run = (callback, { root = document.documentElement, timeout = 0 } = {}) => {
  let frame = null;
  let deadline = null;
  let stopped = false;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    observer.disconnect();

    if (frame !== null) cancelAnimationFrame(frame);
    if (deadline !== null) clearTimeout(deadline);
  };

  const execute = () => {
    frame = null;
    if (!stopped && callback() === true) stop();
  };

  const schedule = () => {
    if (!stopped && frame === null) frame = requestAnimationFrame(execute);
  };

  const observer = new MutationObserver(schedule);
  observer.observe(root, { childList: true, subtree: true });
  schedule();

  if (timeout > 0) deadline = setTimeout(stop, timeout);
  return stop;
};

const waitIdle = ({ quietMs = 300, timeout = 10000, root = document.documentElement } = {}) => {
  return new Promise((resolve, reject) => {
    let quietTimer = null;
    let deadline = null;
    let settled = false;

    const cleanup = () => {
      observer.disconnect();
      clearTimeout(quietTimer);
      if (deadline !== null) clearTimeout(deadline);
    };

    const finish = (callback, value) => {
      if (settled) return;
      settled = true;
      cleanup();
      callback(value);
    };

    const scheduleIdle = () => {
      clearTimeout(quietTimer);
      quietTimer = setTimeout(() => finish(resolve), quietMs);
    };

    const observer = new MutationObserver(scheduleIdle);
    observer.observe(root, { childList: true, subtree: true });
    scheduleIdle();

    if (timeout > 0) {
      deadline = setTimeout(
        () => finish(reject, new Error('Timeout waiting for DOM idle')),
        timeout,
      );
    }
  });
};

export default { each, parent, style, hide, run, waitIdle, blur, unblur };
```

## Habr - Clean Reader Mode

Removes sidebar, banners, and expands content to full width. Uses the `bs` library.

```javascript
// ==BareScript==
// @name        Habr
// @type        script
// @match       https://habr.com/*
// @run-at      document-start
// ==/BareScript==

import { each, parent, style, hide, run, waitIdle, blur, unblur } from 'bs';

// Prevent the original layout from flashing during initial cleanup.
blur(document.body);
waitIdle().then(
  () => unblur(document.body),
  () => unblur(document.body),
);

const hiddenSelectors = [
  // Global advertising.
  '.header-banner-wrapper',
  '.banner-slider',

  // Sidebar and feed advertising.
  '.tm-page__sidebar',
  '.tm-article-feed-blocks',
  '.lead > .cover',

  // Article-page clutter.
  '.tm-page__header',
  '.tm-header__feature',
  '.digest-subscription',
  '.sponsor-block',
  '.tm-project-block--vacancies',
  '.tm-project-block--courses',

  // Daily Habr and interstitial feed blocks.
  '.tm-pack-preview',
  '.tm-pack-preview-card',
  '.tm-articles-list__after-article',

  // Footer and bottom advertising carousel.
  '.tm-footer-menu',
  '.tm-footer',
  '.tm-layout__wrapper > .container-wrapper',
].join(',');

run(() => {
  each(hiddenSelectors, hide);

  // Use the width freed by the removed sidebar.
  each('.tm-page__main', style({ maxWidth: 'none' }));
  each('.tm-article-presenter', style({ maxWidth: 'none' }));

  // Remove composite blocks through their stable inner selectors.
  each('.tm-stories', parent(3, hide));
  each('.tm-promo-block__content-wrapper', parent(3, hide));

  // Remove recommendations while preserving the author and comments.
  each('.similar-and-daily__tab-view', parent(2, hide));

  // Intentionally preserved:
  // - .tm-header: navigation
  // - .tm-article-blocks__comments: comments
  // - .article-author: author information
  // - .article-sticky-panel: rating, bookmarks, and sharing
  // - .tm-article-presenter__meta: tags and hubs
});
```
