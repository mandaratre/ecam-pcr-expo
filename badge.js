// Badge PDF renderer (jsPDF + qrcode-generator). One badge per page, sized for the badge printer.
(function () {
  const CFG = window.APP_CONFIG;
  const PT = 0.3528; // mm per point
  const imgCache = new Map();

  function loadImage(url, rot) {
    if (!url) return Promise.resolve(null);
    rot = ((Number(rot) || 0) % 360 + 360) % 360; // 0, 90, 180 or 270 (clockwise)
    const key = url + '|' + rot;
    if (imgCache.has(key)) return imgCache.get(key);
    const p = new Promise(resolve => {
      const img = new Image();
      img.onload = () => {
        try {
          const iw = img.naturalWidth, ih = img.naturalHeight, side = rot === 90 || rot === 270;
          const c = document.createElement('canvas');
          c.width = side ? ih : iw;
          c.height = side ? iw : ih;
          const g = c.getContext('2d');
          if (rot) { g.translate(c.width / 2, c.height / 2); g.rotate(rot * Math.PI / 180); g.translate(-iw / 2, -ih / 2); }
          g.drawImage(img, 0, 0);
          resolve({ data: c.toDataURL('image/png'), w: c.width, h: c.height });
        } catch (e) {
          resolve(null); // e.g. page opened from file:// – fall back to placeholder
        }
      };
      img.onerror = () => resolve(null);
      img.src = url;
    });
    imgCache.set(key, p);
    return p;
  }

  async function loadAssets() {
    const L = CFG.LOGOS;
    const [left, right, header, org] = await Promise.all([loadImage(L.left, L.rotate), loadImage(L.right, L.rotate), loadImage(L.headerImage), loadImage(L.orgBanner)]);
    return { left, right, header, org };
  }

  function drawFit(doc, img, x, y, w, h, align) {
    const s = Math.min(w / img.w, h / img.h);
    const dw = img.w * s, dh = img.h * s;
    const dx = align === 'left' ? x : align === 'right' ? x + w - dw : x + (w - dw) / 2;
    doc.addImage(img.data, 'PNG', dx, y + (h - dh) / 2, dw, dh, undefined, 'FAST');
  }

  function placeholder(doc, x, y, w, h, k) {
    doc.setDrawColor(170);
    doc.setLineDashPattern([1 * k, 1 * k], 0);
    doc.circle(x + w / 2, y + h / 2, Math.min(w, h) / 2, 'S');
    doc.setLineDashPattern([], 0);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6 * k);
    doc.setTextColor(150);
    doc.text('LOGO', x + w / 2, y + h / 2 + 1 * k, { align: 'center' });
  }

  // Largest font size (<= start) at which text fits maxLines lines in maxW.
  function fit(doc, text, maxW, start, min, maxLines) {
    const words = String(text).split(/\s+/);
    for (let s = start; s >= min; s -= 0.5) {
      doc.setFontSize(s);
      if (words.some(w => doc.getTextWidth(w) > maxW)) continue; // never break inside a word
      const lines = doc.splitTextToSize(text, maxW);
      if (lines.length <= maxLines) return { lines, size: s };
    }
    doc.setFontSize(min);
    const lines = doc.splitTextToSize(text, maxW).slice(0, maxLines);
    return { lines, size: min };
  }

  function drawQr(doc, text, x, y, size) {
    const qr = qrcode(0, 'M');
    qr.addData(String(text));
    qr.make();
    const n = qr.getModuleCount();
    const quiet = 2;
    const cs = size / (n + quiet * 2);
    doc.setFillColor(255, 255, 255);
    doc.rect(x, y, size, size, 'F');
    doc.setFillColor(0, 0, 0);
    for (let r = 0; r < n; r++) {
      let c = 0;
      while (c < n) {
        if (!qr.isDark(r, c)) { c++; continue; }
        const start = c;
        while (c < n && qr.isDark(r, c)) c++;
        doc.rect(x + (start + quiet) * cs, y + (r + quiet) * cs, (c - start) * cs + 0.02, cs + 0.02, 'F');
      }
    }
  }

  function hex(doc, color, kind) {
    const v = color.replace('#', '');
    const rgb = [0, 2, 4].map(i => parseInt(v.substr(i, 2), 16));
    if (kind === 'fill') doc.setFillColor(...rgb);
    else if (kind === 'draw') doc.setDrawColor(...rgb);
    else doc.setTextColor(...rgb);
  }

  function render(doc, rec, assets) {
    const B = CFG.BADGE, E = CFG.EVENT;
    const W = B.widthMm, H = B.heightMm;
    const k = Math.min(W / 100, H / 150); // layout designed on 100 x 150 mm
    let slack = Math.max(0, H - 150 * k); // spare height on taller-shaped labels (e.g. 3 x 5 in)
    const M = 6 * k;
    const cx = W / 2;
    let y = 10 * k; // keep clear for lanyard slot

    // ---------- organiser banner (Marathi text, full width at the very top) ----------
    if (assets.org) {
      const bh = W * assets.org.h / assets.org.w;
      doc.addImage(assets.org.data, 'PNG', 0, 0, W, bh, undefined, 'FAST');
      const ny = bh + 3.5 * k;
      slack = Math.max(0, slack - Math.max(0, ny - y));
      y = ny;
    }

    // ---------- header: logos + event title ----------
    if (assets.header) {
      drawFit(doc, assets.header, M, y, W - 2 * M, 34 * k);
      y += 37 * k;
    } else {
      const L = 17 * k;
      if (assets.left) drawFit(doc, assets.left, M, y, L, L, 'left'); else if (CFG.LOGOS.left) placeholder(doc, M, y, L, L, k);
      if (assets.right) drawFit(doc, assets.right, W - M - L, y, L, L, 'right'); else if (CFG.LOGOS.right) placeholder(doc, W - M - L, y, L, L, k);

      const tw = W - 2 * M - 2 * L - 4 * k;
      doc.setFont('helvetica', 'bold');
      hex(doc, B.accent);
      const t = fit(doc, E.title, tw, 22 * k, 12 * k, 1);
      doc.text(t.lines, cx, y + 7.5 * k, { align: 'center' });
      hex(doc, B.blue);
      const st = fit(doc, E.subtitle, tw, 16 * k, 9 * k, 1);
      doc.text(st.lines, cx, y + 14 * k, { align: 'center' });

      y += L + 2.5 * k;
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(40);
      const tg = fit(doc, E.tagline, W - 2 * M, 10 * k, 6 * k, 1);
      doc.text(tg.lines, cx, y + 2.5 * k, { align: 'center' });
      if (E.strapline) {
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(70);
        const sl = fit(doc, E.strapline.toUpperCase(), W - 2 * M, 9 * k, 6 * k, 1);
        doc.text(sl.lines, cx, y + 8.2 * k, { align: 'center' });
      }
      y += 12.5 * k;
    }

    // ---------- date boxes + month/year ----------
    const box = 13 * k, gap = 1.5 * k;
    const boxesW = E.days.length * box + (E.days.length - 1) * gap;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13 * k);
    const my = E.month + ' ' + E.year;
    const myW = doc.getTextWidth(my);
    doc.setFontSize(9.5 * k);
    const wd = [E.weekday, E.time].filter(Boolean).join('  |  '); // e.g. TUESDAY  |  10 AM TO 6 PM
    const wdW = wd ? doc.getTextWidth(wd) : 0;
    const groupW = boxesW + 3.5 * k + Math.max(myW, wdW);
    let x = cx - groupW / 2;
    E.days.forEach(d => {
      hex(doc, B.accent, 'fill');
      doc.roundedRect(x, y, box, box, 1.2 * k, 1.2 * k, 'F');
      doc.setTextColor(255);
      doc.setFontSize(17 * k);
      doc.text(String(d), x + box / 2, y + box / 2 + 2.1 * k, { align: 'center' });
      x += box + gap;
    });
    x += 3.5 * k - gap;
    doc.setTextColor(25);
    doc.setFontSize(13 * k);
    doc.text(my, x, y + (wd ? 5.6 : 8.1) * k);
    if (wd) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5 * k);
      doc.setTextColor(80);
      doc.text(wd, x, y + 11 * k);
    }
    y += box + 6 * k;

    // ---------- venue ----------
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(60);
    doc.setFontSize(9.5 * k);
    const oneLine = doc.getTextWidth(E.venue) <= W - 2 * M;
    let vn = fit(doc, E.venue, W - 2 * M, 10 * k, 9.5 * k, 1);
    if (!oneLine) {
      // two balanced lines, split at the comma nearest the middle
      const parts = E.venue.split(',');
      let best = null;
      for (let i = 1; i < parts.length; i++) {
        const a = parts.slice(0, i).join(',') + ',', b = parts.slice(i).join(',').trim();
        if (!best || Math.abs(a.length - b.length) < Math.abs(best[0].length - best[1].length)) best = [a, b];
      }
      if (best) {
        let sz = 10 * k;
        doc.setFontSize(sz);
        while (sz > 6.5 * k && Math.max(doc.getTextWidth(best[0]), doc.getTextWidth(best[1])) > W - 2 * M) doc.setFontSize(sz -= 0.5);
        vn = { lines: best, size: sz };
      } else vn = fit(doc, E.venue, W - 2 * M, 10 * k, 6.5 * k, 2);
    }
    doc.setFontSize(vn.size);
    vn.lines.forEach((l, i) => doc.text(l, cx, y + i * vn.size * PT * 1.2, { align: 'center' }));
    y += (vn.lines.length - 1) * vn.size * PT * 1.2 + 4 * k;

    doc.setDrawColor(200);
    doc.setLineWidth(0.3 * k);
    doc.line(M, y, W - M, y);

    // ---------- visitor details + QR (centred in the space above the band) ----------
    const bandH = 22 * k + slack * 0.4;
    const bandTop = H - bandH;
    const qrSize = 34 * k;
    const qx = W - M - qrSize;
    const tw = qx - M - 3 * k;

    doc.setFont('helvetica', 'bold');
    const nm = fit(doc, String(rec.fullName).toUpperCase(), tw, 22 * k, 11 * k, 2);
    doc.setFont('helvetica', 'normal');
    const co = fit(doc, String(rec.company).toUpperCase(), tw, 16.8 * k, 9.6 * k, 3);
    const ds = B.showDesignation && rec.designation ? fit(doc, String(rec.designation), tw, 11 * k, 7.5 * k, 1) : null;
    const textH = nm.lines.length * nm.size * PT * 1.15 + 2.5 * k
      + co.lines.length * co.size * PT * 1.2 + (ds ? 1.5 * k + ds.size * PT : 0);
    const qrBlockH = qrSize + 5 * k;
    const blockH = Math.max(qrBlockH, textH);
    const top = y + Math.max(3 * k, (bandTop - y - blockH) / 2);

    const qy = top + (blockH - qrBlockH) / 2;
    drawQr(doc, rec.passId, qx, qy, qrSize);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5 * k);
    doc.setTextColor(30);
    doc.text(rec.passId, qx + qrSize / 2, qy + qrSize + 3.6 * k, { align: 'center' });

    let ty = top + (blockH - textH) / 2 + nm.size * PT * 0.85;
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15);
    doc.setFontSize(nm.size);
    nm.lines.forEach(l => { doc.text(l, M, ty); ty += nm.size * PT * 1.15; });
    ty += 2.5 * k;

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(35);
    doc.setFontSize(co.size);
    co.lines.forEach(l => { doc.text(l, M, ty); ty += co.size * PT * 1.2; });

    if (ds) {
      ty += 1.5 * k;
      doc.setTextColor(100);
      doc.setFontSize(ds.size);
      doc.text(ds.lines, M, ty);
    }

    // ---------- category band ----------
    hex(doc, B.categoryColor, 'fill');
    doc.rect(0, H - bandH, W, bandH, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(20);
    const cat = fit(doc, B.category, W - 2 * M, 30 * k, 14 * k, 1);
    doc.text(cat.lines, cx, H - bandH / 2 + cat.size * PT * 0.36, { align: 'center' });
  }

  async function makePdf(records) {
    const { jsPDF } = window.jspdf;
    const W = CFG.BADGE.widthMm, H = CFG.BADGE.heightMm;
    const orientation = W > H ? 'l' : 'p';
    const doc = new jsPDF({ unit: 'mm', format: [W, H], orientation });
    const assets = await loadAssets();
    records.forEach((rec, i) => {
      if (i > 0) doc.addPage([W, H], orientation);
      render(doc, rec, assets);
    });
    return doc;
  }

  window.Badge = { makePdf, loadAssets };
})();
