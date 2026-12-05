// 无躯者 · 界面
(function () {
  const E = window.ENGINE, D = window.DATA;
  const { SLOTS, HANDS, SLOT_NAME } = E;
  const SAVE = 'wuquzhe.save', META = 'wuquzhe.meta';
  const $ = id => document.getElementById(id);

  let S = null;          // 当前这一局
  let sel = null;        // 选中的手牌
  let modal = null;      // 当前弹窗 { type, ... }
  let lastLog = 0;
  let meta = loadMeta();
  let tipQueue = [];

  // ---------- 存档 ----------
  function loadMeta() {
    const d = { unlocked: ['mage'], tips: {}, runs: 0, wins: 0 };
    try { return Object.assign(d, JSON.parse(localStorage.getItem(META) || '{}')); } catch (e) { return d; }
  }
  function saveMeta() { localStorage.setItem(META, JSON.stringify(meta)); }
  function save() {
    if (S && S.screen !== 'dead' && S.screen !== 'win') localStorage.setItem(SAVE, JSON.stringify(S));
    else localStorage.removeItem(SAVE);
  }
  function syncUnlocks() {
    if (!S) return;
    const map = { act1: 'vampire', act2: 'wraith' };
    for (const k of S.unlocks) {
      const soul = map[k];
      if (soul && !meta.unlocked.includes(soul)) { meta.unlocked.push(soul); toast('解锁了新的灵魂：' + D.SOULS[soul].n); }
    }
    saveMeta();
  }

  // ---------- 小工具 ----------
  function toast(t) {
    const el = $('toast'); el.textContent = t; el.className = 'show';
    clearTimeout(toast._t); toast._t = setTimeout(() => el.className = '', 1800);
  }
  function bar(cur, max, cls, label) {
    const pct = Math.max(0, Math.min(100, cur / max * 100));
    return `<div class="bar ${cls}"><div class="fill" style="width:${pct}%"></div><span>${label || (Math.max(0, cur) + ' / ' + max)}</span></div>`;
  }
    const NODE_NAME = { fight: '战斗', elite: '强敌', boss: '首领', shop: '黑市', rest: '篝火', event: '奇遇', treasure: '宝箱' };
  const TIER_NAME = { elite: '强敌', boss: '首领' };
  const ST_HELP = {
    burn: n => `灼烧 ${n}：回合开始时受到 ${n} 伤害，然后减 1`,
    weak: n => `虚弱 ${n}：造成的伤害少 25%，还剩 ${n} 回合`,
    vuln: n => `易伤 ${n}：受到的伤害多 50%，还剩 ${n} 回合`,
  };
  const ST_NAME = { burn: '灼烧', weak: '虚弱', vuln: '易伤' };
  function statusHtml(c) {
    let h = '';
    if (c.block > 0) h += `<span class="st blk" title="格挡：先替你挡掉伤害，到自己的回合开始时清空">盾 ${c.block}</span>`;
    for (const k of ['burn', 'weak', 'vuln']) if (c.st[k] > 0) h += `<span class="st ${k}" title="${ST_HELP[k](c.st[k])}">${ST_NAME[k]} ${c.st[k]}</span>`;
    return h;
  }

  // 物品上的牌在当前身体里的数值
  function itemVals(it, id) {
    if (S.body) {
      for (const sl of SLOTS) if (S.body.parts[sl] === it) return E.cardVals(S, playerLike(), id, sl);
      for (const h of HANDS) if (S.body.weapons[h] === it) return E.cardVals(S, playerLike(), id, 'w:' + h);
    }
    const fake = { isPlayer: false, items: { parts: {}, weapons: {} }, hp: 1, max: 1, st: {} };
    if (it.kind === 'part') { const sl = D.PARTS[it.tpl].slot; fake.items.parts[sl] = it; return E.cardVals(S, fake, id, sl); }
    fake.items.weapons.rh = it; return E.cardVals(S, fake, id, 'w:rh');
  }
  function playerLike() {
    if (S.cb && S.cb.player) return S.cb.player;
    return { isPlayer: true, hp: S.body.hp, max: E.bodyMax(S.body), st: {} };
  }
  function slotOf(it) { return it.kind === 'part' ? SLOT_NAME[D.PARTS[it.tpl].slot] : '武器'; }
  function itemCard(it, actions, extraCls) {
    const stats = it.kind === 'part'
      ? `<span>体力 +${E.itemHp(it)}</span>` + (D.PARTS[it.tpl].slot === 'torso' ? '<span>打不坏</span>' : `<span>耐久 ${E.itemDur(it)}</span>`)
      : '<span>拿在手上用</span>';
    const affs = it.affixes.map(k => `<li><b>${D.AFFIXES[k].n}</b> ${D.AFFIXES[k].d}</li>`).join('');
    const cards = E.itemCards(it).map(id => {
      const v = itemVals(it, id);
      return `<li><span class="cost">${v.c}</span><b>${v.n}</b> ${E.cardText(v)}</li>`;
    }).join('');
    return `<div class="item r${it.rarity} ${extraCls || ''}">
      <div class="item-head"><span class="item-name">${E.itemName(it)}</span><span class="item-slot">${slotOf(it)} · ${E.RARITY[it.rarity]}${it.lvl > 1 ? ' · ' + '★'.repeat(it.lvl) : ''}</span></div>
      <div class="item-stats">${stats}</div>
      <ul class="item-cards">${cards}</ul>
      ${affs ? `<ul class="item-affs">${affs}</ul>` : ''}
      ${it.ruined ? '<div class="item-note">残破：词条没了，体力 -3。可以在黑市修复。</div>' : ''}
      ${actions ? `<div class="item-actions">${actions}</div>` : ''}
    </div>`;
  }
  function findAnyItem(uid) {
    uid = +uid;
    const all = [];
    if (S.body) all.push(...E.bodyItems(S.body));
    all.push(...S.bag);
    if (S.cb) for (const e of [...S.cb.enemies, ...S.cb.killed]) all.push(...E.bodyItems(e.items));
    if (S.reward) all.push(...S.reward.items);
    if (S.shop) all.push(...S.shop.items.map(o => o.it));
    if (S.pending && S.pending.newBody) all.push(...E.bodyItems(S.pending.newBody));
    return all.find(it => it.uid === uid);
  }

  // ---------- 顶栏 ----------
  function header() {
    const mx = S.body ? E.bodyMax(S.body) : 0;
    const inFight = S.screen === 'combat' && S.cb && S.cb.player;
    const bodyHp = inFight ? (S.cb.exposed ? 0 : S.cb.player.hp) : S.body.hp;
    return `<header>
      <div class="brand">${ART.icon('book')}无躯者</div>
      <div class="hstat" title="灵魂：你真正的命。身体被打烂、没身体时挨打，都会掉灵魂。灵魂归零，游戏结束。"><span class="lbl">灵魂</span>${bar(S.soulHp, S.soulMax, 'soulbar')}</div>
      <div class="hstat" title="身体体力：平时挨打掉的是这个。掉光了身体就烂了。"><span class="lbl">身体</span>${bar(bodyHp, mx, 'hp')}</div>
      <div class="hstat gold" title="金币">金币 ${S.gold}</div>
      <div class="hstat where">第 ${S.act} 幕 · ${D.ACT_NAMES[S.act]}</div>
      <div class="hbtns">
        <button data-a="body" ${S.screen === 'combat' ? 'title="战斗中只能查看"' : ''}>身体与背包${S.transplants ? `<i class="badge">${S.transplants}</i>` : ''}</button>
        <button data-a="help">帮助</button>
        <button data-a="menu">菜单</button>
      </div>
    </header>`;
  }

  // ---------- 标题 ----------
  function renderTitle() {
    const has = !!localStorage.getItem(SAVE);
    $('app').innerHTML = `<div class="title-screen">
      <div class="title-orn">${ART.icon('soul', 'big')}</div><h1>无躯者</h1><div class="rule"></div>
      <p class="tagline">你曾是大法师，被圣骑士团烧成了灰。<br>如今你只剩一缕灵魂，靠夺取别人的身体，杀回王都，找回自己的肉身。</p>
      <div class="title-btns">
        ${has ? '<button class="big" data-a="continue">继续上一局</button>' : ''}
        <button class="big ${has ? 'ghost' : ''}" data-a="newrun">开始新的一局</button>
        <button class="ghost" data-a="help">怎么玩</button>
      </div>
      <div class="title-foot">已经打了 ${meta.runs} 局 · 夺回肉身 ${meta.wins} 次</div>
    </div>`;
  }
  function soulPicker() {
    return `<h2>选择你的灵魂</h2><p class="muted">灵魂决定你一整局的特长。</p>
      <div class="souls">${Object.entries(D.SOULS).map(([k, so]) => {
        const ok = meta.unlocked.includes(k);
        return `<div class="soul ${ok ? '' : 'locked'}" ${ok ? `data-a="pick-soul" data-k="${k}"` : ''}>
          <h3>${so.n}</h3><p>${so.d}</p>${ok ? '<span class="go">选这个</span>' : `<span class="lock">${so.unlock}</span>`}</div>`;
      }).join('')}</div>`;
  }

  // ---------- 地图 ----------
  const NODE_IC = { fight: 'sword', elite: 'skull', boss: 'crown', shop: 'coin', rest: 'fire', event: 'question', treasure: 'chest' };
  function renderMap() {
    const m = S.map, rows = m.rows;
    const av = E.availableNodes(S);
    const W = 440, RH = 66, H = rows.length * RH + 24;
    const pos = (r, l) => ({ x: 80 + l * 140, y: H - 42 - r * RH });
    let lines = '';
    rows.forEach((row, r) => row.forEach(n => {
      if (!n) return;
      for (const l of n.next) {
        const a = pos(r, n.lane), b = pos(r + 1, l);
        const walked = n.done && rows[r + 1][l].done;
        const mx = (a.x + b.x) / 2 + (r % 2 ? 8 : -8), my = (a.y + b.y) / 2;
        lines += `<path d="M${a.x} ${a.y}Q${mx} ${my} ${b.x} ${b.y}" class="${walked ? 'walked' : ''}"/>`;
      }
    }));
    let nodes = '';
    rows.forEach((row, r) => row.forEach(n => {
      if (!n) return;
      const p = pos(r, n.lane);
      const can = av.some(a => a.row === r && a.lane === n.lane);
      const cur = m.row === r && m.lane === n.lane;
      nodes += `<button class="node ${n.type} ${can ? 'can' : ''} ${n.done ? 'done' : ''} ${cur ? 'cur' : ''}" style="left:${p.x}px;top:${p.y}px"
        ${can ? `data-a="go" data-r="${r}" data-l="${n.lane}"` : 'disabled'} title="${NODE_NAME[n.type]}">
        ${ART.icon(NODE_IC[n.type])}<span class="nm">${NODE_NAME[n.type]}</span></button>`;
    }));
    $('app').innerHTML = header() + `<main class="map-screen">
      <div class="page map-page">
        <div class="folio-title"><span class="dropcap">${'一二三'[S.act - 1]}</span><div><h2>${D.ACT_NAMES[S.act]}</h2><span class="muted">第 ${S.act} 幕　·　从下往上走，选一个亮着的地方</span></div></div>
        <div class="map" style="width:${W}px;height:${H}px">
          <svg width="${W}" height="${H}">${lines}</svg>${nodes}
        </div>
      </div>
      <aside class="page side-page">
        <h3>你现在的身体</h3>
        <div class="side-fig">${ART.figure(figParts(null, false), { cls: 'small' })}</div>
        ${bodySummary()}
        <button data-a="body">${ART.icon('bag')}查看身体与背包</button>
        ${S.transplants ? `<p class="hint">你有 ${S.transplants} 次移植机会，可以把背包里的部位换到身上。</p>` : ''}
        <div class="legend">${Object.keys(NODE_NAME).map(k => `<span>${ART.icon(NODE_IC[k])}${NODE_NAME[k]}</span>`).join('')}</div>
      </aside>
    </main>`;
  }
  function bodySummary() {
    return `<ul class="body-sum">${SLOTS.map(sl => {
      const it = S.body.parts[sl];
      return `<li data-item="${it.uid}"><span class="sl">${SLOT_NAME[sl]}</span><span class="r${it.rarity}">${E.itemName(it)}</span></li>`;
    }).join('')}${HANDS.map(h => {
      const w = S.body.weapons[h];
      return `<li ${w ? `data-item="${w.uid}"` : ''}><span class="sl">${SLOT_NAME[h]}拿着</span>${w ? `<span class="r${w.rarity}">${E.itemName(w)}</span>` : '<span class="muted">空手</span>'}</li>`;
    }).join('')}</ul>`;
  }

  // ---------- 战斗 ----------
  // 组装人形需要的部位信息；c 为空时用地图上的身体
  function figParts(c, isEnemy) {
    const items = isEnemy ? c.items : S.body;
    const out = {};
    for (const sl of SLOTS) {
      const it = items.parts[sl];
      const d = c ? c.dur[sl] : { cur: E.itemDur(it), max: E.itemDur(it), broken: false };
      const p = { uid: it.uid, cur: d.cur, max: d.max, broken: d.broken, acting: false, incoming: 0 };
      if (c && isEnemy) p.acting = c.intents.some(i => !i.canceled && (i.src === sl || i.src === 'w:' + sl));
      if (c && !isEnemy && !S.cb.exposed) {
        for (const e of S.cb.enemies) for (const i of e.intents) {
          if (i.canceled || i.target !== sl || !E.srcUsable(S, e, i.src)) continue;
          const inf = E.intentInfo(S, e, i); if (inf.dmg) p.incoming += inf.dmg * inf.hits;
        }
      }
      p.title = `${SLOT_NAME[sl]}：${E.itemName(it)}` + (sl === 'torso' ? '（打不坏）' : d.broken ? '（坏了）' : `（耐久 ${d.cur}/${d.max}）`)
        + (p.acting ? ' · 它下一步要用这里' : '') + (p.incoming ? ` · 这回合要挨 ${p.incoming} 伤害` : '');
      out[sl] = p;
    }
    return out;
  }
  const KIND_IC = { atk: 'sword', def: 'shield', heal: 'heal', debuff: 'eye', other: 'skill' };
  function intentHtml(e, it) {
    const inf = E.intentInfo(S, e, it);
    const big = inf.dmg != null ? `${inf.dmg}${inf.hits > 1 ? '×' + inf.hits : ''}` : '';
    return `<div class="intent k-${inf.kind} ${inf.canceled ? 'canceled' : ''}" title="${inf.src}「${inf.name}」：${inf.text}${inf.targetName ? ' → ' + inf.targetName : ''}">
      ${ART.icon(KIND_IC[inf.kind])}${big ? `<b>${big}</b>` : ''}
      <span class="itx">${inf.src}·${inf.name}${inf.targetName ? ` → ${inf.targetName.replace('你的', '')}` : inf.kind === 'atk' ? '' : ''}</span>
      ${inf.canceled ? '<em>已打断</em>' : ''}</div>`;
  }
  function renderEnemy(e, targeting) {
    const canP = E.canPossess(S, e);
    const thr = Math.ceil(e.max * E.POSSESS_AT);
    return `<div class="enemy page ${targeting ? 'targeting' : ''} ${canP ? 'possessable' : ''} tier-${e.tier}" data-fx="${e.uid}">
      <div class="e-top" ${targeting ? `data-a="tgt" data-e="${e.uid}" data-slot="torso" title="点名字＝打躯干"` : ''}>
        <span class="dropcap sm">${e.name[0]}</span><span class="ename">${e.name.slice(1)}</span>${TIER_NAME[e.tier] ? `<span class="tier">${TIER_NAME[e.tier]}</span>` : ''}
      </div>
      ${bar(e.hp, e.max, 'hp' + (e.hp <= thr ? ' low' : ''))}
      <div class="sts">${statusHtml(e)}</div>
      <div class="intents">${e.downed ? '<div class="intent k-other">瘫倒了，动不了</div>' : e.intents.length ? e.intents.map(i => intentHtml(e, i)).join('') : '<div class="intent k-other">发呆</div>'}</div>
      <div class="fig-wrap">${ART.figure(figParts(e, true), { targeting, uid: e.uid })}</div>
      ${canP ? `<button class="possess" data-a="possess" data-e="${e.uid}">${ART.icon('soul')}夺舍它<small>1 能量</small></button>`
        : `<div class="ptip">${(e.downed || e.hp <= thr) ? (S.cb.energy < 1 ? '<b class="warnt">可以夺舍了，但需要 1 能量（下回合再来）</b>' : '') : `体力 ≤ ${thr} 时可以夺舍`}</div>`}
    </div>`;
  }
  const TYPE_IC = { atk: 'sword', spell: 'spell', def: 'shield', skill: 'skill' };
  function srcClass(src) { return src === 'soul' ? 'soul' : src.startsWith('w:') ? 'weapon' : src; }
  function renderCard(card, i) {
    const cb = S.cb, p = cb.player;
    const v = E.cardVals(S, p, card.id, card.src);
    const usable = E.srcUsable(S, p, card.src);
    const afford = cb.energy >= v.c;
    return `<div class="card t-${v.t} s-${srcClass(card.src)} ${usable ? '' : 'off'} ${afford ? '' : 'poor'} ${sel === i ? 'sel' : ''}" data-a="card" data-i="${i}">
      <div class="c-cost">${v.c}</div>
      <div class="c-art">${ART.icon(TYPE_IC[v.t])}</div>
      <div class="c-name">${v.n}</div>
      <div class="c-text">${E.cardText(v)}</div>
      <div class="c-src">${usable ? E.srcName(S, p, card.src) : E.srcName(S, p, card.src) + '坏了'}</div>
      ${i < 9 ? `<div class="c-key">${i + 1}</div>` : ''}
    </div>`;
  }
  function renderCombat() {
    const cb = S.cb, p = cb.player;
    const selCard = sel != null ? cb.hand[sel] : null;
    const targeting = !!(selCard && E.needsTarget(selCard.id));
    const newLines = cb.log.length - lastLog;
    const logs = cb.log.slice(-3).map((l, i, a) => `<div class="${i >= a.length - newLines ? 'new' : ''}">${l}</div>`).join('');
    lastLog = cb.log.length;
    const playerBlock = cb.exposed
      ? `<div class="me page exposed" data-fx="p">
          <div class="me-top"><span class="soul-ic">${ART.icon('soul')}</span><b>没有身体</b></div>
          <div class="sts">${statusHtml(p)}</div>
          <p class="exposed-tip">挨打直接掉灵魂，每回合还会流失 2 点。快把一个敌人打残，然后夺舍它！</p></div>`
      : `<div class="me page" data-fx="p">
          <div class="me-top"><b>你的身体</b>${bar(p.hp, p.max, 'hp')}</div>
          <div class="sts">${statusHtml(p)}</div>
          <div class="fig-wrap">${ART.figure(figParts(p, false), { cls: 'mine' })}</div>
        </div>`;
    $('app').innerHTML = header() + `<main class="combat scene-${S.act} ${targeting ? 'is-targeting' : ''}">
      <div class="enemies">${cb.enemies.map(e => renderEnemy(e, targeting)).join('')}</div>
      <div class="mid">
        ${targeting ? `<div class="aim">${ART.icon('sword')}点敌人身上的一个部位（点名字＝打躯干）<button data-a="cancel">取消</button></div>` : `<div class="log">${logs}</div>`}
      </div>
      <div class="bottom">
        ${playerBlock}
        <div class="hand">${cb.hand.map(renderCard).join('') || '<div class="muted">没有手牌了</div>'}</div>
        <div class="turn">
          <div class="energy" title="能量：出牌要花的点数，每回合恢复到 3"><span>${cb.energy}</span><small>能量</small></div>
          <button class="end" data-a="end">结束回合</button>
          <div class="piles" title="抽牌堆 / 弃牌堆">抽 ${cb.draw.length} · 弃 ${cb.discard.length}</div>
        </div>
      </div>
    </main>`;
    playFx();
  }
  function playFx() {
    const cb = S.cb; if (!cb || !cb.fx.length) return;
    const list = cb.fx.splice(0);
    const offs = {};
    for (const f of list) {
      if (f.k !== 'dmg' && f.k !== 'heal') continue;
      const el = document.querySelector(`[data-fx="${f.who}"]`);
      if (!el) continue;
      offs[f.who] = (offs[f.who] || 0) + 1;
      const n = document.createElement('span');
      n.className = 'float ' + (f.k === 'heal' ? 'heal' : f.soul ? 'soul' : 'dmg');
      n.textContent = (f.k === 'heal' ? '+' : '-') + f.n;
      n.style.left = (30 + (offs[f.who] * 17) % 50) + '%';
      n.style.animationDelay = (offs[f.who] - 1) * 0.12 + 's';
      el.appendChild(n);
      if (f.k === 'dmg') { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
      setTimeout(() => n.remove(), 1400);
    }
  }

  // ---------- 战利品 ----------
  function renderReward() {
    const r = S.reward;
    const title = r.kind === 'treasure' ? '宝箱' : '战利品';
    $('app').innerHTML = header() + `<main class="page panel-screen">
      <h2>${title}</h2>
      <p>获得 <b>${r.gold}</b> 金币${r.soul ? `，灵魂回复 <b>${r.soul}</b>` : ''}。${r.kind !== 'treasure' ? '身体歇了口气，回复了一些体力。' : ''}</p>
      <p class="muted">${r.picks > 0 ? `从它们身上拿走 <b>${r.picks}</b> 件（放进背包）。` : '拿够了。'}　背包 ${S.bag.length}/${E.BAG_MAX}</p>
      <div class="items">${r.items.map((it, i) => itemCard(it,
        it.taken ? '<span class="taken">已拿走</span>' : r.picks > 0 ? `<button data-a="take" data-i="${i}">拿走</button>` : '', it.taken ? 'faded' : '')).join('')}</div>
      <div class="row-btns"><button class="big" data-a="reward-done">继续</button><button data-a="body">身体与背包</button></div>
    </main>`;
  }

  // ---------- 黑市 ----------
  function renderShop() {
    const sh = S.shop;
    $('app').innerHTML = header() + `<main class="page panel-screen">
      <h2>黑市</h2>
      <p class="muted">一个戴兜帽的外科医生坐在一堆部位中间，冲你咧嘴一笑。</p>
      <div class="items">${sh.items.map((o, i) => itemCard(o.it,
        o.sold ? '<span class="taken">已卖出</span>' : `<button data-a="buy" data-i="${i}" ${S.gold < o.price ? 'disabled' : ''}>买 ${o.price} 金币</button>`, o.sold ? 'faded' : '')).join('')}</div>
      <h3>手术</h3>
      <div class="services">
        <button data-a="graft">买一次移植机会 · ${sh.graftPrice} 金币</button>
        <button data-a="reforge">重新随机一件的词条 · ${sh.reforge} 金币</button>
        <button data-a="repair">修复一件残破的部位 · ${sh.repair} 金币</button>
        <button data-a="soulheal">灵魂回复 8 · ${sh.soulPrice} 金币</button>
      </div>
      <p class="muted">想卖东西？打开「身体与背包」，背包里每件都有卖出按钮。</p>
      <div class="row-btns"><button class="big" data-a="leave">离开</button><button data-a="body">身体与背包${S.transplants ? `（${S.transplants} 次移植）` : ''}</button></div>
    </main>`;
  }

  // ---------- 篝火 ----------
  function renderRest() {
    $('app').innerHTML = header() + `<main class="page panel-screen center">
      <h2>篝火</h2>
      <p class="muted">火光照着你这具借来的身体。选一件事做：</p>
      ${S.restDone ? `<p class="done-msg">${S.restMsg || '做完了。'}</p>
        <div class="row-btns"><button class="big" data-a="leave">继续上路</button><button data-a="body">身体与背包${S.transplants ? `（${S.transplants} 次移植）` : ''}</button></div>` : `
      <div class="choices">
        <button data-a="sleep"><b>休息</b><span>身体回复四成体力，灵魂回复 4</span></button>
        <button data-a="restgraft"><b>动手术</b><span>获得 1 次移植机会，把背包里的部位换到身上</span></button>
        <button data-a="hone"><b>打磨</b><span>给一件部位或武器加一条随机词条</span></button>
      </div>`}
    </main>`;
  }

  // ---------- 奇遇 ----------
  function renderEvent() {
    const ev = S.event, def = E.EVENTS[ev.id];
    $('app').innerHTML = header() + `<main class="page panel-screen center">
      <h2>${def.t}</h2>
      <p class="story">${def.d}</p>
      ${ev.result ? `<p class="done-msg">${ev.result}</p><div class="row-btns"><button class="big" data-a="event-done">继续</button></div>` : `
      <div class="choices">${def.opts.map((o, i) => {
        const ok = !o.need || o.need(S);
        return `<button data-a="choose" data-i="${i}" ${ok ? '' : 'disabled'}>${o.l}</button>`;
      }).join('')}</div>`}
    </main>`;
  }

  // ---------- 结局 ----------
  function renderEnd() {
    const win = S.screen === 'win';
    const texts = {
      reclaim: ['你夺回了自己的身体', '团长的灵魂被你挤了出去。你睁开眼，看见的是自己的手。大法师回来了。'],
      free: ['你选择了自由', '你亲手毁掉了自己原本的身体。从此世上再没有大法师，只有一个四处游荡、想换就换的无躯者。'],
      dead: ['你的灵魂消散了', '最后一缕意识散进风里。也许下一次，你会选一具更好的身体。'],
    };
    const t = texts[S.ending] || texts.dead;
    $('app').innerHTML = `<div class="title-screen end ${win ? 'win' : 'lose'}">
      <h1>${t[0]}</h1><p class="tagline">${t[1]}</p>
      <div class="end-stats">
        <span>走到第 <b>${S.act}</b> 幕</span><span>打倒 <b>${S.stats.kills}</b> 个敌人</span>
        <span>夺舍 <b>${S.stats.possessions}</b> 次</span><span>用过 <b>${S.stats.bodies}</b> 具身体</span>
      </div>
      <div class="title-btns"><button class="big" data-a="totitle">再来一局</button></div>
    </div>`;
  }

  // ---------- 弹窗 ----------
  function renderModal() {
    const el = $('modal');
    let html = '';
    if (S && S.pending && S.pending.type === 'transplant') html = transplantModal();
    else if (modal) {
      if (modal.type === 'body') html = bodyModal();
      else if (modal.type === 'help') html = helpModal();
      else if (modal.type === 'pick') html = pickModal();
      else if (modal.type === 'souls') html = `<div class="mbox">${soulPicker()}<div class="row-btns"><button data-a="close">返回</button></div></div>`;
      else if (modal.type === 'menu') html = `<div class="mbox small"><h2>菜单</h2><div class="choices">
          <button data-a="close">回到游戏</button><button data-a="totitle-save">回到标题（自动保存）</button>
          <button data-a="abandon">放弃这一局</button></div></div>`;
    }
    el.innerHTML = html;
    el.className = html ? 'show' : '';
  }
  function transplantModal() {
    const p = S.pending;
    const old = S.body;
    const rows = SLOTS.map(sl => {
      const n = p.newBody.parts[sl], o = old.parts[sl];
      return `<tr><td class="sl">${SLOT_NAME[sl]}</td>
        <td data-item="${n.uid}"><span class="r${n.rarity}">${E.itemName(n)}</span><small>${E.itemCards(n).map(id => D.CARDS[id].n).join('、')}</small></td>
        <td data-item="${o.uid}"><span class="r${o.rarity}">${E.itemName(o)}</span><small>${E.itemCards(o).map(id => D.CARDS[id].n).join('、')}</small></td>
        <td><button data-a="keep" data-slot="${sl}">留下旧的</button></td></tr>`;
    }).join('');
    return `<div class="mbox">
      <h2>夺舍成功：${p.name}</h2>
      <p>你换上了新身体。可以从旧身体里<b>留下一个部位</b>，替换新身体同一位置的那个。鼠标停在名字上能看详情。</p>
      <table class="tp"><thead><tr><th></th><th>新身体</th><th>旧身体</th><th></th></tr></thead><tbody>${rows}</tbody></table>
      <p class="muted">旧身体手里的武器会放进背包（背包满了就丢了）。</p>
      <div class="row-btns"><button class="big" data-a="keep" data-slot="">全用新的</button></div>
    </div>`;
  }
  function bodyModal() {
    const inCombat = S.screen === 'combat';
    const inShop = S.screen === 'shop';
    const mx = E.bodyMax(S.body);
    const slots = SLOTS.map(sl => itemCard(S.body.parts[sl], '', 'compact')).join('');
    const weapons = HANDS.map(h => {
      const w = S.body.weapons[h];
      return `<div class="hand-slot"><div class="hs-title">${SLOT_NAME[h]}拿着</div>${w ? itemCard(w, inCombat ? '' : `<button data-a="unequip" data-h="${h}">放回背包</button>`, 'compact') : '<div class="empty">空手</div>'}</div>`;
    }).join('');
    const bag = S.bag.map((it, i) => {
      let acts = '';
      if (!inCombat) {
        if (it.kind === 'weapon') acts += `<button data-a="equip" data-i="${i}" data-h="lh">拿到左手</button><button data-a="equip" data-i="${i}" data-h="rh">拿到右手</button>`;
        else acts += `<button data-a="graft-do" data-i="${i}" ${S.transplants ? '' : 'disabled title="需要移植机会（篝火或黑市）"'}>移植到${SLOT_NAME[D.PARTS[it.tpl].slot]}</button>`;
        if (inShop) acts += `<button data-a="sell" data-i="${i}">卖 ${Math.floor(E.itemPrice(it) / 3)} 金币</button>`;
        acts += `<button class="ghost" data-a="discard" data-i="${i}">丢掉</button>`;
      }
      return itemCard(it, acts, 'compact');
    }).join('');
    return `<div class="mbox wide">
      <div class="mhead"><h2>身体与背包</h2><button data-a="close">关闭</button></div>
      <div class="body-cols">
        <section><h3>你的身体 · 体力 ${S.body.hp}/${mx}</h3>
          <p class="muted">身体就是你的牌库：每个部位和手里的武器各给你两张牌。</p>
          <div class="items compact">${slots}</div>
          <div class="hands">${weapons}</div></section>
        <section><h3>背包 ${S.bag.length}/${E.BAG_MAX}${S.transplants ? `<span class="badge-txt">移植机会 ×${S.transplants}</span>` : ''}</h3>
          <p class="muted">${inCombat ? '战斗中只能看，不能换。' : '武器随时能换。部位要用「移植机会」才能换到身上（篝火、黑市可以拿到）。'}</p>
          <div class="items compact">${bag || '<div class="empty">空的</div>'}</div></section>
      </div>
    </div>`;
  }
  function pickModal() {
    const list = [...E.bodyItems(S.body), ...S.bag].filter(modal.filter);
    return `<div class="mbox wide"><div class="mhead"><h2>${modal.title}</h2><button data-a="close">取消</button></div>
      <div class="items compact">${list.map(it => itemCard(it, `<button data-a="pick" data-u="${it.uid}">选这件</button>`, 'compact')).join('') || '<div class="empty">没有合适的</div>'}</div></div>`;
  }
  function helpModal() {
    return `<div class="mbox"><div class="mhead"><h2>怎么玩</h2><button data-a="close">关闭</button></div>
      <div class="help">
        <h3>四个核心</h3>
        <p><b>身体</b>：你现在占着的这具躯壳。它有<b>头、躯干、左手、右手、双腿</b>五个<b>部位</b>，每个部位给你两张牌，手里的武器也各给两张。<b>身体就是你的牌库。</b></p>
        <p><b>部位</b>：可以被打坏。哪个部位坏了，它给的牌这场战斗就用不了。躯干打不坏。</p>
        <p><b>灵魂</b>：你真正的命。身体被打烂时灵魂受创（-5），没身体时挨打直接掉灵魂。灵魂归零才算输。</p>
        <p><b>夺舍</b>：敌人体力降到三成以下（或者头、双手、腿全被打坏而瘫倒），花 1 能量就能换上它的身体，还能从旧身体留下一个部位。</p>
        <h3>战斗</h3>
        <p>每回合 3 点能量，抽 5 张牌。敌人头上写着它<b>下一步用哪个部位、做什么、打你哪里</b>。打坏那个部位，这个动作就被打断。</p>
        <p>攻击牌要选目标：点敌人的某个部位。伤害照样扣它的体力，同时磨损那个部位。</p>
        <p>被打坏的敌人部位，夺舍后会变成<b>残破</b>的（没有词条，体力 -3）。想要好身体，就别把它拆得太狠。</p>
        <h3>状态</h3>
        <p><b>格挡</b>：先替你挡伤害，到自己回合开始时清空。<b>灼烧</b>：回合开始受伤害，每回合减 1。<b>虚弱</b>：造成的伤害少 25%。<b>易伤</b>：受到的伤害多 50%。</p>
        <h3>刷</h3>
        <p>打赢后可以从敌人身上拿走部位和武器。东西有<b>普通、精良、稀有、传说</b>，越稀有词条越多；后面几幕的东西数值更高（★）。武器随时能换；部位要用<b>移植机会</b>换到身上（篝火、黑市）。</p>
        <p>一局三幕，最后的首领占着你原本的肉身。打死它，或者夺舍它，都算赢，但结局不一样。</p>
      </div></div>`;
  }

  // ---------- 新手提示 ----------
  function tip(key, text) {
    if (meta.tips[key] || tipQueue.some(t => t.key === key)) return;
    tipQueue.push({ key, text });
  }
  function checkTips() {
    if (!S) return;
    if (S.screen === 'combat' && S.cb) {
      const cb = S.cb;
      tip('aim', '<b>先出牌。</b>点一张攻击牌，再点敌人身上的一个部位。伤害会扣它的体力，同时磨损那个部位。');
      if (cb.turn >= 1) tip('intent', '<b>看敌人头顶。</b>那里写着它下一步要用哪个部位、打你哪里。把那个部位打坏，这个动作就被打断了。');
      if (!cb.exposed && SLOTS.some(sl => cb.player.dur[sl].broken)) tip('mybreak', '<b>你的部位被打坏了。</b>它给你的牌这场战斗都用不了。下次留意敌人要打你哪里，提前格挡。');
      if (cb.enemies.some(e => E.canPossess(S, e) || (e.hp <= Math.ceil(e.max * E.POSSESS_AT)))) tip('possess', '<b>可以夺舍了！</b>敌人体力很低时，点「夺舍它」花 1 能量，换上它的身体，牌库也会变成它的牌。新身体的体力和它剩下的一样多。');
      if (cb.enemies.some(e => e.downed)) tip('downed', '<b>敌人瘫倒了。</b>头、双手、腿全坏了，它再也动不了。可以直接打死，也可以夺舍（不过那些部位会是残破的）。');
      if (cb.exposed) tip('exposed', '<b>身体没了！</b>现在挨的每一下都直接打在灵魂上，每回合还会流失 2 点。用灵魂冲击把一个敌人打到三成体力，赶快夺舍。');
    }
    if (S.screen === 'reward') tip('loot', '<b>战利品。</b>拿走的部位和武器放进背包。武器随时能换上；部位要等到篝火或黑市，用「移植机会」换到身上。');
    if (S.screen === 'map' && S.steps === 0) tip('map', '<b>选路线。</b>从最下面一行开始，点一个发亮的地点。强敌掉的东西更好，篝火能休息或动手术。');
    showTip();
  }
  function showTip() {
    const el = $('tip');
    if (!tipQueue.length || modal || (S && S.pending)) { el.className = ''; el.innerHTML = ''; return; }
    const t = tipQueue[0];
    el.innerHTML = `<div class="tip-text">${t.text}</div><button data-a="tip-ok">知道了</button>`;
    el.className = 'show' + (S && S.screen === 'combat' ? '' : ' top');
  }

  // ---------- 渲染 ----------
  function render() {
    hideHover();
    if (!S) { renderTitle(); renderModal(); showTip(); return; }
    syncUnlocks();
    switch (S.screen) {
      case 'map': renderMap(); break;
      case 'combat': renderCombat(); break;
      case 'reward': renderReward(); break;
      case 'shop': renderShop(); break;
      case 'rest': renderRest(); break;
      case 'event': renderEvent(); break;
      case 'dead': case 'win': finishRun(); renderEnd(); break;
    }
    renderModal();
    checkTips();
    save();
  }
  function finishRun() {
    if (S.counted) return;
    S.counted = true;
    if (S.screen === 'win') meta.wins++;
    saveMeta();
    localStorage.removeItem(SAVE);
  }
  function result(r) { if (r && r.ok === false && r.why) toast(r.why); return r; }

  // ---------- 操作 ----------
  const actions = {
    newrun() { modal = { type: 'souls' }; render(); },
    'pick-soul'(d) {
      S = E.newRun((Date.now() ^ (Math.random() * 1e9)) | 0, d.k);
      meta.runs++; saveMeta(); modal = null; sel = null; lastLog = 0; render();
    },
    continue() {
      try { S = JSON.parse(localStorage.getItem(SAVE)); } catch (e) { S = null; }
      lastLog = S && S.cb ? S.cb.log.length : 0;
      render();
    },
    totitle() { S = null; modal = null; render(); },
    'totitle-save'() { save(); S = null; modal = null; render(); },
    abandon() { if (confirm('放弃这一局？进度会清空。')) { localStorage.removeItem(SAVE); S = null; modal = null; render(); } },
    help() { modal = { type: 'help' }; render(); },
    menu() { modal = { type: 'menu' }; render(); },
    body() { modal = { type: 'body' }; render(); },
    close() { modal = null; render(); },
    'tip-ok'() { const t = tipQueue.shift(); if (t) { meta.tips[t.key] = 1; saveMeta(); } showTip(); },
    go(d) { E.enterNode(S, +d.r, +d.l); sel = null; lastLog = 0; render(); },
    card(d) {
      const i = +d.i, cb = S.cb, card = cb.hand[i];
      if (!card) return;
      if (!E.srcUsable(S, cb.player, card.src)) { toast('这个部位坏了，这张牌用不了'); return; }
      const v = E.cardVals(S, cb.player, card.id, card.src);
      if (cb.energy < v.c) { toast('能量不够'); return; }
      if (E.needsTarget(card.id)) { sel = sel === i ? null : i; render(); return; }
      sel = null; result(E.playCard(S, i)); render();
    },
    tgt(d) {
      if (sel == null) return;
      const i = sel; sel = null;
      result(E.playCard(S, i, +d.e, d.slot)); render();
    },
    cancel() { sel = null; render(); },
    end() { sel = null; E.endTurn(S); render(); },
    possess(d) { sel = null; E.startPossess(S, +d.e); render(); },
    keep(d) { E.resolveTransplant(S, d.slot || null); render(); },
    take(d) { result(E.takeReward(S, +d.i)); render(); },
    'reward-done'() {
      const r = S.reward;
      if (r.picks > 0 && r.items.some(it => !it.taken) && !confirm('还有东西没拿，确定走吗？')) return;
      E.finishReward(S); render();
    },
    equip(d) { result(E.equipWeapon(S, +d.i, d.h)); render(); },
    unequip(d) { result(E.unequipWeapon(S, d.h)); render(); },
    'graft-do'(d) { if (result(E.transplant(S, +d.i)).ok) toast('移植完成'); render(); },
    discard(d) { if (confirm('丢掉这件？')) { E.discardItem(S, +d.i); render(); } },
    sell(d) { const r = E.shopSell(S, +d.i); if (r.ok) toast(`卖了 ${r.gold} 金币`); render(); },
    buy(d) { result(E.shopBuy(S, +d.i)); render(); },
    graft() { if (result(E.shopGraft(S)).ok) toast('获得 1 次移植机会，去「身体与背包」里用'); render(); },
    reforge() {
      modal = { type: 'pick', title: `重新随机词条（${S.shop.reforge} 金币）`, filter: it => it.rarity > 0 && !it.ruined,
        onPick: uid => result(E.shopReforge(S, uid)) };
      render();
    },
    repair() {
      modal = { type: 'pick', title: `修复残破（${S.shop.repair} 金币）`, filter: it => it.ruined, onPick: uid => result(E.shopRepair(S, uid)) };
      render();
    },
    soulheal() { result(E.shopSoul(S)); render(); },
    pick(d) { const m = modal; modal = null; const r = m.onPick(+d.u); if (r && r.ok && m.after) m.after(); render(); },
    leave() { E.leave(S); render(); },
    sleep() { if (E.restSleep(S).ok) S.restMsg = '你在火边睡了一觉。身体好多了，灵魂也安稳了些。'; render(); },
    restgraft() { if (E.restGraft(S).ok) S.restMsg = '你准备好了刀和线。打开「身体与背包」，把背包里的部位移植到身上。'; modal = { type: 'body' }; render(); },
    hone() {
      modal = { type: 'pick', title: '打磨哪一件？（多一条随机词条）', filter: it => !it.ruined && it.affixes.length < 3,
        onPick: uid => { const r = result(E.restHone(S, uid)); if (r.ok) { const it = E.findItem(S, uid); S.restMsg = `你打磨了「${E.itemName(it)}」，多了「${D.AFFIXES[it.affixes[it.affixes.length - 1]].n}」。`; } return r; } };
      render();
    },
    choose(d) { result(E.eventChoose(S, +d.i)); render(); },
    'event-done'() { E.eventDone(S); render(); },
  };

  document.addEventListener('click', ev => {
    const el = ev.target.closest('[data-a]');
    if (!el || el.disabled) return;
    const fn = actions[el.dataset.a];
    if (fn) { ev.stopPropagation(); fn(el.dataset); }
  });
  document.addEventListener('contextmenu', ev => { if (sel != null) { ev.preventDefault(); sel = null; render(); } });
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') { if (sel != null) { sel = null; render(); } else if (modal && !(S && S.pending)) { modal = null; render(); } return; }
    if (!S || S.screen !== 'combat' || modal || S.pending) return;
    if (ev.key === 'e' || ev.key === 'E') { actions.end(); return; }
    const n = parseInt(ev.key, 10);
    if (n >= 1 && n <= 9 && S.cb.hand[n - 1]) actions.card({ i: n - 1 });
  });

  // 悬停看详情
  const hc = $('hovercard');
  function hideHover() { hc.className = ''; }
  document.addEventListener('mouseover', ev => {
    const el = ev.target.closest('[data-item]');
    if (!el || !S || (sel != null && el.closest('.fig'))) { hideHover(); return; }
    const it = findAnyItem(el.dataset.item);
    if (!it) { hideHover(); return; }
    hc.innerHTML = itemCard(it, '');
    hc.className = 'show';
    const r = el.getBoundingClientRect();
    const w = 290;
    let x = r.right + 10; if (x + w > window.innerWidth) x = r.left - w - 10;
    let y = r.top; const h = hc.offsetHeight; if (y + h > window.innerHeight - 8) y = window.innerHeight - h - 8;
    hc.style.left = Math.max(8, x) + 'px'; hc.style.top = Math.max(8, y) + 'px';
  });

  render();
})();
