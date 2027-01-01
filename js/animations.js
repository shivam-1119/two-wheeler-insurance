/* ============================================================================
   RideShield — Vanilla JS Animation Engine
   Features:
     - Animated Login Geometric Canvas (Navy + Amber connected network)
     - Easing KPI Number Counters & Currency Tickers
     - Staggered Scroll-Reveal (IntersectionObserver)
     - Interactive Button Ripple Effect
     - Sliding Sidebar Active Indicator
     - Animated SVG Bar Chart & Donut Chart Builders
     - Smooth Toast Notifications
   ============================================================================ */

(function (global) {
  'use strict';

  const prefersReduced = () =>
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* --------------------------------------------------------------------------
     1. Animated Login Background Canvas
  -------------------------------------------------------------------------- */
  let canvasRaf = null;

  function startLoginCanvas() {
    const canvas = document.getElementById('loginCanvas');
    if (!canvas || prefersReduced()) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    const nodes = [];
    const COUNT = 34;

    function resize() {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener('resize', resize);

    for (let i = 0; i < COUNT; i++) {
      nodes.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.45,
        vy: (Math.random() - 0.5) * 0.45,
        r: Math.random() * 2.6 + 1.5,
        amber: i % 4 === 0,
      });
    }

    function tick() {
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        a.x += a.vx;
        a.y += a.vy;
        if (a.x < 0 || a.x > width) a.vx *= -1;
        if (a.y < 0 || a.y > height) a.vy *= -1;

        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 150) {
            const alpha = (1 - dist / 150) * 0.22;
            ctx.strokeStyle = a.amber || b.amber
              ? `rgba(245, 158, 11, ${alpha})`
              : `rgba(255, 255, 255, ${alpha * 0.7})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }

        ctx.fillStyle = a.amber ? 'rgba(245, 158, 11, 0.78)' : 'rgba(255, 255, 255, 0.42)';
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
        ctx.fill();
      }

      canvasRaf = requestAnimationFrame(tick);
    }

    stopLoginCanvas();
    tick();
  }

  function stopLoginCanvas() {
    if (canvasRaf) {
      cancelAnimationFrame(canvasRaf);
      canvasRaf = null;
    }
  }

  /* --------------------------------------------------------------------------
     2. Animated Counter (supports integer & INR currency)
  -------------------------------------------------------------------------- */
  function animateValue(el, endVal, { duration = 700, prefix = '', suffix = '', format = 'number' } = {}) {
    if (!el) return;
    const startVal = Number(el.dataset.currentVal) || 0;
    const target = Number(endVal) || 0;
    el.dataset.currentVal = String(target);

    if (prefersReduced()) {
      el.textContent = format === 'inr'
        ? prefix + Math.round(target).toLocaleString('en-IN') + suffix
        : prefix + Math.round(target).toLocaleString('en-IN') + suffix;
      return;
    }

    const startTime = performance.now();
    function frame(now) {
      const progress = Math.min(1, (now - startTime) / duration);
      // Ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = startVal + (target - startVal) * eased;
      el.textContent = prefix + Math.round(current).toLocaleString('en-IN') + suffix;
      if (progress < 1) {
        requestAnimationFrame(frame);
      }
    }
    requestAnimationFrame(frame);
  }

  function runCounters(root = document) {
    root.querySelectorAll('[data-count]').forEach((el) => {
      const target = Number(el.dataset.count) || 0;
      const isInr = el.dataset.format === 'inr';
      animateValue(el, target, {
        duration: 750,
        prefix: isInr ? '₹' : '',
        format: isInr ? 'inr' : 'number',
      });
    });
  }

  /* --------------------------------------------------------------------------
     3. Staggered Scroll Reveal (IntersectionObserver)
  -------------------------------------------------------------------------- */
  let revealObserver = null;

  function observeReveals(root = document) {
    const items = root.querySelectorAll('.reveal');
    if (!items.length) return;

    if (prefersReduced() || !('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    if (revealObserver) revealObserver.disconnect();
    revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -20px 0px' }
    );

    items.forEach((el, idx) => {
      el.style.transitionDelay = `${Math.min(idx * 55, 320)}ms`;
      revealObserver.observe(el);
    });
  }

  /* --------------------------------------------------------------------------
     4. Sliding Sidebar Active Indicator
  -------------------------------------------------------------------------- */
  function moveNavIndicator(navContainer, activeBtn, indicator) {
    if (!navContainer || !activeBtn || !indicator) return;
    const navRect = navContainer.getBoundingClientRect();
    const btnRect = activeBtn.getBoundingClientRect();
    if (!btnRect.height) return;
    const y = btnRect.top - navRect.top + navContainer.scrollTop;
    indicator.style.height = `${btnRect.height}px`;
    indicator.style.transform = `translateY(${y}px)`;
    indicator.style.opacity = '1';
  }

  /* --------------------------------------------------------------------------
     5. Button Ripple Delegation
  -------------------------------------------------------------------------- */
  function initRipples() {
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('.ripple');
      if (!btn || prefersReduced()) return;
      const rect = btn.getBoundingClientRect();
      const wave = document.createElement('span');
      const size = Math.max(rect.width, rect.height);
      wave.className = 'ripple-wave';
      wave.style.width = `${size}px`;
      wave.style.height = `${size}px`;
      wave.style.left = `${e.clientX - rect.left - size / 2}px`;
      wave.style.top = `${e.clientY - rect.top - size / 2}px`;
      btn.appendChild(wave);
      setTimeout(() => wave.remove(), 600);
    });
  }

  /* --------------------------------------------------------------------------
     6. Animated SVG Bar Chart (Strict 2-Color Palette)
  -------------------------------------------------------------------------- */
  function renderBarChart(container, data) {
    if (!container) return;
    const W = 540;
    const H = 220;
    const padL = 44;
    const padR = 14;
    const padT = 18;
    const padB = 34;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;
    const maxVal = Math.max(1000, ...data.map((d) => d.value));
    const barGap = 16;
    const barW = Math.max(18, (innerW - barGap * (data.length - 1)) / data.length);

    let gridSvg = '';
    for (let i = 0; i <= 3; i++) {
      const y = padT + (innerH / 3) * i;
      const v = Math.round(maxVal - (maxVal / 3) * i);
      gridSvg += `
        <line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="#E7EEF4" stroke-width="1" />
        <text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="10.5" fill="#4C7091">${v >= 1000 ? (v / 1000).toFixed(v % 1000 === 0 ? 0 : 1) + 'k' : v}</text>
      `;
    }

    const barsSvg = data
      .map((d, idx) => {
        const h = Math.max(6, (d.value / maxVal) * innerH);
        const x = padL + idx * (barW + barGap);
        const y = padT + innerH - h;
        const fill = d.highlight ? '#D97706' : '#0F2942';
        return `
          <g>
            <rect class="svg-bar-rect" style="animation-delay:${idx * 70}ms"
              x="${x}" y="${y}" width="${barW}" height="${h}" rx="7" fill="${fill}">
              <title>${d.label}: ₹${Math.round(d.value).toLocaleString('en-IN')}</title>
            </rect>
            <text x="${x + barW / 2}" y="${H - 12}" text-anchor="middle" font-size="11" font-weight="600" fill="#4C7091">${d.label}</text>
            <text x="${x + barW / 2}" y="${y - 6}" text-anchor="middle" font-size="10" font-weight="700" fill="${fill}">₹${Math.round(d.value / 1000)}k</text>
          </g>
        `;
      })
      .join('');

    container.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Premium distribution bar chart">${gridSvg}${barsSvg}</svg>`;
  }

  /* --------------------------------------------------------------------------
     7. Animated SVG Donut Chart (Strict 2-Color Palette)
  -------------------------------------------------------------------------- */
  function renderDonutChart(container, segments, centerTitle, centerSub) {
    if (!container) return;
    const total = segments.reduce((sum, s) => sum + s.value, 0) || 1;
    const size = 168;
    const stroke = 22;
    const radius = (size - stroke) / 2;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;

    const circles = segments
      .map((seg) => {
        const frac = seg.value / total;
        const dash = frac * circumference;
        const svg = `
          <circle class="svg-donut-seg"
            cx="${size / 2}" cy="${size / 2}" r="${radius}"
            fill="none" stroke="${seg.color}" stroke-width="${stroke}"
            stroke-dasharray="${dash} ${circumference - dash}"
            stroke-dashoffset="${-offset}"
            data-target-offset="${-offset}"
            transform="rotate(-90 ${size / 2} ${size / 2})" />
        `;
        offset += dash;
        return svg;
      })
      .join('');

    const legend = segments
      .map(
        (s) => `
        <div class="legend-row">
          <span class="legend-label">
            <span class="legend-swatch" style="background:${s.color}"></span>
            <span>${s.label}</span>
          </span>
          <strong>${s.value} (${Math.round((s.value / total) * 100)}%)</strong>
        </div>`
      )
      .join('');

    container.innerHTML = `
      <div class="donut-layout">
        <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="max-width:${size}px" role="img" aria-label="${centerTitle}">
          <circle cx="${size / 2}" cy="${size / 2}" r="${radius}" fill="none" stroke="#E7EEF4" stroke-width="${stroke}" />
          ${circles}
          <text x="${size / 2}" y="${size / 2 - 4}" text-anchor="middle" font-size="22" font-weight="800" fill="#0F2942">${centerTitle}</text>
          <text x="${size / 2}" y="${size / 2 + 16}" text-anchor="middle" font-size="11" font-weight="600" fill="#4C7091">${centerSub}</text>
        </svg>
        <div class="donut-legend">${legend}</div>
      </div>
    `;
  }

  /* --------------------------------------------------------------------------
     8. Toast Notification
  -------------------------------------------------------------------------- */
  function toast(message) {
    const stack = document.getElementById('toastStack');
    if (!stack) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `<span class="toast-dot"></span><span>${global.RSData.escapeHtml(message)}</span>`;
    stack.appendChild(el);
    setTimeout(() => {
      el.classList.add('toast-out');
      setTimeout(() => el.remove(), 260);
    }, 3200);
  }

  global.RSAnim = {
    startLoginCanvas,
    stopLoginCanvas,
    animateValue,
    runCounters,
    observeReveals,
    moveNavIndicator,
    initRipples,
    renderBarChart,
    renderDonutChart,
    toast,
  };
})(window);
