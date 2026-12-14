/* 潦草🐕专属menu — 前端逻辑（SSE 实时同步） */
(() => {
  'use strict';

  let state = null;
  let online = {};
  let me = 'p1';
  let tab = 'menu';
  let filter = '全部';
  let events = null;
  const expandedReviews = new Set();

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtTime = (ts) => {
    const d = new Date(ts);
    return `${d.getMonth() + 1}月${d.getDate()}日 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  const urlAs = new URLSearchParams(location.search).get('as');
  const saved = localStorage.getItem('ek_player');
  if (urlAs === 'p1' || urlAs === 'p2') me = urlAs;
  else if (saved === 'p1' || saved === 'p2') me = saved;

  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove('show'), 2200);
  }

  function send(type, payload = {}) {
    window.KitchenStore.send(type, payload, me);
  }

  function connect() {
    window.KitchenStore.init((s, info) => {
      state = s;
      online = info.online || {};
      render();
    });
  }

  const ACTION_LABEL = {
    addDish: '加了一道菜', editDish: '改了菜品', removeDish: '删了菜品',
    addNote: '写了小纸条', removeNote: '删了小纸条', addWish: '加了许愿菜',
    removeWish: '删了许愿菜', fulfillWish: '实现了愿望', reviveWish: '重新许愿',
    toggleVote: '点了菜', clearVotes: '清空了点菜', addToMenu: '加了今日菜单',
    removeFromMenu: '移出今日菜单', claimRole: '认领了角色', setStatus: '改了做菜状态',
    toggleIngredient: '改了买菜勾选', clearIngredients: '重置了买菜勾选',
    addReview: '写了吃评', removeReview: '删了吃评', finishDay: '记录了这一餐',
    setPlayer: '改了名字', importPresets: '导入了示例菜'
  };

  window.addEventListener('kitchen-remote-update', (e) => {
    if (!state) return;
    state = window.KitchenStore.getState() || state;
    render();
    const act = (e.detail && e.detail.actor) || '';
    const who = act === 'p1' ? (state.players.p1 ? state.players.p1.name : 'Ereka') : (act === 'p2' ? (state.players.p2 ? state.players.p2.name : '宝儿') : '对方');
    const verb = ACTION_LABEL[state.lastAction] || '更新了菜单';
    toast(`${who} ${verb} · 已同步`);
    bumpUpdateBadge();
  });

  window.addEventListener('kitchen-write-error', () => {
    toast('这次没保存上，正在重试…');
  });

  function bumpUpdateBadge() {
    const badge = $('updateBadge');
    if (!badge) return;
    badge.classList.remove('flash');
    void badge.offsetWidth;
    badge.classList.add('flash');
  }

  function setMe(id) {
    if (id === me) return;
    me = id;
    localStorage.setItem('ek_player', id);
    connect();
    toast(`你现在是「${state ? state.players[id].name : id}」啦`);
  }

  function showModal(html) {
    $('modalCard').innerHTML = html;
    $('modalOverlay').classList.remove('hidden');
  }
  function closeModal() { $('modalOverlay').classList.add('hidden'); }
  $('modalOverlay').addEventListener('click', (e) => { if (e.target === $('modalOverlay')) closeModal(); });

  function starHtml(rating, dishId, interactive) {
    let out = '';
    for (let i = 1; i <= 5; i++) {
      const filled = i <= rating;
      if (interactive) out += `<button type="button" class="star ${filled ? '' : 'empty'}" data-act="rate" data-id="${esc(dishId)}" data-value="${i}" title="${i}星">${filled ? '★' : '☆'}</button>`;
      else out += `<span class="star ${filled ? '' : 'empty'}">${filled ? '★' : '☆'}</span>`;
    }
    return out;
  }

  const EMOJIS = ['🍚', '🍜', '🍲', '🍛', '🍝', '🍣', '🍱', '🍗', '🍖', '🥩', '🦐', '🍤', '🥚', '🍳', '🥘', '🫕', '🍕', '🍔', '🍟', '🌮', '🌯', '🥗', '🥙', '🍢', '🍡', '🍰', '🎂', '🍮', '🍦', '🧁', '🥧', '🍎', '🍊', '🍋', '🍉', '🍇', '🍓', '🫐', '🍒', '🍑', '🥝', '🥑', '🍅', '🥔', '🥕', '🌽', '🥦', '🥬', '🥒', '🌶️', '🧄', '🧅', '🍄', '🍆', '🥜', '🌰', '🍞', '🥖', '🧀', '🍯', '🍫', '🍪', '🍩', '☕', '🍵', '🧋', '🥤', '🍷', '🍺', '🍽️', '🍴', '🥢'];

  function compressImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const max = 900;
          let w = img.width, h = img.height;
          if (w > max || h > max) {
            const ratio = Math.min(max / w, max / h);
            w = Math.round(w * ratio); h = Math.round(h * ratio);
          }
          const canvas = document.createElement('canvas');
          canvas.width = w; canvas.height = h;
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        };
        img.onerror = reject;
        img.src = reader.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function dishVisual(d) {
    return d.image
      ? `<div class="entry-photo"><img src="${esc(d.image)}" alt="${esc(d.name)}" /></div>`
      : `<div class="entry-photo">${esc(d.emoji)}</div>`;
  }

  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

  function render() {
    if (!state) return;
    renderPlayers();
    renderMenuList();
    renderDishes();
    renderTodayMenu();
    renderShopping();
    renderHistory();
    renderAllReviews();
    renderWishes();
    renderNotes();
  }

  function renderPlayers() {
    for (const id of ['p1', 'p2']) {
      const p = state.players[id];
      $('name-' + id).textContent = p.name;
      $('avatar-' + id).textContent = p.avatar;
      const cloudMode = window.KitchenStore && window.KitchenStore.isCloud();
      const isOn = (online[id] || 0) > 0;
      $('online-' + id).classList.toggle('on', cloudMode || isOn);
      $('status-' + id).textContent = cloudMode ? '云端已连接 ♡' : (isOn ? '正在厨房里 ♡' : '暂时离线');
      $('playerCard-' + id).classList.toggle('me', me === id);
      const btn = document.querySelector(`[data-choose="${id}"]`);
      btn.classList.toggle('active', me === id);
      btn.textContent = me === id ? '✓ 是我' : '我是 TA';
    }
    const both = Object.values(state.votes || {}).some((v) => v.includes('p1') && v.includes('p2'));
    $('matchHint').textContent = both ? '心有灵犀！✨' : '等你们撞菜呀';
    const d = new Date();
    const week = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()];
    $('dateBadge').textContent = `${d.getMonth() + 1}月${d.getDate()}日 ${week}`;
  }

  // ---------- 我的菜单 ----------
  function renderMenuList() {
    if (!state.dishes.length) {
      $('menuList').innerHTML = `<div class="empty">
        <span class="big">🍽️</span>
        <p>菜单还是空的，添加第一道你们爱吃的菜吧。</p>
        <div class="btn-row" style="justify-content:center">
          <button class="btn primary" data-menu-act="add">＋ 添加一道菜</button>
          <button class="btn ghost" data-menu-act="import">导入几道家常菜</button>
        </div>
      </div>`;
      return;
    }
    const groups = new Map();
    state.dishes.forEach((d) => {
      const cat = d.category || '我的菜';
      if (!groups.has(cat)) groups.set(cat, []);
      groups.get(cat).push(d);
    });
    let idx = 0;
    $('menuList').innerHTML = [...groups.entries()].map(([cat, dishes]) => `
      <div class="course">
        <div class="course-name">${ROMAN[idx++] || idx} · ${esc(cat)}</div>
        ${dishes.map((d) => {
          const reviews = (state.reviews || {})[d.id] || [];
          const avg = reviews.length ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1) : null;
          return `<div class="dish-entry">
            <div class="entry-top">
              ${dishVisual(d)}
              <span class="entry-name">${esc(d.name)}</span>
              <span class="entry-dots"></span>
              <span class="entry-time">${esc(d.minutes)} min</span>
            </div>
            <div class="entry-desc">${d.desc ? esc(d.desc) : '尚无介绍，点「编辑」写一句吧。'}</div>
            <div class="entry-ingredients">${esc((d.ingredients || []).join(' · ')) || '未填食材'}</div>
            <div class="entry-foot">
              <span class="entry-tags">${esc(d.difficulty)}${avg ? ` · ★ ${esc(avg)} （${reviews.length}条吃评）` : ''}</span>
              <span class="entry-actions">
                <button class="text-action" data-menu-act="edit" data-id="${esc(d.id)}">编辑</button>
                <button class="remove-btn" data-menu-act="remove" data-id="${esc(d.id)}" title="删除">✕</button>
              </span>
            </div>
          </div>`;
        }).join('')}
      </div>`).join('');
  }

  function openDishForm(id) {
    const d = id ? state.dishes.find((x) => x.id === id) : null;
    const cats = ['家常', '清爽', '下饭', '硬菜', '汤羹', '主食', '甜品'];
    let formImageUrl = d ? (d.image || '') : '';
    const initialEmoji = d ? d.emoji : '🍽️';
    showModal(`<h3>${d ? '编辑这道菜' : '添加一道菜'}</h3>
      <p>菜名、图标、照片和介绍都由你们自己定，之后随时可以改。</p>
      <form class="form-grid" id="dishForm">
        <label class="wide">菜名<input id="fName" maxlength="24" value="${esc(d ? d.name : '')}" placeholder="例如：番茄牛腩" required /></label>
        <label class="wide">专属介绍<input id="fDesc" maxlength="120" value="${esc(d ? d.desc : '')}" placeholder="写一句只有我们懂的介绍" /></label>
        <label>图标
          <button type="button" class="emoji-btn" id="emojiBtn">${esc(initialEmoji)}</button>
          <input type="hidden" id="fEmoji" value="${esc(initialEmoji)}" />
          <div class="emoji-grid hidden" id="emojiGrid">${EMOJIS.map((e) => `<button type="button" data-emoji="${e}">${e}</button>`).join('')}</div>
        </label>
        <label>分类<input id="fCategory" maxlength="12" value="${esc(d ? d.category : '家常')}" list="catOptions" /><datalist id="catOptions">${cats.map((c) => `<option value="${c}"></option>`).join('')}</datalist></label>
        <label>用时（分钟）<input id="fMinutes" type="number" min="1" max="480" value="${d ? esc(d.minutes) : 20}" /></label>
        <label>难度<select id="fDifficulty">${['简单', '中等', '困难'].map((x) => `<option ${d && d.difficulty === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
        <label class="wide">照片（可选）
          <input type="file" id="fPhotoFile" accept="image/*" hidden />
          <div class="photo-row">
            <div class="photo-preview" id="photoPreview">${formImageUrl ? `<img src="${esc(formImageUrl)}" alt="菜品照片" />` : '<span>暂无照片</span>'}</div>
            <div class="btn-row">
              <button type="button" class="btn ghost small" id="choosePhoto">选择照片</button>
              <button type="button" class="btn ghost small" id="removePhoto">移除</button>
            </div>
          </div>
        </label>
        <label class="wide">食材（用逗号隔开）<input id="fIngredients" maxlength="200" value="${esc(d ? (d.ingredients || []).join('，') : '')}" placeholder="番茄，牛腩，姜，八角" /></label>
        <div class="modal-actions" style="grid-column:1/-1">
          <button type="button" class="btn ghost" id="cancelDish">取消</button>
          <button type="submit" class="btn primary">${d ? '保存修改' : '加入菜单'}</button>
        </div>
      </form>`);
    $('cancelDish').onclick = closeModal;
    $('emojiBtn').onclick = () => $('emojiGrid').classList.toggle('hidden');
    $('emojiGrid').onclick = (e) => {
      const b = e.target.closest('[data-emoji]');
      if (!b) return;
      $('fEmoji').value = b.dataset.emoji;
      $('emojiBtn').textContent = b.dataset.emoji;
      $('emojiGrid').classList.add('hidden');
    };
    $('choosePhoto').onclick = () => $('fPhotoFile').click();
    $('removePhoto').onclick = () => { formImageUrl = ''; $('photoPreview').innerHTML = '<span>暂无照片</span>'; };
    $('fPhotoFile').onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        toast('正在处理照片…');
        const dataUrl = await compressImage(file);
        formImageUrl = dataUrl;
        $('photoPreview').innerHTML = `<img src="${esc(formImageUrl)}" alt="菜品照片" />`;
        toast('照片已就绪');
      } catch (err) { toast('照片上传失败：' + err.message); }
    };
    $('dishForm').onsubmit = (ev) => {
      ev.preventDefault();
      const payload = {
        name: $('fName').value.trim(),
        desc: $('fDesc').value.trim(),
        emoji: $('fEmoji').value.trim(),
        category: $('fCategory').value.trim(),
        minutes: Number($('fMinutes').value) || 15,
        difficulty: $('fDifficulty').value,
        ingredients: $('fIngredients').value,
        image: formImageUrl
      };
      if (!payload.name) return;
      send(d ? 'editDish' : 'addDish', d ? { ...payload, id: d.id } : payload);
      closeModal();
      toast(d ? '菜品已更新 ✎' : '已加进你的菜单 🍽️');
    };
  }

  // ---------- 点菜 ----------
  function renderDishes() {
    const cats = ['全部', ...new Set(state.dishes.map((d) => d.category))];
    if (!cats.includes(filter)) filter = '全部';
    $('filterRow').innerHTML = cats.map((c) => `<button class="filter-chip ${c === filter ? 'active' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`).join('');

    const list = state.dishes.filter((d) => filter === '全部' || d.category === filter);
    if (!list.length) {
      $('dishGrid').innerHTML = `<div class="empty">
        <span class="big">🍽️</span>
        <p>${state.dishes.length ? '这个分类还没有菜。' : '菜单还是空的，先去「我的菜单」添加一道菜吧。'}</p>
        <button class="btn primary" data-act="goMenu">去我的菜单</button>
      </div>`;
    } else {
      const groups = new Map();
      list.forEach((d) => {
        const cat = d.category || '我的菜';
        if (!groups.has(cat)) groups.set(cat, []);
        groups.get(cat).push(d);
      });
      let idx = 0;
      $('dishGrid').innerHTML = [...groups.entries()].map(([cat, dishes]) => `
        <div class="course">
          <div class="course-name">${ROMAN[idx++] || idx} · ${esc(cat)}</div>
          ${dishes.map((d) => {
            const voters = state.votes[d.id] || [];
            const mine = voters.includes(me);
            const matched = voters.includes('p1') && voters.includes('p2');
            const inMenu = state.todayMenu.some((m) => m.dishId === d.id);
            const v1 = voters.includes('p1'), v2 = voters.includes('p2');
            const reviews = (state.reviews || {})[d.id] || [];
            const avg = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;
            const mineReview = reviews.find((r) => r.from === me);
            const expanded = expandedReviews.has(d.id);

            const reviewHtml = !expanded ? '' : `<div class="review-box">
              <div class="rate-row">
                <span>我的评分</span><span class="stars">${starHtml(mineReview ? mineReview.rating : 0, d.id, true)}</span>
                <span>${mineReview ? '点星星可修改' : '点星星打分'}</span>
              </div>
              <div class="review-input-row">
                <input type="text" maxlength="120" data-review-input="${esc(d.id)}" value="${esc(mineReview ? mineReview.text : '')}" placeholder="写一句吃评…" />
                <button type="button" class="btn ghost" data-act="submitReview" data-id="${esc(d.id)}">留下吃评</button>
              </div>
              <div class="review-list">
                ${reviews.length ? reviews.map((r) => `<div class="review-item ${r.from === me ? 'mine' : ''}">
                  <div class="review-meta">
                    <span>${esc(state.players[r.from]?.avatar || '')} ${esc(state.players[r.from]?.name || '')}</span>
                    <span class="stars">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span>
                    <time>${fmtTime(r.time)}</time>
                    ${r.from === me ? `<button class="review-del" data-act="delReview" data-id="${esc(r.id)}" title="删除">✕</button>` : ''}
                  </div>
                  ${r.text ? `<span class="review-text">「${esc(r.text)}」</span>` : ''}
                </div>`).join('') : '<div class="review-empty">还没有吃评，第一个来写吧～</div>'}
              </div>
            </div>`;

            return `<div class="dish-entry ${state.spinResult === d.id ? 'spin-pick' : ''}">
              <div class="entry-top">
                ${dishVisual(d)}
                <span class="entry-name">${esc(d.name)}</span>
                <span class="entry-dots"></span>
                <span class="entry-time">${esc(d.minutes)} min</span>
              </div>
              <div class="entry-desc">${d.desc ? esc(d.desc) : '尚无介绍。'}</div>
              <div class="entry-ingredients">${esc((d.ingredients || []).join(' · ')) || '未填食材'}</div>
              <div class="entry-foot">
                <span class="entry-tags">
                  <span class="vote-heart ${v1 ? 'on' : ''}">${v1 ? '♥' : '♡'}</span>
                  <span class="vote-heart ${v2 ? 'on p2' : ''}">${v2 ? '♥' : '♡'}</span>
                  <span class="entry-rating">${reviews.length ? `★ ${avg.toFixed(1)} · ${reviews.length}条吃评` : '尚未评分'}</span>
                  ${matched ? '<span class="match-note">心有灵犀 ✦</span>' : ''}
                </span>
                <span class="entry-actions">
                  <button class="text-action ${mine ? 'voted' : ''}" data-act="vote" data-id="${esc(d.id)}">${mine ? '♥ 我想吃' : '♡ 我想吃'}</button>
                  <button class="text-action" data-act="addMenu" data-id="${esc(d.id)}" ${inMenu ? 'disabled' : ''}>${inMenu ? '✓ 已入菜单' : '加入菜单'}</button>
                  <button class="review-toggle" data-act="toggleReview" data-id="${esc(d.id)}">${expanded ? '收起吃评' : `吃评${reviews.length ? '（' + reviews.length + '）' : ''}`}</button>
                </span>
              </div>
              ${reviewHtml}
            </div>`;
          }).join('')}
        </div>`).join('');
    }

    const sr = $('spinResult');
    if (state.spinResult) {
      const d = state.dishes.find((x) => x.id === state.spinResult);
      if (d) {
        sr.classList.remove('hidden');
        sr.innerHTML = `<span>🎲 命运之选：<strong>${esc(d.emoji)} ${esc(d.name)}</strong>　就它了？</span>
          <span><button class="btn primary small" data-act="useSpin" data-id="${esc(d.id)}">就吃这个</button> <button class="btn ghost small" data-act="clearSpin">再转一次</button></span>`;
      } else sr.classList.add('hidden');
    } else sr.classList.add('hidden');
  }

  function renderTodayMenu() {
    $('menuCount').textContent = state.todayMenu.length;
    $('todayMenu').innerHTML = state.todayMenu.length ? state.todayMenu.map((m) => {
      const d = state.dishes.find((x) => x.id === m.dishId);
      if (!d) return '';
      const statusText = { todo: '⏳ 待做', cooking: '🍳 制作中', done: '✅ 已完成' }[m.status] || '⏳ 待做';
      const chef = m.chef ? state.players[m.chef].name : null;
      const helper = m.helper ? state.players[m.helper].name : null;
      return `<div class="menu-item ${m.status === 'done' ? 'done' : ''}">
        ${dishVisual(d)}
        <div class="menu-main">
          <div class="menu-name">${esc(d.name)}</div>
          <div class="menu-detail">${esc(d.minutes)} 分钟 · 主厨：${esc(chef || '待认领')} · 帮厨：${esc(helper || '待认领')}</div>
        </div>
        <div class="menu-controls">
          <button class="role-btn ${m.chef === me ? 'on' : ''}" data-act="role" data-id="${esc(m.id)}" data-role="chef" ${chef && m.chef !== me ? 'disabled' : ''}>${m.chef === me ? '✓ 我是主厨' : chef ? `${esc(chef)}主厨` : '认领主厨'}</button>
          <button class="role-btn ${m.helper === me ? 'on p2' : ''}" data-act="role" data-id="${esc(m.id)}" data-role="helper" ${helper && m.helper !== me ? 'disabled' : ''}>${m.helper === me ? '✓ 我是帮厨' : helper ? `${esc(helper)}帮厨` : '认领帮厨'}</button>
          <button class="status-btn ${esc(m.status)}" data-act="status" data-id="${esc(m.id)}">${statusText}</button>
          <button class="remove-btn" data-act="removeMenu" data-id="${esc(m.id)}">✕</button>
        </div>
      </div>`;
    }).join('') : '<div class="empty"><span class="big">🍳</span><p>今日菜单空空的，点几道想吃的吧。</p></div>';
  }

  function renderShopping() {
    const map = new Map();
    for (const m of state.todayMenu) {
      const d = state.dishes.find((x) => x.id === m.dishId);
      if (!d) continue;
      for (const ing of d.ingredients || []) if (!map.has(ing)) map.set(ing, []);
    }
    const total = map.size;
    const done = [...map.keys()].filter((k) => state.checkedIngredients[k]).length;
    $('cartBadge').textContent = total - done;
    $('shoppingSummary').innerHTML = total
      ? `今日菜单需要 <b>${total}</b> 样食材，已买到 <b>${done}</b> 样，还剩 <b>${total - done}</b> 样。买到的会自动同步给对方。`
      : '先把菜加进「今日菜单」，食材会自动出现在这里。';
    $('shoppingList').innerHTML = map.size ? [...map.keys()].map((ing) => {
      const checked = state.checkedIngredients[ing];
      const who = checked ? (state.players[checked]?.name || '') + ' 买好了' : '';
      return `<label class="ingredient ${checked ? 'checked' : ''}"><input type="checkbox" data-act="ingredient" data-key="${esc(ing)}" ${checked ? 'checked' : ''} />${esc(ing)}<span class="who">${esc(who)}</span></label>`;
    }).join('') : '<div class="empty"><span class="big">🛒</span><p>还没有要买的食材。</p></div>';
  }

  function renderHistory() {
    const allDishes = state.history.flatMap((h) => h.dishes);
    const counts = {};
    allDishes.forEach((d) => { counts[d.name] = (counts[d.name] || 0) + 1; });
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    const chefCount = (id) => allDishes.filter((d) => d.chef === id).length;
    $('statsRow').innerHTML = `
      <div class="stat"><div class="num">${state.history.length}</div><div class="label">一起做过的顿数</div></div>
      <div class="stat"><div class="num">${allDishes.length}</div><div class="label">累计吃过的菜</div></div>
      <div class="stat"><div class="num">${top ? esc(top[0]) : '—'}</div><div class="label">最常做的菜${top ? ` · ${top[1]}次` : ''}</div></div>
      <div class="stat"><div class="num">${chefCount('p1')} : ${chefCount('p2')}</div><div class="label">主厨次数 ${esc(state.players.p1.name)} : ${esc(state.players.p2.name)}</div></div>`;
    $('historyList').innerHTML = state.history.length ? state.history.map((h) => `
      <div class="history-item">
        <div class="history-date">📅 ${fmtTime(h.date)} 的一餐</div>
        <div class="history-dishes">${h.dishes.map((d) => `<span class="history-dish">${esc(d.name)}${d.chef ? ` · ${esc(state.players[d.chef]?.name || '')}主厨` : ''}</span>`).join('')}</div>
      </div>`).join('') : '<div class="empty"><p>还没有记录，做完一顿饭点「今日份吃光光」就能记下来。</p></div>';
  }

  function renderAllReviews() {
    const all = [];
    for (const [dishId, list] of Object.entries(state.reviews || {})) {
      const dish = state.dishes.find((d) => d.id === dishId);
      for (const r of list) all.push({ ...r, dishName: dish?.name || '未知菜品' });
    }
    all.sort((a, b) => b.time - a.time);
    $('allReviews').innerHTML = all.length ? all.map((r) => `
      <div class="all-review-item">
        <span class="who">${esc(r.dishName)} · ${esc(state.players[r.from]?.name || '')}</span>
        <span class="stars">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span>
        <time>${fmtTime(r.time)}</time>
        ${r.text ? `<div class="text">「${esc(r.text)}」</div>` : ''}
      </div>`).join('') : '<div class="empty"><p>还没有吃评，去菜品卡片上点星星、写一句吧。</p></div>';
  }

  function renderNotes() {
    $('noteCount').textContent = state.notes.length;
    $('notesList').innerHTML = state.notes.length ? state.notes.map((n) => `
      <div class="note ${n.from === me ? 'mine' : ''}">
        <div class="note-meta"><span>${esc(state.players[n.from]?.avatar || '')} ${esc(state.players[n.from]?.name || '')} · ${fmtTime(n.time)}</span>
        ${n.from === me ? `<button class="note-del" data-note-del="${esc(n.id)}">删除</button>` : ''}</div>
        ${esc(n.text)}
      </div>`).join('') : '<div class="empty"><p>还没有小纸条，写第一句悄悄话吧。</p></div>';
  }

  // ---------- 许愿菜单 ----------
  function renderWishes() {
    const wishes = state.wishes || [];
    $('wishList').innerHTML = wishes.length ? wishes.map((w) => {
      const done = w.status === 'done';
      const fulfiller = w.fulfilledBy ? state.players[w.fulfilledBy]?.name : '';
      return `<div class="wish-item ${done ? 'done' : ''}">
        <div class="wish-icon">${w.image ? `<img src="${esc(w.image)}" alt="" />` : esc(w.emoji || '✨')}</div>
        <div class="wish-main">
          <div class="wish-title">${esc(w.name)}</div>
          <div class="wish-desc">${w.desc ? esc(w.desc) : '没有理由，就是想吃。'}</div>
          <div class="wish-meta">${esc(state.players[w.from]?.avatar || '')} ${esc(state.players[w.from]?.name || '')} 许愿 · ${fmtTime(w.time)}${done ? ` · 由 ${esc(fulfiller)} 实现` : ''}</div>
        </div>
        <div class="wish-actions">
          ${done
            ? `<button class="text-action" data-wish-act="revive" data-id="${esc(w.id)}">再许一次</button>`
            : `<button class="btn primary small" data-wish-act="fulfill" data-id="${esc(w.id)}">✦ 实现它</button>`}
          ${w.from === me ? `<button class="remove-btn" data-wish-act="remove" data-id="${esc(w.id)}" title="删除">✕</button>` : ''}
        </div>
      </div>`;
    }).join('') : `<div class="empty">
      <span class="big">✨</span>
      <p>还没有愿望，许一个想吃的吧。</p>
      <button class="btn primary" data-wish-act="add">＋ 许个愿</button>
    </div>`;
  }

  function openWishForm() {
    let wishImage = '';
    showModal(`<h3>✨ 许个愿</h3>
      <p>想吃什么先记下来，等 TA 来实现。</p>
      <form class="form-grid" id="wishForm">
        <label class="wide">想吃的<input id="wName" maxlength="24" placeholder="例如：冰镇西瓜" required /></label>
        <label class="wide">为什么想吃<input id="wDesc" maxlength="120" placeholder="写一句理由…" /></label>
        <label>图标
          <button type="button" class="emoji-btn" id="wEmojiBtn">✨</button>
          <input type="hidden" id="wEmoji" value="✨" />
          <div class="emoji-grid hidden" id="wEmojiGrid">${EMOJIS.map((e) => `<button type="button" data-emoji="${e}">${e}</button>`).join('')}</div>
        </label>
        <label>照片（可选）
          <input type="file" id="wPhotoFile" accept="image/*" hidden />
          <div class="photo-row">
            <div class="photo-preview" id="wPhotoPreview"><span>暂无照片</span></div>
            <button type="button" class="btn ghost small" id="wChoosePhoto">选择照片</button>
          </div>
        </label>
        <div class="modal-actions" style="grid-column:1/-1">
          <button type="button" class="btn ghost" id="cancelWish">取消</button>
          <button type="submit" class="btn primary">许下愿望</button>
        </div>
      </form>`);
    $('cancelWish').onclick = closeModal;
    $('wEmojiBtn').onclick = () => $('wEmojiGrid').classList.toggle('hidden');
    $('wEmojiGrid').onclick = (e) => {
      const b = e.target.closest('[data-emoji]');
      if (!b) return;
      $('wEmoji').value = b.dataset.emoji;
      $('wEmojiBtn').textContent = b.dataset.emoji;
      $('wEmojiGrid').classList.add('hidden');
    };
    $('wChoosePhoto').onclick = () => $('wPhotoFile').click();
    $('wPhotoFile').onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        toast('正在处理照片…');
        const dataUrl = await compressImage(file);
        wishImage = dataUrl;
        $('wPhotoPreview').innerHTML = `<img src="${esc(wishImage)}" alt="愿望照片" />`;
      } catch (err) { toast('照片上传失败：' + err.message); }
    };
    $('wishForm').onsubmit = (ev) => {
      ev.preventDefault();
      const name = $('wName').value.trim();
      if (!name) return;
      send('addWish', { name, desc: $('wDesc').value.trim(), emoji: $('wEmoji').value, image: wishImage });
      closeModal();
      toast('愿望已许下 ✨');
    };
  }

  // ---------- 事件 ----------
  document.querySelectorAll('[data-choose]').forEach((b) => b.addEventListener('click', () => setMe(b.dataset.choose)));
  document.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => openEdit(b.dataset.edit)));

  $('tabs').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tab]');
    if (!btn) return;
    tab = btn.dataset.tab;
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t === btn));
    document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('active', p.id === `panel-${tab}`));
  });

  $('addDishBtn').addEventListener('click', () => openDishForm());
  $('addWishBtn').addEventListener('click', () => openWishForm());
  $('wishList').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-wish-act]');
    if (!btn) return;
    const act = btn.dataset.wishAct;
    if (act === 'add') openWishForm();
    else if (act === 'fulfill') { send('fulfillWish', { id: btn.dataset.id }); toast('愿望实现啦，已加进菜单 ✦'); }
    else if (act === 'revive') send('reviveWish', { id: btn.dataset.id });
    else if (act === 'remove') send('removeWish', { id: btn.dataset.id });
  });
  $('menuList').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-menu-act]');
    if (!btn) return;
    if (btn.dataset.menuAct === 'add') openDishForm();
    else if (btn.dataset.menuAct === 'import') { send('importPresets'); toast('示例菜已导入，随时可以改或删'); }
    else if (btn.dataset.menuAct === 'edit') openDishForm(btn.dataset.id);
    else if (btn.dataset.menuAct === 'remove') send('removeDish', { id: btn.dataset.id });
  });

  $('filterRow').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-cat]');
    if (!chip) return;
    filter = chip.dataset.cat;
    renderDishes();
  });

  $('dishGrid').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const id = btn.dataset.id;
    const act = btn.dataset.act;
    if (act === 'goMenu') {
      document.querySelector('[data-tab="menu"]').click();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (act === 'vote') send('toggleVote', { id });
    else if (act === 'addMenu') { send('addToMenu', { id }); toast('已放进今日菜单 ✨'); }
    else if (act === 'useSpin') send('addToMenu', { id });
    else if (act === 'clearSpin') send('clearVotes');
    else if (act === 'toggleReview') {
      if (expandedReviews.has(id)) expandedReviews.delete(id); else expandedReviews.add(id);
      renderDishes();
    } else if (act === 'rate') {
      const input = document.querySelector(`[data-review-input="${CSS.escape(id)}"]`);
      send('addReview', { dishId: id, rating: Number(btn.dataset.value), text: input ? input.value : '' });
    } else if (act === 'submitReview') {
      const input = document.querySelector(`[data-review-input="${CSS.escape(id)}"]`);
      const text = input ? input.value.trim() : '';
      const reviews = (state.reviews || {})[id] || [];
      const mineReview = reviews.find((r) => r.from === me);
      if (!mineReview) { toast('先点星星打个分嘛 ⭐'); return; }
      send('addReview', { dishId: id, rating: mineReview.rating, text });
      toast('吃评已写下 💬');
    } else if (act === 'delReview') send('removeReview', { id });
  });

  $('todayMenu').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    if (btn.dataset.act === 'role') send('claimRole', { id: btn.dataset.id, role: btn.dataset.role });
    else if (btn.dataset.act === 'status') {
      const item = state.todayMenu.find((m) => m.id === btn.dataset.id);
      if (item) send('setStatus', { id: item.id, status: { todo: 'cooking', cooking: 'done', done: 'todo' }[item.status] });
    } else if (btn.dataset.act === 'removeMenu') send('removeFromMenu', { id: btn.dataset.id });
  });

  $('shoppingList').addEventListener('change', (e) => {
    const box = e.target.closest('[data-act="ingredient"]');
    if (box) send('toggleIngredient', { key: box.dataset.key });
  });

  $('spinBtn').addEventListener('click', () => {
    if (!Object.values(state.votes || {}).some((v) => v.length)) { toast('先点几道想吃的，再来转转盘～'); return; }
    send('spin');
  });
  $('clearVotesBtn').addEventListener('click', () => { send('clearVotes'); toast('点菜已清空'); });
  $('clearCheckedBtn').addEventListener('click', () => { send('clearIngredients'); toast('勾选已重置'); });

  $('finishDayBtn').addEventListener('click', () => {
    if (!state.todayMenu.length) { toast('今日菜单还是空的呀～'); return; }
    showModal(`<h3>🎉 今天做完啦？</h3><p>今日菜单会存进「吃评记录」，点菜和清单会清空，准备迎接下一顿。</p>
      <div class="modal-actions"><button class="btn ghost" id="cancelFinish">再等等</button><button class="btn primary" id="confirmFinish">记下来</button></div>`);
    $('cancelFinish').onclick = closeModal;
    $('confirmFinish').onclick = () => { send('finishDay'); closeModal(); toast('这一餐已经记下来啦 💗'); };
  });

  $('resetBtn').addEventListener('click', () => {
    showModal(`<h3>⚠️ 清空所有数据？</h3><p>菜单、历史、吃评和小纸条都会恢复初始状态，<b>无法撤销</b>。确定吗？</p>
      <div class="modal-actions"><button class="btn ghost" id="cancelReset">不要</button><button class="btn ghost danger" id="confirmReset">确定清空</button></div>`);
    $('cancelReset').onclick = closeModal;
    $('confirmReset').onclick = () => { send('resetAll'); closeModal(); localStorage.removeItem('ek_player'); toast('已恢复初始状态'); };
  });

  function openEdit(id) {
    const p = state.players[id];
    const avatars = ['🦊', '🐻', '🐰', '🐱', '🐼', '🐶'];
    showModal(`<h3>✎ 修改身份</h3><p>起个可爱的名字，选一个专属头像。</p>
      <form class="form-grid" id="editForm">
        <label class="wide">昵称<input id="editName" maxlength="16" value="${esc(p.name)}" required /></label>
        <label class="wide">头像<div class="avatar-options">${avatars.map((a) => `<button type="button" class="avatar-option ${a === p.avatar ? 'sel' : ''}" data-av="${a}">${a}</button>`).join('')}</div></label>
        <input type="hidden" id="editAvatar" value="${esc(p.avatar)}" />
        <div class="modal-actions" style="grid-column:1/-1">
          <button type="button" class="btn ghost" id="cancelEdit">取消</button>
          <button type="submit" class="btn primary">保存</button>
        </div>
      </form>`);
    document.querySelectorAll('.avatar-option').forEach((b) => b.addEventListener('click', () => {
      document.querySelectorAll('.avatar-option').forEach((x) => x.classList.remove('sel'));
      b.classList.add('sel');
      $('editAvatar').value = b.dataset.av;
    }));
    $('cancelEdit').onclick = closeModal;
    $('editForm').onsubmit = (ev) => {
      ev.preventDefault();
      const name = $('editName').value.trim();
      if (!name) return;
      window.KitchenStore.send('setPlayer', { name, avatar: $('editAvatar').value }, id);
      closeModal();
      toast('身份信息已更新 ♡');
    };
  }

  const drawer = $('notesDrawer'), overlay = $('drawerOverlay');
  $('notesBtn').addEventListener('click', () => { drawer.classList.add('open'); overlay.classList.add('show'); });
  $('closeNotesBtn').addEventListener('click', () => { drawer.classList.remove('open'); overlay.classList.remove('show'); });
  overlay.addEventListener('click', () => { drawer.classList.remove('open'); overlay.classList.remove('show'); });
  $('noteForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = $('noteInput').value.trim();
    if (!text) return;
    send('addNote', { text });
    $('noteInput').value = '';
    toast('纸条已送达 💌');
  });
  $('notesList').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-note-del]');
    if (btn) send('removeNote', { id: btn.dataset.noteDel });
  });

  connect();
})();
