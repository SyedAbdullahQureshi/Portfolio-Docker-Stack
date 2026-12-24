/* ===========================================================================
   CAMPUS CONNECT - Shared frontend utilities
   API client, CSRF, auth guard, app shell, toasts, helpers.
   =========================================================================== */
(function () {
  'use strict';

  // ---------- CSRF (double-submit cookie) ----------
  function getCookie(name) {
    const match = document.cookie.match(new RegExp('(^|;\\s*)' + name + '=([^;]*)'));
    return match ? decodeURIComponent(match[2]) : null;
  }
  function getCsrfToken() { return getCookie('csrf_token'); }

  // ---------- API client ----------
  async function api(path, options = {}) {
    const opts = { method: options.method || 'GET', credentials: 'include', headers: {} };
    if (options.body instanceof FormData) {
      opts.body = options.body; // let the browser set the multipart boundary
    } else if (options.body !== undefined) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(options.body);
    }
    if (opts.method !== 'GET' && opts.method !== 'HEAD') {
      const token = getCsrfToken();
      if (token) opts.headers['X-CSRF-Token'] = token;
    }
    const res = await fetch('/api' + path, opts);
    let data = null;
    const text = await res.text();
    if (text) { try { data = JSON.parse(text); } catch { data = { raw: text }; } }
    if (!res.ok) {
      const msg = (data && (data.error || data.message)) || `Request failed (${res.status})`;
      const err = new Error(msg);
      err.status = res.status;
      err.details = data && data.details;
      throw err;
    }
    return data;
  }

  // ---------- Helpers ----------
  function escapeHtml(str) {
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function formatDate(value) {
    if (!value) return '';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString(undefined, {
      year: 'numeric', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  }
  function formatRelative(value) {
    if (!value) return '';
    const d = new Date(value); const diff = (Date.now() - d.getTime()) / 1000;
    if (diff < 60) return 'just now';
    if (diff < 3600) return Math.floor(diff / 60) + 'm ago';
    if (diff < 86400) return Math.floor(diff / 3600) + 'h ago';
    if (diff < 604800) return Math.floor(diff / 86400) + 'd ago';
    return formatDate(value);
  }
  function initials(name) {
    if (!name) return '?';
    return name.split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase();
  }

  // ---------- Toasts ----------
  function ensureToastContainer() {
    let c = document.querySelector('.toast-container');
    if (!c) { c = document.createElement('div'); c.className = 'toast-container'; document.body.appendChild(c); }
    return c;
  }
  function toast(message, type = 'info', timeout = 3200) {
    const el = document.createElement('div');
    el.className = 'toast ' + type;
    el.textContent = message;
    ensureToastContainer().appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; setTimeout(() => el.remove(), 300); }, timeout);
  }

  // ---------- Auth ----------
  async function fetchMe() {
    try { const data = await api('/auth/me'); return data.user; } catch { return null; }
  }
  async function requireAuth(callback) {
    const user = await fetchMe();
    if (!user) {
      window.location.href = '/login.html?next=' + encodeURIComponent(window.location.pathname);
      return;
    }
    callback(user);
  }
  async function logout() {
    try { await api('/auth/logout', { method: 'POST' }); } catch {}
    window.location.href = '/login.html';
  }

  // ---------- Navigation config ----------
  function navForRole(role) {
    const base = [
      { href: '/dashboard.html', label: 'Dashboard', icon: '🏠' },
      { href: '/announcements.html', label: 'Announcements', icon: '📢' },
      { href: '/community.html', label: 'Community', icon: '💬' },
      { href: '/messages.html', label: 'Messages', icon: '✉️' },
      { href: '/events.html', label: 'Events', icon: '📅' },
      { href: '/resources.html', label: 'Study Materials', icon: '📚' },
      { href: '/notifications.html', label: 'Notifications', icon: '🔔' },
      { href: '/profile.html', label: 'Profile', icon: '👤' },
      { href: '/settings.html', label: 'Settings', icon: '⚙️' },
    ];
    if (role === 'admin') {
      return [
        { href: '/admin.html', label: 'Admin Panel', icon: '🛡️' },
        ...base.filter((n) => n.href !== '/dashboard.html'),
      ];
    }
    return base;
  }

  // ---------- App shell ----------
  function initShell(opts) {
    const { title, active, user } = opts;
    const nav = navForRole(user.role);
    const links = nav.map((n) =>
      `<a href="${n.href}" class="${n.href === active ? 'active' : ''}"><span class="icon">${n.icon}</span><span>${n.label}</span></a>`
    ).join('');

    const shell = document.getElementById('shell');
    shell.className = 'app';
    shell.innerHTML = `
      <aside class="sidebar" id="sidebar">
        <div class="brand"><span class="logo">CC</span> Campus Connect</div>
        <nav>${links}</nav>
        <div class="sidebar-footer">Campus Connect v1.0</div>
      </aside>
      <div class="main">
        <header class="topbar">
          <button class="menu-toggle" id="menuToggle" aria-label="Toggle menu">☰</button>
          <div class="page-title">${escapeHtml(title)}</div>
          <div class="topbar-actions">
            <div class="notif-wrap">
              <button class="notif-btn" id="notifBtn" aria-label="Notifications">🔔<span class="notif-badge hidden" id="notifBadge">0</span></button>
              <div class="notif-dropdown" id="notifDropdown"></div>
            </div>
            <button class="user-chip" id="userChip">
              <span class="avatar">${escapeHtml(initials(user.full_name))}</span>
              <span class="muted" style="font-size:13px">${escapeHtml(user.full_name.split(' ')[0])}</span>
            </button>
            <button class="btn btn-ghost btn-sm" id="logoutBtn">Logout</button>
          </div>
        </header>
        <main class="content" id="pageContent"></main>
      </div>
      <div class="backdrop" id="backdrop"></div>`;

    // Sidebar toggle (mobile).
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('backdrop');
    document.getElementById('menuToggle').addEventListener('click', () => {
      sidebar.classList.toggle('open'); backdrop.classList.toggle('show');
    });
    backdrop.addEventListener('click', () => { sidebar.classList.remove('open'); backdrop.classList.remove('show'); });

    // Logout.
    document.getElementById('logoutBtn').addEventListener('click', logout);
    document.getElementById('userChip').addEventListener('click', () => { window.location.href = '/profile.html'; });

    // Notification dropdown.
    const btn = document.getElementById('notifBtn');
    const dropdown = document.getElementById('notifDropdown');
    btn.addEventListener('click', (e) => { e.stopPropagation(); dropdown.classList.toggle('open'); });
    document.addEventListener('click', (e) => {
      if (!dropdown.contains(e.target) && e.target !== btn) dropdown.classList.remove('open');
    });
    refreshNotifications();
    setInterval(refreshNotifications, 30000);

    return document.getElementById('pageContent');
  }

  async function refreshNotifications() {
    const badge = document.getElementById('notifBadge');
    const dropdown = document.getElementById('notifDropdown');
    if (!badge || !dropdown) return;
    try {
      const data = await api('/notifications?unread=true');
      const count = data.unreadCount || 0;
      badge.textContent = count;
      badge.classList.toggle('hidden', count === 0);
      const items = (data.notifications || []);
      dropdown.innerHTML = items.length
        ? items.map((n) => `
            <a class="notif-item unread" href="${escapeHtml(n.link || '/notifications.html')}">
              <div>${escapeHtml(n.message)}</div>
              <div class="meta">${escapeHtml(formatRelative(n.created_at))}</div>
            </a>`).join('')
        : '<div class="empty">No new notifications</div>';
    } catch { /* ignore polling errors */ }
  }

  // ---------- Modal ----------
  function showModal(title, bodyHtml) {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.5);z-index:80;display:flex;align-items:center;justify-content:center;padding:20px';
    wrap.innerHTML = `
      <div style="background:#fff;border-radius:12px;max-width:480px;width:100%;box-shadow:var(--shadow-lg);overflow:hidden">
        <div style="padding:16px 20px;border-bottom:1px solid var(--gray-200);display:flex;justify-content:space-between;align-items:center">
          <h3 style="margin:0;font-size:17px">${escapeHtml(title)}</h3>
          <button data-close style="background:none;border:none;font-size:20px;cursor:pointer;color:var(--gray-500)">×</button>
        </div>
        <div style="padding:20px" id="modalBody">${bodyHtml}</div>
      </div>`;
    document.body.appendChild(wrap);
    const close = () => wrap.remove();
    wrap.querySelector('[data-close]').addEventListener('click', close);
    wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
    return { el: wrap, body: wrap.querySelector('#modalBody'), close };
  }

  window.CC = {
    api, getCsrfToken, escapeHtml, formatDate, formatRelative, initials,
    toast, fetchMe, requireAuth, logout, initShell, showModal, refreshNotifications,
  };
})();
