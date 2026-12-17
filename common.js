// Shared helpers for register / pass / desk pages.
(function () {
  const CFG = window.APP_CONFIG;

  async function api(action, payload) {
    if (!CFG.API_URL || CFG.API_URL.startsWith('PASTE_')) {
      throw new Error('API_URL is not set in config.js');
    }
    // text/plain body avoids a CORS preflight, which Apps Script cannot answer.
    const res = await fetch(CFG.API_URL, {
      method: 'POST',
      body: JSON.stringify(Object.assign({ action }, payload || {})),
    });
    if (!res.ok) throw new Error('Server error (' + res.status + ')');
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'Request failed');
    // Under heavy load Google sometimes returns the plain "service OK" reply instead of the real answer: retry.
    if (data.service && action !== 'ping') throw new Error('BUSY: empty reply, please try again.');
    return data;
  }

  // Same rules as normalizePhone_ in Code.gs.
  function normalizePhone(raw) {
    const s = String(raw || '').trim();
    const plus = s.startsWith('+');
    let d = s.replace(/\D/g, '');
    if (!plus && d.startsWith('00')) return normalizePhone('+' + d.slice(2));
    const cc = CFG.DEFAULT_COUNTRY_CODE || '91';
    if (!plus) {
      if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
      if (d.length === 10) d = cc + d;
      else if (!(d.length === 12 && d.startsWith(cc))) return '';
    }
    if (d.startsWith('91')) return /^91[6-9]\d{9}$/.test(d) ? '+' + d : '';
    return /^[1-9]\d{7,14}$/.test(d) ? '+' + d : '';
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function eventLine() {
    const e = CFG.EVENT;
    const date = (e.weekday ? e.weekday + ', ' : '') + e.days.join(', ') + ' ' + e.month + ' ' + e.year + (e.time ? ', ' + e.time : '');
    return { name: e.title + ' ' + e.subtitle, date, venue: e.venue };
  }

  function whatsappText(rec, passUrl) {
    const ev = eventLine();
    return 'Hello ' + rec.fullName + ',\n\n' +
      'Your visitor pass for *' + ev.name + '* is confirmed.\n' +
      'Pass ID: *' + rec.passId + '*\n' +
      'Company: ' + rec.company + '\n' +
      'Date: ' + ev.date + '\nVenue: ' + ev.venue + '\n\n' +
      'View / download your pass: ' + passUrl + '\n\n' +
      'Please show this pass at the registration counter.';
  }

  // Free WhatsApp: click-to-chat link (opens WhatsApp / WhatsApp Web with the message ready).
  function whatsappLink(phoneE164, text) {
    return 'https://wa.me/' + String(phoneE164).replace(/\D/g, '') + '?text=' + encodeURIComponent(text);
  }

  function qrSvg(text, cellSize) {
    const qr = qrcode(0, 'M');
    qr.addData(String(text));
    qr.make();
    return qr.createSvgTag({ cellSize: cellSize || 4, margin: 2, scalable: true });
  }

  // Pass link on THIS website (keeps ?id=…&t=… from the server's link), so it is always correct.
  function passLink(serverUrl) {
    const q = String(serverUrl || '').split('?')[1] || '';
    return location.href.split('#')[0].split('?')[0].replace(/[^/]*$/, '') + 'pass.html' + (q ? '?' + q : '');
  }

  function param(name) {
    return new URLSearchParams(location.search).get(name) || '';
  }

  window.App = { CFG, api, normalizePhone, esc, eventLine, whatsappText, whatsappLink, qrSvg, param, passLink };
})();
