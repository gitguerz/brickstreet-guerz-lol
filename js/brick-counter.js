/* Brickstreet Delicatessen — 3-Shift Counter Switcher, Crew Lunch Tally, Live NY Hours & Drawer */
(function () {
  const SHIFT_PALETTES = {
    breakfast: 0,
    deli: 1,
    hotbar: 2
  };

  const crewOrder = {};
  let motionPaused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const tabs = Array.from(document.querySelectorAll('[data-shift-tab]'));
  const panels = Array.from(document.querySelectorAll('[data-shift-panel]'));
  const crewText = document.getElementById('crew-tally-text');
  const copyCrewBtn = document.getElementById('copy-crew-btn');
  const clearCrewBtn = document.getElementById('clear-crew-btn');
  const crewFeedback = document.getElementById('crew-feedback');

  function activateShift(shiftKey, emitBurst) {
    tabs.forEach((tab) => {
      const selected = tab.dataset.shiftTab === shiftKey;
      tab.setAttribute('aria-selected', String(selected));
    });
    panels.forEach((panel) => {
      panel.hidden = panel.dataset.shiftPanel !== shiftKey;
    });
    if (emitBurst) {
      window.dispatchEvent(
        new CustomEvent('brick:shift-change', {
          detail: { shift: shiftKey, palette: SHIFT_PALETTES[shiftKey] || 0 }
        })
      );
    }
  }

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      activateShift(tab.dataset.shiftTab, true);
    });
  });

  function buildCrewSummary() {
    const entries = Object.entries(crewOrder).filter(([, qty]) => qty > 0);
    if (!entries.length) {
      return 'No items tallied yet — tap + next to any sandwich or hot-bar plate to build a solo or crew call-in list.';
    }
    const total = entries.reduce((sum, [, qty]) => sum + qty, 0);
    const list = entries.map(([name, qty]) => `${qty}× ${name}`).join(', ');
    return `${total} item${total === 1 ? '' : 's'} ready to call in: ${list}.`;
  }

  function renderCrew() {
    if (crewText) crewText.textContent = buildCrewSummary();
    document.querySelectorAll('[data-qty-display]').forEach((el) => {
      const item = el.dataset.qtyDisplay;
      el.textContent = String(crewOrder[item] || 0);
    });
  }

  document.querySelectorAll('[data-qty-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = btn.dataset.itemName;
      const delta = btn.dataset.qtyAction === 'inc' ? 1 : -1;
      const next = Math.max(0, (crewOrder[item] || 0) + delta);
      crewOrder[item] = next;
      if (crewFeedback) crewFeedback.textContent = '';
      renderCrew();
      if (delta > 0) {
        const activeTab = tabs.find((t) => t.getAttribute('aria-selected') === 'true');
        const shiftKey = activeTab ? activeTab.dataset.shiftTab : 'deli';
        window.dispatchEvent(
          new CustomEvent('brick:shift-change', {
            detail: { shift: shiftKey, palette: SHIFT_PALETTES[shiftKey] || 1 }
          })
        );
      }
    });
  });

  if (copyCrewBtn) {
    copyCrewBtn.addEventListener('click', async () => {
      const entries = Object.entries(crewOrder).filter(([, qty]) => qty > 0);
      if (!entries.length) {
        if (crewFeedback) crewFeedback.textContent = 'Tap + on at least one item first, or call 845-561-0178 directly.';
        return;
      }
      const list = entries.map(([name, qty]) => `${qty}x ${name}`).join(', ');
      const script = `Hi Brickstreet! Can I place a pickup order for: ${list}?`;
      try {
        await navigator.clipboard.writeText(script);
        if (crewFeedback) crewFeedback.textContent = 'Crew order copied — call (845) 561-0178 to place it.';
      } catch (_) {
        if (crewFeedback) crewFeedback.textContent = 'Read the tally above when you call (845) 561-0178.';
      }
    });
  }

  if (clearCrewBtn) {
    clearCrewBtn.addEventListener('click', () => {
      Object.keys(crewOrder).forEach((k) => {
        crewOrder[k] = 0;
      });
      if (crewFeedback) crewFeedback.textContent = 'Tally cleared.';
      renderCrew();
    });
  }

  // Live NY Open / Closed Status + Smart Default Shift
  // Mon–Fri: 6:30 AM – 6:00 PM | Sat: 7:00 AM – 3:00 PM | Sun: Closed
  function updateHoursAndShift(setInitialShift) {
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York',
      weekday: 'short',
      hour: 'numeric',
      minute: 'numeric',
      hour12: false
    }).formatToParts(now);

    const map = {};
    parts.forEach((p) => {
      map[p.type] = p.value;
    });

    const dayName = map.weekday || 'Mon';
    const hour = parseInt(map.hour || '0', 10) % 24;
    const minute = parseInt(map.minute || '0', 10);
    const mins = hour * 60 + minute;

    const isSun = dayName === 'Sun';
    const isSat = dayName === 'Sat';
    const openMins = isSat ? 7 * 60 : 6 * 60 + 30;
    const closeMins = isSat ? 15 * 60 : 18 * 60;
    const isOpen = !isSun && mins >= openMins && mins < closeMins;

    document.querySelectorAll('[data-status-pill]').forEach((pill) => {
      pill.classList.toggle('is-open', isOpen);
      const label = pill.querySelector('[data-status-text]');
      if (label) {
        if (isOpen) {
          label.textContent = isSat ? 'Open · Til 3 PM' : 'Open · Til 6 PM';
        } else if (isSun) {
          label.textContent = 'Closed · Mon 6:30 AM';
        } else if (mins < openMins) {
          label.textContent = isSat ? 'Opens 7:00 AM' : 'Opens 6:30 AM';
        } else {
          label.textContent = dayName === 'Fri' ? 'Closed · Sat 7 AM' : 'Closed · 6:30 AM';
        }
      }
    });

    document.querySelectorAll('[data-day]').forEach((row) => {
      row.classList.toggle('is-today', row.dataset.day === dayName);
    });

    if (setInitialShift) {
      const defaultShift = mins < 10 * 60 + 30 ? 'breakfast' : 'deli';
      activateShift(defaultShift, false);
    }
  }

  // Synced Pause Motion buttons
  const motionButtons = Array.from(document.querySelectorAll('[data-motion-toggle]'));
  function syncMotionUI() {
    motionButtons.forEach((btn) => {
      btn.setAttribute('aria-pressed', String(motionPaused));
      btn.textContent = motionPaused ? 'Resume motion' : 'Pause motion';
    });
  }

  motionButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      motionPaused = !motionPaused;
      syncMotionUI();
      window.dispatchEvent(
        new CustomEvent('brick:motion-toggle', { detail: { paused: motionPaused } })
      );
    });
  });

  // Accessible mobile disclosure drawer
  const menuBtn = document.getElementById('mobile-menu-btn');
  const drawer = document.getElementById('mobile-drawer');
  if (menuBtn && drawer) {
    menuBtn.addEventListener('click', () => {
      const expanded = menuBtn.getAttribute('aria-expanded') === 'true';
      menuBtn.setAttribute('aria-expanded', String(!expanded));
      drawer.hidden = expanded;
      menuBtn.textContent = expanded ? 'Menu' : 'Close';
    });

    drawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        menuBtn.setAttribute('aria-expanded', 'false');
        drawer.hidden = true;
        menuBtn.textContent = 'Menu';
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !drawer.hidden) {
        menuBtn.setAttribute('aria-expanded', 'false');
        drawer.hidden = true;
        menuBtn.textContent = 'Menu';
        menuBtn.focus();
      }
    });
  }

  renderCrew();
  updateHoursAndShift(true);
  syncMotionUI();
  setInterval(() => updateHoursAndShift(false), 60000);
})();
