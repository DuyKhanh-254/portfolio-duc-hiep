(() => {
  /* menu Start */
  const btn = document.querySelector('.start > button');
  const menu = document.getElementById('smenu');
  if (btn && menu) {
    const set = (open) => { menu.classList.toggle('is-open', open); btn.setAttribute('aria-expanded', String(open)); };
    btn.addEventListener('click', (e) => { e.stopPropagation(); set(!menu.classList.contains('is-open')); });
    menu.addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
    document.addEventListener('click', (e) => { if (!e.target.closest('.start')) set(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { set(false); btn.focus(); } });
  }

  /* đồng hồ */
  const clock = document.getElementById('clock');
  if (clock) {
    const tick = () => { clock.textContent = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false }); };
    tick(); setInterval(tick, 20000);
  }

  /* chỉ tải PDF khi mở mục "Xem bản PDF" */
  document.querySelectorAll('details.pdf').forEach((d) => {
    d.addEventListener('toggle', () => {
      const box = d.querySelector('[data-pdf]');
      if (!d.open || !box || box.dataset.loaded) return;
      box.dataset.loaded = '1';
      const src = box.dataset.pdf;
      const obj = document.createElement('object');
      obj.type = 'application/pdf';
      obj.data = src + '#toolbar=1&navpanes=0&view=FitH';
      obj.setAttribute('aria-label', box.dataset.title || 'Báo cáo PDF');
      obj.innerHTML = '<div class="pdf__fb"><p>Trình duyệt không hiển thị được PDF ngay trên trang.</p><a class="btn" href="' + src + '" target="_blank" rel="noopener">Mở bản PDF</a></div>';
      box.appendChild(obj);
      const ph = box.querySelector('.pdf__ph'); if (ph) ph.remove();
    });
  });
})();

/* ===== âm thanh pixel 8-bit (Web Audio, không cần file) ===== */
(() => {
  const btn = document.getElementById('snd');
  let on = localStorage.getItem('snd') !== 'off';
  let ctx = null;
  const NOTE = { c5: 523.25, e5: 659.25, g5: 783.99, a5: 880, c6: 1046.5, e6: 1318.5, g6: 1568, g4: 392, c4: 261.63 };

  const paint = () => {
    if (!btn) return;
    btn.setAttribute('aria-pressed', String(on));
    btn.querySelector('em').textContent = on ? 'ON' : 'OFF';
    btn.setAttribute('aria-label', on ? 'Âm thanh pixel: đang bật. Bấm để tắt' : 'Âm thanh pixel: đang tắt. Bấm để bật');
  };
  const audio = () => {
    if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ctx = new AC(); }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  };
  /* phát chuỗi nốt: [[tên nốt, độ dài giây], ...] */
  const play = (seq, vol = 0.05, type = 'square') => {
    if (!on) return;
    const a = audio();
    if (!a || a.state === 'closed') return;
    let t = a.currentTime + 0.01;
    seq.forEach(([n, d]) => {
      const f = NOTE[n];
      if (f) {
        const o = a.createOscillator(), g = a.createGain();
        o.type = type; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(g); g.connect(a.destination);
        o.start(t); o.stop(t + d + 0.02);
      }
      t += d * 0.9;
    });
  };
  const SND = {
    click: () => play([['e6', 0.05], ['g6', 0.07]], 0.045),
    open: () => play([['c5', 0.06], ['g5', 0.06], ['c6', 0.1]], 0.05),
    section: (i) => play([[['c5', 'e5', 'g5', 'a5'][i % 4], 0.06], [['g5', 'a5', 'c6', 'e6'][i % 4], 0.06], [['e6', 'g6', 'e6', 'c6'][i % 4], 0.09]], 0.04),
    page: () => play([['c5', 0.08], ['e5', 0.08], ['g5', 0.08], ['c6', 0.16]], 0.05),
    off: () => play([['g5', 0.06], ['c5', 0.12]], 0.04),
  };
  paint();

  if (btn) btn.addEventListener('click', () => {
    if (on) { SND.off(); on = false; } else { on = true; SND.click(); }
    localStorage.setItem('snd', on ? 'on' : 'off'); paint();
  });

  /* bấm nút, link, menu → tiếng "tít" */
  document.addEventListener('click', (e) => {
    if (e.target.closest('#snd')) return;
    if (e.target.closest('.start > button')) { setTimeout(() => { if (document.getElementById('smenu').classList.contains('is-open')) SND.open(); else SND.click(); }, 0); return; }
    if (e.target.closest('a, button, summary')) SND.click();
  });

  /* mở trang: tiếng khởi động (phát ngay nếu trình duyệt cho phép, không thì ở lần chạm đầu tiên) */
  let played = false;
  const startUp = () => { if (played) return; played = true; SND.page(); };
  if (on && navigator.userActivation && navigator.userActivation.hasBeenActive) startUp();
  const first = () => { startUp(); ['pointerdown', 'keydown', 'touchstart'].forEach((ev) => removeEventListener(ev, first)); };
  ['pointerdown', 'keydown', 'touchstart'].forEach((ev) => addEventListener(ev, first, { passive: true }));

  /* cuộn tới mỗi section → "tít tít tít" (mỗi section một lần; các section đã thấy ngay lúc mở trang thì im) */
  const secs = [...document.querySelectorAll('main > section, main > article, main > nav')];
  if ('IntersectionObserver' in window && secs.length) {
    const t0 = performance.now(); let last = 0; let idx = 0;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        const now = performance.now();
        if (now - t0 < 600 || now - last < 500) return;
        last = now; SND.section(idx++);
      });
    }, { threshold: 0.3 });
    secs.forEach((s) => io.observe(s));
  }
})();
