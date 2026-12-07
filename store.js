/* 数据层：Supabase 云端实时同步 / 无凭证时单机 localStorage */
(function () {
  'use strict';
  const CFG = window.KITCHEN_CONFIG || {};
  const CLOUD = !!(CFG.supabaseUrl && CFG.supabaseAnonKey);
  const TABLE = 'kitchen_state';
  const ROW = 1;
  const Logic = window.KitchenLogic;
  const LOCAL_KEY = 'ek_cloud_state';

  let state = null;
  let version = 0;
  let callback = null;
  let client = null;
  let ready = false;
  const pending = [];

  window.KITCHEN_STATUS = { ok: false, message: '尚未连接云端' };

  function setStatus(ok, message) {
    window.KITCHEN_STATUS = { ok: ok, message: message };
    try { window.dispatchEvent(new CustomEvent('kitchen-status', { detail: window.KITCHEN_STATUS })); } catch (e) { }
  }

  function notify() {
    if (callback) callback(state, { online: {}, cloud: CLOUD });
  }

  function loadLocal() {
    try { return JSON.parse(localStorage.getItem(LOCAL_KEY)) || Logic.defaultState(); }
    catch (e) { return Logic.defaultState(); }
  }

  function saveLocal() {
    try { localStorage.setItem(LOCAL_KEY, JSON.stringify(state)); } catch (e) { }
  }

  function loadSdk(done) {
    if (window.supabase && window.supabase.createClient) { done(); return; }
    const tag = document.createElement('script');
    tag.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js';
    tag.onload = done;
    tag.onerror = done;
    document.head.appendChild(tag);
  }

  async function init(cb) {
    callback = cb;
    if (ready) { notify(); return; }

    if (!CLOUD) {
      state = loadLocal();
      ready = true;
      setStatus(false, '尚未连接云端');
      notify();
      return;
    }

    setStatus(false, '正在连接云端…');
    await new Promise((resolve) => loadSdk(resolve));
    if (!window.supabase || !window.supabase.createClient) {
      console.error('[kitchen] Supabase SDK 加载失败，回退单机模式');
      state = loadLocal();
      ready = true;
      setStatus(false, '云端组件加载失败，请检查网络');
      notify();
      return;
    }

    client = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, {
      auth: { persistSession: false }
    });

    const res = await client.from(TABLE).select('data,version').eq('id', ROW).maybeSingle();
    if (res.error) {
      console.error('[kitchen] 读取云端失败', res.error);
      state = loadLocal();
      const msg = String(res.error.message || '');
      if (/does not exist|42P01|relation/i.test(msg)) setStatus(false, '表还没建好：请先在 SQL Editor 执行建表脚本');
      else if (/permission|42501|policy/i.test(msg)) setStatus(false, '权限未放行：请重新执行建表脚本');
      else setStatus(false, '云端读取失败：' + msg.slice(0, 60));
    } else if (res.data) {
      setStatus(true, '云端已连接');
      state = res.data.data;
      version = res.data.version;
    } else {
      state = Logic.defaultState();
      version = 1;
      const ins = await client.from(TABLE).insert({ id: ROW, data: state, version: 1 });
      if (ins.error) setStatus(false, '初始化失败：' + String(ins.error.message || '').slice(0, 60));
      else setStatus(true, '云端已连接');
    }

    ready = true;
    notify();
    flush();

    client.channel('kitchen-room')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: TABLE }, (payload) => {
        if (!payload.new) return;
        state = payload.new.data;
        version = payload.new.version;
        notify();
      })
      .subscribe();
  }

  function localApply(action) {
    const next = Logic.applyAction(JSON.parse(JSON.stringify(state)), action);
    if (!next) return;
    state = next;
    saveLocal();
    notify();
  }

  async function cloudApply(action) {
    for (let attempt = 0; attempt < 4; attempt++) {
      const next = Logic.applyAction(JSON.parse(JSON.stringify(state)), action);
      if (!next) return;
      const res = await client.from(TABLE)
        .update({ data: next, version: version + 1, updated_at: new Date().toISOString() })
        .eq('id', ROW)
        .eq('version', version)
        .select();
      if (!res.error && res.data && res.data.length) {
        state = next;
        version = version + 1;
        notify();
        return;
      }
      const fresh = await client.from(TABLE).select('data,version').eq('id', ROW).single();
      if (fresh.data) {
        state = fresh.data.data;
        version = fresh.data.version;
      }
    }
    console.warn('[kitchen] 写入冲突，请再操作一次');
  }

  function flush() {
    while (pending.length) {
      const action = pending.shift();
      if (CLOUD && client) cloudApply(action); else localApply(action);
    }
  }

  function send(type, payload, actor) {
    const action = { type, payload: payload || {}, actor: actor || 'p1' };
    if (!ready) { pending.push(action); return; }
    if (CLOUD && client) cloudApply(action); else localApply(action);
  }

  window.KitchenStore = {
    init: init,
    send: send,
    isCloud: function () { return CLOUD; },
    getState: function () { return state; },
    getStatus: function () { return window.KITCHEN_STATUS; }
  };
})();
