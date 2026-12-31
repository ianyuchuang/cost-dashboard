(() => {
  'use strict';
  if (top !== self) return; // 不讓別的網站嵌入登入頁
  const CFG = window.APP_CONFIG, $ = id => document.getElementById(id), KEY = 'cost-dashboard-token';
  let token = '', html = '', gis = null;

  const expOf = t => {
    try { return JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000; } catch (e) { return 0; }
  };
  const save = t => { token = t; try { t ? sessionStorage.setItem(KEY, t) : sessionStorage.removeItem(KEY); } catch (e) { /* 私密瀏覽時不能存，照樣能用 */ } };
  const show = id => ['login', 'wait', 'app'].forEach(x => { $(x).hidden = x !== id; });

  function loadGis() {
    return gis || (gis = new Promise((ok, no) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
      s.onload = ok; s.onerror = () => { s.remove(); gis = null; no(new Error('無法載入 Google 登入，請確認網路後重新整理')); };
      document.head.appendChild(s);
    }).then(() => google.accounts.id.initialize({
      client_id: CFG.CLIENT_ID, callback: r => { save(r.credential); load(); },
      auto_select: false, cancel_on_tap_outside: false, use_fedcm_for_prompt: true, ux_mode: 'popup'
    })));
  }
  function login(msg, prompt = true) {
    show('login'); $('msg').textContent = msg || ''; $('retry').hidden = !msg;
    loadGis().then(() => {
      google.accounts.id.renderButton($('gbtn'), { theme: 'outline', size: 'large', text: 'signin_with', locale: 'zh-TW' });
      if (prompt) google.accounts.id.prompt();
    }).catch(e => { $('msg').textContent = e.message; $('retry').hidden = false; });
  }

  async function load() {
    show('wait');
    let j;
    try {
      const r = await fetch(CFG.API_URL, {
        method: 'POST', redirect: 'follow', credentials: 'omit', cache: 'no-store',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'dashboard', token })
      });
      j = await r.json();
    } catch (e) { return login('連不上伺服器，請稍後重新整理', false); }
    if (!j.ok) {
      if (j.error === 'auth' || j.error === 'forbidden') save('');
      return login(j.error === 'forbidden' ? `${j.email}：${j.message}` : j.message, j.error === 'auth');
    }
    html = j.html; $('who').textContent = `${j.name}　資料更新 ${j.updated}`;
    show('app'); $('view').src = 'view.html';
  }

  addEventListener('message', e => {
    if (e.source === $('view').contentWindow && e.data === 'ready' && html) {
      e.source.postMessage({ html }, '*'); // 隔離框的來源是 null，只能用 *；收件者已由 e.source 確認
      html = '';
    }
  });
  $('logout').onclick = () => {
    save(''); $('view').src = 'about:blank'; $('who').textContent = '';
    if (window.google && google.accounts) google.accounts.id.disableAutoSelect();
    login('', false);
  };
  $('retry').onclick = () => location.reload();

  try { token = sessionStorage.getItem(KEY) || ''; } catch (e) { /* 同上 */ }
  if (expOf(token) - Date.now() > 60000) load(); else login();
})();
