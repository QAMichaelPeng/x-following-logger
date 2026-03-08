// ==UserScript==
// @name         X Following Logger
// @namespace    https://github.com/QAMichaelPeng
// @version      1.1.0
// @description  Collect and export followed accounts from X.com following pages
// @author       x-following-logger
// @match        https://x.com/*/following
// @match        https://twitter.com/*/following
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  const collected = new Map(); // handle -> user object

  // --- DOM Parsing ---

  function parseUserCell(cell) {
    try {
      // --- Handle: extract from profile link href (most reliable) ---
      // Profile links are like /username (single path segment, no query, no subpath)
      let handle = null;
      let profileHref = null;
      const links = cell.querySelectorAll('a[href]');
      for (const a of links) {
        const href = a.getAttribute('href');
        if (href && /^\/[A-Za-z0-9_]{1,50}$/.test(href)) {
          profileHref = href;
          handle = '@' + href.slice(1);
          break;
        }
      }
      if (!handle) return null;

      // --- Display name: text content of the profile link, excluding @ spans ---
      let name = null;
      for (const a of links) {
        const href = a.getAttribute('href');
        if (href !== profileHref) continue;
        // Walk leaf spans — take the first non-empty, non-handle text
        const leafSpans = a.querySelectorAll('span');
        for (const sp of leafSpans) {
          if (sp.children.length > 0) continue; // skip non-leaf
          const t = sp.textContent.trim();
          if (t && !t.startsWith('@')) {
            name = t;
            break;
          }
        }
        if (name) break;
        // Fallback: innerText of the anchor minus the handle
        const raw = (a.innerText || '').trim();
        if (raw) {
          name = raw.replace(handle, '').trim() || raw;
          break;
        }
      }
      if (!name) name = handle.slice(1); // last resort

      // --- Verified badge ---
      const verified =
        !!cell.querySelector('[data-testid*="icon-verified"]') ||
        !!cell.querySelector('[data-testid="UserVerifiedBadge"]') ||
        !!cell.querySelector('svg[aria-label*="erified"]');

      // --- Avatar ---
      const avatarImg = cell.querySelector('img[src*="profile_images"]');
      const icon = avatarImg ? avatarImg.src : `https://x.com${profileHref}/photo`;

      // --- Description / bio ---
      // The UserCell itself is a <button>; the Follow/Unfollow pill is a nested <button>.
      // Bio lives inside the outer UserCell button but NOT inside any nested button.
      const FOLLOW_LABELS = new Set(['Follow', 'Following', 'Follows you', 'Unfollow', 'Pending']);
      let description = '';
      const nameBlock = cell.querySelector('[data-testid="User-Name"]');
      const dirDivs = cell.querySelectorAll('div[dir="auto"]');
      for (const el of dirDivs) {
        if (nameBlock && nameBlock.contains(el)) continue;
        // Skip if inside a nested button (not the UserCell button itself)
        const closestBtn = el.closest('button, [role="button"]');
        if (closestBtn && closestBtn !== cell) continue;
        if (getComputedStyle(el).display === 'none') continue;
        const t = (el.innerText || '').trim();
        if (t && t !== handle && t !== name && !FOLLOW_LABELS.has(t)) {
          description = t;
          break;
        }
      }

      return { name, handle, verified, description, icon };
    } catch (e) {
      console.warn('[XFL] parse error:', e);
      return null;
    }
  }

  function scanPage() {
    const cells = document.querySelectorAll('[data-testid="UserCell"]');
    let added = 0;
    for (const cell of cells) {
      const user = parseUserCell(cell);
      if (user && !collected.has(user.handle)) {
        collected.set(user.handle, user);
        added++;
      }
    }
    if (added > 0) {
      console.log(`[XFL] +${added} users, total: ${collected.size}`);
      updateButtonLabel();
    }
    return cells.length;
  }

  // --- Floating Button ---

  function createButton() {
    if (document.getElementById('xfl-export-btn')) return;

    const btn = document.createElement('button');
    btn.id = 'xfl-export-btn';
    btn.textContent = 'Output Following Users (0)';
    Object.assign(btn.style, {
      position: 'fixed',
      bottom: '32px',
      right: '32px',
      zIndex: '999999',
      padding: '12px 20px',
      background: '#1d9bf0',
      color: '#fff',
      border: 'none',
      borderRadius: '9999px',
      fontSize: '14px',
      fontWeight: '700',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      cursor: 'pointer',
      boxShadow: '0 4px 16px rgba(0,0,0,0.3)',
      transition: 'background 0.2s, transform 0.1s',
    });

    btn.addEventListener('mouseenter', () => { btn.style.background = '#1a8cd8'; });
    btn.addEventListener('mouseleave', () => { btn.style.background = '#1d9bf0'; });
    btn.addEventListener('mousedown', () => { btn.style.transform = 'scale(0.96)'; });
    btn.addEventListener('mouseup', () => { btn.style.transform = 'scale(1)'; });
    btn.addEventListener('click', exportJSON);

    document.body.appendChild(btn);
  }

  function updateButtonLabel() {
    const btn = document.getElementById('xfl-export-btn');
    if (btn) btn.textContent = `Output Following Users (${collected.size})`;
  }

  // --- Export ---

  function exportJSON() {
    if (collected.size === 0) {
      alert('[X Following Logger] No users collected yet.\n\nScroll through the following list so the accounts load, then click again.');
      return;
    }
    const data = Array.from(collected.values());
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const pageUser = location.pathname.split('/')[1] || 'unknown';
    const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const filename = `${pageUser}_following_${ts}.json`;
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    console.log(`[XFL] Exported ${data.length} users → ${filename}`);
  }

  // --- Observer + scroll listener ---

  function startObserver() {
    let debounce = null;
    const trigger = () => {
      clearTimeout(debounce);
      debounce = setTimeout(scanPage, 200);
    };

    new MutationObserver(trigger).observe(document.body, {
      childList: true,
      subtree: true,
    });

    // Also catch scroll-driven lazy loads
    window.addEventListener('scroll', trigger, { passive: true });
  }

  // --- Init (wait for body + React hydration) ---

  function waitForContent(retries = 30) {
    const cells = document.querySelectorAll('[data-testid="UserCell"]');
    if (cells.length > 0 || retries <= 0) {
      createButton();
      scanPage();
      startObserver();
      console.log('[XFL] Ready. Cells found on init:', cells.length);
    } else {
      setTimeout(() => waitForContent(retries - 1), 500);
    }
  }

  // X is an SPA — ensure we init after navigation settles
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => waitForContent());
  } else {
    waitForContent();
  }
})();
