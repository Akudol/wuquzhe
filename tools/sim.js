// 平衡模拟：node tools/sim.js [局数] [策略 smart|random] [灵魂]
const path = require('path');
global.DATA = require(path.join(__dirname, '../js/data.js'));
const E = require(path.join(__dirname, '../js/engine.js'));
const { CARDS, PARTS, WEAPONS } = DATA;

const N = +process.argv[2] || 200;
const POLICY = process.argv[3] || 'smart';
const SOUL = process.argv[4] || 'mage';

function itemValue(it) {
  const cards = E.itemCards(it);
  let v = E.itemHp(it) * 0.6 + it.affixes.length * 5;
  for (const id of cards) { const c = CARDS[id]; v += ((c.dmg || 0) * (c.hits || 1) + (c.block || 0) * 0.8 + (c.heal || 0) * 0.6 + (c.draw || 0) * 3) / Math.max(1, c.c) * (it.lvl === 3 ? 1.6 : it.lvl === 2 ? 1.3 : 1); }
  return v - (it.ruined ? 4 : 0);
}

function combatTurn(s) {
  const cb = s.cb;
  let guard = 0;
  while (!cb.over && cb.phase === 'player' && guard++ < 40) {
    if (s.pending) { resolvePending(s); continue; }
    // 夺舍
    if (POLICY === 'smart') {
      for (const e of cb.enemies) {
        if (E.canPossess(s, e)) {
          const bodyR = cb.exposed ? 0 : cb.player.hp / cb.player.max;
          const newV = E.SLOTS.reduce((a, sl) => a + itemValue(e.items.parts[sl]), 0);
          const oldV = cb.exposed ? 0 : E.SLOTS.reduce((a, sl) => a + itemValue(s.body.parts[sl]), 0);
          if (cb.exposed || DATA.ENEMIES[e.id].final || bodyR < 0.35 || (newV > oldV * 1.15 && e.hp / e.max > bodyR - 0.1)) { E.startPossess(s, e.uid); break; }
        }
      }
      if (s.pending || cb.over) continue;
    }
    const p = cb.player;
    let incoming = 0;
    for (const e of cb.enemies) for (const it of e.intents) { if (it.canceled || !E.srcUsable(s, e, it.src)) continue; const inf = E.intentInfo(s, e, it); if (inf.dmg) incoming += inf.dmg * inf.hits; }
    incoming = Math.max(0, incoming - p.block);
    let best = null;
    cb.hand.forEach((card, i) => {
      if (!E.srcUsable(s, p, card.src)) return;
      const v = E.cardVals(s, p, card.id, card.src);
      if (v.c > cb.energy) return;
      let sc = 0, tgt = null, slot = null;
      if (POLICY === 'random') { sc = Math.random(); }
      else {
        if (v.dmg) {
          // 选目标：优先打断最痛的意图来源；否则打血最少的
          let bestT = null;
          for (const e of cb.enemies) {
            for (const it of e.intents) {
              if (it.canceled) continue;
              const sl = it.src.startsWith('w:') ? it.src.slice(2) : it.src;
              if (sl === 'torso') continue;
              const inf = E.intentInfo(s, e, it);
              const partDmg = v.dmg * v.hits * (v.crush ? 2 : 1);
              const breaks = partDmg >= e.dur[sl].cur;
              const val = (breaks ? (inf.dmg || 3) * (inf.hits || 1) * 1.3 : 1) + (e.hp <= v.dmg * v.hits ? 8 : 0);
              if (!bestT || val > bestT.val) bestT = { e, sl, val };
            }
          }
          const low = cb.enemies.slice().sort((a, b) => a.hp - b.hp)[0];
          if (!bestT && low) bestT = { e: low, sl: 'head', val: 0 };
          if (bestT) { tgt = bestT.e.uid; slot = bestT.sl; }
          sc += v.dmg * v.hits * (v.aoe ? cb.enemies.length : 1) + (bestT ? bestT.val : 0);
        }
        if (v.block) sc += Math.min(v.block, incoming) * 1.3;
        if (v.heal) sc += Math.min(v.heal, p.max - p.hp) * 0.7;
        if (v.draw) sc += 2.5 * v.draw;
        if (v.energy) sc += 3 * v.energy - (v.selfDmg || 0);
        if (v.weak || v.weakAll) sc += 3; if (v.vuln) sc += 3; if (v.burn || v.burnAll) sc += (v.burn || v.burnAll) * 1.2;
        sc = sc / (v.c + 0.6);
      }
      if (E.needsTarget(card.id) && !tgt) { const e = cb.enemies[0]; if (!e) return; tgt = e.uid; slot = POLICY === 'random' ? E.SLOTS[Math.floor(Math.random() * 5)] : 'torso'; }
      if (sc > 0 && (!best || sc > best.sc)) best = { i, sc, tgt, slot, block: v.block };
      if (v.block) incoming -= 0; // 仅估算
    });
    if (!best) break;
    const r = E.playCard(s, best.i, best.tgt, best.slot);
    if (!r.ok) break;
    if (best.block) incoming = Math.max(0, incoming - best.block);
  }
  if (!cb.over && !s.pending) E.endTurn(s);
}

function resolvePending(s) {
  const p = s.pending;
  if (p.type === 'transplant') {
    let bestSl = null, gain = 0;
    for (const sl of E.SLOTS) {
      const g = itemValue(s.body.parts[sl]) - itemValue(p.newBody.parts[sl]);
      if (g > gain) { gain = g; bestSl = sl; }
    }
    E.resolveTransplant(s, bestSl);
  }
}

function manage(s) {
  // 装备更好的武器
  for (let k = 0; k < 3; k++) {
    s.bag.forEach((it, i) => {
      if (it.kind !== 'weapon') return;
      for (const h of E.HANDS) {
        const cur = s.body.weapons[h];
        if (!cur || itemValue(it) > itemValue(cur) + 2) { E.equipWeapon(s, i, h); return; }
      }
    });
  }
  // 移植更好的部位
  while (s.transplants > 0) {
    let best = null;
    s.bag.forEach((it, i) => {
      if (it.kind !== 'part') return;
      const cur = s.body.parts[PARTS[it.tpl].slot];
      const g = itemValue(it) - itemValue(cur);
      if (g > 3 && (!best || g > best.g)) best = { i, g };
    });
    if (!best) break;
    E.transplant(s, best.i);
  }
  // 丢掉没用的
  while (s.bag.length > 6) {
    let worst = 0; s.bag.forEach((it, i) => { if (itemValue(it) < itemValue(s.bag[worst])) worst = i; });
    E.discardItem(s, worst);
  }
}

function bagHasUpgrade(s) {
  return s.bag.some(it => it.kind === 'part' && itemValue(it) - itemValue(s.body.parts[PARTS[it.tpl].slot]) > 3);
}

function runOne(seed) {
  const s = E.newRun(seed, SOUL);
  let guard = 0;
  const fights = { 1: 0, 2: 0, 3: 0 };
  while (guard++ < 3000) {
    if (s.screen === 'dead' || s.screen === 'win') break;
    if (s.pending) { resolvePending(s); continue; }
    switch (s.screen) {
      case 'map': {
        manage(s);
        const av = E.availableNodes(s);
        if (!av.length) return { s, res: 'stuck' };
        const pref = { fight: 3, elite: s.body.hp / E.bodyMax(s.body) > 0.6 ? 3 : 0.5, rest: 2, shop: s.gold > 60 ? 3 : 1, event: 2, treasure: 4, boss: 1 };
        const n = POLICY === 'random' ? av[Math.floor(Math.random() * av.length)] : av.slice().sort((a, b) => pref[s.map.rows[b.row][b.lane].type] - pref[s.map.rows[a.row][a.lane].type] + (Math.random() - 0.5))[0];
        E.enterNode(s, n.row, n.lane);
        if (s.screen === 'combat') fights[s.act]++;
        break;
      }
      case 'combat': combatTurn(s); break;
      case 'reward': {
        const r = s.reward;
        const order = r.items.map((it, i) => ({ it, i })).sort((a, b) => itemValue(b.it) - itemValue(a.it));
        for (const o of order) { if (r.picks <= 0) break; if (s.bag.length >= E.BAG_MAX) manage(s); E.takeReward(s, o.i); }
        E.finishReward(s); break;
      }
      case 'shop': {
        if (bagHasUpgrade(s) && s.transplants === 0) E.shopGraft(s);
        manage(s);
        s.shop.items.forEach((o, i) => { if (!o.sold && s.gold - o.price >= 20 && itemValue(o.it) > 25) E.shopBuy(s, i); });
        if (s.soulHp < 18) E.shopSoul(s);
        manage(s);
        E.leave(s); break;
      }
      case 'rest': {
        const r = s.body.hp / E.bodyMax(s.body);
        if (r < 0.55 || s.soulHp < 15) E.restSleep(s);
        else if (bagHasUpgrade(s)) E.restGraft(s);
        else { const it = E.bodyItems(s.body).filter(x => !x.ruined && x.affixes.length < 3).sort((a, b) => itemValue(b) - itemValue(a))[0]; if (it) E.restHone(s, it.uid); else E.restSleep(s); }
        manage(s);
        E.leave(s); break;
      }
      case 'event': {
        const def = E.EVENTS[s.event.id];
        let ch = 0;
        if (s.event.id === 'altar' && s.body.hp < 20) ch = 1;
        if (s.event.id === 'plague' && s.body.hp < 20) ch = 1;
        if (def.opts[ch].need && !def.opts[ch].need(s)) ch = def.opts.length - 1;
        E.eventChoose(s, ch);
        if (s.pending) resolvePending(s);
        E.eventDone(s); break;
      }
    }
  }
  return { s, res: s.screen, fights };
}

if (process.env.DBG) { for (let i = 0; i < N; i++) { const { s, res: r } = runOne(1000 + i * 7919); if (r === 'combat') { const cb = s.cb; console.log('seed', i, 'act', s.act, 'turn', cb.turn, 'exposed', cb.exposed, 'hand', cb.hand.map(c => c.id + '@' + c.src + (E.srcUsable(s, cb.player, c.src) ? '' : 'X')).join(' '), 'energy', cb.energy, 'php', cb.player.hp, 'enemies', cb.enemies.map(e => e.name + ' ' + e.hp + '/' + e.max + ' blk' + e.block + ' broken:' + E.SLOTS.filter(sl => e.dur[sl].broken).join(',') + ' intents:' + e.intents.map(x => x.id).join(',')).join(' | ')); console.log(cb.log.slice(-6).join(' // ')); break; } } process.exit(0); }
const res = { win: 0, dead: 0, other: 0 }, actDeaths = { 1: 0, 2: 0, 3: 0 }, endings = {};
let poss = 0, bodies = 0, deaths = 0, turns = 0;
for (let i = 0; i < N; i++) {
  const { s, res: r } = runOne(1000 + i * 7919);
  if (r === 'win') { res.win++; endings[s.ending] = (endings[s.ending] || 0) + 1; }
  else if (r === 'dead') { res.dead++; actDeaths[s.act]++; }
  else { res.other++; res['o_' + r + '_' + s.screen + (s.cb ? '_' + s.cb.phase + (s.cb.over||'') : '')] = (res['o_' + r + '_' + s.screen + (s.cb ? '_' + s.cb.phase + (s.cb.over||'') : '')] || 0) + 1; }
  poss += s.stats.possessions; bodies += s.stats.bodies; deaths += s.stats.deaths;
}
console.log(`策略=${POLICY} 灵魂=${SOUL} 局数=${N}`);
console.log(`胜率 ${(res.win / N * 100).toFixed(1)}%  死亡 ${res.dead}  其他 ${res.other}`);
console.log(res); console.log('死在第几幕', actDeaths, '结局', endings);
console.log(`平均每局夺舍 ${(poss / N).toFixed(1)} 次，换过 ${(bodies / N).toFixed(1)} 具身体，身体被打烂 ${(deaths / N).toFixed(1)} 次`);
