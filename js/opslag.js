/* Beursleads Salzburg 2026: inloggen en gegevens via Supabase (project Database V1, schema beursleads_2026).
   - Inloggen gaat met het centrale Blom-account. Staat de pagina op hetzelfde adres als de startpagina
     (blominterieurs.github.io/...), dan deelt ze de inlog met de startpagina en de andere Blom-apps.
   - Toegang heeft wie een account heeft en bij wie de app aan staat in het gebruikersbeheer; beheerders altijd.
   - Er staan geen relatiegegevens in de pagina of de repository: het Excel en de beelden komen na het inloggen
     uit de database. Acties en notities gaan ook naar de database, zodat iedereen hetzelfde ziet.
   - Lokaal testen zonder database: http://localhost:8642/?lokaal (alleen op localhost). Dan leest de app
     data/ en img/ uit de map en bewaart acties alleen in deze browser. */
(function () {
  const $ = id => document.getElementById(id);
  const lokaal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).has('lokaal');

  function b64NaarWb(b64) {
    const bin = atob(b64), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return XLSX.read(u, { type: 'array', cellDates: true });
  }
  function b64NaarUrl(b64) {
    const bin = atob(b64), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return URL.createObjectURL(new Blob([u], { type: 'image/jpeg' }));
  }

  function scherm(tekst, soort) {
    // soort: 'wacht' (alleen tekst), 'inloggen' (formulier), 'geen' (tekst en uitloggen)
    $('loader').hidden = false;
    $('loadmsg').textContent = tekst;
    $('lgForm').hidden = soort !== 'inloggen';
    $('lgUit').hidden = soort !== 'geen';
    if (soort === 'inloggen') $('lgMail').focus();
  }

  /* ---------- lokaal testen ---------- */
  if (lokaal) {
    const KEY = 'blomLogboekLokaal';
    const lijst = () => { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
    window.BEURS = {
      async ik() { return { email: 'test@test.local', naam: 'Lokaal testen', mag_bewerken: true }; },
      async gebruikers() { return [{ email: 'sylvia@test.local', naam: 'Sylvia (test)' }, { email: 'andreas@test.local', naam: 'Andreas (test)' }, { email: 'nicole@test.local', naam: 'Nicole (test)' }]; },
      async excel() { const r = await fetch(encodeURI('data/Beursleads Messe Salzburg 2026 uitgebreid.xlsx'), { cache: 'no-store' }); return XLSX.read(await r.arrayBuffer(), { cellDates: true }); },
      async beelden() { return new Proxy({}, { get: (t, k) => typeof k === 'string' && /^\d+[LF]\.jpg$/.test(k) ? 'img/' + k : undefined }); },
      async lees() { return lijst(); },
      async voegToe(r) { const v = { ...r, door: 'test@test.local', door_naam: 'Lokaal testen', ts: new Date().toISOString() }; const a = lijst(); a.push(v); localStorage.setItem(KEY, JSON.stringify(a)); return v; },
      uitloggen() { location.href = location.pathname; }
    };
    document.addEventListener('DOMContentLoaded', () => window.BEURS_BEGIN());
    return;
  }

  /* ---------- centraal inloggen ---------- */
  const CFG = window.BEURS_CONFIG;
  const DOMEIN = CFG.domein.toLowerCase();
  const sb = window.supabase.createClient(CFG.url, CFG.sleutel, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  const isBlom = u => !!(u && u.email && u.email.toLowerCase().endsWith(DOMEIN));
  async function rpc(naam, args) {
    const { data, error } = await sb.rpc(naam, args || {});
    if (error) {
      const err = new Error(error.message || 'fout');
      if (error.code === '42501' || /not_granted|permission/i.test(error.message || '')) err.code = 'geen_toegang';
      throw err;
    }
    return data;
  }

  let gestart = false;
  async function ga(user) {
    if (gestart) return;
    gestart = true;
    const meta = user.user_metadata || {};
    if (meta.wachtwoord_wijzigen || !meta.wachtwoord) {
      scherm('Kies eerst een eigen wachtwoord op de startpagina (blominterieurs.github.io). Kom daarna hier terug.', 'geen'); return;
    }
    scherm('Gegevens laden…', 'wacht');
    try { await rpc('beursleads_2026_ik'); }
    catch (e) {
      scherm(e.code === 'geen_toegang'
        ? user.email + ' heeft geen toegang tot de beursleads. Vraag een beheerder om de app voor je aan te zetten in het gebruikersbeheer.'
        : 'De beursleads konden niet worden geladen. Probeer het zo nog eens.', 'geen');
      return;
    }
    window.BEURS_BEGIN();
  }

  window.BEURS = {
    ik: () => rpc('beursleads_2026_ik'),
    gebruikers: () => rpc('beursleads_2026_gebruikers'),
    async excel() { const b = await rpc('beursleads_2026_excel'); if (!b) throw new Error('Geen Excel in de database'); return b64NaarWb(b); },
    async beelden() { const m = await rpc('beursleads_2026_beelden') || {}; const uit = {}; for (const k in m) uit[k] = b64NaarUrl(m[k]); return uit; },
    async lees() { return (await rpc('beursleads_2026_lees')) || []; },
    voegToe: r => rpc('beursleads_2026_voeg_toe', { p: r }),
    async uitloggen() { await sb.auth.signOut(); location.reload(); }
  };

  document.addEventListener('DOMContentLoaded', () => {
    $('lgForm').addEventListener('submit', async e => {
      e.preventDefault();
      const mail = $('lgMail').value.trim().toLowerCase(), ww = $('lgWw').value;
      if (!mail.endsWith(DOMEIN)) { $('lgFout').textContent = 'Alleen adressen eindigend op ' + DOMEIN + ' hebben toegang.'; return; }
      if (!ww) { $('lgFout').textContent = 'Vul je wachtwoord in.'; return; }
      $('lgOk').disabled = true; $('lgFout').textContent = '';
      const { error } = await sb.auth.signInWithPassword({ email: mail, password: ww });
      $('lgOk').disabled = false; $('lgWw').value = '';
      if (error) $('lgFout').textContent = /invalid/i.test(error.message) ? 'E-mailadres of wachtwoord klopt niet.' : 'Inloggen lukte niet. Probeer het zo nog eens.';
    });
    $('lgUit').addEventListener('click', () => window.BEURS.uitloggen());
    // niet rechtstreeks in de callback met Supabase praten: eerst de callback laten aflopen
    sb.auth.onAuthStateChange((gebeurtenis, s) => {
      if (s && isBlom(s.user)) setTimeout(() => ga(s.user), 0);
      else if (gebeurtenis === 'SIGNED_OUT' && gestart) location.reload();   // elders uitgelogd
    });
    sb.auth.getSession().then(({ data }) => {
      const s = data && data.session;
      if (s && isBlom(s.user)) ga(s.user);
      else scherm('Log in met je Blom-account. Daarmee ben je meteen ingelogd in alle Blom-apps.', 'inloggen');
    });
  });
})();
