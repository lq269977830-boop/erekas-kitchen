/* 云端设置面板：在网页里填一次即可连上 Supabase，不用改代码文件 */
(function () {
  'use strict';

  function domReady(fn) {
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  function currentCfg() {
    return window.KITCHEN_CONFIG || {};
  }

  function isConnected() {
    const c = currentCfg();
    return !!(c.supabaseUrl && c.supabaseAnonKey);
  }

  function showOverlay(html) {
    let ov = document.getElementById('cloudSetupOverlay');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'cloudSetupOverlay';
      ov.className = 'modal-overlay';
      document.body.appendChild(ov);
      ov.addEventListener('click', function (e) {
        if (e.target === ov) ov.classList.add('hidden');
      });
    }
    ov.innerHTML = '<div class="modal setup-modal">' + html + '</div>';
    ov.classList.remove('hidden');
    return ov;
  }

  function closeOverlay() {
    const ov = document.getElementById('cloudSetupOverlay');
    if (ov) ov.classList.add('hidden');
  }

  function openPanel() {
    const c = currentCfg();
    const connected = isConnected();
    const share = connected && window.KITCHEN_SHARE_LINK ? window.KITCHEN_SHARE_LINK() : '';
    const st = window.KITCHEN_STATUS || { ok: false, message: '尚未连接云端' };

    const html =
      '<h3>云端设置</h3>' +
      '<p>填一次就生效，两台设备会自动实时同步。两个值在 Supabase 的 Project Settings → API Keys 里：Project URL 和 Publishable key（sb_publishable_ 开头，可公开）。</p>' +
      '<div class="setup-status ' + (st.ok ? 'on' : '') + '">' +
        escapeHtml(st.message) +
      '</div>' +
      '<div class="form-grid">' +
        '<label class="wide">Project URL' +
          '<input id="setupUrl" type="text" placeholder="https://xxxx.supabase.co" value="' +
            escapeAttr(c.supabaseUrl || '') + '" />' +
        '</label>' +
        '<label class="wide">可发布密钥 Publishable key（或旧版 anon public）' +
          '<input id="setupKey" type="text" placeholder="sb_publishable_... 或 eyJhbGci..." value="' +
            escapeAttr(c.supabaseAnonKey || '') + '" />' +
        '</label>' +
      '</div>' +
      '<div class="setup-actions">' +
        '<button class="btn ghost small" id="setupCopySql">复制建表脚本</button>' +
        '<button class="btn ghost small" id="setupCopy">复制对方链接</button>' +
        '<button class="btn ghost small" id="setupClear">清除配置</button>' +
        '<button class="btn primary small" id="setupSave">保存并连接</button>' +
      '</div>' +
      (share ? '<div class="setup-share"><span>发给对方打开即可（自动是宝儿）</span><textarea readonly id="setupShareText">' + escapeHtml(share) + '</textarea></div>' : '') +
      '<p class="setup-tip">可用 sb_publishable_ 开头的「可发布密钥」，或旧版 eyJ 开头的 anon public；绝不要填 sb_secret_ / service_role。若提示「表还没建好」，点「复制建表脚本」→ 粘到 SQL Editor → Run。</p>';

    const ov = showOverlay(html);

    document.getElementById('setupSave').onclick = function () {
      const url = document.getElementById('setupUrl').value.trim();
      const key = document.getElementById('setupKey').value.trim();
      if (!url || !key) { alert('两个值都要填'); return; }
      if (/^sb_secret_/i.test(key) || /service_role/i.test(key)) {
        alert('填错了：这是私密密钥（secret / service_role），绝对不能放进网页。\n请复制 Publishable key（sb_publishable_ 开头）或旧版 anon public。');
        return;
      }
      if (!/^https:\/\/[\w-]+\.supabase\.co\/?$/.test(url.replace(/\/$/, ''))) {
        if (!confirm('Project URL 看起来不太对（应类似 https://xxxx.supabase.co）。仍然保存吗？')) return;
      }
      window.KITCHEN_SAVE_CONFIG(url, key);
      location.reload();
    };

    document.getElementById('setupCopySql').onclick = function () {
      const sql = window.KITCHEN_SQL || '';
      copyText(sql, function (ok) { alert(ok ? '建表脚本已复制，去 Supabase 的 SQL Editor 粘贴并点 Run' : '复制失败，请打开 supabase-setup.sql 手动复制'); });
    };

    document.getElementById('setupCopy').onclick = function () {
      const link = window.KITCHEN_SHARE_LINK ? window.KITCHEN_SHARE_LINK() : '';
      if (!link) { alert('先保存配置才能生成对方链接'); return; }
      copyText(link, function (ok) { alert(ok ? '已复制，发给对方即可' : '复制失败，请手动复制下面链接'); });
    };

    document.getElementById('setupClear').onclick = function () {
      if (!confirm('清除后回到单机模式，确定吗？')) return;
      try { localStorage.removeItem('ek_supabase_cfg'); } catch (e) { }
      const u = new URL(location.href);
      u.searchParams.delete('supa');
      u.searchParams.delete('key');
      location.href = u.toString();
    };

    ov.querySelector('.setup-modal').addEventListener('click', function (e) { e.stopPropagation(); });
  }

  function copyText(text, done) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { }
      document.body.removeChild(ta);
      done(ok);
    }
  }

  function escapeAttr(s) {
    return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  }
  function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  domReady(function () {
    const bar = document.querySelector('.topbar-right');
    if (!bar) return;
    const btn = document.createElement('button');
    btn.className = 'text-btn';
    btn.id = 'cloudSetupBtn';
    btn.textContent = isConnected() ? '云端已连接' : '连接云端';
    btn.addEventListener('click', openPanel);
    bar.appendChild(btn);

    const shell = document.querySelector('.app-shell');
    if (!shell) return;
    let tip = document.createElement('div');
    tip.className = 'setup-banner';
    shell.insertBefore(tip, shell.firstChild);

    function refreshBanner() {
      const st = window.KITCHEN_STATUS || { ok: false, message: '' };
      if (!isConnected()) {
        tip.className = 'setup-banner';
        tip.innerHTML = '当前是单机模式，数据只存在这台设备。点右上角「连接云端」填一次，即可两人实时同步。';
      } else if (st.ok) {
        tip.className = 'setup-banner setup-banner-off';
      } else if (/正在|检测/.test(st.message)) {
        tip.className = 'setup-banner';
        tip.innerHTML = escapeHtml(st.message);
      } else {
        tip.className = 'setup-banner setup-banner-warn';
        tip.innerHTML = escapeHtml(st.message) + ' · 点右上角「连接云端」查看或复制建表脚本';
      }
    }

    refreshBanner();
    window.addEventListener('kitchen-status', refreshBanner);
  });
})();
