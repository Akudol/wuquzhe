// 无躯者 · 游戏数据
(function (root) {
  // t: atk 攻击 / spell 法术 / def 防御 / skill 技能
  // dmg 伤害, hits 次数, aoe 打所有敌人, block 格挡, draw 抽牌, energy 能量,
  // heal 回复体力, burn 灼烧, weak 虚弱, vuln 易伤, crush 对部位伤害翻倍, pierce 无视格挡,
  // selfDmg 自己失去体力, burnAll / weakAll 对所有敌人
  const CARDS = {
    headbutt: { n: '头槌', c: 1, t: 'atk', dmg: 5, crush: true },
    roar: { n: '怒吼', c: 1, t: 'skill', weakAll: 1 },
    glare: { n: '凝神', c: 0, t: 'skill', draw: 1 },
    fireball: { n: '火球', c: 2, t: 'spell', dmg: 9, burn: 3 },
    icebolt: { n: '冰锥', c: 1, t: 'spell', dmg: 6, weak: 1 },
    missile: { n: '奥术飞弹', c: 1, t: 'spell', dmg: 3, hits: 3 },
    prayer: { n: '祷言', c: 1, t: 'skill', heal: 5, block: 3 },
    bite: { n: '撕咬', c: 1, t: 'atk', dmg: 7 },
    insight: { n: '看穿', c: 1, t: 'skill', vuln: 2, draw: 1 },
    holy: { n: '圣光', c: 2, t: 'spell', dmg: 7, aoe: true },
    dread: { n: '恐吓', c: 1, t: 'spell', weak: 2, vuln: 1 },
    brace: { n: '硬扛', c: 1, t: 'def', block: 8 },
    breathe: { n: '喘息', c: 0, t: 'def', block: 3, draw: 1 },
    ironhide: { n: '铁甲', c: 2, t: 'def', block: 14 },
    ram: { n: '冲撞', c: 2, t: 'atk', dmg: 11, block: 4 },
    frenzy: { n: '搏命', c: 0, t: 'skill', energy: 2, selfDmg: 4 },
    regrow: { n: '愈合', c: 1, t: 'skill', heal: 7 },
    plague: { n: '疫气', c: 1, t: 'spell', burnAll: 3 },
    punch: { n: '拳击', c: 0, t: 'atk', dmg: 4 },
    claw: { n: '爪击', c: 1, t: 'atk', dmg: 3, hits: 3 },
    stab: { n: '刺击', c: 1, t: 'atk', dmg: 6 },
    parry: { n: '招架', c: 1, t: 'def', block: 6 },
    choke: { n: '掐喉', c: 1, t: 'atk', dmg: 4, weak: 1 },
    sigil: { n: '法印', c: 1, t: 'skill', draw: 2 },
    bless: { n: '祝福', c: 1, t: 'skill', heal: 4, block: 4 },
    smash: { n: '巨掌', c: 2, t: 'atk', dmg: 11, crush: true },
    grab: { n: '擒拿', c: 1, t: 'atk', dmg: 3, vuln: 1 },
    dodge: { n: '闪身', c: 0, t: 'def', block: 4 },
    kick: { n: '踢击', c: 1, t: 'atk', dmg: 6, block: 2 },
    charge: { n: '冲锋', c: 1, t: 'atk', dmg: 5, draw: 1 },
    retreat: { n: '后撤', c: 1, t: 'def', block: 6, draw: 1 },
    stomp: { n: '践踏', c: 2, t: 'atk', dmg: 6, aoe: true },
    sprint: { n: '疾奔', c: 1, t: 'skill', draw: 2 },
    pounce: { n: '飞扑', c: 1, t: 'atk', dmg: 8 },
    slash: { n: '斩击', c: 1, t: 'atk', dmg: 7 },
    thrust: { n: '突刺', c: 1, t: 'atk', dmg: 5, pierce: true },
    sweep: { n: '横扫', c: 2, t: 'atk', dmg: 8, aoe: true },
    hammer: { n: '重锤', c: 2, t: 'atk', dmg: 12, crush: true },
    quake: { n: '震击', c: 1, t: 'atk', dmg: 5, vuln: 1 },
    backstab: { n: '背刺', c: 0, t: 'atk', dmg: 4 },
    searblade: { n: '灼刃', c: 1, t: 'atk', dmg: 3, burn: 3 },
    shieldbash: { n: '盾击', c: 1, t: 'atk', dmg: 5, block: 3 },
    raise: { n: '举盾', c: 1, t: 'def', block: 9 },
    cleave: { n: '劈砍', c: 2, t: 'atk', dmg: 14 },
    judgment: { n: '审判', c: 2, t: 'spell', dmg: 10, vuln: 2 },
    soulbolt: { n: '灵魂冲击', c: 1, t: 'spell', dmg: 5, pierce: true },
    fade: { n: '遁形', c: 1, t: 'def', block: 6 },
  };

  // parts: 可出现在哪些部位上；weapon: 能否出现在武器上
  const AFFIXES = {
    sharp: { n: '锋利', d: '这件上的牌伤害 +2', parts: ['head', 'lh', 'rh', 'legs'], weapon: true },
    sturdy: { n: '厚实', d: '这件上的牌格挡 +3', parts: ['torso', 'lh', 'legs'], weapon: true },
    hale: { n: '强健', d: '身体体力上限 +5', parts: ['head', 'torso', 'lh', 'rh', 'legs'], weapon: false },
    tough: { n: '坚韧', d: '这个部位更耐打（耐久 +6）', parts: ['head', 'lh', 'rh', 'legs'], weapon: false },
    searing: { n: '灼热', d: '这件上的攻击附带灼烧 2', parts: ['lh', 'rh'], weapon: true },
    leech: { n: '嗜血', d: '这件上的攻击每次命中回复 1 体力', parts: ['head', 'lh', 'rh'], weapon: true },
    arcane: { n: '奥能', d: '你所有法术伤害 +3', parts: ['head'], weapon: true },
    regen: { n: '再生', d: '每回合开始回复 2 体力', parts: ['torso'], weapon: false },
    thorns: { n: '尖刺', d: '这个部位被打中时，反弹 3 伤害', parts: ['torso', 'lh', 'legs'], weapon: false },
    swift: { n: '灵巧', d: '每回合多抽 1 张牌（最多叠 2 次）', parts: ['head', 'legs'], weapon: false },
    focus: { n: '专注', d: '每场战斗第一回合能量 +1', parts: ['head', 'torso'], weapon: true },
  };

  const WEAPONS = {
    rustsword: { n: '生锈短剑', cards: ['slash', 'thrust'] },
    pitchfork: { n: '草叉', cards: ['thrust', 'stab'] },
    rustdagger: { n: '锈匕首', cards: ['backstab', 'searblade'] },
    shortsword: { n: '短剑', cards: ['slash', 'thrust'] },
    longsword: { n: '长剑', cards: ['slash', 'sweep'] },
    shield: { n: '盾牌', cards: ['shieldbash', 'raise'] },
    spear: { n: '长矛', cards: ['thrust', 'charge'] },
    dagger: { n: '匕首', cards: ['backstab', 'searblade'] },
    staff: { n: '法杖', cards: ['missile', 'sigil'] },
    scalpel: { n: '手术刀', cards: ['backstab', 'insight'] },
    greataxe: { n: '巨斧', cards: ['cleave', 'sweep'] },
    warhammer: { n: '战锤', cards: ['hammer', 'quake'] },
    holysymbol: { n: '圣徽', cards: ['holy', 'prayer'] },
    holysword: { n: '圣剑', cards: ['slash', 'judgment'] },
    tome: { n: '禁咒法典', cards: ['fireball', 'icebolt'] },
  };

  // 部位: [名字, 体格(体力), 耐久, [牌]]
  const ENEMIES = {
    convict: { n: '绞刑犯', tier: 'normal', parts: {
      head: ['勒痕累累的头', 6, 6, ['headbutt', 'glare']],
      torso: ['瘦骨嶙峋的身子', 10, 0, ['brace', 'breathe']],
      lh: ['磨破的左手', 7, 7, ['punch', 'parry']],
      rh: ['磨破的右手', 7, 7, ['punch', 'stab']],
      legs: ['赤脚', 8, 8, ['kick', 'dodge']] }, weapons: { rh: 'rustsword' } },
    // 第一幕
    peasant: { n: '农夫', tier: 'normal', parts: {
      head: ['晒黑的头', 6, 6, ['glare', 'headbutt']],
      torso: ['粗壮的身子', 11, 0, ['brace', 'breathe']],
      lh: ['老茧左手', 6, 7, ['punch', 'parry']],
      rh: ['老茧右手', 6, 7, ['stab', 'punch']],
      legs: ['泥腿', 7, 8, ['kick', 'dodge']] }, weapons: { rh: 'pitchfork' } },
    goblin: { n: '哥布林', tier: 'normal', parts: {
      head: ['尖耳朵的头', 4, 5, ['bite', 'roar']],
      torso: ['瘦小的身子', 6, 0, ['breathe', 'frenzy']],
      lh: ['脏爪子', 4, 5, ['claw', 'grab']],
      rh: ['脏爪子', 4, 5, ['stab', 'claw']],
      legs: ['短腿', 5, 6, ['dodge', 'sprint']] }, weapons: { rh: 'rustdagger' } },
    wolf: { n: '野狼', tier: 'normal', parts: {
      head: ['狼头', 5, 6, ['bite', 'roar']],
      torso: ['狼身', 9, 0, ['breathe', 'brace']],
      lh: ['左前爪', 5, 6, ['claw', 'dodge']],
      rh: ['右前爪', 5, 6, ['claw', 'kick']],
      legs: ['后腿', 6, 7, ['pounce', 'sprint']] }, weapons: {} },
    bandit: { n: '强盗', tier: 'normal', parts: {
      head: ['疤脸', 6, 6, ['insight', 'headbutt']],
      torso: ['皮甲下的身子', 11, 0, ['brace', 'ram']],
      lh: ['粗糙左手', 6, 7, ['punch', 'parry']],
      rh: ['持刀右手', 6, 7, ['stab', 'choke']],
      legs: ['结实的腿', 7, 8, ['kick', 'retreat']] }, weapons: { rh: 'shortsword' } },
    ghoul: { n: '食尸鬼', tier: 'elite', actions: 2, parts: {
      head: ['腐烂的头', 7, 8, ['bite', 'dread']],
      torso: ['肿胀的躯体', 16, 0, ['regrow', 'brace']],
      lh: ['长指甲左手', 7, 8, ['claw', 'grab']],
      rh: ['长指甲右手', 7, 8, ['claw', 'choke']],
      legs: ['佝偻的腿', 8, 9, ['pounce', 'retreat']] }, weapons: {} },
    werewolf: { n: '狼人', tier: 'elite', actions: 2, parts: {
      head: ['狼人的头', 8, 9, ['bite', 'roar']],
      torso: ['野兽躯干', 16, 0, ['regrow', 'ram']],
      lh: ['左利爪', 7, 9, ['claw', 'pounce']],
      rh: ['右利爪', 7, 9, ['claw', 'smash']],
      legs: ['野兽的腿', 9, 10, ['pounce', 'stomp']] }, weapons: {} },
    captain: { n: '守卫队长', tier: 'boss', actions: 2, parts: {
      head: ['队长的头', 8, 9, ['insight', 'roar']],
      torso: ['板甲下的身躯', 18, 0, ['ironhide', 'ram']],
      lh: ['持盾左手', 8, 10, ['parry', 'grab']],
      rh: ['持剑右手', 8, 10, ['stab', 'choke']],
      legs: ['军靴', 9, 10, ['charge', 'kick']] }, weapons: { rh: 'longsword', lh: 'shield' } },
    // 第二幕
    guard: { n: '城卫兵', tier: 'normal', parts: {
      head: ['头盔下的头', 6, 8, ['insight', 'glare']],
      torso: ['锁甲下的身躯', 12, 0, ['brace', 'breathe']],
      lh: ['持盾左手', 6, 8, ['parry', 'punch']],
      rh: ['持矛右手', 6, 8, ['stab', 'punch']],
      legs: ['卫兵的腿', 7, 8, ['kick', 'retreat']] }, weapons: { rh: 'spear', lh: 'shield' } },
    thief: { n: '盗贼', tier: 'normal', parts: {
      head: ['机警的头', 5, 6, ['glare', 'insight']],
      torso: ['轻盈的身子', 8, 0, ['breathe', 'dodge']],
      lh: ['灵巧左手', 5, 6, ['choke', 'punch']],
      rh: ['灵巧右手', 5, 6, ['stab', 'backstab']],
      legs: ['快腿', 6, 7, ['sprint', 'retreat']] }, weapons: { rh: 'dagger' } },
    apprentice: { n: '学徒法师', tier: 'normal', parts: {
      head: ['学徒的头', 6, 6, ['icebolt', 'missile']],
      torso: ['单薄的身子', 8, 0, ['breathe', 'brace']],
      lh: ['施法左手', 5, 6, ['sigil', 'punch']],
      rh: ['施法右手', 5, 6, ['missile', 'sigil']],
      legs: ['学徒的腿', 6, 7, ['retreat', 'dodge']] }, weapons: { rh: 'staff' } },
    plaguedoc: { n: '瘟疫医生', tier: 'normal', parts: {
      head: ['鸟嘴面具下的头', 6, 7, ['dread', 'insight']],
      torso: ['染病的身躯', 10, 0, ['plague', 'regrow']],
      lh: ['戴手套的左手', 5, 7, ['bless', 'grab']],
      rh: ['戴手套的右手', 5, 7, ['stab', 'choke']],
      legs: ['医生的腿', 6, 7, ['retreat', 'dodge']] }, weapons: { rh: 'scalpel' } },
    gargoyle: { n: '石像鬼', tier: 'elite', actions: 2, parts: {
      head: ['石头脑袋', 8, 12, ['roar', 'headbutt']],
      torso: ['石头躯干', 18, 0, ['ironhide', 'ram']],
      lh: ['石爪', 8, 12, ['claw', 'smash']],
      rh: ['石爪', 8, 12, ['claw', 'smash']],
      legs: ['石腿', 9, 12, ['stomp', 'brace']] }, weapons: {} },
    courtmage: { n: '宫廷法师', tier: 'elite', actions: 2, parts: {
      head: ['博学的头', 8, 8, ['fireball', 'icebolt']],
      torso: ['法袍下的身子', 12, 0, ['brace', 'breathe']],
      lh: ['施法左手', 7, 8, ['sigil', 'missile']],
      rh: ['施法右手', 7, 8, ['fireball', 'missile']],
      legs: ['法师的腿', 7, 8, ['retreat', 'dodge']] }, weapons: { rh: 'staff' } },
    troll: { n: '巨魔刽子手', tier: 'boss', actions: 2, parts: {
      head: ['巨魔的头', 10, 12, ['roar', 'bite']],
      torso: ['巨魔的躯干', 22, 0, ['regrow', 'ram']],
      lh: ['左巨掌', 9, 12, ['smash', 'grab']],
      rh: ['右巨掌', 9, 12, ['smash', 'punch']],
      legs: ['粗腿', 10, 12, ['stomp', 'kick']] }, weapons: { rh: 'greataxe' } },
    // 第三幕
    templar: { n: '圣殿骑士', tier: 'normal', parts: {
      head: ['虔诚的头', 7, 9, ['prayer', 'insight']],
      torso: ['圣铠下的身躯', 14, 0, ['ironhide', 'brace']],
      lh: ['持盾左手', 7, 9, ['parry', 'grab']],
      rh: ['持剑右手', 7, 9, ['stab', 'slash']],
      legs: ['铁靴', 8, 9, ['charge', 'kick']] }, weapons: { rh: 'longsword', lh: 'shield' } },
    priest: { n: '牧师', tier: 'normal', parts: {
      head: ['祈祷的头', 6, 7, ['prayer', 'holy']],
      torso: ['长袍下的身躯', 10, 0, ['regrow', 'breathe']],
      lh: ['祝福左手', 6, 7, ['bless', 'sigil']],
      rh: ['祝福右手', 6, 7, ['bless', 'punch']],
      legs: ['牧师的腿', 6, 7, ['retreat', 'dodge']] }, weapons: { rh: 'holysymbol' } },
    inquisitor: { n: '审判官', tier: 'normal', parts: {
      head: ['审判官的头', 7, 8, ['dread', 'judgment']],
      torso: ['黑袍下的身躯', 12, 0, ['brace', 'frenzy']],
      lh: ['铁手套左手', 7, 9, ['choke', 'grab']],
      rh: ['铁手套右手', 7, 9, ['smash', 'stab']],
      legs: ['审判官的腿', 7, 8, ['charge', 'retreat']] }, weapons: { rh: 'warhammer' } },
    angel: { n: '圣像', tier: 'elite', actions: 2, parts: {
      head: ['圣像之首', 9, 12, ['holy', 'dread']],
      torso: ['大理石身躯', 20, 0, ['ironhide', 'regrow']],
      lh: ['大理石左手', 8, 12, ['bless', 'smash']],
      rh: ['大理石右手', 8, 12, ['judgment', 'smash']],
      legs: ['圣像底座', 10, 14, ['stomp', 'brace']] }, weapons: {} },
    grandinq: { n: '大审判官', tier: 'elite', actions: 2, parts: {
      head: ['大审判官的头', 9, 10, ['judgment', 'fireball']],
      torso: ['猩红法袍下的身躯', 16, 0, ['ironhide', 'frenzy']],
      lh: ['执刑左手', 8, 10, ['choke', 'insight']],
      rh: ['执刑右手', 8, 10, ['smash', 'hammer']],
      legs: ['大审判官的腿', 9, 10, ['charge', 'stomp']] }, weapons: { rh: 'warhammer', lh: 'holysymbol' } },
    grandmaster: { n: '圣骑士团长', tier: 'boss', actions: 2, final: true, parts: {
      head: ['你原本的头', 12, 12, ['fireball', 'missile']],
      torso: ['你原本的身躯', 24, 0, ['ironhide', 'regrow']],
      lh: ['你原本的左手', 10, 12, ['sigil', 'icebolt']],
      rh: ['你原本的右手', 10, 12, ['judgment', 'holy']],
      legs: ['你原本的双腿', 11, 12, ['charge', 'retreat']] }, weapons: { rh: 'holysword', lh: 'tome' } },
  };

  const ENCOUNTERS = {
    1: {
      easy: [['peasant'], ['goblin', 'goblin'], ['wolf']],
      normal: [['bandit'], ['wolf', 'goblin'], ['peasant', 'peasant'], ['bandit', 'goblin'], ['wolf', 'wolf']],
      elite: [['ghoul'], ['werewolf']],
      boss: [['captain']],
    },
    2: {
      easy: [['guard'], ['thief', 'thief'], ['apprentice']],
      normal: [['guard', 'apprentice'], ['plaguedoc', 'thief'], ['guard', 'thief'], ['apprentice', 'plaguedoc']],
      elite: [['gargoyle'], ['courtmage', 'thief']],
      boss: [['troll']],
    },
    3: {
      easy: [['templar'], ['priest', 'priest'], ['inquisitor']],
      normal: [['priest', 'templar'], ['priest', 'inquisitor'], ['templar', 'inquisitor']],
      elite: [['angel'], ['grandinq']],
      boss: [['grandmaster']],
    },
  };

  const ACT_NAMES = { 1: '边境村落', 2: '腐朽王都', 3: '圣骑士团大教堂' };

  const SOULS = {
    mage: { n: '流亡大法师', d: '你所有法术伤害 +2。', unlock: null },
    vampire: { n: '吸血伯爵', d: '每次夺舍，灵魂回复 6，新身体回复三成体力。', unlock: '击败第一幕首领后解锁' },
    wraith: { n: '狂战怨灵', d: '身体体力低于一半时，攻击伤害 +3。', unlock: '击败第二幕首领后解锁' },
  };

  const SOUL_DECK = ['soulbolt', 'soulbolt', 'soulbolt', 'soulbolt', 'fade', 'fade'];

  // 自动登记部位模板
  const PARTS = {};
  for (const [id, e] of Object.entries(ENEMIES)) {
    for (const [slot, p] of Object.entries(e.parts)) {
      PARTS[id + '.' + slot] = { n: p[0], slot, hp: p[1], dur: p[2], cards: p[3], from: id };
    }
  }

  const DATA = { CARDS, AFFIXES, WEAPONS, ENEMIES, ENCOUNTERS, ACT_NAMES, SOULS, SOUL_DECK, PARTS };
  root.DATA = DATA;
  if (typeof module !== 'undefined') module.exports = DATA;
})(typeof window !== 'undefined' ? window : globalThis);
