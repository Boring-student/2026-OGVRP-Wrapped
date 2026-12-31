    const sb = window.supabase.createClient(
      'https://pfvacscajzkltpvuhiyg.supabase.co',
      'sb_publishable_bcz9sKLDhnY7ibUMXcxlDA_EbkADbp3'
    );

    sb.auth.onAuthStateChange((event, session) => {
      if (session?.provider_token) {
        const isDiscord = session.user?.identities?.some(
          (i) => i.provider === 'discord' || i.provider === 'custom:discord',
        );
        if (isDiscord) {
          sessionStorage.setItem('discord_provider_token', session.provider_token);
        }
      }
    });

    document.getElementById('login').addEventListener('click', async () => {
      const { error } = await sb.auth.signInWithOAuth({
        provider: 'discord',
        options: {
          redirectTo: window.location.origin + window.location.pathname,
          scopes: 'identify guilds guilds.members.read',
        },
      });
      if (error) console.error('Login error:', error);
    });

    function applyMembershipTheme(tier, isBooster) {
      currentMembership = { tier, isBooster: !!isBooster };
      membershipLoaded = true;
      const circles = document.querySelector('.circles');
      if (circles) {
        let theme = 'none';
        if (tier === 'elite' || tier === 'basic') {
          theme = tier;
        } else if (isBooster) {
          theme = 'booster';
        }
        circles.dataset.tier = theme;
      }
      syncThemeColors();
    }

    function escapeHtml(s) {
      return String(s).replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
      })[c]);
    }

    function safeHexColor(value, fallback = '') {
      return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value.trim())
        ? value.trim()
        : fallback;
    }

    function safeGradient(value) {
      if (typeof value !== 'string') return '';
      const trimmed = value.trim();
      if (!trimmed || trimmed.length > 200) return '';
      if (!/^(linear|radial|conic)-gradient\([0-9a-z\s.,%#()\/+-]+\)$/i.test(trimmed)) return '';
      if (/(?:url|expression|javascript|var|attr)\s*\(/i.test(trimmed)) return '';
      return trimmed;
    }

    function safeAvatarUrl(value) {
      if (typeof value !== 'string' || !value) return '';
      try {
        const url = new URL(value);
        if (url.protocol !== 'https:') return '';
        if (!/(^|\.)discordapp\.(com|net)$/i.test(url.hostname)) return '';
        return url.href;
      } catch {
        return '';
      }
    }

    function roleTextStyle(color, gradient) {
      const safeGrad = safeGradient(gradient);
      if (safeGrad) {
        return `background:${escapeHtml(safeGrad)};-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent;font-weight:600;`;
      }
      const safeColor = safeHexColor(color);
      if (safeColor) {
        return `color:${escapeHtml(safeColor)};font-weight:600;`;
      }
      return 'font-weight:600;';
    }

    function roleDotStyle(color, gradient) {
      const safeGrad = safeGradient(gradient);
      if (safeGrad) return `background:${escapeHtml(safeGrad)};`;
      const safeColor = safeHexColor(color);
      if (safeColor) return `background:${escapeHtml(safeColor)};`;
      return 'background:#888;';
    }

    function roleGlowColor(color) {
      const hex = safeHexColor(color, '#888888');
      const r = parseInt(hex.slice(1, 3), 16);
      const g = parseInt(hex.slice(3, 5), 16);
      const b = parseInt(hex.slice(5, 7), 16);
      return `rgba(${r}, ${g}, ${b}, 0.55)`;
    }

    function renderRoleIndicator(name, color, gradient, icon = '', showDot = true) {
      const dot = showDot
        ? `<span class="role-dot" style="${roleDotStyle(color, gradient)}"></span>`
        : '';
      const text = `<span style="${roleTextStyle(color, gradient)}">${icon}${escapeHtml(name)}</span>`;
      return `<span class="role-indicator" style="--role-glow:${roleGlowColor(color)};">${dot}${text}</span>`;
    }

    function formatRank(rank, total) {
      if (rank == null) return '';
      const rankText = `#${Number(rank).toLocaleString()}`;
      return total != null ? `${rankText} of ${Number(total).toLocaleString()}` : rankText;
    }

    function formatHours(totalSeconds) {
      const total = Math.max(0, Number(totalSeconds) || 0);
      const hours = Math.floor(total / 3600);
      const minutes = Math.floor((total % 3600) / 60);
      if (hours === 0) return `${minutes}m`;
      return `${hours.toLocaleString()}h ${minutes}m`;
    }

    function withRank(mainText, rank, total) {
      const rankText = formatRank(rank, total);
      const rankHtml = rankText ? `<div class="stat-note">${escapeHtml(rankText)}</div>` : '';
      return `<span class="stat-main">${escapeHtml(mainText)}</span>${rankHtml}`;
    }

    function renderProfile(data) {
      const avatarUrl = safeAvatarUrl(data.discord_avatar_url);
      // Name + username come from the RoVer nick: DISPLAY_NAME(USERNAME)
      const username = data.roblox_username || '';
      const displayName = data.roblox_display_name || username;

      if (!avatarUrl && !username && !displayName) return '';

      const showDisplayName = displayName &&
        displayName.toLowerCase() !== username.toLowerCase();

      const avatarHtml = avatarUrl
        ? `<img class="profile-avatar" src="${escapeHtml(avatarUrl)}" alt="Discord profile picture" loading="lazy" referrerpolicy="no-referrer">`
        : '';
      const displayNameHtml = showDisplayName
        ? `<div class="profile-display-name">${escapeHtml(displayName)}</div>`
        : '';
      const usernameHtml = username
        ? `<div class="profile-username">${escapeHtml(username)}</div>`
        : '';

      return `<div class="profile-header">${avatarHtml}<div class="profile-meta">${displayNameHtml}${usernameHtml}</div></div>`;
    }

    const PS_DEPARTMENT_NAMES = {
      SO: "Sheriff's Office",
      SP: 'State Patrol',
      FD: 'Fire Department',
      DOT: 'Department of Transportation',
    };

    function getDepartmentName(name) {
      const code = String(name || '').trim().toUpperCase();
      return PS_DEPARTMENT_NAMES[code] || String(name || '');
    }

    function renderPSBreakdown(ps) {
      const departments = Array.isArray(ps.departments) ? ps.departments : [];
      if (!departments.length) return '';

      const items = departments.map((dept) => `
        <li>
          <span class="ps-dept-name">${escapeHtml(getDepartmentName(dept.name))}</span>
          <span class="ps-dept-value">${escapeHtml(formatHours(dept.hours))} · ${Number(dept.shifts || 0).toLocaleString()} shifts</span>
        </li>`).join('');

      return `<div class="ps-breakdown">
        <div class="ps-breakdown-title">PS hours by department</div>
        <ul class="ps-breakdown-list">${items}</ul>
      </div>`;
    }

    function renderStats(data) {
      const rows = [];

      // Messages (with chat count rank)
      const msgCount = data.stats?.message_count ?? null;
      const msgHtml = msgCount === null
        ? 'n/a'
        : withRank(Number(msgCount).toLocaleString(), data.message_rank, data.message_rank_total);
      rows.push(`<div class="stat-row"><span class="stat-label">messages in #general</span><span class="stat-value">${msgHtml}</span></div>`);

      // PS hours + total PS shifts (only when the user has PS stats)
      if (data.ps_hours) {
        const ps = data.ps_hours;
        let psHtml = 'n/a';
        let psStacked = false;
        if (Number(ps.hours) <= 0) {
          psStacked = true;
          psHtml = `<span class="stat-note">Either you're no longer in the Public Service department or you haven't clocked in for a shift in 2026.</span>`;
        } else {
          psHtml = withRank(formatHours(ps.hours), ps.rank, ps.rank_total);
        }

        rows.push(`<div class="stat-row stat-row-ps${psStacked ? ' stat-row-stacked' : ''}"><span class="stat-label">PS hours</span><span class="stat-value">${psHtml}</span></div>`);

        const totalShifts = Number(ps.total_shifts || 0);
        rows.push(`<div class="stat-row stat-row-shifts"><span class="stat-label">total PS shifts</span><span class="stat-value"><span class="stat-main">${escapeHtml(totalShifts.toLocaleString())}</span></span></div>`);
      }

      // Joined Server
      const joined = data.joined_at ? new Date(data.joined_at).toLocaleDateString() : 'unknown';
      rows.push(`<div class="stat-row"><span class="stat-label">joined the server</span><span class="stat-value">${escapeHtml(joined)}</span></div>`);

      // Booster (only if true)
      if (data.is_booster) {
        const boosterName = data.booster_name || 'Nitro Booster';
        const boosterHtml = renderRoleIndicator(boosterName, data.booster_color || '#FF73FA', data.booster_gradient, '⚡ ', false);
        const since = data.boosting_since
          ? `<span class="small-text booster-since">(since ${new Date(data.boosting_since).toLocaleDateString()})</span>`
          : '';
        rows.push(`<div class="stat-row stat-row-wide stat-row-booster"><span class="stat-label">booster</span><span class="stat-value">${boosterHtml}${since}</span></div>`);
      }

      // Membership (only shown when the user has one, centered full-width at the bottom)
      if (data.tier && data.tier !== 'none' && data.role_name) {
        const membershipHtml = renderRoleIndicator(
          data.role_name,
          data.role_color,
          data.role_gradient,
          '',
          false,
        );
        rows.push(`<div class="stat-row stat-row-wide stat-row-membership"><span class="stat-label">membership</span><span class="stat-value">${membershipHtml}</span></div>`);
      }

      const breakdown = data.ps_hours ? renderPSBreakdown(data.ps_hours) : '';
      return rows.join('') + breakdown;
    }

    // CSS test branch: bypass sign-in with mock user stats for each membership
    const PREVIEW_BASE = {
      stats: { message_count: 12450 },
      message_rank: 17,
      message_rank_total: 7778,
      joined_at: '2024-06-15T00:00:00Z',
      roblox_display_name: 'Da Xrk',
      roblox_username: 'da_xrk',
      discord_avatar_url: 'https://cdn.discordapp.com/embed/avatars/0.png',
      ps_hours: {
        username: 'da_xrk',
        matched_by: 'username',
        hours: 1484460,
        actual_hours: '412:21:00',
        rank: 8,
        rank_total: 377,
        total_shifts: 371,
        departments: [
          { name: 'SO', hours: 751380, shifts: 186 },
          { name: 'DOT', hours: 56760, shifts: 17 },
          { name: 'SP', hours: 385500, shifts: 96 },
          { name: 'FD', hours: 290820, shifts: 72 },
        ],
      },
    };

    const PREVIEW_MEMBERSHIPS = {
      elite: {
        tier: 'elite',
        role_name: 'Elite',
        role_color: '#7329E3',
        role_gradient: 'linear-gradient(60deg, #7329E3, #9B6FDE)',
        is_booster: false,
      },
      basic: {
        tier: 'basic',
        role_name: 'Basic',
        role_color: '#737477',
        role_gradient: 'linear-gradient(60deg, #737477, #AFAEAF)',
        is_booster: false,
      },
      booster: {
        tier: 'none',
        role_name: null,
        role_color: null,
        role_gradient: null,
        is_booster: true,
        booster_name: 'Nitro Booster',
        booster_color: '#B950FF',
        booster_gradient: 'linear-gradient(60deg, #B950FF, #EF7EFF)',
        boosting_since: '2025-03-10T00:00:00Z',
      },
      none: {
        tier: 'none',
        role_name: null,
        role_color: null,
        role_gradient: null,
        is_booster: false,
      },
    };

    function startPreview(key) {
      const membership = PREVIEW_MEMBERSHIPS[key];
      if (!membership) return;

      const data = { ...PREVIEW_BASE, ...membership };
      currentStatsData = data;
      document.getElementById('login').hidden = true;
      document.getElementById('preview-exit').hidden = false;
      document.getElementById('share-widget').hidden = false;
      document.getElementById('share-status').textContent = '';
      document.body.classList.add('has-stats');
      document.querySelectorAll('.preview-btn').forEach((btn) => {
        btn.setAttribute('aria-pressed', String(btn.dataset.preview === key));
      });

      applyMembershipTheme(data.tier, data.is_booster);
      document.getElementById('stats').innerHTML = `<div class="card-grain" aria-hidden="true"></div>${renderProfile(data)}${renderStats(data)}`;
    }

    function exitPreview() {
      currentStatsData = null;
      document.getElementById('stats').textContent = '';
      document.getElementById('login').hidden = false;
      document.getElementById('preview-exit').hidden = true;
      document.getElementById('share-widget').hidden = true;
      document.getElementById('share-status').textContent = '';
      document.body.classList.remove('has-stats');
      document.querySelectorAll('.preview-btn').forEach((btn) => {
        btn.removeAttribute('aria-pressed');
      });
      currentMembership = { tier: 'none', isBooster: false };
      membershipLoaded = false;
      const circles = document.querySelector('.circles');
      if (circles) circles.dataset.tier = 'none';
      syncThemeColors();
    }

    document.querySelectorAll('.preview-btn').forEach((btn) => {
      btn.addEventListener('click', () => startPreview(btn.dataset.preview));
    });
    document.getElementById('preview-exit').addEventListener('click', exitPreview);

    // ─── Settings: UI color + background animation ───────────────────
    const SETTINGS_KEY = 'ogvrp-wrapped-settings';
    const DEFAULT_SETTINGS = { accent: '#fe4934', surface: 'white', background: 'on', autoAccent: true };
    const MEMBERSHIP_ACCENTS = {
      elite: '#7329E3',
      basic: '#737477',
      booster: '#B950FF',
      none: '#fe4934',
    };
    let currentStatsData = null;
    let currentMembership = { tier: 'none', isBooster: false };
    let membershipLoaded = false;

    function readSettings() {
      try {
        const raw = localStorage.getItem(SETTINGS_KEY);
        if (!raw) return { ...DEFAULT_SETTINGS, resolvedAccent: null };
        const parsed = JSON.parse(raw);
        const validHex = (value) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
        return {
          accent: validHex(parsed.accent) ? parsed.accent : DEFAULT_SETTINGS.accent,
          surface: parsed.surface === 'black' ? 'black' : 'white',
          background: parsed.background === 'off' ? 'off' : 'on',
          autoAccent: parsed.autoAccent !== false,
          resolvedAccent: validHex(parsed.resolvedAccent) ? parsed.resolvedAccent : null,
        };
      } catch {
        return { ...DEFAULT_SETTINGS, resolvedAccent: null };
      }
    }

    function saveSettings(settings) {
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
      } catch { /* ignore */ }
    }

    function rgbToHsl(hex) {
      const r = parseInt(hex.slice(1, 3), 16) / 255;
      const g = parseInt(hex.slice(3, 5), 16) / 255;
      const b = parseInt(hex.slice(5, 7), 16) / 255;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const d = max - min;
      const l = (max + min) / 2;
      let h = 0;
      let s = 0;
      if (d) {
        s = d / (1 - Math.abs(2 * l - 1));
        if (max === r) h = ((g - b) / d) % 6;
        else if (max === g) h = (b - r) / d + 2;
        else h = (r - g) / d + 4;
        h = (h * 60 + 360) % 360;
      }
      return { h, s, l };
    }

    function getActiveAccent(settings = userSettings, membership = currentMembership) {
      if (settings.autoAccent) {
        if (membershipLoaded) {
          if (membership.tier === 'elite') return MEMBERSHIP_ACCENTS.elite;
          if (membership.tier === 'basic') return MEMBERSHIP_ACCENTS.basic;
          if (membership.isBooster) return MEMBERSHIP_ACCENTS.booster;
          return MEMBERSHIP_ACCENTS.none;
        }
        if (typeof settings.resolvedAccent === 'string' &&
          /^#[0-9a-f]{6}$/i.test(settings.resolvedAccent)) {
          return settings.resolvedAccent;
        }
        return MEMBERSHIP_ACCENTS.none;
      }
      return settings.accent || MEMBERSHIP_ACCENTS.none;
    }

    function getActiveSurface(settings = userSettings) {
      return settings.surface === 'black' ? 'black' : 'white';
    }

    function getLogoFilter(accent) {
      const base = rgbToHsl('#f94a36');
      const target = rgbToHsl(accent);
      const hue = ((target.h - base.h) % 360 + 360) % 360;
      const saturate = target.s < 0.05
        ? 0
        : Math.min(3, base.s > 0 ? target.s / base.s : 1);
      const sat = saturate.toFixed(3);
      return {
        hue: `${hue}deg`,
        saturate: sat,
        hueDeg: hue,
        saturateValue: saturate,
        filter: `hue-rotate(${hue}deg) saturate(${sat})`,
      };
    }

    function syncThemeColors() {
      const accent = getActiveAccent();
      const surface = getActiveSurface();
      const logo = getLogoFilter(accent);
      document.documentElement.style.setProperty('--gv-red', accent);
      document.documentElement.style.setProperty('--logo-hue', logo.hue);
      document.documentElement.style.setProperty('--logo-saturate', logo.saturate);
      document.documentElement.dataset.surface = surface;

      if (userSettings.resolvedAccent !== accent) {
        userSettings.resolvedAccent = accent;
        saveSettings(userSettings);
      }

      const circles = document.querySelector('.circles');
      if (circles) {
        circles.classList.toggle('circles-off', userSettings.background === 'off');
        const r = parseInt(accent.slice(1, 3), 16);
        const g = parseInt(accent.slice(3, 5), 16);
        const b = parseInt(accent.slice(5, 7), 16);
        const light = [
          Math.round(r + (255 - r) * 0.3),
          Math.round(g + (255 - g) * 0.3),
          Math.round(b + (255 - b) * 0.3),
        ];
        circles.style.setProperty('--glow-rgb-1', `${r}, ${g}, ${b}`);
        circles.style.setProperty('--glow-rgb-2', light.join(', '));
        circles.style.setProperty('--glow-rgb-3', `${r}, ${g}, ${b}`);
      }

      const accentInput = document.getElementById('settings-accent');
      if (accentInput) accentInput.value = accent;
      const membershipSwatch = document.getElementById('settings-color-membership');
      if (membershipSwatch) {
        membershipSwatch.setAttribute('aria-pressed', String(userSettings.autoAccent));
      }
      document.querySelectorAll('.surface-btn[data-surface]').forEach((btn) => {
        btn.setAttribute('aria-pressed', String(btn.dataset.surface === surface));
      });
      document.querySelectorAll('.swatch[data-accent]').forEach((swatch) => {
        swatch.setAttribute('aria-pressed', String(
          !userSettings.autoAccent &&
            swatch.dataset.accent.toLowerCase() === accent.toLowerCase() &&
            (swatch.dataset.surface || 'white') === surface,
        ));
      });
    }

    function applySettings(settings) {
      const bgToggle = document.getElementById('settings-bg-toggle');
      if (bgToggle) bgToggle.checked = settings.background !== 'off';
      syncThemeColors();
    }

    let userSettings = readSettings();
    applySettings(userSettings);

    const settingsToggle = document.getElementById('settings-toggle');
    const settingsPanel = document.getElementById('settings-panel');

    const reduceMotion = window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let settingsCloseTimer = null;

    function setSettingsOpen(open) {
      clearTimeout(settingsCloseTimer);
      settingsPanel.classList.remove('is-closing');
      settingsPanel.setAttribute('aria-expanded', String(open));
      if (open) {
        settingsPanel.hidden = false;
        return;
      }
      if (settingsPanel.hidden) return;
      if (reduceMotion) {
        settingsPanel.hidden = true;
        return;
      }
      settingsPanel.classList.add('is-closing');
      settingsCloseTimer = setTimeout(() => {
        settingsPanel.hidden = true;
        settingsPanel.classList.remove('is-closing');
      }, 280);
    }

    settingsToggle.addEventListener('click', (event) => {
      event.stopPropagation();
      setSettingsOpen(settingsPanel.hidden);
    });
    document.getElementById('settings-close').addEventListener('click', () => setSettingsOpen(false));
    document.addEventListener('click', (event) => {
      if (settingsPanel.hidden) return;
      if (settingsPanel.contains(event.target) || settingsToggle.contains(event.target)) return;
      setSettingsOpen(false);
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') setSettingsOpen(false);
    });

    function updateSettings(partial) {
      userSettings = { ...userSettings, ...partial };
      applySettings(userSettings);
      saveSettings(userSettings);
    }

    document.getElementById('settings-accent').addEventListener('input', (event) => {
      updateSettings({ accent: event.target.value, autoAccent: false });
    });
    document.getElementById('settings-color-membership').addEventListener('click', () => {
      updateSettings({ autoAccent: true, resolvedAccent: null });
    });
    document.querySelectorAll('.swatch[data-accent]').forEach((swatch) => {
      swatch.addEventListener('click', () => {
        updateSettings({
          accent: swatch.dataset.accent,
          surface: swatch.dataset.surface || 'white',
          autoAccent: false,
        });
      });
    });
    document.querySelectorAll('.surface-btn[data-surface]').forEach((btn) => {
      btn.addEventListener('click', () => {
        updateSettings({ surface: btn.dataset.surface });
      });
    });
    document.getElementById('settings-bg-toggle').addEventListener('change', (event) => {
      updateSettings({ background: event.target.checked ? 'on' : 'off' });
    });

    // ─── Share as image ───────────────────────────────────────────────
    const SHARE_BODY_FONT = "'Archivo', 'Arial Black', Arial, sans-serif";
    const SHARE_HEAD_FONT = "'Unbounded', 'Arial Black', Arial, sans-serif";

    function loadCanvasImage(src) {
      return new Promise((resolve) => {
        if (!src) return resolve(null);
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
      });
    }

    function roundRectPath(ctx, x, y, w, h, r) {
      const rr = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.arcTo(x + w, y, x + w, y + h, rr);
      ctx.arcTo(x + w, y + h, x, y + h, rr);
      ctx.arcTo(x, y + h, x, y, rr);
      ctx.arcTo(x, y, x + w, y, rr);
      ctx.closePath();
    }

    function drawImageCover(ctx, img, x, y, w, h) {
      const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    }

    function tintCanvasImage(img, color) {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const tctx = canvas.getContext('2d');
      tctx.drawImage(img, 0, 0);
      tctx.globalCompositeOperation = 'source-in';
      tctx.fillStyle = color;
      tctx.fillRect(0, 0, canvas.width, canvas.height);
      return canvas;
    }

    // Match the CSS black-card grain: grayscale -> invert -> brightness(2),
    // so the texture averages around #232323 with the grain inverted.
    function darkenCardPaperImage(img) {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const dctx = canvas.getContext('2d');
      dctx.drawImage(img, 0, 0);
      const imageData = dctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;
      for (let i = 0; i < data.length; i += 4) {
        const gray = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
        const v = Math.max(0, Math.min(255, Math.round((255 - gray) * 2)));
        data[i] = v;
        data[i + 1] = v;
        data[i + 2] = v;
      }
      dctx.putImageData(imageData, 0, 0);
      return canvas;
    }

    // Recolor an image in pixel space, equivalent to CSS
    // `filter: hue-rotate(hueDeg) saturate(saturateValue)`. Used instead of
    // ctx.filter because canvas 2D filters are unsupported in Safari/iOS.
    function recolorCanvasImage(img, hueDeg, saturateValue) {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const rctx = canvas.getContext('2d');
      rctx.drawImage(img, 0, 0);
      const imageData = rctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;
      const rad = (hueDeg * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      // CSS Filter Effects hue-rotate matrix.
      const h = [
        0.213 + cos * 0.787 - sin * 0.213,
        0.715 - cos * 0.715 - sin * 0.715,
        0.072 - cos * 0.072 + sin * 0.928,
        0.213 - cos * 0.213 + sin * 0.143,
        0.715 + cos * 0.285 + sin * 0.140,
        0.072 - cos * 0.072 - sin * 0.283,
        0.213 - cos * 0.213 - sin * 0.787,
        0.715 - cos * 0.715 + sin * 0.715,
        0.072 + cos * 0.928 + sin * 0.072,
      ];
      // CSS Filter Effects saturate matrix.
      const s = saturateValue;
      const sat = [
        0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s,
        0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s,
        0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s,
      ];
      // Combined matrix: saturate * hue-rotate.
      const m = [0, 0, 0, 0, 0, 0, 0, 0, 0];
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 3; col++) {
          m[row * 3 + col] =
            sat[row * 3] * h[col] +
            sat[row * 3 + 1] * h[3 + col] +
            sat[row * 3 + 2] * h[6 + col];
        }
      }
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) continue;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        data[i] = Math.max(0, Math.min(255, Math.round(m[0] * r + m[1] * g + m[2] * b)));
        data[i + 1] = Math.max(0, Math.min(255, Math.round(m[3] * r + m[4] * g + m[5] * b)));
        data[i + 2] = Math.max(0, Math.min(255, Math.round(m[6] * r + m[7] * g + m[8] * b)));
      }
      rctx.putImageData(imageData, 0, 0);
      return canvas;
    }

    function fitCanvasFont(ctx, text, maxWidth, startSize, weight, family, minSize) {
      let size = startSize;
      while (size > minSize) {
        ctx.font = `${weight} ${size}px ${family}`;
        if (ctx.measureText(text).width <= maxWidth) break;
        size -= 1;
      }
      ctx.font = `${weight} ${size}px ${family}`;
      return size;
    }

    function getRolePalette(color, gradient) {
      const colors = typeof gradient === 'string'
        ? (gradient.match(/#[0-9a-f]{3,8}/gi) || []).filter((hex) => /^#[0-9a-f]{3,8}$/i.test(hex))
        : [];
      if (colors.length >= 2) return colors;
      const fallback = safeHexColor(color, '#888888');
      return [fallback, fallback];
    }

    function drawRoleLine(ctx, { text, cx, top, size, weight, palette, showDot = true, glow = false }) {
      ctx.font = `${weight} ${size}px ${SHARE_BODY_FONT}`;
      const textW = ctx.measureText(text).width;
      const dot = showDot ? Math.max(8, Math.round(size * 0.28)) : 0;
      const gap = showDot ? Math.max(5, Math.round(size * 0.22)) : 0;
      const total = dot + gap + textW;
      const startX = cx - total / 2;

      if (showDot) {
        ctx.beginPath();
        ctx.arc(startX + dot / 2, top + size * 0.55, dot / 2, 0, Math.PI * 2);
        ctx.fillStyle = palette[0];
        ctx.fill();
      }

      const textX = startX + dot + gap;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      let fill = palette[0];
      if (palette[0] !== palette[1]) {
        fill = ctx.createLinearGradient(textX, 0, textX + textW, 0);
        fill.addColorStop(0, palette[0]);
        fill.addColorStop(1, palette[palette.length - 1]);
      }
      ctx.save();
      if (glow) {
        ctx.shadowColor = palette[0];
        ctx.shadowBlur = 14;
      }
      ctx.fillStyle = fill;
      ctx.fillText(text, textX, top);
      ctx.restore();
    }

    async function buildShareCanvas(data) {
      await document.fonts.ready;

      const W = 720;
      const cardX = 60;
      const cardW = 600;
      const padX = 34;
      const padTop = 30;
      const padBottom = 78;
      const gapX = 20;
      const colW = (cardW - padX * 2 - gapX) / 2;
      const accent = getActiveAccent();
      const surface = getActiveSurface();
      const darkSurface = surface === 'black';
      const logo = getLogoFilter(accent);
      const ink = darkSurface ? '#efefeb' : '#232323';
      const paper = darkSurface ? '#232323' : '#efefeb';
      const muted = darkSurface ? '#b9b9b3' : '#4a4a4a';
      const insetMuted = darkSurface ? '#5a5a55' : '#b5bac1';
      const pageFooterColor = '#efefeb';

      const [bgImg, heroImg, twentySixImg, markImg, cardPaperImg, avatarImg] = await Promise.all([
        loadCanvasImage('site-bg.jpg'),
        loadCanvasImage('2026_GVRP_Wrapped.png'),
        loadCanvasImage('GVRP_Wrapped_26.png'),
        loadCanvasImage('greenville_logo_gvrp_2024.png.webp'),
        loadCanvasImage('card-paper.jpg'),
        loadCanvasImage(safeAvatarUrl(data.discord_avatar_url)),
      ]);

      const heroW = 520;
      const heroH = heroImg ? heroW * (heroImg.naturalHeight / heroImg.naturalWidth) : 0;
      const heroY = 34;
      const cardY = heroY + (heroH || 0) + (heroH ? 24 : 0);

      const tiles = [];
      const msgCount = data.stats?.message_count ?? null;
      tiles.push({
        value: msgCount === null ? 'n/a' : Number(msgCount).toLocaleString(),
        note: formatRank(data.message_rank, data.message_rank_total),
        label: 'messages in #general',
      });
      if (data.ps_hours) {
        const ps = data.ps_hours;
        const zero = Number(ps.hours) <= 0;
        tiles.push({
          value: zero ? '0m' : formatHours(ps.hours),
          note: zero ? '' : formatRank(ps.rank, ps.rank_total),
          label: 'PS hours',
        });
        tiles.push({
          value: Number(ps.total_shifts || 0).toLocaleString(),
          note: '',
          label: 'total PS shifts',
        });
      }
      tiles.push({
        value: data.joined_at ? new Date(data.joined_at).toLocaleDateString() : 'unknown',
        note: '',
        label: 'joined the server',
      });

      const mctx = document.createElement('canvas').getContext('2d');

      function measureTile(tile) {
        const valueSize = fitCanvasFont(mctx, tile.value, colW - 8, 46, 900, SHARE_BODY_FONT, 20);
        const valueH = Math.round(valueSize * 1.08);
        let noteSize = 0;
        let noteH = 0;
        if (tile.note) {
          noteSize = fitCanvasFont(mctx, tile.note, colW - 8, 15, 700, SHARE_BODY_FONT, 10);
          noteH = Math.round(noteSize * 1.25);
        }
        const labelSize = fitCanvasFont(mctx, tile.label, colW - 28, 14, 700, SHARE_BODY_FONT, 10);
        const labelW = Math.min(colW, mctx.measureText(tile.label).width + 28);
        const labelH = 29;
        const height = valueH + (tile.note ? 4 + noteH : 0) + 8 + labelH;
        return { ...tile, valueSize, valueH, noteSize, noteH, labelSize, labelW, labelH, height };
      }

      const rows = [];
      for (let i = 0; i < tiles.length; i += 2) {
        const rowTiles = [tiles[i], tiles[i + 1]].filter(Boolean).map(measureTile);
        rows.push({ tiles: rowTiles, height: Math.max(...rowTiles.map((t) => t.height)) });
      }

      const displayName = data.roblox_display_name || data.roblox_username || '';
      const username = data.roblox_username || displayName;
      const showDisplayName = displayName && username &&
        displayName.toLowerCase() !== username.toLowerCase();
      const usernameSize = fitCanvasFont(mctx, username || ' ', cardW - padX * 2, 23, 900, SHARE_HEAD_FONT, 14);

      let y = cardY + padTop;
      const avatarTop = y;
      const avatarSize = 96;
      y += avatarSize + 14;
      const displayTop = y;
      if (showDisplayName) y += 20;
      const usernameTop = y + (showDisplayName ? 4 : 0);
      y += Math.round(usernameSize * 1.2) + 24;

      for (const row of rows) {
        row.top = y;
        y += row.height + 24;
      }

      let booster = null;
      if (data.is_booster) {
        const name = `⚡ ${data.booster_name || 'Nitro Booster'}`;
        const palette = getRolePalette(data.booster_color || '#B950FF', data.booster_gradient);
        const size = fitCanvasFont(mctx, name, cardW - padX * 2 - 40, 30, 900, SHARE_BODY_FONT, 18);
        const sinceText = data.boosting_since
          ? `(since ${new Date(data.boosting_since).toLocaleDateString()})`
          : '';
        const label = 'booster';
        mctx.font = `700 14px ${SHARE_BODY_FONT}`;
        const labelW = mctx.measureText(label).width + 28;
        const height = Math.round(size * 1.15) + (sinceText ? 4 + 18 : 0) + 8 + 29;
        booster = {
          top: y,
          name,
          palette,
          size,
          sinceText,
          label,
          labelW,
          labelH: 29,
          height,
        };
        y += height + 20;
      }

      const hasRole = data.tier && data.tier !== 'none' && data.role_name;
      let membership = null;
      if (hasRole) {
        const roleName = data.role_name;
        const rolePalette = getRolePalette(data.role_color, data.role_gradient);
        const membershipSize = fitCanvasFont(mctx, roleName, cardW - padX * 2 - 40, 36, 900, SHARE_BODY_FONT, 18);
        const membershipLabel = 'membership';
        mctx.font = `700 14px ${SHARE_BODY_FONT}`;
        const membershipLabelW = mctx.measureText(membershipLabel).width + 28;
        const membershipHeight = Math.round(membershipSize * 1.15) + 8 + 29;
        membership = {
          top: y,
          roleName,
          palette: rolePalette,
          size: membershipSize,
          label: membershipLabel,
          labelW: membershipLabelW,
          labelH: 29,
        };
        y += membershipHeight;
      }

      let breakdown = null;
      if (data.ps_hours && Array.isArray(data.ps_hours.departments) && data.ps_hours.departments.length) {
        const depts = data.ps_hours.departments.map((dept) => ({
          name: getDepartmentName(dept.name),
          hoursText: formatHours(dept.hours),
          shifts: Number(dept.shifts || 0),
        }));
        const boxW = cardW - padX * 2;
        const boxPadX = 16;
        const boxPadY = 12;
        const titleH = 16;
        const rowH = 24;
        const rowGap = 4;
        const boxH = boxPadY + titleH + 8 + depts.length * rowH +
          (depts.length - 1) * rowGap + boxPadY;
        y += 22;
        breakdown = {
          top: y,
          x: cardX + (cardW - boxW) / 2,
          width: boxW,
          height: boxH,
          padX: boxPadX,
          padY: boxPadY,
          titleH,
          rowH,
          rowGap,
          depts,
        };
        y += boxH;
      }

      const cardH = Math.max(300, y - cardY + padBottom);
      const totalH = cardY + cardH + 56;

      const canvas = document.createElement('canvas');
      canvas.width = W * 2;
      canvas.height = totalH * 2;
      const ctx = canvas.getContext('2d');
      ctx.scale(2, 2);

      if (bgImg) {
        const scale = Math.max(W / bgImg.naturalWidth, totalH / bgImg.naturalHeight);
        const dw = bgImg.naturalWidth * scale;
        const dh = bgImg.naturalHeight * scale;
        ctx.drawImage(bgImg, (W - dw) / 2, (totalH - dh) / 2, dw, dh);
      } else {
        ctx.fillStyle = '#1b1b1b';
        ctx.fillRect(0, 0, W, totalH);
      }

      // Background bloom (matches the animated .circles glow on the page).
      {
        const br = parseInt(accent.slice(1, 3), 16);
        const bg = parseInt(accent.slice(3, 5), 16);
        const bb = parseInt(accent.slice(5, 7), 16);
        const light = [
          Math.round(br + (255 - br) * 0.3),
          Math.round(bg + (255 - bg) * 0.3),
          Math.round(bb + (255 - bb) * 0.3),
        ];
        const glow = (x, y, radius, rgb, alpha) => {
          const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
          grad.addColorStop(0, `rgba(${rgb}, ${alpha})`);
          grad.addColorStop(0.16, `rgba(${rgb}, ${alpha})`);
          grad.addColorStop(1, `rgba(${rgb}, 0)`);
          ctx.fillStyle = grad;
          ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
        };
        glow(W * 0.45, totalH * 0.28, W * 0.55, `${br}, ${bg}, ${bb}`, 0.3);
        glow(W * 0.55, totalH * 0.42, W * 0.48, light.join(', '), 0.3);
        glow(W * 0.5, totalH * 0.55, W * 0.85, `${br}, ${bg}, ${bb}`, 0.45);
      }
      if (heroImg) {
        const recoloredHero = recolorCanvasImage(heroImg, logo.hueDeg, logo.saturateValue);
        ctx.drawImage(recoloredHero, (W - heroW) / 2, heroY, heroW, heroH);
      }

      roundRectPath(ctx, cardX, cardY, cardW, cardH, 12);
      ctx.save();
      ctx.clip();
      ctx.fillStyle = paper;
      ctx.fillRect(cardX, cardY, cardW, cardH);
      if (cardPaperImg) {
        ctx.save();
        if (darkSurface) ctx.globalAlpha = 0.5;
        const paperTexture = darkSurface ? darkenCardPaperImage(cardPaperImg) : cardPaperImg;
        drawImageCover(ctx, paperTexture, cardX, cardY, cardW, cardH);
        ctx.restore();
      }

      const cx = W / 2;
      const avatarCy = avatarTop + avatarSize / 2;
      ctx.beginPath();
      ctx.arc(cx, avatarCy, 48, 0, Math.PI * 2);
      ctx.fillStyle = ink;
      ctx.fill();
      if (avatarImg) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, avatarCy, 44, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(avatarImg, cx - 44, avatarCy - 44, 88, 88);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(cx, avatarCy, 44, 0, Math.PI * 2);
        ctx.fillStyle = '#5865F2';
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = `900 34px ${SHARE_BODY_FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText((username || '?').charAt(0).toUpperCase(), cx, avatarCy + 2);
      }

      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      if (showDisplayName) {
        ctx.font = `500 15px ${SHARE_BODY_FONT}`;
        ctx.fillStyle = muted;
        ctx.fillText(displayName, cx, displayTop);
      }
      ctx.font = `900 ${usernameSize}px ${SHARE_HEAD_FONT}`;
      ctx.fillStyle = ink;
      ctx.fillText(username, cx, usernameTop);

      for (const row of rows) {
        row.tiles.forEach((tile, index) => {
          const tileCx = index === 0
            ? cardX + padX + colW / 2
            : cardX + padX + colW + gapX + colW / 2;
          let ty = row.top;

          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.font = `900 ${tile.valueSize}px ${SHARE_BODY_FONT}`;
          ctx.fillStyle = accent;
          ctx.fillText(tile.value, tileCx, ty);
          ty += tile.valueH;

          if (tile.note) {
            ty += 4;
            ctx.font = `700 ${tile.noteSize}px ${SHARE_BODY_FONT}`;
            ctx.fillStyle = ink;
            ctx.fillText(tile.note, tileCx, ty);
            ty += tile.noteH;
          }
          ty += 8;
          ctx.fillStyle = ink;
          ctx.fillRect(tileCx - tile.labelW / 2, ty, tile.labelW, tile.labelH);
          ctx.font = `700 ${tile.labelSize}px ${SHARE_BODY_FONT}`;
          ctx.fillStyle = paper;
          ctx.textBaseline = 'middle';
          ctx.fillText(tile.label, tileCx, ty + tile.labelH / 2 + 1);
        });
      }

      if (booster) {
        drawRoleLine(ctx, {
          text: booster.name,
          cx,
          top: booster.top,
          size: booster.size,
          weight: 900,
          palette: booster.palette,
          showDot: false,
        });
        let by = booster.top + Math.round(booster.size * 1.15);
        if (booster.sinceText) {
          by += 4;
          ctx.font = `700 14px ${SHARE_BODY_FONT}`;
          ctx.fillStyle = muted;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillText(booster.sinceText, cx, by);
          by += 18;
        }
        by += 8;
        ctx.fillStyle = ink;
        ctx.fillRect(cx - booster.labelW / 2, by, booster.labelW, booster.labelH);
        ctx.font = `700 14px ${SHARE_BODY_FONT}`;
        ctx.fillStyle = paper;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(booster.label, cx, by + booster.labelH / 2 + 1);
      }

      if (membership) {
        drawRoleLine(ctx, {
          text: membership.roleName,
          cx,
          top: membership.top,
          size: membership.size,
          weight: 900,
          palette: membership.palette,
          showDot: false,
          glow: true,
        });
        const membershipLabelTop = membership.top + Math.round(membership.size * 1.15) + 8;
        ctx.fillStyle = ink;
        ctx.fillRect(cx - membership.labelW / 2, membershipLabelTop, membership.labelW, membership.labelH);
        ctx.font = `700 14px ${SHARE_BODY_FONT}`;
        ctx.fillStyle = paper;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(membership.label, cx, membershipLabelTop + membership.labelH / 2 + 1);
      }

      if (breakdown) {
        roundRectPath(ctx, breakdown.x, breakdown.top, breakdown.width, breakdown.height, 10);
        ctx.fillStyle = ink;
        ctx.fill();

        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.font = `700 12px ${SHARE_BODY_FONT}`;
        ctx.fillStyle = insetMuted;
        ctx.fillText('PS HOURS BY DEPARTMENT', breakdown.x + breakdown.padX, breakdown.top + breakdown.padY);

        let rowY = breakdown.top + breakdown.padY + breakdown.titleH + 8;
        for (const dept of breakdown.depts) {
          ctx.textBaseline = 'middle';
          ctx.textAlign = 'left';
          ctx.font = `700 15px ${SHARE_BODY_FONT}`;
          ctx.fillStyle = paper;
          ctx.fillText(dept.name, breakdown.x + breakdown.padX, rowY + breakdown.rowH / 2);

          ctx.textAlign = 'right';
          ctx.font = `600 15px ${SHARE_BODY_FONT}`;
          ctx.fillStyle = paper;
          ctx.fillText(
            `${dept.hoursText} · ${dept.shifts.toLocaleString()} shifts`,
            breakdown.x + breakdown.width - breakdown.padX,
            rowY + breakdown.rowH / 2,
          );
          rowY += breakdown.rowH + breakdown.rowGap;
        }
      }

      if (twentySixImg) {
        const sixW = 86;
        const sixH = sixW * (twentySixImg.naturalHeight / twentySixImg.naturalWidth);
        const recoloredSix = recolorCanvasImage(twentySixImg, logo.hueDeg, logo.saturateValue);
        ctx.drawImage(recoloredSix, cardX + 8, cardY + cardH - sixH - 12, sixW, sixH);
      }

      if (markImg) {
        const markW = 72;
        const markH = 32;
        const tintedMark = tintCanvasImage(markImg, accent);
        ctx.drawImage(tintedMark, cardX + cardW - padX - markW + 6, cardY + cardH - 20 - markH, markW, markH);
      }

      ctx.restore();

      const footerY = cardY + cardH + 28;
      const footerLead = 'Get your wrapped at ';
      const footerUrl = 'wrapped.ogvrp.com';
      ctx.font = `700 16px ${SHARE_BODY_FONT}`;
      const footerLeadW = ctx.measureText(footerLead).width;
      const footerUrlW = ctx.measureText(footerUrl).width;
      const footerStartX = (W - (footerLeadW + footerUrlW)) / 2;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = pageFooterColor;
      ctx.fillText(footerLead, footerStartX, footerY);
      ctx.fillStyle = accent;
      ctx.fillText(footerUrl, footerStartX + footerLeadW, footerY);

      return canvas;
    }

    async function shareStatsImage() {
      const statusEl = document.getElementById('share-status');
      const btn = document.getElementById('share-image');
      if (!currentStatsData) {
        statusEl.textContent = 'Preview or sign in first to share your stats.';
        return;
      }

      btn.disabled = true;
      statusEl.textContent = 'Creating image…';
      try {
        const canvas = await buildShareCanvas(currentStatsData);
        const blob = await new Promise((resolve, reject) => {
          canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not create image'))), 'image/png');
        });
        const file = new File([blob], 'ogvrp-wrapped.png', { type: 'image/png' });

        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({ files: [file], title: '2026 OGVRP Wrapped' });
            statusEl.textContent = 'Shared!';
            return;
          } catch (err) {
            if (err && err.name === 'AbortError') {
              statusEl.textContent = '';
              return;
            }
          }
        }

        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'ogvrp-wrapped.png';
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        statusEl.textContent = 'Image downloaded!';
      } catch (err) {
        console.error('Share image failed:', err);
        statusEl.textContent = 'Could not create image.';
      } finally {
        btn.disabled = false;
      }
    }

    document.getElementById('share-image').addEventListener('click', shareStatsImage);

    // ─── Logo-tap easter egg ─────────────────────────────────────────
    const EASTER_EGG_VIDEO_ID = 'xORdHtNWyY4';
    const EASTER_EGG_ENERGY_FPS = 20;
    const EASTER_EGG_ENERGY_B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    const EASTER_EGG_LOW_ENERGY = 'b7AAACACAAAAACBAAABAAADBAACAAACAABDBAABCAJCBAAAFCABCAA2AABCBBCCABBAABAAAAAABAAAAAABABABABBAAABBAABAACoEAABB5AEAAEABCCABADAABDAABEDAACDAACDABBDAAACAgDGAAADyADCAADCDAAADAAACAAACBAACCACACABBDAAACAAHHDGEDBAAACACoTAABEA9CABACAEABADEAAAEABAGAABDAACFABADBAACDAAKGBAAFAIBABAA1AAAFABCDCAABCABAEAAALFAEABBADCDABCAEAACDGCBABAfAAAACM5AFBAAFFFFECEAAAAACABBFCEAABAADDFBCABAAAZFFNKH4SAACABDJAHAHDJACDADAABBBBD2ACAADAADBAADGQCGAIFJADACAPkAABAFxAGCAAAFCADACAACABAAGYCBAACECBAABBAABAACFPCDAADABACBAQ9AAABBDBDAAABBCAAACAJCBBAABBAADAAABAACDAPBACAAnYCAAAA/AJFEABFEECAABACADAAOAAFCCBCADEBABCAAAAAXJAEDAR2ACACEAHAAACEBBADBACBBAAAAIQDCEBADAAAAAAOPLMGGAADHCAAiAAAFBJ7BDCAABDAAAFBACFABABOADAEABCCBAAFBAADABAUAABDAAFACBBA/AACFDDEHAAADAADBBAAVAIGFDFAAAACDABCAAABLOACABCcBAABAmABIBFKAAJAFECCBAAACADFAHAADDCADEAADAAACfONASJExABAFAIDEACAKAEFBHAAACADDACuBAADCAHABAACSEHAGDFBFAAAIdAEAABAxDFEDBAAABABBMABDIAFOAAACAANBEABEOAAJHEGJAAAAAJgEJDAC4AAGAEBBDFAGAAMHGKDECAAAHBIECAAAAGKHIELAMKAFACAeEAJADBmAEFAFABAADACTACAGEAKAAIADGLEAAABRCEACAAMALADCaAFFAAE3AIDGAAFDABEAUABAACAQRAGFBCRAGAABFVBICAAAAEHIMALAAADKzQAJIBEAEAAAADFDCCAAAMEJAAFKBABDBEDAACACDTAAAAGYLBBAABrFEHDCAFAAABDKFACDAETADEABJADACAEFCACAAARAFFIElAAADAAtJMBGCAFCAAAAOFIAAAAGDACFBDCFABAAPAAACCJUDAKDCQdLAAAABHGAFEABAGCAKDEAEAAC6AAGFIAAGGAFEBPAADAHGJAAAGAhFDAAAB1AFIJAHAEHACDIAACGBAOAAFBDGAEAACACADGACMAAACCBXUIHAAF3AACAAAABDEFAMAHIFHBAABAAJJAEEAAAOKAMAOKFJEDAAAaABGHMqAAFAIEAAAAAEBQGGAIAMKAEAKGNAAAEADEAADFAGCMAFADjAJAFAAyAGEDAIGADAAASDADGAAOSLHAAAHDGEIAOAIBCAGHEAAAQLIAEEAHiABGGDQAAAEAHCAACEEPAIAAJPMGFFAAGEAKAAFAMAADDIHRFAGAMubAABAAILGAAAAHBNIDAAVEEOKAMAAABHJJGFAAANJAHDHAVAAQAACrLLIJAHADAMAGLABAAFGMAKAGAIANECAIRAJAALANAAHAFSQQCHAOKADCAABDFCABAAACBAEACAAAGDDAAAEEAFAHBDCCrAAACAABCABAA+/PRASkKADCAAAcgXzOAajADAAAf/gJpVOALAAAEAsKcNA2AGPACAAsTP1XABUAABAAZedSpPoASHAACf8AmAAcJBDAFAAYLHhmQNdAAAAAe5QZCAoDGDAAAAQSFMmumEAAAAAhsAlTAmAVFAEAAadUrZYoAEAFAAwAAiAVODEADAArJggmmadAAAAEk8ATYYQAFABAAAnODfMkXAAADAH2BKZlAHLAAAAAvmQPNL7AAHAAAhwNvIAJPKAAAAAbbFbuROWAAAAAO/OVBcdAEAADAAbcvSSOgZAAAAA/wClqURCAAAJATvKAAb4EHGAAAg1APkGSABAABAMsWKQhieAADAAAk/DYWaAZAAAAIEdZGVAVoGAKAAA6ACcPSTOAFIABAAMANJIYCAAAFGBHFGEAAAAFAMGMIEAACCFCAEAAw/SULXRACAAAAF5SSNATOGAAAACpvNsYAPJAADGAPtUAgTOAFEAAAG/AUgAfRCDDAAAasA/aAMMAAKAAL/UAZEdAAAACJOlfYABAJAAAKALooAMTXAAREAAA01TcYADRAGAAAm3GWAKTAGAACAKlRAGLAPAAANJCPzAhCJAOIDAGAAvAWYAIGIAAEAJ/FAiSONQAADAAlbASAJADJALAAHsAKmALVTAIAAAcvFzjKBAAABDAX/GUOAkACAAIAflGvKAACMAAAAB/dNUrMAMAAADAspPWAKXOAAEAAf4AvOcEIKAAAAA1WNagIAAAGADAeoUdYAAUAFEACAQHPfARAREAAAA8FcndMRAAAEAAIuRWAYKFDCADIFWAAAABIUGBAABdQHAAADZCFAAABTAECAGAAACZDFEAAAAAbXKVWAA/iEafAAAEGADAr8NCISOAHAAAAY4HeNMGJIAAAAAchAwkFALAAABFK/TRAGqALEAACHmAZqAEHOAAEAA9AQlkVCJAAAALlxdAJAeKAAHAAO/RtiARQAAAAHCnNZXAAbCAEAAHS1AiYAJMAABAAalLUEMGAAADAAJwYEdeARLAEAAAqjJRAHBAAAAEEI/OATSAQEAAADAtSYdAWAJAAFAEE/FGAAcHDAAGHAqAg6AJAAACEAG/AeSiSEMAAAACq7NKAAZHIBAAAlrTrXANOVAAEAAnoVivGOACAAAAP/KeRAbAAKAAARwXhQMAKIAAAAD6jAjfBlEHAAAAUoglAXAGAADBCG7IAUUiXAEAAAA+FSeAAARJAHIAKcNAAAAcAHDABBWAADACEaGCAABZLADAAAFCVTFAAABIAZPAYADAAYljAuUAAPAaAOKQAPAAGAMHAFACALJBAAKALPuBAAAAKEGIAAGKAKArQAiDNAAAAEECEAADEEAABAADBACFAABAEBBiiAADDDDBBAAAAEDAsPIZaHRMAAAFADGACACEAAAuETLKDACFAACGAAAIAEADBFAAAEGAAwTJHwMAGJAAADGADGAAHAAADmVRNJAAAAABBAGBDACDAACGAIAEADJhAAsKAADQAKFOEAAEDCFACBBAAAIGAAJAECKSjAAOAGFACABGEDAAsAAmpKCGGBAAACBBEBABAAABBAAABACAFAACExJDAAACDCAAACDEAqNLIjFZFBBABADFAIAABBAAGxPIHMAAAEADAHAABEEDAAIAHECACAAnYHdgWPJAAAACEEGAAABGEArAWLOAEBAAFCFABEHBAEEDGAAAAIBBnAJcXEAVAGANNfZAEAAGPAJDBAEaAFIAAUYKJqAAIALADIAdAGGAAiXAAYDDIAGAFCDSAACAABMDECDAWACADAAbABjOAAVDCBFAbABAAFAiQPoAEAOAAHGQAAEAIAHMAAdPFABCABACOAJAHAJRCGEAAAAHAAEAPNAeNAAYLARAHCAALAAFFAAagLGALGAAAFAIAOEBEAJAIEGAAFHAAcgAKiAAUDGJSAAWAEAFAINCAFAEeAGAAEBgAApFEAQIAKAERAAABBAkMAqJAAQAAIHCYHACEAANIAHEAXIFAAGAaCAcYGAPAAJACSLEADAAZACwUMAfAAeAGTLDAPAAPFCgMAAZFAPAJGLAAIACKAGBQNBFAAAFEOKAAACAAACEDGDAAABCCBAAAAMDDEAAEEAAGKDAKIcEJADAAABAIIEf/ULCEGCIAAAAA+RMVAcMAEAAAAdzadUAANAAAABOyZbhgYAAFAHAA/RFFIgKAAAAAAeoT0fAIMAAALAM/WRPoiBAAAAACwRLLAXDHAIBAAf4AdEZAANAGHAIyhAfAAGHFAKAA5AA3PaALHAAAA1WjKTAPAEAAEAX7QlNACSAEDAJAxLARAATBCAAGAk9AYNQALFGBADAyAgAAAXAHEAAAxPASAYJRAHAAAQuA5dAAALAFABH/YNJTYAEAEAAA7KQZAVPAACAHAvwLnANJRAAAACA/dAeTcHEIAAAA2SNuSNEABAAAAqlFepAIVBAAAAd8NhkASRAACAAFuPLWANHAEDAAFe3AklAAOCBAHHWpATAAOHAJFAAExeALgFMAALAIBCAAAEBNREGAAAAIKDDEAAALLIMGNAAATZKFAAAAA89SgAAnAALJABRsAZoAEDGAAAAL5bVhWSEGADAAAqxFaAKRAAKABDgsAgUAADDCAADAtPXUlAKAJAAAAS/DaScEAAAAAKf0elIAAUWADAAP/dJlAAkAPAADAK8clbRAIJAAAAW/VGgAZQAACAFAzbbkdAATAFAIAZ7GAOLSANAAAARuYgaAATAADGAE6AHjXAVAABAHAmcKRQAARMAAIAU1EgWUEEEADAAAyANMZSJAHAAAAs8OibAKOADAAAVgOoOjAKFAAADA/oIVNgAAEAAHAitOwMAKQAAAAHQ+JJkACPEACAAA1WRAYUAAIFDAAl/AXBkGAHAAAAY2YZdAGRACAAAB/QRjAPAAJECAAekWOKAAPAAGJGGVAAAAAWfGCAAAhNMAAAJiDACAALgGCABADAANZAIRHAPCFAJBAAAA0OGFHAAIHAGADBAENDLLAAADAAFDAEGABLAKABIBFABACDAAFDAFA9AADCABADDACDBAAABADHKDEABACEAFAAADAAACBMBBAAADcEFBCA4AFAADGCIHAAAAJIGAEBAGAHAFBAHBACEAEADAAFQQAFFAByFAAHAAAKBKFOABAEAJJMJBAAAALAJDBAHOADIAAIANDFISMAAADJbAEADAA7AFIKACGEACGCGDAAAAANIFCGAAAEACADACEAAABOTAAACAIGCBAA9AAHAGABEJAADAAABDACFRHFAHDAAAADHGCAABBADQAADAAcAAAEBAyEICACCFEJBEBHAAAADAGFCEABIACAAGBBBABAAEhHAODEvAAHFAECDACAFBJAGFAABECAEAEwADBACCAFBAAADQFADGDHEAABGAeFAAACxcAEBEFAGABEACAABABAAUBAAADDECADAACABABACOACCACACADAACyAACACBBAACACCBAAACAJADABCCBBACAAAAAABABMCAAABeAAAABBpAIEABADDDABABABADAALGEDCADAEADAAABBAAAATFAEACAbBACCAACACACAAAACABABBAAAAAJBCBBACBAAAAAHGHGECAACABAASBABCDAeAAABAACBBADABACAAACHABCAACADBABBBAAAABAKAAAACACAAAAAWABCBBAABAABABABACAAKDCCAAACBABABBBABAABDGAAAABKBAAAAMJBDABAEABBBAACAAAABBCACCAAAAAABBBABAAAAGBECFEANAABABBBBBBACCAABBABBAABAAEKAAABAAAAAAAADCABBBACABAAAGBAAAAAIABBBAAAAAAAABABBBAACAAAAAABBAAABCAAAABAAAAAAABCBBBAAGCAAAAAAAAAAAACABBBAAAAAABABAAAAABABBABABBBBAAACAAAAABCAAAAAAAAAAAABAAAAAAAAAAAABAAAAAABAAAAAABAAAAABAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
    const EASTER_EGG_MID_ENERGY = 'QhBACAADBDAACAAACFCAAXBCACAECBAAACaBHCAAAJCGGGCcGAAABCDBACAAHVACAAAEBEACAAACBABBAAAACACABABACCEAACADADDACAAeLFDAAAABACAAEHAADFACAFEADBAADDAADADABBAHABBDAAcBADAAAAEABBACBCBAAADCAAEAAEBCBDAAFBAACBTFAABBCHAAAECBEAAACAaCGIADEJDAAAFFBAEADATDAAHADDFAAADREEAAADLADHAGQeADAAEAAACDAAUACBADDBBAABADHBAAADABGADCCAAEFAAiJACAFDAAAEDAIkINHAEIHGAAADCAKJCDFEAAAHAFIEIKAACAAAEAFYAAOILeAACFKAPBAADJDPAFAACHAAAFNIWMHAAAAAIJFGAMHGAAABACNHGAEKAALAIkZAAAEFEAHABFAKBBACAhtAAFEASOHEAMABAIJAMFYFABAASANBGAJXNEAAANMGCKAFADAACACQAAPHAALAILGSADAAIADmFNJAACAGDFAESADAHAAJAEBFGNADFAAAPAABFIAKDCKGAAACQAACYAEMJBJOAFAAAYSJECAEAIABEAOKAFIOPBNAKAAAANAOGPMbABAEAEbAANAFENAACAAXGAGHACLAAAGAAIGGDAAUBAAFAILJAAHADEHACDAXAAEPIIRAABAAQAIKCWEMAABAAGENJAAAMAUFIJDANHJAAACABQNQeGAAAALFCMEAOmKAHNPBATAACELKAAHNDAPAAJEAUAVOCAAaAHLDAAUVAWeRZAAANEDOAAGPAPCNHAGALAOARAONERAVAAPAVEMHRACKAACYAAREAAPAKQFAqAACDAGHAFCEAaACSHACeAAAABiWJALSAoJAAAOUOALAEAGKALAJAQBABCJAGCPAEAGfEAAFAALAeJRARCRAAVARADJHAGcJNAAAAALGONEzDAACCCAFJAADiMAAKEAECHAASfGHLAADOLBAAAAfCDATTIJADAAAaLICKAAMAFGAAZFIADVSAGALAJMPAAGHCQAAMAAIEUALLAJTAAGCAbGAABIELAAAAEDlBAAKKJLAAADAbNDJAAOWYIAANQAAATAFWPAAACEhADABBHNKAAHDnBLAAAJVIAMAAAHADDbIKANQADMeAAACHEBANABAhMQFaEAAAKOQAaAATAPAcAVTGbASUAAGMiOAAHNAgRFLAFAGAEGKAALNALAPZFGPANAECAAOAPNCAADOAMJWAAAJJAAGAANLSUFRAKAAGIHVANDAEBAAGGNANRDKAEAaAHAOATYAMKLAiGEAAGKCABLAAILCIFLAbAAHJAGUAAAWFRALEAIADAOAADGSAGAHVMAAAHDAWGAAGLAALHXPAcALAKEAALEDAAAnGGAKAAEFFAEAhQAAILTEADHIGBHAANADSGAAAAAUNRAGNGANCAEAcAAJPAADMALFFKANAANPdQAAAAKQMASAAHRAGKAAYEAFICJAAEBADVABAHELNBRAUAANAALIARABCAUSEALeHAIkABADAWALAGGEAEAEAHDOAADAAFNAHADERABAANHbAALLAPrAAAGADCAAEFAmJAAQSAOAEXOGQAPAAAGMKACALVALAYHIVAAAAKAOCGAAJDEAWAYZGAAAAAACCACDBAGNADAAMJCCAAAGBEYAADcABiaAxPAXAIBAAADPgfTAKJGAASFAPAAcADIAAIWiAIDAnFAHAAFADRUACUAAOMAQATOHCAAUAAKCQZANHAQDkAAAANSYJDAAKvAAKANQRAPAAAU/ANJAKATDAKASuAGAAYAIOAFBIvOAAAJAMMAAASHzAFAKMCAQAAGJ4AAHAAMVAMCMDESAAAJIIAAAJMArALJAIAAKFJSAyAAAJUPZQLAAAkAAFHHAHUHAAAMLANBADAFAPMFKhAAKTAANVBDAKGAHEACFAAOJAAAdARdjJQACbATAAUCAHUCPABAADsUFAAGAOJMAFQA/ADAJLJMAAAAE6AFTJAJIAAGEFwIAAAQRAEEGBAAYAAJIQRIAAPAA0HAHRIAKJAAEApCAMAAFFHABFGA4AJAHAKAUAFbEUCAtALAJACIQAEOGBAAAQUFNdAAXFTJLJAAAAITZtAAFALAIFDGUAsAADHBJfbFAAfAaAAKAbRYSeDAP2AAAgJKATAAEAeLALESHYAAWAAA8UDGHJAKDAAOQUAAAAJNSHEKAA2AACLTAAKBHGAN1ACAaALFALAVFuAAADMcCAIIMb/AAANALNeIAIXAcACZARRRAAAGVbAAMPAMAEAOIF/ZAANAAAkJBFHArAAAAITWAACSGyAAPIJAAkAAdZeDAQLAAMgAKAdA/LJRAAKCKAVASXADEAANBAbeAAiAAGaJKTJAALAhNDADTAXLAASSCwAAAECAATTGUKrAACAIAAJLLAAC/AAHEIALDAALJmAAFAHPATAATAxlAaLHAOAASQAEoAKAAHBdAFBbA7MAAGAICAICBAMQAHWKAAAbAPbUAabAHAQAYASoGAAcSAAGWAQEFMAAAFVODAAAPWJA/DAAFOehABAATsAMAPAPGfAADImPPAAAUBeaHNAAtAEAXJHNEAAZAuAAHJACLAAEAB/tAJAFAFDAMEAA3AFAJSAJGAiAH/MAFCAGHGORAAxAAAKKCHXACXAA/VAASDLbAAKAU7EAEZAHANAATP6AADPAITAAIIAGeKAAABTEAEAUK/FAADEAKLAANA/VEAFAFPAGAAPA6AFTPDAAEBLMJTAAAJADaAODAeEgACVAANGCANALAIRGAGVJADPAAgKALTFADXAJAKjAAHEAKUAAFAGK/AQAADWWcJAAA/AIEANAGGSAAH/ARBJAJKIAHKAA0IAALDCQKAAbG4OAANAPYZAANH9SAAAWACZTAZFA0AHGGAEFHNALAAQANALAATIFAIAAXIFARACRHAAFAWHBCAelAKAABCEAlaAAAMFIZASAAOANKAAJAADEEAHIAHCAAAADTQRKASPACOAGAAVEKAALAGPACDBAAIGIBFFCKAAAANKKNAAVBAfRAHAUQVASARAIUALAAHAGMFAJAAAGKXILLAAJABEPAAADEFKACAFAeAAcEMAAHAQGDAAGGAVONAAGDAAAFGaUAOkDADAFADADZKFAAAQKOFYAAIAEADRACDPIALAFPANAFAJALAEAWAPPNAJGBAAABBAJCEKAAHAAAEHMALLGADAABEANXAHMAAHOAAKAEbVATLAAFNAPAGMACKAARiNAFAECXAPAcAOMDWKAAFAAMHAAgACMQBALAATKAIbABANAAIAFQHHACAAHALAAJKAAJXGAOCATDFALAiAAIKAQDEEAKAMXLAAEHAGCHGANABAcIADJDFAABRESKAAARJDMGAQAHAARAzLDHAALDAAIAAPKEANCGdAADAAHIKALHANNAAMAAnASARAAQANAAAnWFEQAAEKADAAKRRAAABPfGJMAAQAFAAEOAHALDIRkBAJACOAABAHHgTAMAHAIAADGAAKAMHJAfAARAACFEACAMMYFJOAAUAKNACLAADAGHdAAVAGHGIAAAJEPQAAIAgGAUAIAEAACDFTGJAAAAWGQAAEAGGELAAZRDHkEHAAAAAEBRFLAEAKiAFAJGNAAAAGAcMAJAAIjHLAOCLAACIAGgHAkHALMAAHBASFAACAAsHFENHMHAAAHBVAGSAGAeAAQFItFAAAAAdFLgHACeHAOGFAEAAACDMBAbAADSNAGEABAACALEIAACYNejAAGJAJSAAAFCHFAAAAAMJKGEMAAKAIAQJOJAAAGA/LnoMAVAAVpsAYAAADxefAiALXEgAAANONAfAv5RFQAA6/ABAPdREiAAsZAVAWQcPAqAAVcAAKIAOfAhcdATAA/ADFM6OaAAAnP/AAAIfMAeAALARuARALAAKVRAABaAOYMAHAGCAN17AAAdcYAAAgUARPAd/UOImAAAADpACtyAAHAaf8QmAAA/AfMiUAAAdxKAuVu/AAAq9h/AAAnAJqhAGObrAATFAHZFRAMQAAAQBTIiAROAAJAALXm1CFAADlaAGAAAjJSaAjFAAvAq1oKAAAA2ioaAAArRAxxACcAlAhaBANaAEd/AnAAAkAgdANAEcDRAARPMYKAFIAApAAWUFOLAACAzsiIEfAAAQAAR//AAdCTNApcVAAA/ABTATAAOLRvuAAAAAXaUDRmHADAwAAYpuAGAAkQcIAATcDAqlAAbdAAbgJAAAkUAOHrAOHAOGTSAfAAbAAEAEAnwdcAQEAAYcAKXMATRAAvAAYHEM6hAAAJdAQQAAJWASA1LR/HAAzAABAIUqpEAAxhbAtVAUAAqAAqwPAlZA7ARAXDTj31AAqACMAoAAHAcd2bAhAZRAJOjAAdORAARUgAAIAA0zOAARYCAOMAAAiLndAKnAAAbHTAAAAgiQhAAcoaKRAKAAAxAOlyAKAAHTQAkAAYITAAVDVAFAaAARUAyXQASsAAAlTFcAVAbZWAAFAYTAD/wAgLAA4AKMADZKHAaYAzAAAXtASFYABthAGAhcAxAGAAGAsAojQApEAAmAG2AOA6xITUAEHA7AARAJDnWATA+UAAWiAAWmASAVEaFAHHAA9/IATFEAACCaAXAXBFAA/xAXbHAAiAcZLAAYW5GAXAPAdJAicA2ATOAhdXoAAAAGKMIAABAJIAOLAGAAhECIGHAJAAGAAVGPGAAARAAMEAXCACCAAbJAICAFIBGCAHAABACPAAHANJAOFKEAFACBAAAEEgUCAQGAJNGAALJCFAAHMAAQAUIADAJAMADPFACAANTDIAACDHAAKDCTIAAAPNAOBAEAEJACCHAJAIDFAIEAAKACMAFMAFCLAHAECdAEAAAERAAISOHMAADAKcCAGAHANCAAAFIJDBAAAPNPFAMLDAAAHGAIABACAUKADCAHUAAAEDAOFLIFAIAAJIAHAAAJOLMMMDACAAFGGNGKAAAFFARaBAADAAGLQPAAXNMNHAADSAFEABAJLBAFIAAEALJHGCCFAAAGEAAEgAAONGTIAATMAYAAFACKFIHEAAACAGBGGYRAAEAAACLCEALNAAAEAIANHAFCHAAGAAbXAACBGDAHAADANABAEAVoJIDAAPHAFHBKSAAAIACaEJAAAHAAOABJVMINAEUAAADGHLAFBAAAMAGQIAAIAEJFMADAACEAbBFAAAAAFECDBNAEABAADACCBIBHCAAAALFADAHAJAAJGAAFALECBMBAAIAKCGACAASIDBGCAAJACACAGBAGCDGFIAAAABBFBAECNAAECBARAAEGHFJACAAAMCBBDBAGAAAFAECCBACDJAACAAEJDAACADAFCACAKIBFFCEAAAAAACBCEEIAAAAAAACCFDBAACAGEAGDAAAADACCACDGEKAABAABDEFEAAIHAECFAAEABCEABAAABCBACBACBDAAABAABBAADAEEAGDDFJAAABACGAADGEGBAABABDAAACAEEBBABBAABCBCAFABAAABDBABBACCABBAAHAABABABAAAABEACCBBAEAAAABDEBAADDDBDAABDDACAAACBAABAACBBABBACACAABACBAAAAABADBAABBABABABAABABBCBABAAAAAABBCDBAAAAAAAAAAACBAAAAAAAAAAABAABAAACAAAAAABAAAAAAAAAAAABAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
    const EASTER_EGG_HIGH_ENERGY = 'WjADAAACACBBCAKAABACAQDAAADKABBCABLCEACACMAAACCQHBEAADbAAAEAEOABADBKAADCAAEDBCABAKAADAAEABBBCDLAACAEAKADBHAjAABAABBDDDEAFGABAABFAAADADLABABADDBAAAGEACBDACkAAAADDFDEAACCACAABAMADAACBDBABABLAAAADAKBBACADNAADDAMACABABhBACAACCDADAALBAAACAOADACBCLAAAABOABAACENAADADQVAAADEdABACAAMAABCDGKAAABBFAAADACNAAAACCCBAEAAQBDAAADJABCACSnCAADBDAABADDGADBACBGBAAABKAABBBAFAADAACKAABFEhICAFADCAAADCDKADAABNJAABAAbACCBBBKAAABANADACACRACABALQADBACoADDBAAJACDAEGJABDAELGAACHGTHAAAAHEDAJHJMAIAAHADCACEnFACMAJKEAADABBAIMAfFGAAMAAACAFLAAFBCAFNAHGAEDABAIAFAGAVAAGBEADLCAHADCACHAGGAGAGKSyAIAACAGIHANEAAAGAQDQBIIAAARAMEJHMAAAcZJAAEAAAHCPLHMAHLAFADAAKDDHOACAIAMAFAAFCAHbDAAABJGPAAAFDJDAGDDARKAIAGGCEAKCOAAAACHJJNDACAACScCAACAIHDGGAABZVAAACfOMVAFACAALAHAQEHAHAAABJKGAAGHHBEAHAVAALEGABAQNZUAKIANAAHAOMLAIOAHGCCGALAAAADAEJFKCRAGMGAAEHANAACJCHAVAGAABAACQOXMKMLIBEHAAAAIAECAMJNNEAFAAAJNHbAIAABGIAEHABSGAAEDBRAAAFADYLCQFAFIAOAAJAMAMcQPAJAUAQXAXFRHGCAAJADAUAAMaTDBIAAJARABGLIDFAAGAHLIAIAGCHAAFICHlAABAAJHCAGAARCCKDGNEAAAAAUWIFPAAVKAZKAPALDXAANDNAAFAlAOBJJCAAAEWbTAHAAAHACAICCAAAAEAKAOABCAALRDFLAACEAHBAaAGAAEAKAIEDAHQAACAUEBEAAILPDAHAADOAAGQAUJJLAAAIAbNAbAAEHAGPKAABTKAKAASWKABIQARARAAMCLGKALADAMLAJAANEJWIAAYMABAHAKGAIWLOGADACAGAQGARIKGAAAEEMASARAAPAKAJKNBMVJAAAAVKQHAACKANKAAAEAAEPRAOAdDWAOQFABAAAICIDHEADPCAAINNAVYKBEAAEAAGAKLRLMAADCDAAADFGEKAAAECFAHDAAAQIPeLLAJAAAEUADJLACBAFAABRCAADaEHAACAPASBHAGAKDHCAAAFALIAAAGAKDEAZAEADBAFGMAAHBNAAJAELDGEAAAHAKbCEAIABDABGAADCLARAAGAAGQBFJRAAHAANNAOAAEACEFAACCDKAAGNAEMAAGGDHHACAEAEEDAFAEcAAGDAFAKAFDEQDAAAGDDFAAACGKEACAAJEAAEFAFCGAABEKAQJGFQAAFFQBLAAARLAHADAJHAOAABHCKADABDAKAADFALFALACFAAGCIGAVAAEEADFAAHAATACKDALACAGGHBGAANEAGAADAJDABEFAAGEAGHOIXAAAAABABAABBBBAAFDAAMEGBCAJBASADWSAAFRAtmFAGHDAKAAAF/AEEFIAXAAASIAtADADEKOASKDA0AGAAAHEIFDAPsAAAAGNJMFAAALvBAADCEAEHFFAyAAIAHEHARALAwAADAHGPPABAAP2IAAABkIALFFK1AAAALFNNGABN1AAEAAGBWKALHDrAAAADNKADQME4AAFAFBfANAGG6AAEABJVADPHADoAAAGOCaLWAAA8AADBULXAZiDAoAHAAEARAICENjjACAGAkAKOAQYvAAHAMACHGHKAjAAGAQRMAEAAQP6FAAAAVDIBFUA6AAABIONAAIAHsCAJAJDFAAIAEByAABILNACKAGA0AAJAFFPEAARE/AAHACAGHASHCL1AAAHAHDANDAA2ABEHKKMAAAGAsAIHEAFeAHABFd5AAAEAKNAGENIAAOBPAAspAIIBAHAAANEOJAAADAePRGBAAGAHDAQ/AJHDGfAEAIES0AAQATPARHQKAAhAAAICOJADJAN3MAAADGaAKCALtKAABAGQKCAAJA4HAABSNAAIOAJkAAADCUCGAHAKzAEHAJFZAAAMIeoAAAAEIJFJBGA4AABAELCABEJAsAAAAJPGAIIAOR8AAABLcADIYAJpAAAAJAMDFDSA4ALCABAJKASSAGhAAAEJEDSA7AC8FMAANHeWABAErQAAABFUANRAIZ7AAAAXXAJMABDhAACAEHADTNOK2AAAAIMQAPEAAM5AFAGFDMAEFAI0AAAAHGWUMOAD2AAAANPIEAAGAI/JAAAPkICBFOAwAAAAOHRJNAAA7dDAAHIGAIFOANoAADAGMSLAAACqDAAAKJeALIAJaAALFAPPAADLCBAAFFJAMAAAGHAHAABAHCAIbEAALBAAAGKXZALhGL/GAAAKPAAVQAHsHAAABOlHILAA1AAIHAEpCAUADA/UAADAeHIAAEL/AACEABKEAAJB/lOAAAAPHHEAFAyAFAAIpZACAIA/JKAAADkCAJAH/ACGDAFZAIZALd/AFAAAeABNZFJ/AACABOdDAqBG/AEAAABwAFIGFR/CAAAGNAFAHAJ/IAIAACGFAGAK+AGFAHCVAA0AGC3GACAJfAJKAAE/AEAAGQtAESAQ/dAAAZFNEAgbAAmAAMHGlAAAeAM/HAADAWaDACAF5ABDAAHSAIAMAW/FAABCIGBHAAA4AABFDMcAADAF9AOLAFHcAAAEFQ/AAIAASJCDVDK/AAAACILJHfAN/AAIAEFsAAmJDJ/AAIKAgCAACACXBFAAKMAADCAMOKAEAAIHAAEGAKAGAMIAfAKUdAAKAIzAAYZPCAAKPADGAIAAHOMJAAcAJHAEDAAFCAIVNAMAKAAMHQAAWQABpEUABAAKNMAMGJAMAAAFIPAXAHFMNFIAAIAAKAJCGERAAAAMEMbALAFAHFAHCGAKDPAAAADFPIBAbRGMAAAEABGCAALOEXAAGeALWANJAANKAQHAAAADSbMNIAAAAAHMTHDAACAJFKAAFAAAHAFBDMHNADIAUcGDGAAAAAVbYGDAFCAAEAHAGCAZAIFCJAJBAAAKFDFHAAACAJEEACWFCBAMAAMXMARAFRAAFGACARKBUPAFVABCHACAABAFEMBGAAEAAGFWAFACONXMAGAWAMKADAANAOQWRAbADAADARJANAJDAJAAJCAGHHAALYEALDAWAcIGAAEJAJAAAMJCANEUAADAADQHFFFHAWDRAADAPAFCLAUCEGRFJAAAEAKFAPAGFKMAAAHAXXAAKKIFAAACAHRACIAAQAAFMAATNCAREDLAAAALEAEPKDDMAADFAGWAAADPNOADAAALBHAFKGGAAGAAaeAPALAQAAEAAHQOVABFAHACFAATCSFALAHDAAAJAJJFTAANAGIAACXAaGAFDDAABKAMAFBAKBLAFACARPAJHAAZALHAGECACBAAJALNAFAYAELAACJACAAHHFIXEFMBAABAADTAEFAJKAAAFEEIACEAFAPAEECAPYAJAAFHFADCAATBAEDABKAAECCVAAEDAAZLAHDAKJADEDBRAAHACITADDAAOIAAFAAHEAFACAGFEDABHNABIAAMAAJCAGHAAPHAAKAHJHAHAAAIAAPAEAFFNaGAABBDNAAQKAAIBALFALEAAHAAQMARAAAWOAOJWAAitSFAOMAAAC/JJAHFDMAAAIAh1LAAAMLAANqKAkAKAkAxAXPAAKwACFEAXJAAGAJSUASVHbfAAAFJAzLAAAALEFZWWAkAAWWFKglSAAAK1MAAFAYLALAADxBMCNAHAHAAEI/ADjXNAVAASEAOaAEEAAWNIAKAA5ASNSESSAAACKcAAdeabAACASFSKAAXAVdABjAKAqAAS4ONiASAAKaAGAAKPlAUAAAPdGLAFHjALGADJtMAAAOCCFFAVBUAADNAGAJANAIrpCAAJARLLDAJAxAUUcaJAAAEJA/PJAANLCAPYAHMeAXSAwhTRAAAO2VGAAHXXAMDAR2ALMACANAILKAkwAFAPEKAAKECEvAAGABGGHAKAA/ARXAUUWAAAAJN4AJaDWKAAIAYVAAAPTddJXAlAAAVAXOWAbDgUAASsAA/AAJGAIAAA/LAHHEAUDAHJCzAKDAAOaFJFAAeiFAQLWAAPEARO0AABAF+AAUVACrAADEAKEANACOo/ABAYJAACFWKBlAAQIPAcAAAKItARAAGPIAADAGT+AABEJLYAAQAA1LAACAHFKUOAAnAAIMRJAAADEMRxDAAAA7AIFKIAxAAAFAOKDAGGA/AAEIQg5AATGehCAADDAEUAAIIHbFAAAFZeAIKAUZAAEAiBiMJAAIU7KAAAYANESAAHjAACGGHACATOWxAAADNSyAAAAOL9EGAAFRKUABRA7FAAdVLBGAPAOdAADNAYXGAATIDgMDAAARASHAAA+SRAAPAJIJOAG4AAAKAAFJQLAATUAKUOAFAADRFA3HAANAtAAQFEAfAHHKACANXBRAAKHAAPXpBcANRAaGAACAAaKAChYTAAAABObCLQAHANAPAADCFEAEAEHAIAAACHADEFALRAABADHMAKGAAQCAFABPDAKGAAfAAGDAGRIAGGADAAGBAFPCAEAADOBDFAAKACABCELABAAAEGGADDDbAHAAAGHACBABDIADEFHAFADAQAGDGAAEALHAADBHJAABDAbJHBAAAACBDHEAJAAABGKEAACIAJABJAHLGAFCABKAFAJAIJAAAMCJFAHAACeAGHAFCCACACAMAABEADNBCCAACPBACFANAAEDDAMAAADAEQFBBACdAAABAKJACCAJEFAFACHHCAACACSAEABAANBCEAAPMADAACHCADDACbBEAAABICCEAAIAEBBAALDACDAGADDEAAKEABAAHLAFEAEeABAFAIAACACAELADAEEOHAAABBdAGAAEBLAABACQHFABAAQADAAACQAABACpHCAABANAECAAEJAABAAOKAAJIAKMAABCHHGAFACKKAAAFBGAAAAhJEAMBEAJAAIAGACKKAWGECADLAAJFAGGAHDAAAGEACAFCCABAHABDASAADGEABJFAADBAGGCAEEAADBGFfZHBAFAAFAIIHAACAALBEFIDAABAJHAEAJADAPSDAAGAEAABDKACIHAJAAAGACACGDABCDBBAADBDGAANBAABACBCGABABAFBCCEAGGADABDAEAGEEADAAACGAFDCABADAPAHAIAECCAFCACFNAAAAMEGKADABAAGBADFHACADBAACAACACEACAEBBJADBFAAAAAGIFABCACAABCCHDABDACAAACBDBCCABAACBDAGAABAACACBEABACABAEACAABAACECDAEBEEAABBAABCABAACACDABBAAAAECEABBAAAABBABBDBAAABACAAAAAADBACBAAABBAACAAAAECDAAABACDBCACABBAAAAAABAABACABBAAAABAAAABBBAAABABAAABAAAAAAAABCAAAAABAAAAAACABBAAAAAAAAABBBABAABAABAAAABABBABAAAAAAABAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
    const EASTER_EGG_FADE_MS = 900;
    const EASTER_EGG_START_TIMEOUT_MS = 10000;
    const CREDIT_FADE_MS = 350;
    const LOGO_TAPS_NEEDED = 5;
    const LOGO_TAP_RESET_MS = 2500;
    let logoTapCount = 0;
    let logoTapTimer = 0;
    let ytApiPromise = null;
    let ytPlayer = null;
    let easterEggActive = false;
    let easterEggShowing = false;
    let easterEggPlayStarted = false;
    let easterEggExiting = false;
    let easterEggRevealTime = 0;
    let easterEggExitStart = 0;
    let easterEggRaf = 0;
    let easterEggStartTimer = 0;
    let easterEggStartDelayTimer = 0;
    let easterEggLastVolume = 100;
    let creditCloseTimer = 0;
    let creditClosing = false;

    const warningEl = document.getElementById('epilepsy-warning');
    const easterEggHud = document.getElementById('easter-egg-hud');
    const playerHost = document.getElementById('easter-egg-player-host');
    const siivaCreditEl = document.getElementById('siiva-credit');

    function loadYouTubeApi() {
      if (window.YT && window.YT.Player) return Promise.resolve();
      if (ytApiPromise) return ytApiPromise;
      ytApiPromise = new Promise((resolve) => {
        const prevReady = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => {
          if (typeof prevReady === 'function') prevReady();
          resolve();
        };
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        tag.async = true;
        document.head.appendChild(tag);
      });
      return ytApiPromise;
    }

    function openEasterEggWarning() {
      if (easterEggActive || easterEggExiting) return;
      loadYouTubeApi();
      warningEl.hidden = false;
      document.getElementById('epilepsy-consent').focus();
    }

    function closeEasterEggWarning() {
      warningEl.hidden = true;
      logoTapCount = 0;
      clearTimeout(logoTapTimer);
    }

    function showSiivaCredit() {
      clearTimeout(creditCloseTimer);
      creditClosing = false;
      siivaCreditEl.hidden = false;
      siivaCreditEl.setAttribute('aria-hidden', 'false');
      void siivaCreditEl.offsetWidth;
      siivaCreditEl.classList.add('is-open');
      document.getElementById('siiva-credit-close').focus();
    }

    function closeSiivaCredit() {
      if (creditClosing || siivaCreditEl.hidden || !siivaCreditEl.classList.contains('is-open')) return;
      creditClosing = true;
      siivaCreditEl.classList.remove('is-open');
      siivaCreditEl.setAttribute('aria-hidden', 'true');
      clearTimeout(creditCloseTimer);
      creditCloseTimer = setTimeout(() => {
        siivaCreditEl.hidden = true;
        const pageFade = document.getElementById('page-fade');
        pageFade.classList.add('is-visible');
        creditCloseTimer = setTimeout(() => {
          finishEasterEgg();
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              pageFade.classList.remove('is-visible');
            });
          });
        }, 300);
      }, CREDIT_FADE_MS);
    }

    function hslToRgb(h, s, l) {
      h = ((h % 360) + 360) % 360;
      const c = (1 - Math.abs(2 * l - 1)) * s;
      const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
      const m = l - c / 2;
      let r = 0;
      let g = 0;
      let b = 0;
      if (h < 60) { r = c; g = x; }
      else if (h < 120) { r = x; g = c; }
      else if (h < 180) { g = c; b = x; }
      else if (h < 240) { g = x; b = c; }
      else if (h < 300) { r = x; b = c; }
      else { r = c; b = x; }
      return [
        Math.round((r + m) * 255),
        Math.round((g + m) * 255),
        Math.round((b + m) * 255),
      ];
    }

    function cleanupEasterEggShow() {
      cancelAnimationFrame(easterEggRaf);
      easterEggRaf = 0;
      clearTimeout(easterEggStartTimer);
      clearTimeout(easterEggStartDelayTimer);
      easterEggStartDelayTimer = 0;
      document.body.classList.remove('easter-egg-loading', 'reduce-motion');
      easterEggHud.hidden = true;
      if (ytPlayer) {
        try { ytPlayer.setVolume(0); } catch { /* ignore */ }
        try { ytPlayer.stopVideo(); } catch { /* ignore */ }
        try { ytPlayer.destroy(); } catch { /* ignore */ }
        ytPlayer = null;
      }
      playerHost.innerHTML = '';
      const flashEl = document.getElementById('easter-egg-flash');
      flashEl.style.background = '';
      const circles = document.querySelector('.circles');
      circles.style.filter = '';
      circles.style.removeProperty('opacity');
      circles.querySelectorAll('.circle1, .circle2, .circle3').forEach((el) => {
        el.style.transform = '';
        el.style.opacity = '';
      });
    }

    function enterCreditStage() {
      document.body.classList.add('easter-egg-credit');
      cleanupEasterEggShow();
      easterEggShowing = false;
      easterEggExiting = false;
      showSiivaCredit();
    }

    function finishEasterEgg() {
      clearTimeout(creditCloseTimer);
      creditClosing = false;
      cleanupEasterEggShow();
      easterEggActive = false;
      easterEggShowing = false;
      easterEggExiting = false;
      document.body.classList.remove('easter-egg', 'easter-egg-credit');
      syncThemeColors();
    }

    function revealEasterEggShow() {
      if (!easterEggActive || easterEggExiting || easterEggShowing) return;
      easterEggShowing = true;
      easterEggRevealTime = performance.now();
      clearTimeout(easterEggStartTimer);
      clearTimeout(easterEggStartDelayTimer);
      easterEggStartDelayTimer = 0;
      document.body.classList.remove('easter-egg-loading', 'reduce-motion', 'easter-egg-credit');
      document.body.classList.add('easter-egg');
      easterEggHud.hidden = false;
      easterEggLastVolume = 100;
      if (ytPlayer && typeof ytPlayer.setVolume === 'function') {
        try { ytPlayer.setVolume(100); } catch { /* ignore */ }
      }
    }

    function beginEasterEggShow() {
      if (!easterEggActive || easterEggRaf) return;

      const circles = document.querySelector('.circles');
      const c1 = circles.querySelector('.circle1');
      const c2 = circles.querySelector('.circle2');
      const c3 = circles.querySelector('.circle3');
      const flashEl = document.getElementById('easter-egg-flash');
      const accentHue = rgbToHsl(getActiveAccent()).h;
      const energyMap = new Uint8Array(128);
      for (let i = 0; i < EASTER_EGG_ENERGY_B64.length; i++) {
        energyMap[EASTER_EGG_ENERGY_B64.charCodeAt(i)] = i;
      }
      const sampleEnergy = (str, time) => {
        const idx = Math.min(str.length - 1, Math.max(0, Math.floor(time * EASTER_EGG_ENERGY_FPS)));
        return energyMap[str.charCodeAt(idx)] / 63;
      };
      const shapeEnergy = (value, threshold = 0.15) => {
        const shaped = Math.max(0, (value - threshold) / (1 - threshold));
        return Math.pow(shaped, 1.35);
      };
      let energyLow = 0;
      let energyMid = 0;
      let energyHigh = 0;
      let lastEnergyTime = performance.now();
      let lastPlaybackTime = 0;

      const tick = (now) => {
        if (!easterEggActive) return;
        const fade = easterEggExiting
          ? Math.max(0, 1 - (now - easterEggExitStart) / EASTER_EGG_FADE_MS)
          : 1;

        let t = 0;
        if (ytPlayer && typeof ytPlayer.getCurrentTime === 'function') {
          const ct = ytPlayer.getCurrentTime();
          if (typeof ct === 'number') {
            if (ct > 0) t = ct;
            if (!easterEggExiting) {
              const duration = typeof ytPlayer.getDuration === 'function' ? ytPlayer.getDuration() : 0;
              const restarted = lastPlaybackTime > 1 && ct + 1 < lastPlaybackTime;
              const finished = duration > 0 && ct >= duration - 0.25;
              if (restarted || finished) {
                try { ytPlayer.stopVideo(); } catch { /* ignore */ }
                stopEasterEgg();
              }
              lastPlaybackTime = ct;
            }
          }
        }

        const dt = Math.min(0.1, Math.max(0.001, (now - lastEnergyTime) / 1000));
        lastEnergyTime = now;
        const lowTarget = shapeEnergy(sampleEnergy(EASTER_EGG_LOW_ENERGY, t), 0.15);
        const midTarget = shapeEnergy(sampleEnergy(EASTER_EGG_MID_ENERGY, t), 0.12);
        const highTarget = shapeEnergy(sampleEnergy(EASTER_EGG_HIGH_ENERGY, t), 0.13);
        energyLow = Math.max(lowTarget, energyLow * Math.pow(0.02, dt / 0.45));
        energyMid = Math.max(midTarget, energyMid * Math.pow(0.02, dt / 0.36));
        energyHigh = Math.max(highTarget, energyHigh * Math.pow(0.02, dt / 0.22));
        const heavyPulse = energyLow;
        const beatPulse = energyMid;
        const treble = energyHigh;
        const downbeatPulse = energyLow * energyLow;

        const hue = (accentHue + t * 45 + energyMid * 40 + energyHigh * 35) % 360;
        const rgb1 = hslToRgb(hue, 1, 0.58);
        const rgb2 = hslToRgb((hue + 60) % 360, 1, 0.68);
        const rgb3 = hslToRgb((hue + 180) % 360, 1, 0.5);
        circles.style.setProperty('--glow-rgb-1', rgb1.join(', '));
        circles.style.setProperty('--glow-rgb-2', rgb2.join(', '));
        circles.style.setProperty('--glow-rgb-3', rgb3.join(', '));

        const revealProgress = easterEggShowing
          ? Math.min(1, Math.max(0, (now - easterEggRevealTime) / 350))
          : 0;
        const reveal = 1 - Math.pow(1 - revealProgress, 2);
        const level = fade * reveal;
        const breathe = 0.5 + 0.5 * Math.sin(t * 0.9);
        c1.style.transform = `translate3d(${Math.sin(t * 0.7) * 7 * level}vw, ${Math.cos(t * 0.55) * 5 * level}vh, 0) scale(${1 + (0.05 + heavyPulse * 0.45 + downbeatPulse * 0.2) * level})`;
        c1.style.opacity = ((0.45 + heavyPulse * 0.45) * level).toFixed(3);
        c2.style.transform = `translate3d(${Math.cos(t * 0.62) * 8 * level}vw, ${Math.sin(t * 0.75) * 6 * level}vh, 0) scale(${1 + beatPulse * 0.55 * level})`;
        c2.style.opacity = ((0.35 + beatPulse * 0.6) * level).toFixed(3);
        c3.style.transform = `translate3d(${Math.sin(t * 0.45) * 6 * level}vw, ${Math.cos(t * 0.4) * 5 * level}vh, 0) scale(${1 + (beatPulse * 0.3 + treble * 0.38 + heavyPulse * 0.06) * level})`;
        c3.style.opacity = ((0.3 + beatPulse * 0.35 + treble * 0.45) * level).toFixed(3);
        circles.style.filter = `brightness(${(0.85 + (downbeatPulse * 0.9 + heavyPulse * 0.35 + beatPulse * 0.5 + treble * 0.25 + breathe * 0.08) * level).toFixed(3)}) saturate(${(1 + 0.3 * level).toFixed(3)})`;

        const flashRgb = hslToRgb((hue + 190) % 360, 1, 0.56);
        const flashAlpha = Math.min(0.58, downbeatPulse * 0.42 + heavyPulse * 0.15 + beatPulse * 0.2 + treble * 0.1) * level;
        flashEl.style.background =
          `radial-gradient(circle at 50% 50%, rgba(${flashRgb.join(', ')}, ${flashAlpha.toFixed(3)}) 0%, ` +
          `rgba(${flashRgb.join(', ')}, ${(flashAlpha * 0.65).toFixed(3)}) 55%, ` +
          `rgba(${flashRgb.join(', ')}, ${(flashAlpha * 0.15).toFixed(3)}) 100%)`;

        if (easterEggExiting) {
          const volume = Math.round(fade * 100);
          if (volume !== easterEggLastVolume && ytPlayer && typeof ytPlayer.setVolume === 'function') {
            try { ytPlayer.setVolume(volume); } catch { /* ignore */ }
            easterEggLastVolume = volume;
          }
          if (fade <= 0.001) {
            enterCreditStage();
            return;
          }
        }

        easterEggRaf = requestAnimationFrame(tick);
      };
      tick(performance.now());
    }

    function startEasterEgg() {
      if (easterEggActive) return;
      warningEl.hidden = true;
      easterEggActive = true;
      easterEggShowing = false;
      easterEggPlayStarted = false;
      easterEggExiting = false;
      easterEggLastVolume = 100;
      document.body.classList.remove('easter-egg-credit');
      document.body.classList.add('easter-egg-loading', 'reduce-motion');
      playerHost.innerHTML = '<div id="easter-egg-player"></div>';
      beginEasterEggShow();

      easterEggStartTimer = setTimeout(() => {
        if (easterEggActive && !easterEggPlayStarted) finishEasterEgg();
      }, EASTER_EGG_START_TIMEOUT_MS);

      loadYouTubeApi().then(() => {
        if (!easterEggActive || easterEggExiting || ytPlayer) return;
        ytPlayer = new YT.Player('easter-egg-player', {
          width: 320,
          height: 180,
          videoId: EASTER_EGG_VIDEO_ID,
          playerVars: {
            autoplay: 1,
            controls: 0,
            loop: 0,
            playsinline: 1,
            rel: 0,
            modestbranding: 1,
            iv_load_policy: 3,
          },
          events: {
            onReady: (event) => {
              if (!easterEggActive) return;
              revealEasterEggShow();
              try {
                event.target.setVolume(100);
                event.target.playVideo();
              } catch { /* ignore */ }
            },
            onStateChange: (event) => {
              if (!easterEggActive || easterEggExiting) return;
              if (event.data === YT.PlayerState.PLAYING) {
                easterEggPlayStarted = true;
                clearTimeout(easterEggStartTimer);
                revealEasterEggShow();
              } else if (event.data === YT.PlayerState.ENDED && easterEggShowing) {
                try { event.target.stopVideo(); } catch { /* ignore */ }
                stopEasterEgg();
              }
            },
            onError: () => {
              if (easterEggActive && !easterEggPlayStarted) finishEasterEgg();
            },
          },
        });
      }).catch(() => {
        if (easterEggActive && !easterEggPlayStarted) finishEasterEgg();
      });
    }

    function stopEasterEgg() {
      if (!easterEggActive || easterEggExiting) return;
      if (!easterEggShowing) {
        finishEasterEgg();
        return;
      }
      easterEggExiting = true;
      easterEggExitStart = performance.now();
      easterEggHud.hidden = true;
    }

    document.getElementById('epilepsy-cancel').addEventListener('click', closeEasterEggWarning);
    document.getElementById('epilepsy-consent').addEventListener('click', startEasterEgg);
    document.getElementById('easter-egg-exit').addEventListener('click', stopEasterEgg);
    warningEl.addEventListener('click', (event) => {
      if (event.target === warningEl) closeEasterEggWarning();
    });
    document.getElementById('siiva-credit-close').addEventListener('click', closeSiivaCredit);
    siivaCreditEl.addEventListener('click', (event) => {
      if (event.target === siivaCreditEl) closeSiivaCredit();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || creditClosing) return;
      if (!siivaCreditEl.hidden) {
        closeSiivaCredit();
        return;
      }
      if (!warningEl.hidden) {
        closeEasterEggWarning();
        return;
      }
      if (easterEggActive) stopEasterEgg();
    });

    const heroLogo = document.querySelector('.hero');
    if (heroLogo) {
      heroLogo.addEventListener('click', () => {
        if (easterEggActive || easterEggExiting || !warningEl.hidden) return;
        logoTapCount++;
        clearTimeout(logoTapTimer);
        if (logoTapCount >= LOGO_TAPS_NEEDED) {
          logoTapCount = 0;
          openEasterEggWarning();
          return;
        }
        logoTapTimer = setTimeout(() => { logoTapCount = 0; }, LOGO_TAP_RESET_MS);
      });
    }

    function showStatsMessage(statsEl, message) {
      statsEl.innerHTML = `<div class="stats-message">${escapeHtml(message)}</div>`;
    }

    async function load() {
      const { data: { session } } = await sb.auth.getSession();
      if (!session) return;

      const loginBtn = document.getElementById('login');
      const previewPanel = document.getElementById('preview-panel');
      loginBtn.hidden = true;
      previewPanel.hidden = true;

      const providerToken =
        session.provider_token || sessionStorage.getItem('discord_provider_token');

      const statsEl = document.getElementById('stats');
      showStatsMessage(statsEl, 'Loading…');

      const { data, error } = await sb.functions.invoke('member-info', {
        body: { provider_token: providerToken },
      });

      if (error) {
        currentStatsData = null;
        document.body.classList.remove('has-stats');
        document.getElementById('share-widget').hidden = true;
        document.getElementById('share-status').textContent = '';
        loginBtn.hidden = false;
        previewPanel.hidden = false;
        let body = data;
        try {
          if (!body && error.context?.body) {
            body = await new Response(error.context.body).json();
          }
        } catch { /* ignore */ }

        if (body?.error === 'discord_login_required') {
          showStatsMessage(statsEl, 'Please log in with Discord to view your stats.');
        } else if (body?.error === 'not_linked') {
          showStatsMessage(statsEl, 'Your Discord account could not be resolved.');
        } else if (body?.error === 'Not logged in') {
          showStatsMessage(statsEl, 'Please log in.');
        } else {
          showStatsMessage(statsEl, 'Something went wrong.');
          console.error(error, body);
        }
        return;
      }

      if (!data) {
        currentStatsData = null;
        document.body.classList.remove('has-stats');
        document.getElementById('share-widget').hidden = true;
        document.getElementById('share-status').textContent = '';
        loginBtn.hidden = false;
        previewPanel.hidden = false;
        showStatsMessage(statsEl, 'Something went wrong.');
        return;
      }

      currentStatsData = data;
      document.body.classList.add('has-stats');
      document.getElementById('share-widget').hidden = false;
      document.getElementById('share-status').textContent = '';

      const notice = providerToken
        ? ''
        : '<div class="notice">Session expired — <a href="#" id="relogin">log in with Discord again</a> to refresh this data.</div>';

      applyMembershipTheme(data.tier, data.is_booster);
      statsEl.innerHTML = `<div class="card-grain" aria-hidden="true"></div>${renderProfile(data)}${renderStats(data)}${notice}`;

      const relogin = document.getElementById('relogin');
      if (relogin) {
        relogin.addEventListener('click', (e) => {
          e.preventDefault();
          sessionStorage.removeItem('discord_provider_token');
          loginBtn.click();
        });
      }
    }
    load();
