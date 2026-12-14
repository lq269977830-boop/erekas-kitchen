/* 数据层：Supabase 云端实时同步 / 无凭证时单机 localStorage
   修复：写入串行队列 + 每次基于云端最新 state 合并 + 失败可见 + 版本号单调 */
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
  const ownVersions = new Set();
  let writeChain = Promise.resolve();
  let writing = false;

  window.KITCHEN_STATUS = { ok: false, message: '尚未连接云端' };

  function emit(name, detail) {
    try { window.dispatchEvent(new CustomEvent(name, { detail: detail || {} })); } catch (e) { }
  }

  function setStatus(ok, message) {
    window.KITCHEN_STATUS = { ok: ok, message: message };
    emit('kitchen-status', window.KITCHEN_STATUS);
  }

  function notify() {
    if (callback) callback(state, { online: {}, cloud: CLOUD });
  }

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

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

  function applyRemote(data, v, fromSelf) {
    if (!data || typeof v !== 'number') return false;
    if (v < version) return false;
    if (v === version && state) return false;
    state = data;
    version = v;
    saveLocal();
    notify();
    if (!fromSelf) {
      emit('kitchen-remote-update', { version: v, actor: data.lastActor || '' });
    }
    return true;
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
    await new Promise(function (resolve) { loadSdk(resolve); });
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
    } else if (res.data && res.data.data) {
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
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: TABLE }, function (payload) {
        if (!payload.new) return;
        const v = payload.new.version;
        const fromSelf = ownVersions.delete(v);
        applyRemote(payload.new.data, v, fromSelf);
      })
      .subscribe();
  }

  function localApply(action) {
    const next = Logic.applyAction(clone(state), action);
    if (!next) return;
    state = next;
    saveLocal();
    notify();
  }

  async function cloudApply(action) {
    for (let attempt = 0; attempt < 8; attempt++) {
      const fresh = await client.from(TABLE).select('data,version').eq('id', ROW).maybeSingle();
      if (fresh.error) {
        await sleep(120 + attempt * 80);
        continue;
      }
      const baseData = fresh.data && fresh.data.data ? fresh.data.data : (state || Logic.defaultState());
      const baseVer = fresh.data && typeof fresh.data.version === 'number' ? fresh.data.version : 0;
      const next = Logic.applyAction(clone(baseData), action);
      if (!next) return;
      next.lastActor = action.actor || 'p1';
      next.lastAction = action.type;
      const nextVer = baseVer + 1;
      const res = await client.from(TABLE)
        .update({ data: next, version: nextVer, updated_at: new Date().toISOString() })
        .eq('id', ROW)
        .eq('version', baseVer)
        .select();
      if (!res.error && res.data && res.data.length) {
        state = next;
        version = nextVer;
        ownVersions.add(nextVer);
        saveLocal();
        notify();
        emit('kitchen-write-ok', { type: action.type, version: nextVer });
        return;
      }
      await sleep(90 + attempt * 60);
    }
    emit('kitchen-write-error', { type: action.type });
  }

  function enqueue(action) {
    writeChain = writeChain.then(async function () {
      writing = true;
      try { await cloudApply(action); }
      catch (e) { console.error('[kitchen] 写入异常', e); emit('kitchen-write-error', { type: action.type }); }
      writing = false;
    });
    return writeChain;
  }

  function flush() {
    while (pending.length) {
      const action = pending.shift();
      if (CLOUD && client) enqueue(action); else localApply(action);
    }
  }

  function send(type, payload, actor) {
    const action = { type: type, payload: payload || {}, actor: actor || 'p1' };
    if (!ready || writing) {
      pending.push(action);
      if (ready) setTimeout(flush, 0);
      return;
    }
    if (CLOUD && client) enqueue(action); else localApply(action);
  }

  window.KitchenStore = {
    init: init,
    send: send,
    isCloud: function () { return CLOUD; },
    getState: function () { return state; },
    getStatus: function () { return window.KITCHEN_STATUS; },
    isWriting: function () { return writing; }
  };
})();
