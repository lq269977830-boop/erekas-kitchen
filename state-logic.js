(function(){
  'use strict';
const MAX_NAME = 16;
const MAX_DISH_NAME = 24;
const MAX_DESC = 120;
const MAX_REVIEW = 120;
const MAX_CATEGORY = 12;
const MAX_NOTE = 80;
const MAX_DISHES = 300;
const MAX_HISTORY = 100;
const MAX_NOTES = 60;

// 可选的示例菜，只有用户主动点「导入示例」才会加入菜单
const PRESETS = [
  { name: '番茄炒蛋', emoji: '🍅', category: '家常', minutes: 10, difficulty: '简单', ingredients: ['番茄', '鸡蛋', '葱花', '盐', '糖'], desc: '红黄配色的经典，吵架也要吃完的一道。' },
  { name: '可乐鸡翅', emoji: '🍗', category: '家常', minutes: 25, difficulty: '简单', ingredients: ['鸡翅', '可乐', '姜', '生抽'], desc: '甜甜的，像认输时说的那句「我错了」。' },
  { name: '酸辣土豆丝', emoji: '🥔', category: '家常', minutes: 15, difficulty: '简单', ingredients: ['土豆', '干辣椒', '蒜', '醋'], desc: '酸得上头，辣得过瘾，专治没胃口。' },
  { name: '蒜蓉西兰花', emoji: '🥦', category: '清爽', minutes: 10, difficulty: '简单', ingredients: ['西兰花', '蒜', '盐'], desc: '假装很健康的那一盘，其实蒜香才是主角。' },
  { name: '虾仁滑蛋', emoji: '🍤', category: '家常', minutes: 15, difficulty: '简单', ingredients: ['虾仁', '鸡蛋', '牛奶', '盐'], desc: '软软嫩嫩，适合哄人的晚上。' },
  { name: '麻婆豆腐', emoji: '🌶️', category: '下饭', minutes: 20, difficulty: '简单', ingredients: ['豆腐', '肉末', '豆瓣酱', '花椒'], desc: '麻辣鲜香，米饭杀手，小心烫嘴。' },
  { name: '糖醋排骨', emoji: '🍖', category: '硬菜', minutes: 40, difficulty: '中等', ingredients: ['排骨', '冰糖', '醋', '生抽', '姜'], desc: '酸甜口，谁做谁是小厨神。' },
  { name: '红烧肉', emoji: '🥩', category: '硬菜', minutes: 60, difficulty: '中等', ingredients: ['五花肉', '冰糖', '八角', '生抽', '老抽'], desc: '慢慢炖一小时，换一句「好吃到不想说话」。' },
  { name: '香菇鸡汤', emoji: '🍲', category: '汤羹', minutes: 45, difficulty: '简单', ingredients: ['鸡腿', '香菇', '姜', '枸杞'], desc: '热气腾腾，适合下雨天和闹别扭之后。' },
  { name: '蛋炒饭', emoji: '🍚', category: '主食', minutes: 10, difficulty: '简单', ingredients: ['米饭', '鸡蛋', '葱花', '盐'], desc: '冰箱剩什么就放什么，永远不出错。' },
  { name: '番茄意面', emoji: '🍝', category: '主食', minutes: 20, difficulty: '简单', ingredients: ['意面', '番茄', '洋葱', '黑胡椒'], desc: '深夜饿肚子的救命稻草。' },
  { name: '拍黄瓜', emoji: '🥒', category: '清爽', minutes: 5, difficulty: '简单', ingredients: ['黄瓜', '蒜', '醋', '香油'], desc: '五分钟搞定，爽脆解腻的小透明。' }
];

function uid(prefix = 'id') {
  return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
}

function clean(str, max) {
  return String(str == null ? '' : str).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
}

function parseIngredients(p) {
  if (Array.isArray(p)) return p.map((x) => clean(x, 20)).filter(Boolean).slice(0, 20);
  return clean(p, 200).split(/[,，、\s]+/).filter(Boolean).slice(0, 20);
}

function makeDish(p, actor) {
  return {
    id: uid('dish'),
    name: clean(p.name, MAX_DISH_NAME),
    emoji: clean(p.emoji, 8) || '🍽️',
    category: clean(p.category, MAX_CATEGORY) || '我的菜',
    minutes: Math.min(480, Math.max(1, Number(p.minutes) || 15)),
    difficulty: ['简单', '中等', '困难'].includes(p.difficulty) ? p.difficulty : '简单',
    ingredients: parseIngredients(p.ingredients),
    desc: clean(p.desc, MAX_DESC),
    image: typeof p.image === 'string' ? p.image.slice(0, 400000) : '',
    addedBy: actor
  };
}


  function dishById(S, id) { return S.dishes.find((d) => d.id === id); }
function defaultState() {
  return {
    version: 3,
    players: {
      p1: { id: 'p1', name: 'Ereka', avatar: '🦊' },
      p2: { id: 'p2', name: '宝儿', avatar: '🐻' }
    },
    dishes: [],
    votes: {},
    todayMenu: [],
    checkedIngredients: {},
    reviews: {},
    wishes: [],
    notes: [],
    history: [],
    spinResult: null,
    updatedAt: Date.now()
  };
}


function applyAction(S, action) {
  if (!action || typeof action.type !== 'string') return;
  const actor = action.actor === 'p2' ? 'p2' : 'p1';
  const p = action.payload || {};

  switch (action.type) {
    case 'setPlayer': {
      const name = clean(p.name, MAX_NAME);
      if (!name) return;
      S.players[actor] = { ...S.players[actor], name, avatar: ['🦊', '🐻', '🐰', '🐱', '🐼', '🐶'].includes(p.avatar) ? p.avatar : S.players[actor].avatar };
      break;
    }
    case 'addDish': {
      const name = clean(p.name, MAX_DISH_NAME);
      if (!name || S.dishes.length >= MAX_DISHES) return;
      if (S.dishes.some((d) => d.name === name)) return;
      S.dishes.push(makeDish(p, actor));
      break;
    }
    case 'editDish': {
      const dish = dishById(S, p.id);
      if (!dish) return;
      const name = clean(p.name, MAX_DISH_NAME);
      if (!name) return;
      if (S.dishes.some((d) => d.name === name && d.id !== dish.id)) return;
      const updated = makeDish(p, dish.addedBy || actor);
      S.dishes = S.dishes.map((d) => (d.id === dish.id ? { ...updated, id: dish.id } : d));
      break;
    }
    case 'removeDish': {
      S.dishes = S.dishes.filter((d) => d.id !== p.id);
      delete S.votes[p.id];
      delete S.reviews[p.id];
      S.todayMenu = S.todayMenu.filter((m) => m.dishId !== p.id);
      break;
    }
    case 'importPresets': {
      for (const preset of PRESETS) {
        if (S.dishes.length >= MAX_DISHES) break;
        if (S.dishes.some((d) => d.name === preset.name)) continue;
        S.dishes.push(makeDish(preset, 'system'));
      }
      break;
    }
    case 'toggleVote': {
      if (!dishById(S, p.id)) return;
      const voters = new Set(S.votes[p.id] || []);
      if (voters.has(actor)) voters.delete(actor); else voters.add(actor);
      if (voters.size) S.votes[p.id] = [...voters]; else delete S.votes[p.id];
      break;
    }
    case 'clearVotes':
      S.votes = {};
      S.spinResult = null;
      break;
    case 'spin': {
      const candidates = S.dishes.filter((d) => (S.votes[d.id] || []).length > 0);
      if (!candidates.length) return;
      S.spinResult = candidates[Math.floor(Math.random() * candidates.length)].id;
      break;
    }
    case 'addToMenu': {
      if (!dishById(S, p.id) || S.todayMenu.some((m) => m.dishId === p.id)) return;
      S.todayMenu.push({ id: uid('menu'), dishId: p.id, chef: null, helper: null, status: 'todo' });
      break;
    }
    case 'removeFromMenu':
      S.todayMenu = S.todayMenu.filter((m) => m.id !== p.id);
      break;
    case 'claimRole': {
      const item = S.todayMenu.find((m) => m.id === p.id);
      if (!item) return;
      const role = p.role === 'chef' ? 'chef' : 'helper';
      item[role] = item[role] === actor ? null : actor;
      break;
    }
    case 'setStatus': {
      const item = S.todayMenu.find((m) => m.id === p.id);
      if (!item || !['todo', 'cooking', 'done'].includes(p.status)) return;
      item.status = p.status;
      break;
    }
    case 'toggleIngredient': {
      const key = clean(p.key, 60);
      if (!key) return;
      if (S.checkedIngredients[key]) delete S.checkedIngredients[key];
      else S.checkedIngredients[key] = actor;
      break;
    }
    case 'clearIngredients':
      S.checkedIngredients = {};
      break;
    case 'addReview': {
      if (!dishById(S, p.dishId)) return;
      const rating = Math.min(5, Math.max(1, Number(p.rating) || 0));
      if (!rating) return;
      const text = clean(p.text, MAX_REVIEW);
      if (!S.reviews[p.dishId]) S.reviews[p.dishId] = [];
      const list = S.reviews[p.dishId];
      const mine = list.find((r) => r.from === actor);
      if (mine) {
        mine.rating = rating;
        mine.text = text;
        mine.time = Date.now();
      } else {
        list.unshift({ id: uid('review'), from: actor, rating, text, time: Date.now() });
        S.reviews[p.dishId] = list.slice(0, 20);
      }
      break;
    }
    case 'removeReview': {
      for (const dishId of Object.keys(S.reviews)) {
        S.reviews[dishId] = S.reviews[dishId].filter((r) => r.id !== p.id || r.from !== actor);
      }
      break;
    }
    case 'addWish': {
      const name = clean(p.name, MAX_DISH_NAME);
      if (!name) return;
      S.wishes.unshift({
        id: uid('wish'),
        from: actor,
        name,
        desc: clean(p.desc, MAX_DESC),
        emoji: clean(p.emoji, 8) || '✨',
        image: typeof p.image === 'string' && p.image.length > 0 ? p.image : '',
        status: 'wish',
        time: Date.now()
      });
      S.wishes = S.wishes.slice(0, 100);
      break;
    }
    case 'removeWish':
      S.wishes = S.wishes.filter((w) => w.id !== p.id || w.from !== actor);
      break;
    case 'fulfillWish': {
      const w = S.wishes.find((x) => x.id === p.id);
      if (!w || w.status === 'done') return;
      if (!S.dishes.some((d) => d.name === w.name)) {
        S.dishes.push({
          id: uid('dish'),
          name: w.name,
          emoji: w.emoji || '✨',
          category: '许愿菜',
          minutes: Math.min(480, Math.max(1, Number(p.minutes) || 20)),
          difficulty: '简单',
          ingredients: parseIngredients(p.ingredients),
          desc: w.desc || '从许愿菜单实现的一道菜。',
          image: w.image || '',
          addedBy: actor
        });
      }
      w.status = 'done';
      w.fulfilledBy = actor;
      w.fulfilledAt = Date.now();
      break;
    }
    case 'reviveWish': {
      const w = S.wishes.find((x) => x.id === p.id);
      if (!w) return;
      w.status = 'wish';
      delete w.fulfilledBy;
      delete w.fulfilledAt;
      break;
    }
    case 'addNote': {
      const text = clean(p.text, MAX_NOTE);
      if (!text) return;
      S.notes.unshift({ id: uid('note'), from: actor, text, time: Date.now() });
      S.notes = S.notes.slice(0, MAX_NOTES);
      break;
    }
    case 'removeNote':
      S.notes = S.notes.filter((n) => n.id !== p.id || n.from !== actor);
      break;
    case 'finishDay': {
      if (!S.todayMenu.length) return;
      S.history.unshift({
        id: uid('day'),
        date: Date.now(),
        dishes: S.todayMenu.map((m) => ({ dishId: m.dishId, name: dishById(S, m.dishId)?.name || '未知菜品', chef: m.chef, helper: m.helper }))
      });
      S.history = S.history.slice(0, MAX_HISTORY);
      S.todayMenu = [];
      S.votes = {};
      S.checkedIngredients = {};
      S.spinResult = null;
      break;
    }
    case 'resetAll':
      return defaultState();
      break;
    default:
      return;
  }
  S.updatedAt = Date.now();
  return S;
}


  window.KitchenLogic = { defaultState: defaultState, applyAction: applyAction };
})();