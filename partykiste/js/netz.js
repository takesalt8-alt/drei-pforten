// Verbindung für die Online-Party. Jeder hält ein kleines Objekt aktuell, das alle anderen im Raum sehen.
// Im Claude-Fenster läuft das über den eingebauten Raum, sonst über freie öffentliche MQTT-Server.
// Dort ist alles mit einem Schlüssel aus dem Party-Code verschlüsselt (AES-GCM).
// Netz.oeffne(code, rolle, hoer) -> { setz(objekt), alle(), zu() }
const Netz = (() => {
const SERVER = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://mqtt.eclipseprojects.io:443/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
const GENUG = 3, HERZSCHLAG = 2000, STILL = 9000; // Server beim Gastgeber, Lebenszeichen, ab wann jemand als weg gilt
const text = new TextEncoder(), lies = new TextDecoder();

/* ---------- Kleiner MQTT-3.1.1-Client über WebSocket (nur QoS 0, ein Thema) ---------- */
function mqtt(url, thema, hoer, zu) {
  return new Promise((ok, nein) => {
    let ws, puffer = new Uint8Array(0), offen = false, fertig = false, puls = 0, zuletzt = Date.now();
    const wort = s => { const b = text.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
    const paket = (art, kopf, rest = []) => {
      const laenge = []; let n = kopf.length + rest.length;
      do { let d = n % 128; n = Math.floor(n / 128); if (n) d |= 128; laenge.push(d); } while (n);
      const p = new Uint8Array(1 + laenge.length + kopf.length + rest.length);
      p.set([art, ...laenge, ...kopf]); p.set(rest, 1 + laenge.length + kopf.length);
      try { if (ws.readyState === 1) ws.send(p); } catch (e) {}
    };
    const schluss = () => {
      if (fertig) return;
      fertig = true; clearInterval(puls); clearTimeout(frist);
      try { ws.close(); } catch (e) {}
      if (offen) zu(); else nein(new Error('nicht erreichbar'));
    };
    const frist = setTimeout(() => { if (!offen) schluss(); }, 8000);
    try { ws = new WebSocket(url, ['mqtt']); } catch (e) { return schluss(); }
    ws.binaryType = 'arraybuffer';
    ws.onopen = () => paket(0x10, [...wort('MQTT'), 4, 2, 0, 120, ...wort('pk' + Math.random().toString(36).slice(2, 14))]);
    ws.onerror = ws.onclose = schluss;
    ws.onmessage = e => {
      const neu = new Uint8Array(e.data), b = new Uint8Array(puffer.length + neu.length);
      b.set(puffer); b.set(neu, puffer.length); puffer = b; zuletzt = Date.now();
      for (;;) {
        let i = 1, mal = 1, n = 0, d;
        do { if (i >= puffer.length) return; d = puffer[i++]; n += (d & 127) * mal; mal *= 128; } while (d & 128);
        if (puffer.length < i + n) return;
        const art = puffer[0] >> 4, inhalt = puffer.slice(i, i + n);
        puffer = puffer.slice(i + n);
        if (art === 2) {
          if (inhalt[1]) return schluss();
          paket(0x82, [0, 1, ...wort(thema), 0]);
        } else if (art === 9 && !offen) {
          offen = true; clearTimeout(frist);
          puls = setInterval(() => { if (Date.now() - zuletzt > 45000) schluss(); else paket(0xC0, []); }, 15000);
          ok({ url, senden: p => paket(0x30, wort(thema), p), zu() { offen = false; paket(0xE0, []); schluss(); } });
        } else if (art === 3) hoer(inhalt.slice(2 + (inhalt[0] << 8 | inhalt[1])), url);
      }
    };
  });
}

async function schluessel(code) { // langsam mit Absicht, damit niemand alle Codes durchprobiert
  const roh = await crypto.subtle.importKey('raw', text.encode(code), 'PBKDF2', false, ['deriveBits']);
  const b = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: text.encode('partykiste-v1'), iterations: 200000 }, roh, 384));
  return { key: await crypto.subtle.importKey('raw', b.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']), thema: 'partykiste/v1/' + [...b.slice(32)].map(x => x.toString(16).padStart(2, '0')).join('') };
}

async function mqttRaum(code, rolle, hoer) {
  if (!globalThis.crypto?.subtle) throw new Error('unsicher');
  const { key, thema } = await schluessel(code);
  const cid = Math.random().toString(36).slice(2, 12), andere = new Map(), leitungen = new Map(), unterwegs = new Set(), gehoert = new Map();
  let ich = {}, nr = 0, tot = false, geplant = 0, meldung = 0, letzteSendung = 0;
  const melde = () => { meldung ||= setTimeout(() => { meldung = 0; if (!tot) hoer(); }, 15); };
  const hinaus = async inhalt => {
    letzteSendung = Date.now();
    const iv = crypto.getRandomValues(new Uint8Array(12)), q = ++nr;
    const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, text.encode(JSON.stringify({ c: cid, q, p: inhalt }))));
    const p = new Uint8Array(12 + c.length); p.set(iv); p.set(c, 12);
    for (const l of leitungen.values()) l.senden(p);
  };
  const herein = async (b, url) => {
    let m;
    try { m = JSON.parse(lies.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, key, b.slice(12)))); } catch (e) { return; } // Fremdes auf demselben Thema
    if (tot || !m || m.c === cid || typeof m.c !== 'string' || !(m.q > 0)) return;
    if (m.p?.h) gehoert.set(url, Date.now());
    const alt = andere.get(m.c);
    if (alt && m.q <= alt.q) return; // dieselbe Nachricht über einen zweiten Server oder verspätet
    if (alt) { alt.q = m.q; alt.t = Date.now(); }
    const s = JSON.stringify(m.p);
    if (alt?.s === s) return;
    andere.set(m.c, { q: m.q, t: Date.now(), p: m.p && typeof m.p === 'object' ? m.p : null, s });
    melde();
  };
  // Gastgeber hält drei Server, Gäste gehen auf die, auf denen sie ihn hören
  const pflege = () => {
    if (tot) return;
    const jetzt = Date.now(), gut = [...gehoert].filter(([, t]) => jetzt - t < 20000).map(([u]) => u);
    const wunsch = rolle === 'gast' && gut.length ? gut : SERVER;
    if (rolle === 'gast' && gut.length) for (const [u, l] of leitungen) if (!gut.includes(u) && jetzt - l.seit > 5000) { leitungen.delete(u); l.zu(); }
    for (const url of wunsch) {
      if (leitungen.has(url) || unterwegs.has(url) || (rolle === 'gast' ? false : leitungen.size >= GENUG)) continue;
      unterwegs.add(url);
      mqtt(url, thema, herein, () => { leitungen.delete(url); }).then(l => {
        unterwegs.delete(url);
        if (tot || (rolle !== 'gast' && leitungen.size >= GENUG)) return l.zu();
        l.seit = Date.now(); leitungen.set(url, l); hinaus(ich);
      }, () => setTimeout(() => unterwegs.delete(url), 4000));
    }
    for (const [c, a] of andere) if (jetzt - a.t > STILL) { andere.delete(c); melde(); }
    if (jetzt - letzteSendung > HERZSCHLAG - 100) hinaus(ich);
  };
  const takt = setInterval(pflege, 1000);
  pflege();
  const ab = Date.now(); // warten, bis mindestens ein Server steht
  while (!leitungen.size) {
    if (Date.now() - ab > 15000) { tot = true; clearInterval(takt); throw new Error('netz'); }
    await new Promise(r => setTimeout(r, 100));
  }
  return {
    setz(p) { ich = p; geplant ||= setTimeout(() => { geplant = 0; if (!tot) hinaus(ich); }, 90); },
    alle: () => [...andere.values()].filter(a => a.p).sort((a, b) => b.t - a.t).map(a => a.p),
    async zu() { if (tot) return; clearTimeout(geplant); await hinaus(null); tot = true; clearInterval(takt); setTimeout(() => { for (const l of leitungen.values()) l.zu(); }, 300); },
  };
}

async function claudeRaum(code, hoer) {
  const raum = await Promise.race([window.claude.use('room'), new Promise(r => setTimeout(r, 12000, null))]).catch(() => null);
  if (!raum) throw new Error('claude');
  const r = await raum.join('partykiste-' + code.toLowerCase());
  let alt = {};
  r.onPeers(() => hoer(), () => hoer('ende'));
  return {
    setz(p) { const patch = { ...p }; for (const k in alt) if (!(k in p)) patch[k] = null; alt = p; r.presence(patch).catch(e => console.error('Raum', e?.code)); },
    alle: () => r.peers().filter(p => !p.sameTab && p.kind === 'viewer').sort((a, b) => b.updatedAt - a.updatedAt).map(p => p.presence),
    zu: () => r.leave().catch(() => {}),
  };
}
return {
  imClaude: () => typeof window.claude?.use === 'function',
  oeffne(code, rolle, hoer) { return this.imClaude() ? claudeRaum(code, hoer) : mqttRaum(code, rolle, hoer); },
};
})();
