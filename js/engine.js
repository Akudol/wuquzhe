// 无躯者 · 规则引擎（纯逻辑，浏览器和 Node 都能跑）
(function (root) {
  const D = root.DATA || require('./data.js');
  const { CARDS, AFFIXES, WEAPONS, ENEMIES, ENCOUNTERS, SOULS, SOUL_DECK, PARTS } = D;

  const SLOTS = ['head', 'torso', 'lh', 'rh', 'legs'];
  const HANDS = ['lh', 'rh'];
  const SLOT_NAME = { head: '头', torso: '躯干', lh: '左手', rh: '右手', legs: '双腿' };
  const LV = [0, 1, 1.3, 1.6], HPLV = [0, 1, 1.5, 2], DURLV = [0, 1, 1.3, 1.6];
  const TIER_HP = { normal: 1, elite: 1.35, boss: 1.9 };
  const TIER_DUR = { normal: 1.3, elite: 1.5, boss: 1.6 };
  const RARITY = ['普通', '精良', '稀有', '传说'];
  const BAG_MAX = 8;
  const POSSESS_AT = 0.3;

  // ---------- 随机 ----------
  function rnd(s) {
    let t = (s.rng = (s.rng + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const ri = (s, n) => Math.floor(rnd(s) * n);
  const pick = (s, a) => a[ri(s, a.length)];
  function shuffle(s, a) {
    for (let i = a.length - 1; i > 0; i--) { const j = ri(s, i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function weighted(s, arr, wf) {
    const ws = arr.map(wf); const tot = ws.reduce((a, b) => a + b, 0);
    if (tot <= 0) return pick(s, arr);
    let r = rnd(s) * tot;
    for (let i = 0; i < arr.length; i++) { r -= ws[i]; if (r <= 0) return arr[i]; }
    return arr[arr.length - 1];
  }
  function rollTable(s, t) { let r = rnd(s); for (let i = 0; i < t.length; i++) { r -= t[i]; if (r <= 0) return i; } return 0; }

  // ---------- 物品 ----------
  function affixPool(kind, slot) {
    return Object.keys(AFFIXES).filter(k => kind === 'weapon' ? AFFIXES[k].weapon : AFFIXES[k].parts.includes(slot));
  }
  function rollAffixes(s, it) {
    const pool = affixPool(it.kind, it.kind === 'part' ? PARTS[it.tpl].slot : null);
    it.affixes = [];
    const n = Math.min(it.rarity, 3);
    const avail = pool.slice();
    for (let i = 0; i < n && avail.length; i++) it.affixes.push(avail.splice(ri(s, avail.length), 1)[0]);
  }
  function makeItem(s, kind, tpl, lvl, rarity) {
    const it = { uid: ++s.uidc, kind, tpl, lvl, rarity, affixes: [], ruined: false };
    rollAffixes(s, it);
    return it;
  }
  function addAffix(s, it) {
    const pool = affixPool(it.kind, it.kind === 'part' ? PARTS[it.tpl].slot : null).filter(k => !it.affixes.includes(k));
    if (!pool.length || it.affixes.length >= 3) return false;
    it.affixes.push(pick(s, pool));
    it.rarity = Math.min(3, Math.max(it.rarity, it.affixes.length));
    return true;
  }
  function ruin(it) { if (it.kind === 'part' && PARTS[it.tpl].slot !== 'torso') { it.ruined = true; it.affixes = []; it.rarity = 0; } }
  const cnt = (it, k) => (it ? it.affixes.filter(x => x === k).length : 0);
  function itemName(it) {
    const base = it.kind === 'part' ? PARTS[it.tpl].n : WEAPONS[it.tpl].n;
    return base + (it.ruined ? '（残破）' : '');
  }
  function itemCards(it) { return it.kind === 'part' ? PARTS[it.tpl].cards : WEAPONS[it.tpl].cards; }
  function itemHp(it) {
    if (it.kind !== 'part') return 0;
    return Math.max(1, Math.round(PARTS[it.tpl].hp * HPLV[it.lvl]) + 5 * cnt(it, 'hale') - (it.ruined ? 3 : 0));
  }
  function itemDur(it) {
    const p = PARTS[it.tpl];
    if (p.slot === 'torso') return Infinity;
    return Math.round(p.dur * DURLV[it.lvl]) + 6 * cnt(it, 'tough');
  }
  function itemPrice(it) { return [25, 45, 75, 120][it.rarity] + (it.lvl - 1) * 15; }
  function bodyItems(body) {
    const out = [];
    for (const sl of SLOTS) if (body.parts[sl]) out.push(body.parts[sl]);
    for (const h of HANDS) if (body.weapons[h]) out.push(body.weapons[h]);
    return out;
  }
  function bodyMax(body) { return SLOTS.reduce((a, sl) => a + (body.parts[sl] ? itemHp(body.parts[sl]) : 0), 0); }

  function bodyFromEnemy(s, id, lvl, rarityTable) {
    const def = ENEMIES[id];
    const body = { parts: {}, weapons: {} };
    for (const sl of SLOTS) body.parts[sl] = makeItem(s, 'part', id + '.' + sl, lvl, rarityTable ? rollTable(s, rarityTable) : 0);
    for (const h of HANDS) if (def.weapons[h]) body.weapons[h] = makeItem(s, 'weapon', def.weapons[h], lvl, rarityTable ? rollTable(s, rarityTable) : 0);
    return body;
  }

  const RT = {
    normal: { 1: [0.65, 0.3, 0.05, 0], 2: [0.4, 0.4, 0.17, 0.03], 3: [0.2, 0.45, 0.28, 0.07] },
    elite: { 1: [0.1, 0.5, 0.35, 0.05], 2: [0, 0.4, 0.45, 0.15], 3: [0, 0.25, 0.5, 0.25] },
    boss: { 1: [0, 0.3, 0.5, 0.2], 2: [0, 0.2, 0.5, 0.3], 3: [0, 0.1, 0.5, 0.4] },
    shop: [0.2, 0.45, 0.27, 0.08],
  };

  function randomLoot(s, opts = {}) {
    const act = s.act;
    const ids = [...ENCOUNTERS[act].normal, ...ENCOUNTERS[act].easy, ...ENCOUNTERS[act].elite].flat();
    const id = pick(s, ids);
    const def = ENEMIES[id];
    const weaponHands = HANDS.filter(h => def.weapons[h]);
    const rarity = opts.rarity != null ? opts.rarity : rollTable(s, opts.table || RT.shop);
    if (opts.kind !== 'part' && weaponHands.length && (opts.kind === 'weapon' || rnd(s) < 0.3)) {
      return makeItem(s, 'weapon', def.weapons[pick(s, weaponHands)], act, rarity);
    }
    return makeItem(s, 'part', id + '.' + pick(s, SLOTS), act, rarity);
  }

  // ---------- 新的一局 ----------
  function newRun(seed, soul) {
    const s = {
      v: 1, seed, rng: seed | 0, uidc: 0, soul: soul || 'mage',
      soulHp: 30, soulMax: 30, gold: 40, act: 1, fightsInAct: 0, steps: 0,
      bag: [], transplants: 0, screen: 'map', cb: null, reward: null, shop: null, event: null,
      pending: null, ending: null, unlocks: [], msg: [],
      stats: { kills: 0, possessions: 0, bodies: 1, deaths: 0 },
    };
    s.body = bodyFromEnemy(s, 'convict', 1, null);
    s.body.hp = bodyMax(s.body);
    genMap(s);
    return s;
  }

  // ---------- 地图 ----------
  const ROW_TYPES = [
    { fight: 1 },
    { fight: 0.6, event: 0.25, treasure: 0.15 },
    { fight: 0.45, event: 0.25, shop: 0.15, elite: 0.15 },
    { elite: 0.3, fight: 0.35, rest: 0.15, event: 0.2 },
    { shop: 0.3, fight: 0.35, event: 0.2, treasure: 0.15 },
    { fight: 0.45, elite: 0.3, event: 0.25 },
  ];
  function genMap(s) {
    const rows = [];
    for (let r = 0; r < ROW_TYPES.length; r++) {
      const lanes = [0, 1, 2];
      let present = lanes.map(() => rnd(s) > 0.25);
      if (present.filter(Boolean).length < 2) present = [true, rnd(s) > 0.5, true];
      const row = lanes.map(l => present[l] ? { type: weighted(s, Object.keys(ROW_TYPES[r]), k => ROW_TYPES[r][k]), lane: l, next: [] } : null);
      // 同一行不要全是同一种非战斗节点
      rows.push(row);
    }
    rows.push([null, { type: 'rest', lane: 1, next: [] }, null]);
    rows.push([null, { type: 'boss', lane: 1, next: [] }, null]);
    for (let r = 0; r < rows.length - 1; r++) {
      const cur = rows[r], nxt = rows[r + 1];
      const nxtLanes = nxt.map((n, i) => n ? i : -1).filter(i => i >= 0);
      for (const n of cur) {
        if (!n) continue;
        let links = nxtLanes.filter(l => Math.abs(l - n.lane) <= 1);
        if (!links.length) links = [nxtLanes.reduce((a, b) => Math.abs(b - n.lane) < Math.abs(a - n.lane) ? b : a)];
        n.next = links;
      }
      for (const l of nxtLanes) {
        if (!cur.some(n => n && n.next.includes(l))) {
          const curLanes = cur.map((n, i) => n ? i : -1).filter(i => i >= 0);
          const src = curLanes.reduce((a, b) => Math.abs(b - l) < Math.abs(a - l) ? b : a);
          cur[src].next.push(l);
        }
      }
    }
    s.map = { rows, row: -1, lane: null };
  }
  function availableNodes(s) {
    const m = s.map;
    if (m.row < 0) return m.rows[0].filter(Boolean).map(n => ({ row: 0, lane: n.lane }));
    const cur = m.rows[m.row][m.lane];
    if (!cur || m.row + 1 >= m.rows.length) return [];
    return cur.next.map(l => ({ row: m.row + 1, lane: l }));
  }
  function enterNode(s, row, lane) {
    if (s.screen !== 'map') return false;
    if (!availableNodes(s).some(n => n.row === row && n.lane === lane)) return false;
    s.map.row = row; s.map.lane = lane; s.steps++;
    const node = s.map.rows[row][lane];
    node.done = true;
    const enc = ENCOUNTERS[s.act];
    switch (node.type) {
      case 'fight': {
        const pool = s.fightsInAct < 2 ? enc.easy : enc.normal;
        s.fightsInAct++;
        startCombat(s, pick(s, pool), 'normal'); break;
      }
      case 'elite': startCombat(s, pick(s, enc.elite), 'elite'); break;
      case 'boss': startCombat(s, pick(s, enc.boss), 'boss'); break;
      case 'shop': genShop(s); s.screen = 'shop'; break;
      case 'rest': s.screen = 'rest'; s.restDone = false; break;
      case 'event': startEvent(s); break;
      case 'treasure': {
        const it = randomLoot(s, { table: [0, 0.55, 0.35, 0.1] });
        s.reward = { kind: 'treasure', gold: 15 + ri(s, 16), items: [it], picks: 1, soul: 0 };
        s.gold += s.reward.gold;
        s.screen = 'reward'; break;
      }
    }
    return true;
  }

  // ---------- 战斗：基础 ----------
  function cbItems(s, c) { return c.isPlayer ? s.body : c.items; }
  function srcItem(s, c, src) {
    if (src === 'soul') return null;
    const items = cbItems(s, c);
    if (src.startsWith('w:')) return items.weapons[src.slice(2)] || null;
    return items.parts[src] || null;
  }
  function srcUsable(s, c, src) {
    if (src === 'soul') return true;
    if (c.isPlayer && s.cb.exposed) return false;
    const slot = src.startsWith('w:') ? src.slice(2) : src;
    return !(c.dur[slot] && c.dur[slot].broken);
  }
  function srcName(s, c, src) {
    if (src === 'soul') return '灵魂';
    const it = srcItem(s, c, src);
    if (src.startsWith('w:')) return (it ? itemName(it) : '武器');
    return SLOT_NAME[src];
  }
  function mods(s, c) {
    const m = { spell: 0, atk: 0, draw: 0, energy1: 0, regen: 0 };
    if (c.isPlayer) {
      if (s.soul === 'mage') m.spell += 2;
      if (s.soul === 'wraith' && !s.cb?.exposed && c.hp < c.max / 2) m.atk += 3;
      if (s.cb && s.cb.exposed) return m;
    }
    const items = bodyItems(cbItems(s, c));
    for (const it of items) {
      m.spell += 3 * cnt(it, 'arcane');
      m.draw += cnt(it, 'swift');
      m.energy1 += cnt(it, 'focus');
      m.regen += 2 * cnt(it, 'regen');
    }
    m.draw = Math.min(2, m.draw);
    return m;
  }
  function cardVals(s, c, id, src) {
    const b = CARDS[id];
    const it = srcItem(s, c, src);
    const lv = it ? LV[it.lvl] : 1;
    const m = mods(s, c);
    const v = { id, n: b.n, c: b.c, t: b.t, hits: b.hits || 1, aoe: !!b.aoe, crush: !!b.crush, pierce: !!b.pierce,
      draw: b.draw || 0, energy: b.energy || 0, weak: b.weak || 0, vuln: b.vuln || 0, weakAll: b.weakAll || 0, selfDmg: b.selfDmg || 0 };
    v.dmg = b.dmg ? Math.round(b.dmg * lv) + 2 * cnt(it, 'sharp') + (b.t === 'spell' ? m.spell : 0) + m.atk : 0;
    v.block = b.block ? Math.round(b.block * lv) + 3 * cnt(it, 'sturdy') : 0;
    v.heal = b.heal ? Math.round(b.heal * lv) : 0;
    v.burn = (b.burn ? Math.round(b.burn * lv) : 0) + (b.dmg ? 2 * cnt(it, 'searing') : 0);
    v.burnAll = b.burnAll ? Math.round(b.burnAll * lv) : 0;
    v.leech = b.dmg ? cnt(it, 'leech') : 0;
    return v;
  }
  function cardText(v) {
    const p = [];
    if (v.dmg) {
      if (v.aoe) p.push(`对所有敌人造成 ${v.dmg} 伤害`);
      else p.push(`造成 ${v.dmg} 伤害` + (v.hits > 1 ? ` ×${v.hits}` : ''));
    }
    if (v.crush) p.push('打在部位上伤害翻倍');
    if (v.pierce) p.push('无视格挡');
    if (v.burn) p.push(`灼烧 ${v.burn}`);
    if (v.weak) p.push(`虚弱 ${v.weak}`);
    if (v.vuln) p.push(`易伤 ${v.vuln}`);
    if (v.weakAll) p.push(`所有敌人虚弱 ${v.weakAll}`);
    if (v.burnAll) p.push(`所有敌人灼烧 ${v.burnAll}`);
    if (v.block) p.push(`格挡 ${v.block}`);
    if (v.heal) p.push(`回复 ${v.heal} 体力`);
    if (v.leech) p.push(`每次命中回复 ${v.leech} 体力`);
    if (v.energy) p.push(`能量 +${v.energy}`);
    if (v.draw) p.push(`抽 ${v.draw} 张牌`);
    if (v.selfDmg) p.push(`自己失去 ${v.selfDmg} 体力`);
    return p.join('，');
  }
  function needsTarget(id) { const b = CARDS[id]; return !b.aoe && !!(b.dmg || b.weak || b.vuln || b.burn); }

  function log(s, t) { if (s.cb) { s.cb.log.push(t); if (s.cb.log.length > 40) s.cb.log.shift(); } }
  function fx(s, f) { if (s.cb) s.cb.fx.push(f); }

  function makeCombatant(s, body, tier, isPlayer) {
    const c = { isPlayer, block: 0, st: { burn: 0, weak: 0, vuln: 0 }, dur: {} };
    for (const sl of SLOTS) {
      const it = body.parts[sl];
      const mx = Math.round(itemDur(it) * (isPlayer ? 1 : TIER_DUR[tier]));
      c.dur[sl] = { cur: mx, max: mx, broken: false };
    }
    return c;
  }

  function startCombat(s, ids, kind) {
    const cb = s.cb = { kind, enemies: [], killed: [], draw: [], discard: [], hand: [], energy: 0, turn: 0,
      exposed: false, log: [], fx: [], over: false, phase: 'player', cardc: 0 };
    s.screen = 'combat';
    const p = makeCombatant(s, s.body, 'normal', true);
    p.max = bodyMax(s.body); p.hp = Math.min(s.body.hp, p.max);
    cb.player = p;
    for (const id of ids) {
      const def = ENEMIES[id];
      const tier = def.tier;
      const rt = RT[tier === 'normal' ? 'normal' : tier][s.act];
      const items = bodyFromEnemy(s, id, s.act, rt);
      const e = makeCombatant(s, items, tier, false);
      e.items = items; e.uid = ++s.uidc; e.id = id; e.name = def.n; e.tier = tier;
      e.actions = def.actions || 1; e.lastIds = []; e.intents = [];
      e.max = Math.round(bodyMax(items) * TIER_HP[tier]); e.hp = e.max;
      cb.enemies.push(e);
    }
    // 同名敌人加编号
    const seen = {};
    for (const e of cb.enemies) { seen[e.id] = (seen[e.id] || 0) + 1; }
    const idx = {};
    for (const e of cb.enemies) if (seen[e.id] > 1) { idx[e.id] = (idx[e.id] || 0) + 1; e.name += ' ' + '甲乙丙'[idx[e.id] - 1]; }
    cb.draw = shuffle(s, buildDeck(s));
    log(s, kind === 'boss' ? '首领出现了。' : kind === 'elite' ? '一个强敌挡住了去路。' : '敌人出现了。');
    for (const e of cb.enemies) pickIntents(s, e);
    startPlayerTurn(s);
  }

  function buildDeck(s) {
    const cb = s.cb; const out = [];
    const add = (id, src) => out.push({ uid: ++cb.cardc, id, src });
    if (cb.exposed) { for (const id of SOUL_DECK) add(id, 'soul'); return out; }
    for (const sl of SLOTS) for (const id of itemCards(s.body.parts[sl])) add(id, sl);
    for (const h of HANDS) if (s.body.weapons[h]) for (const id of itemCards(s.body.weapons[h])) add(id, 'w:' + h);
    return out;
  }
  function drawCards(s, n) {
    const cb = s.cb;
    for (let i = 0; i < n; i++) {
      if (cb.hand.length >= 10) break;
      if (!cb.draw.length) { if (!cb.discard.length) break; cb.draw = shuffle(s, cb.discard); cb.discard = []; }
      cb.hand.push(cb.draw.pop());
    }
  }

  function heal(s, c, n) {
    if (c.isPlayer && s.cb.exposed) return 0;
    const before = c.hp; c.hp = Math.min(c.max, c.hp + n);
    if (c.hp > before) fx(s, { k: 'heal', who: c.isPlayer ? 'p' : c.uid, n: c.hp - before });
    return c.hp - before;
  }
  function hurt(s, c, n) {
    const cb = s.cb;
    if (n <= 0 || cb.over) return;
    if (c.isPlayer) {
      if (cb.exposed) {
        s.soulHp = Math.max(0, s.soulHp - n);
        fx(s, { k: 'dmg', who: 'p', n, soul: true });
        if (s.soulHp <= 0) { cb.over = 'dead'; s.screen = 'dead'; s.ending = 'dead'; log(s, '你的灵魂消散了。'); }
        return;
      }
      c.hp -= n; fx(s, { k: 'dmg', who: 'p', n });
      if (c.hp <= 0) bodyDestroyed(s);
    } else {
      if (c.dead) return;
      c.hp -= n; fx(s, { k: 'dmg', who: c.uid, n });
      if (c.hp <= 0) killEnemy(s, c);
    }
  }
  function bodyDestroyed(s) {
    const cb = s.cb, p = cb.player;
    p.hp = 0; cb.exposed = true; p.block = 0; s.stats.deaths++;
    s.soulHp = Math.max(0, s.soulHp - 5);
    log(s, '你的身体被打烂了！灵魂受创（-5），快夺舍一具新身体。');
    for (const h of HANDS) if (s.body.weapons[h] && s.bag.length < BAG_MAX) { s.bag.push(s.body.weapons[h]); }
    s.body.weapons = {};
    cb.hand = []; cb.discard = []; cb.draw = shuffle(s, buildDeck(s));
    if (s.soulHp <= 0) { cb.over = 'dead'; s.screen = 'dead'; s.ending = 'dead'; return; }
    if (cb.phase === 'player') drawCards(s, 3);
  }
  function killEnemy(s, e) {
    const cb = s.cb;
    e.dead = true; e.hp = 0; s.stats.kills++;
    cb.killed.push(e);
    cb.enemies = cb.enemies.filter(x => x !== e);
    log(s, `${e.name} 倒下了。`);
  }
  function breakPart(s, c, slot) {
    const d = c.dur[slot]; d.cur = 0; d.broken = true;
    if (c.isPlayer) {
      log(s, `你的${SLOT_NAME[slot]}被打坏了，它的牌这场战斗用不了。`);
    } else {
      const lost = c.intents.filter(it => !it.canceled && (it.src === slot || it.src === 'w:' + slot));
      lost.forEach(it => it.canceled = true);
      log(s, `打坏了${c.name}的${SLOT_NAME[slot]}` + (lost.length ? `，打断了它的「${lost.map(i => CARDS[i.id].n).join('、')}」。` : '。'));
      if (!c.downed && ['head', 'lh', 'rh', 'legs'].every(sl => c.dur[sl].broken)) {
        c.downed = true; c.block = 0; c.intents = [];
        log(s, `${c.name}瘫倒了，再也动不了。现在随时可以夺舍它。`);
      }
    }
    fx(s, { k: 'break', who: c.isPlayer ? 'p' : c.uid, slot });
  }
  function previewDmg(src, tgt, base) {
    let d = base;
    if (src.st.weak > 0) d = Math.floor(d * 0.75);
    if (tgt.st.vuln > 0) d = Math.floor(d * 1.5);
    return d;
  }
  function dealDamage(s, src, tgt, base, slot, o) {
    const cb = s.cb;
    if (cb.over || tgt.dead) return 0;
    let d = previewDmg(src, tgt, base);
    if (!o.pierce) { const b = Math.min(tgt.block, d); tgt.block -= b; d -= b; if (b > 0) fx(s, { k: 'block', who: tgt.isPlayer ? 'p' : tgt.uid, n: b }); }
    if (d <= 0) return 0;
    const exposedP = tgt.isPlayer && cb.exposed;
    if (slot && slot !== 'torso' && !exposedP && tgt.dur[slot] && !tgt.dur[slot].broken) {
      const dd = tgt.dur[slot];
      dd.cur -= d * (o.crush ? 2 : 1);
      if (dd.cur <= 0) breakPart(s, tgt, slot);
    }
    hurt(s, tgt, d);
    if (!exposedP && !src.dead && !(src.isPlayer && cb.exposed)) {
      const it = cbItems(s, tgt).parts[slot || 'torso'];
      const th = cnt(it, 'thorns');
      if (th && !cb.over) { hurt(s, src, 3 * th); log(s, '尖刺反弹了 ' + 3 * th + ' 伤害。'); }
    }
    return d;
  }

  function applyCard(s, user, id, src, target, slot) {
    const cb = s.cb;
    const v = cardVals(s, user, id, src);
    const opp = user.isPlayer ? cb.enemies.slice() : [cb.player];
    if (v.selfDmg) hurt(s, user, v.selfDmg);
    if (cb.over) return;
    if (v.energy && user.isPlayer) cb.energy += v.energy;
    if (v.block && !(user.isPlayer && cb.exposed && src !== 'soul')) user.block += v.block;
    if (v.heal) heal(s, user, v.heal);
    const tl = v.aoe ? opp : (target ? [target] : []);
    const ts = v.aoe ? 'torso' : slot;
    if (v.dmg) {
      for (let h = 0; h < v.hits; h++) for (const t of tl) {
        if (cb.over) return;
        if (t.dead) continue;
        const dealt = dealDamage(s, user, t, v.dmg, ts, v);
        if (v.leech && dealt > 0) heal(s, user, v.leech);
      }
    }
    for (const t of tl) {
      if (t.dead || cb.over) continue;
      if (v.burn) t.st.burn += v.burn;
      if (v.weak) t.st.weak += v.weak;
      if (v.vuln) t.st.vuln += v.vuln;
    }
    for (const t of opp) {
      if (t.dead || cb.over) continue;
      if (v.weakAll) t.st.weak += v.weakAll;
      if (v.burnAll) t.st.burn += v.burnAll;
    }
    if (v.draw && user.isPlayer) drawCards(s, v.draw);
  }

  // ---------- 敌人意图 ----------
  function aiUsable(id) { const b = CARDS[id]; return !!(b.dmg || b.block || b.heal || b.weak || b.vuln || b.burnAll || b.weakAll || b.burn); }
  function pickIntents(s, e) {
    const cb = s.cb;
    const opts = [];
    if (e.downed) { e.intents = []; return; }
    for (const sl of SLOTS) if (!e.dur[sl].broken) for (const id of itemCards(e.items.parts[sl])) if (aiUsable(id)) opts.push({ id, src: sl });
    for (const h of HANDS) { const w = e.items.weapons[h]; if (w && !e.dur[h].broken) for (const id of itemCards(w)) if (aiUsable(id)) opts.push({ id, src: 'w:' + h }); }
    e.intents = [];
    const usedSrc = new Set();
    for (let i = 0; i < e.actions && opts.length; i++) {
      let cand = opts.filter(o => !usedSrc.has(o.src) && !e.lastIds.includes(o.id));
      if (!cand.length) cand = opts.filter(o => !usedSrc.has(o.src));
      if (!cand.length) cand = opts;
      const hpr = e.hp / e.max;
      const ch = weighted(s, cand, o => {
        const b = CARDS[o.id];
        if (b.dmg) return 3;
        if (b.heal) return hpr < 0.6 ? 2 : 0.2;
        if (b.block) return 1.2;
        return 1;
      });
      usedSrc.add(ch.src);
      const b = CARDS[ch.id];
      let target = 'self';
      if (b.aoe || b.weakAll || b.burnAll) target = 'torso';
      else if (b.dmg || b.weak || b.vuln || b.burn) {
        if (cb.exposed) target = 'soul';
        else {
          const W = { head: 2, torso: 2, lh: 3, rh: 3, legs: 2 };
          target = weighted(s, SLOTS, sl => W[sl] * (cb.player.dur[sl].broken ? 0.4 : 1));
        }
      }
      e.intents.push({ id: ch.id, src: ch.src, target, canceled: false });
    }
    e.lastIds = e.intents.map(i => i.id);
  }
  function intentInfo(s, e, it) {
    const v = cardVals(s, e, it.id, it.src);
    const p = s.cb.player;
    const info = { name: v.n, src: srcName(s, e, it.src), canceled: it.canceled, target: it.target, kind: 'other', text: '' };
    const parts = [];
    if (v.dmg) {
      info.kind = 'atk';
      const d = previewDmg(e, p, v.dmg);
      info.dmg = d; info.hits = v.hits;
      parts.push(`${d}${v.hits > 1 ? '×' + v.hits : ''} 伤害` + (v.crush ? '（打部位翻倍）' : '') + (v.pierce ? '（无视格挡）' : ''));
    }
    if (v.block) { if (!v.dmg) info.kind = 'def'; parts.push(`格挡 ${v.block}`); }
    if (v.heal) { if (!v.dmg) info.kind = 'heal'; parts.push(`回复 ${v.heal}`); }
    if (v.burn) parts.push(`灼烧 ${v.burn}`);
    if (v.weak || v.weakAll) { if (!v.dmg) info.kind = 'debuff'; parts.push(`虚弱 ${v.weak || v.weakAll}`); }
    if (v.vuln) { if (!v.dmg) info.kind = 'debuff'; parts.push(`易伤 ${v.vuln}`); }
    if (v.burnAll) { if (!v.dmg) info.kind = 'debuff'; parts.push(`灼烧 ${v.burnAll}`); }
    info.text = parts.join('，');
    const tn = it.target === 'self' ? '' : it.target === 'soul' ? '你的灵魂' : it.target === 'torso' ? (v.aoe ? '你' : '你的躯干') : '你的' + SLOT_NAME[it.target];
    info.targetName = tn;
    return info;
  }

  // ---------- 回合 ----------
  function tickBurn(s, c) {
    if (c.st.burn > 0) {
      const n = c.st.burn; c.st.burn--;
      if (c.isPlayer) log(s, `灼烧让你受到 ${n} 伤害。`);
      hurt(s, c, n);
    }
  }
  function startPlayerTurn(s) {
    const cb = s.cb, p = cb.player;
    cb.turn++; cb.phase = 'player';
    p.block = 0;
    tickBurn(s, p);
    if (cb.over) return;
    const m = mods(s, p);
    if (m.regen && !cb.exposed) heal(s, p, m.regen);
    if (cb.exposed) { s.soulHp = Math.max(0, s.soulHp - 2); log(s, '没有身体，灵魂正在流失（-2）。'); if (s.soulHp <= 0) { cb.over = 'dead'; s.screen = 'dead'; s.ending = 'dead'; return; } }
    cb.energy = 3 + (cb.turn === 1 ? m.energy1 : 0);
    drawCards(s, 5 + (cb.exposed ? 0 : m.draw));
  }
  function playCard(s, handIdx, targetUid, slot) {
    const cb = s.cb;
    if (!cb || cb.over || cb.phase !== 'player' || s.pending) return { ok: false, why: '现在不能出牌' };
    const card = cb.hand[handIdx];
    if (!card) return { ok: false, why: '没有这张牌' };
    if (!srcUsable(s, cb.player, card.src)) return { ok: false, why: '这个部位被打坏了，牌用不了' };
    const v = cardVals(s, cb.player, card.id, card.src);
    if (cb.energy < v.c) return { ok: false, why: '能量不够' };
    let target = null;
    if (needsTarget(card.id)) {
      target = cb.enemies.find(e => e.uid === targetUid);
      if (!target) return { ok: false, why: '需要选一个敌人' };
      if (!slot) slot = 'torso';
    }
    cb.energy -= v.c;
    cb.hand.splice(handIdx, 1);
    cb.discard.push(card);
    applyCard(s, cb.player, card.id, card.src, target, slot);
    checkWin(s);
    return { ok: true };
  }
  function endTurn(s) {
    const cb = s.cb;
    if (!cb || cb.over || cb.phase !== 'player' || s.pending) return false;
    const p = cb.player;
    cb.discard.push(...cb.hand); cb.hand = [];
    if (p.st.weak > 0) p.st.weak--;
    if (p.st.vuln > 0) p.st.vuln--;
    cb.phase = 'enemy';
    for (const e of cb.enemies.slice()) {
      if (e.dead || cb.over) continue;
      e.block = 0;
      tickBurn(s, e);
      if (e.dead) continue;
      const m = mods(s, e);
      if (m.regen) heal(s, e, m.regen);
      for (const it of e.intents) {
        if (cb.over || e.dead) break;
        if (it.canceled || !srcUsable(s, e, it.src)) continue;
        const tgt = it.target === 'self' ? null : p;
        const slot = it.target === 'soul' || it.target === 'self' ? null : it.target;
        const v = cardVals(s, e, it.id, it.src);
        log(s, `${e.name} 用${srcName(s, e, it.src)}「${v.n}」` + (it.target !== 'self' && v.dmg ? `打向${intentInfo(s, e, it).targetName}` : '') + '。');
        applyCard(s, e, it.id, it.src, tgt, cb.exposed ? null : slot);
      }
      if (e.st.weak > 0) e.st.weak--;
      if (e.st.vuln > 0) e.st.vuln--;
    }
    if (cb.over) return true;
    if (checkWin(s)) return true;
    for (const e of cb.enemies) pickIntents(s, e);
    startPlayerTurn(s);
    return true;
  }
  function checkWin(s) {
    const cb = s.cb;
    if (cb.over) return cb.over === 'win';
    if (cb.enemies.length === 0 && !s.pending) { winCombat(s); return true; }
    return false;
  }

  // ---------- 夺舍 ----------
  function canPossess(s, e) {
    const cb = s.cb;
    return !!(cb && !cb.over && cb.phase === 'player' && !s.pending && cb.energy >= 1 && !e.dead && (e.downed || e.hp <= Math.ceil(e.max * POSSESS_AT)));
  }
  function startPossess(s, uid) {
    const cb = s.cb;
    const e = cb.enemies.find(x => x.uid === uid);
    if (!e || !canPossess(s, e)) return false;
    cb.energy -= 1;
    if (ENEMIES[e.id].final) {
      cb.over = 'win'; s.ending = 'reclaim'; s.screen = 'win';
      s.stats.possessions++;
      addUnlock(s, 'act3');
      return true;
    }
    const nb = { parts: {}, weapons: {} };
    for (const sl of SLOTS) { const it = e.items.parts[sl]; if (e.dur[sl].broken) ruin(it); nb.parts[sl] = it; }
    for (const h of HANDS) if (e.items.weapons[h]) nb.weapons[h] = e.items.weapons[h];
    const ratio = e.hp / e.max;
    cb.enemies = cb.enemies.filter(x => x !== e);
    s.stats.possessions++; s.stats.bodies++;
    log(s, `你夺舍了${e.name}！`);
    if (cb.exposed) applyNewBody(s, nb, ratio, 'combat', null);
    else s.pending = { type: 'transplant', newBody: nb, ratio, ctx: 'combat', name: e.name };
    return true;
  }
  function resolveTransplant(s, keepSlot) {
    const p = s.pending;
    if (!p || p.type !== 'transplant') return false;
    applyNewBody(s, p.newBody, p.ratio, p.ctx, keepSlot);
    return true;
  }
  function applyNewBody(s, nb, ratio, ctx, keepSlot) {
    const old = s.body;
    if (keepSlot && old && old.parts[keepSlot]) nb.parts[keepSlot] = old.parts[keepSlot];
    if (old && !(ctx === 'combat' && s.cb && s.cb.exposed)) {
      for (const h of HANDS) if (old.weapons[h] && s.bag.length < BAG_MAX) s.bag.push(old.weapons[h]);
    }
    s.body = { parts: nb.parts, weapons: nb.weapons, hp: 0 };
    const mx = bodyMax(s.body);
    s.body.hp = Math.max(1, Math.round(ratio * mx));
    if (s.soul === 'vampire') { s.soulHp = Math.min(s.soulMax, s.soulHp + 6); s.body.hp = Math.min(mx, s.body.hp + Math.round(mx * 0.3)); }
    s.pending = null;
    if (ctx === 'combat') {
      const cb = s.cb;
      const p = makeCombatant(s, s.body, 'normal', true);
      p.max = mx; p.hp = s.body.hp;
      cb.player = p; cb.exposed = false;
      cb.hand = []; cb.discard = []; cb.draw = shuffle(s, buildDeck(s));
      drawCards(s, 3);
      fx(s, { k: 'possess' });
      checkWin(s);
    }
  }

  // ---------- 战斗结算 ----------
  function winCombat(s) {
    const cb = s.cb;
    cb.over = 'win';
    if (cb.exposed) {
      const last = cb.killed[cb.killed.length - 1];
      const nb = { parts: {}, weapons: {} };
      for (const sl of SLOTS) { const it = last.items.parts[sl]; if (last.dur[sl].broken) ruin(it); nb.parts[sl] = it; }
      for (const h of HANDS) if (last.items.weapons[h]) nb.weapons[h] = last.items.weapons[h];
      s.body = { parts: nb.parts, weapons: nb.weapons, hp: 0 };
      s.body.hp = Math.max(1, Math.round(bodyMax(s.body) * 0.4));
      s.stats.bodies++;
      cb.log.push(`你钻进了${last.name}还温热的尸体。`);
      cb.corpse = last.name;
    } else {
      s.body.hp = cb.player.hp;
    }
    const mx = bodyMax(s.body);
    s.body.hp = Math.min(mx, s.body.hp + Math.round(mx * 0.25));
    // 战利品：从倒下的敌人身上拿
    const pool = [];
    for (const e of cb.killed) {
      if (cb.corpse && e === cb.killed[cb.killed.length - 1]) continue;
      for (const sl of SLOTS) if (!e.dur[sl].broken) pool.push(e.items.parts[sl]);
      for (const h of HANDS) if (e.items.weapons[h]) pool.push(e.items.weapons[h]);
    }
    shuffle(s, pool);
    // 好东西优先出现一个
    pool.sort((a, b) => b.rarity - a.rarity);
    const n = cb.kind === 'normal' ? 3 : 4;
    let items = [];
    if (pool.length) { items.push(pool[0]); items.push(...shuffle(s, pool.slice(1)).slice(0, n - 1)); }
    while (items.length < n) items.push(randomLoot(s));
    const gold = cb.kind === 'boss' ? 60 : cb.kind === 'elite' ? 30 + ri(s, 11) : 10 + ri(s, 11);
    s.gold += gold;
    let soul = 0;
    if (cb.kind === 'boss') { soul = 10; s.soulHp = Math.min(s.soulMax, s.soulHp + soul); }
    s.reward = { kind: cb.kind, gold, items: shuffle(s, items), picks: cb.kind === 'normal' ? 1 : 2, soul };
    s.screen = 'reward';
    if (cb.kind === 'boss') {
      if (s.act === 1) addUnlock(s, 'act1');
      if (s.act === 2) addUnlock(s, 'act2');
      if (s.act === 3) { s.ending = 'free'; addUnlock(s, 'act3'); }
    }
  }
  function addUnlock(s, k) { if (!s.unlocks.includes(k)) s.unlocks.push(k); }
  function takeReward(s, i) {
    const r = s.reward;
    if (!r || r.picks <= 0) return { ok: false };
    const it = r.items[i];
    if (!it || it.taken) return { ok: false };
    if (s.bag.length >= BAG_MAX) return { ok: false, why: '背包满了，先丢掉点东西' };
    it.taken = true; s.bag.push(it); r.picks--;
    return { ok: true };
  }
  function finishReward(s) {
    const r = s.reward;
    s.reward = null; s.cb = null;
    if (r && r.kind === 'boss') {
      if (s.act >= 3) { s.screen = 'win'; return; }
      s.act++; s.fightsInAct = 0;
      const mx = bodyMax(s.body);
      s.body.hp = Math.min(mx, s.body.hp + Math.round(mx * 0.5));
      s.transplants++;
      genMap(s);
    }
    s.screen = 'map';
  }

  // ---------- 身体与背包 ----------
  function equipWeapon(s, bagIdx, hand) {
    if (s.screen === 'combat') return { ok: false, why: '战斗中不能换武器' };
    const it = s.bag[bagIdx];
    if (!it || it.kind !== 'weapon' || !HANDS.includes(hand)) return { ok: false };
    const cur = s.body.weapons[hand];
    s.bag.splice(bagIdx, 1);
    if (cur) s.bag.push(cur);
    s.body.weapons[hand] = it;
    return { ok: true };
  }
  function unequipWeapon(s, hand) {
    if (s.screen === 'combat') return { ok: false, why: '战斗中不能换武器' };
    const cur = s.body.weapons[hand];
    if (!cur) return { ok: false };
    if (s.bag.length >= BAG_MAX) return { ok: false, why: '背包满了' };
    s.bag.push(cur); delete s.body.weapons[hand];
    return { ok: true };
  }
  function transplant(s, bagIdx) {
    if (s.screen === 'combat') return { ok: false, why: '战斗中不能移植' };
    if (s.transplants <= 0) return { ok: false, why: '没有移植机会（在篝火或黑市获得）' };
    const it = s.bag[bagIdx];
    if (!it || it.kind !== 'part') return { ok: false };
    const sl = PARTS[it.tpl].slot;
    const oldMax = bodyMax(s.body);
    const ratio = s.body.hp / oldMax;
    const cur = s.body.parts[sl];
    s.bag.splice(bagIdx, 1);
    s.bag.push(cur);
    s.body.parts[sl] = it;
    s.body.hp = Math.max(1, Math.round(ratio * bodyMax(s.body)));
    s.transplants--;
    return { ok: true };
  }
  function discardItem(s, bagIdx) { if (!s.bag[bagIdx]) return false; s.bag.splice(bagIdx, 1); return true; }
  function findItem(s, uid) {
    for (const it of bodyItems(s.body)) if (it.uid === uid) return it;
    return s.bag.find(it => it.uid === uid) || null;
  }

  // ---------- 黑市 ----------
  function genShop(s) {
    const items = [];
    for (let i = 0; i < 5; i++) items.push(randomLoot(s, { kind: i < 3 ? 'part' : (i === 3 ? 'weapon' : null) }));
    s.shop = { items: items.map(it => ({ it, price: itemPrice(it), sold: false })), graftPrice: 25, reforge: 30, repair: 20, soulPrice: 35, soulBought: 0 };
  }
  function shopBuy(s, i) {
    const o = s.shop && s.shop.items[i];
    if (!o || o.sold) return { ok: false };
    if (s.gold < o.price) return { ok: false, why: '金币不够' };
    if (s.bag.length >= BAG_MAX) return { ok: false, why: '背包满了' };
    s.gold -= o.price; o.sold = true; s.bag.push(o.it);
    return { ok: true };
  }
  function shopSell(s, bagIdx) {
    const it = s.bag[bagIdx]; if (!it) return { ok: false };
    const g = Math.floor(itemPrice(it) / 3);
    s.bag.splice(bagIdx, 1); s.gold += g;
    return { ok: true, gold: g };
  }
  function shopGraft(s) {
    if (s.gold < s.shop.graftPrice) return { ok: false, why: '金币不够' };
    s.gold -= s.shop.graftPrice; s.transplants++;
    return { ok: true };
  }
  function shopReforge(s, uid) {
    const it = findItem(s, uid);
    if (!it || it.rarity === 0 || it.ruined) return { ok: false, why: '这件没有词条可以重铸' };
    if (s.gold < s.shop.reforge) return { ok: false, why: '金币不够' };
    s.gold -= s.shop.reforge; rollAffixes(s, it);
    return { ok: true };
  }
  function shopRepair(s, uid) {
    const it = findItem(s, uid);
    if (!it || !it.ruined) return { ok: false, why: '这件没有残破' };
    if (s.gold < s.shop.repair) return { ok: false, why: '金币不够' };
    const inBody = bodyItems(s.body).includes(it);
    const ratio = s.body.hp / bodyMax(s.body);
    s.gold -= s.shop.repair; it.ruined = false;
    if (inBody) s.body.hp = Math.max(1, Math.round(ratio * bodyMax(s.body)));
    return { ok: true };
  }
  function shopSoul(s) {
    if (s.gold < s.shop.soulPrice) return { ok: false, why: '金币不够' };
    if (s.soulHp >= s.soulMax) return { ok: false, why: '灵魂已经满了' };
    s.gold -= s.shop.soulPrice; s.soulHp = Math.min(s.soulMax, s.soulHp + 8);
    return { ok: true };
  }
  function leave(s) { s.shop = null; s.event = null; s.screen = 'map'; return true; }

  // ---------- 篝火 ----------
  function restSleep(s) {
    if (s.screen !== 'rest' || s.restDone) return { ok: false };
    const mx = bodyMax(s.body);
    s.body.hp = Math.min(mx, s.body.hp + Math.round(mx * 0.4));
    s.soulHp = Math.min(s.soulMax, s.soulHp + 4);
    s.restDone = true; return { ok: true };
  }
  function restGraft(s) {
    if (s.screen !== 'rest' || s.restDone) return { ok: false };
    s.transplants++; s.restDone = true; return { ok: true };
  }
  function restHone(s, uid) {
    if (s.screen !== 'rest' || s.restDone) return { ok: false };
    const it = findItem(s, uid);
    if (!it || it.ruined) return { ok: false, why: '残破的部位磨不了' };
    if (!addAffix(s, it)) return { ok: false, why: '这件已经不能再加词条了' };
    s.restDone = true; return { ok: true };
  }

  // ---------- 事件 ----------
  const EVENTS = {
    grave: { t: '无名墓地', d: '一片新坟，土还是松的。你闻得到底下有一具还算新鲜的身体。',
      opts: [{ l: '掘开新坟：灵魂 -5，得到一件稀有部位' }, { l: '离开' }] },
    mage: { t: '流浪术士', d: '一个披着破斗篷的术士打量着你的身体："我能给它加点料，只要 30 金币。"',
      opts: [{ l: '付 30 金币：随机一件身上的部位或武器多一条词条', need: s => s.gold >= 30 }, { l: '离开' }] },
    altar: { t: '血之祭坛', d: '祭坛上刻着一行字：以血肉，换魂魄。',
      opts: [{ l: '割下血肉：身体 -10 体力，灵魂 +8' }, { l: '离开' }] },
    knight: { t: '垂死的骑士', d: '路边躺着一个重伤的骑士，铠甲还算完好，人只剩一口气。',
      opts: [{ l: '夺舍他：换上骑士的身体（体力全满）' }, { l: '搜他的身：拿走他的武器' }, { l: '离开' }] },
    plague: { t: '瘟疫村', d: '村子空了，屋里还留着值钱的东西，空气里全是病气。',
      opts: [{ l: '进去搜刮：身体 -8 体力，金币 +45' }, { l: '绕路' }] },
    lake: { t: '镜湖', d: '湖面映出的不是你现在这张脸，而是你原本的样子。',
      opts: [{ l: '久久凝视：灵魂 +8' }, { l: '跳进湖里：灵魂 -4，获得 1 次移植机会' }] },
    gamble: { t: '酒馆赌局', d: '一群醉汉围着桌子掷骰子，桌上堆着金币。',
      opts: [{ l: '押 25 金币：一半机会赢回 60', need: s => s.gold >= 25 }, { l: '离开' }] },
  };
  function startEvent(s) {
    const keys = Object.keys(EVENTS).filter(k => !(s.seenEvents || []).includes(k));
    const k = keys.length ? pick(s, keys) : pick(s, Object.keys(EVENTS));
    s.seenEvents = [...(s.seenEvents || []), k];
    s.event = { id: k, result: null };
    s.screen = 'event';
  }
  function eventChoose(s, i) {
    const ev = s.event; if (!ev || ev.result) return { ok: false };
    const def = EVENTS[ev.id]; const o = def.opts[i];
    if (!o || (o.need && !o.need(s))) return { ok: false, why: '条件不够' };
    const mx = bodyMax(s.body);
    let r = '你离开了。';
    switch (ev.id + ':' + i) {
      case 'grave:0': {
        s.soulHp = Math.max(1, s.soulHp - 5);
        const it = randomLoot(s, { kind: 'part', rarity: 2 });
        if (s.bag.length < BAG_MAX) { s.bag.push(it); r = `你挖出了「${itemName(it)}」，放进了背包。`; } else r = '你挖出了一件好东西，可惜背包满了。';
        break;
      }
      case 'mage:0': {
        s.gold -= 30;
        const cands = bodyItems(s.body).filter(it => !it.ruined && it.affixes.length < 3);
        if (cands.length) { const it = pick(s, cands); addAffix(s, it); r = `术士在你的「${itemName(it)}」上画了道符：多了「${AFFIXES[it.affixes[it.affixes.length - 1]].n}」。`; }
        else r = '术士摇摇头，把钱还给了你。', s.gold += 30;
        break;
      }
      case 'altar:0': s.body.hp = Math.max(1, s.body.hp - 10); s.soulHp = Math.min(s.soulMax, s.soulHp + 8); r = '血滴进石槽，你的灵魂凝实了一些。'; break;
      case 'knight:0': {
        const nb = bodyFromEnemy(s, 'templar', s.act, RT.normal[s.act]);
        s.pending = { type: 'transplant', newBody: nb, ratio: 1, ctx: 'event', name: '垂死的骑士' };
        s.stats.possessions++; s.stats.bodies++;
        r = '你钻进了骑士的身体。他最后一口气，成了你的第一口气。';
        break;
      }
      case 'knight:1': {
        const it = makeItem(s, 'weapon', pick(s, ['longsword', 'shield']), s.act, rollTable(s, RT.normal[s.act]));
        if (s.bag.length < BAG_MAX) { s.bag.push(it); r = `你拿走了「${itemName(it)}」。`; } else r = '背包满了，你只能空手离开。';
        break;
      }
      case 'plague:0': s.body.hp = Math.max(1, s.body.hp - 8); s.gold += 45; r = '你搜到 45 金币，身体也染上了些病气。'; break;
      case 'lake:0': s.soulHp = Math.min(s.soulMax, s.soulHp + 8); r = '你想起了自己是谁。灵魂 +8。'; break;
      case 'lake:1': s.soulHp = Math.max(1, s.soulHp - 4); s.transplants++; r = '冰冷的湖水让灵魂和身体松开了一些。获得 1 次移植机会。'; break;
      case 'gamble:0': s.gold -= 25; if (rnd(s) < 0.5) { s.gold += 60; r = '你赢了 60 金币！'; } else r = '你输了。'; break;
    }
    ev.result = r;
    return { ok: true };
  }
  function eventDone(s) {
    if (s.pending) return false;
    s.event = null; s.screen = 'map'; return true;
  }
  function resolveEventTransplant(s, keepSlot) {
    if (!s.pending || s.pending.ctx !== 'event') return false;
    applyNewBody(s, s.pending.newBody, s.pending.ratio, 'event', keepSlot);
    return true;
  }

  const ENGINE = {
    SLOTS, HANDS, SLOT_NAME, RARITY, BAG_MAX, POSSESS_AT, EVENTS,
    newRun, availableNodes, enterNode, playCard, endTurn, canPossess, startPossess, resolveTransplant,
    takeReward, finishReward, equipWeapon, unequipWeapon, transplant, discardItem, findItem,
    shopBuy, shopSell, shopGraft, shopReforge, shopRepair, shopSoul, leave,
    restSleep, restGraft, restHone, eventChoose, eventDone, resolveEventTransplant,
    cardVals, cardText, needsTarget, srcUsable, srcName, srcItem, intentInfo, itemName, itemCards, itemHp, itemDur,
    itemPrice, bodyMax, bodyItems, mods, previewDmg,
  };
  root.ENGINE = ENGINE;
  if (typeof module !== 'undefined') module.exports = ENGINE;
})(typeof window !== 'undefined' ? window : globalThis);
