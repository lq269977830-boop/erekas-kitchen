/* 云端配置：两种方式，任选其一，都不用改代码
   1) 在网页里填一次（自动记住，并生成可分享给对方的链接）
   2) 直接把下面两行的空字符串填成你的值
   密钥用 Publishable key（sb_publishable_ 开头）或旧版 anon public；
   绝不要用 sb_secret_ / service_role。 */
(function () {
  'use strict';
  const KEY = 'ek_supabase_cfg';
  const FILE_CFG = {
    url: 'https://movsiyzlrfkvupkqtfxc.supabase.co',
    key: 'sb_publishable_1Yvq9PF3NihmDJpgZmsVjQ_3GMDeb8G'
  };
  let cfg = { supabaseUrl: FILE_CFG.url, supabaseAnonKey: FILE_CFG.key };

  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved && saved.url && saved.key) {
      cfg = { supabaseUrl: saved.url, supabaseAnonKey: saved.key };
    }
  } catch (e) { }

  const q = new URLSearchParams(location.search);
  const qUrl = q.get('supa');
  const qKey = q.get('key');
  if (qUrl && qKey) {
    cfg = { supabaseUrl: qUrl, supabaseAnonKey: qKey };
    try { localStorage.setItem(KEY, JSON.stringify({ url: qUrl, key: qKey })); } catch (e) { }
  }

  window.KITCHEN_CONFIG = cfg;

  window.KITCHEN_SAVE_CONFIG = function (url, key) {
    try { localStorage.setItem(KEY, JSON.stringify({ url: url, key: key })); } catch (e) { }
    window.KITCHEN_CONFIG = { supabaseUrl: url, supabaseAnonKey: key };
  };

  window.KITCHEN_SHARE_LINK = function () {
    const c = window.KITCHEN_CONFIG || {};
    if (!c.supabaseUrl || !c.supabaseAnonKey) return '';
    const u = new URL(location.href);
    u.searchParams.set('supa', c.supabaseUrl);
    u.searchParams.set('key', c.supabaseAnonKey);
    u.searchParams.set('as', 'p2');
    return u.toString();
  };
})();
