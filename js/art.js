// 无躯者 · 矢量美术：图标和人形
(function (root) {
  const S = (d, extra) => `<svg viewBox="0 0 24 24" class="ic" aria-hidden="true" ${extra || ''}>${d}</svg>`;
  const P = (d, fill) => `<path d="${d}" ${fill ? 'class="fl"' : ''}/>`;

  const ICONS = {
    sword: S(P('M14.5 3.5H20.5V9.5L10.5 19.5L4.5 13.5Z') + P('M7.5 16.5L3.5 20.5') + P('M3 14.5L9.5 21')),
    shield: S(P('M12 2.8L19.5 5.6V11.4C19.5 16.2 16.3 19.6 12 21.2C7.7 19.6 4.5 16.2 4.5 11.4V5.6Z') + P('M12 6.5V17.5')),
    spell: S(P('M12 2.5L14.2 9.3L21.3 9.3L15.6 13.5L17.8 20.3L12 16.1L6.2 20.3L8.4 13.5L2.7 9.3L9.8 9.3Z')),
    skill: S(P('M7 4H17.5C18.9 4 20 5.1 20 6.5S18.9 9 17.5 9H9V18C9 19.7 7.7 21 6 21S3 19.7 3 18V8C3 5.8 4.8 4 7 4Z') + P('M12 13H17M12 16H16')),
    heal: S(P('M10 3.5H14V10H20.5V14H14V20.5H10V14H3.5V10H10Z')),
    burn: S(P('M12 2.5C15 6.5 18.5 9 18.5 14A6.5 6.5 0 0 1 5.5 14C5.5 10.8 7.3 8.8 8.8 6.8C9.5 9 10.5 10 11.8 10.3C11.3 7.4 11 5 12 2.5Z')),
    eye: S(P('M2 12C4.5 7.5 8 5.5 12 5.5S19.5 7.5 22 12C19.5 16.5 16 18.5 12 18.5S4.5 16.5 2 12Z') + '<circle cx="12" cy="12" r="3"/>'),
    skull: S(P('M12 3C7.6 3 4.5 6.1 4.5 10.2C4.5 13 6 14.9 7.5 15.8V19H16.5V15.8C18 14.9 19.5 13 19.5 10.2C19.5 6.1 16.4 3 12 3Z') + '<circle cx="9" cy="11" r="1.8" class="fl"/><circle cx="15" cy="11" r="1.8" class="fl"/>' + P('M10 19V21M14 19V21')),
    crown: S(P('M3 18.5L4.5 7.5L9 12L12 4.5L15 12L19.5 7.5L21 18.5Z') + P('M3 21H21')),
    coin: S('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5"/>'),
    fire: S(P('M12 3C14.5 6 16.5 7.8 16.5 11.5A4.5 4.5 0 0 1 7.5 11.5C7.5 9.3 8.8 7.9 9.8 6.5C10.3 8 11 8.7 11.8 8.9C11.5 6.9 11.3 5 12 3Z') + P('M4 20.5L20 16.5M4 16.5L20 20.5')),
    question: S(P('M8.5 8.5C8.5 6.3 10.1 5 12 5S15.5 6.3 15.5 8.2C15.5 10.8 12 11 12 14V15') + '<circle cx="12" cy="19" r="1.2" class="fl"/>'),
    chest: S(P('M3.5 10H20.5V19.5H3.5Z') + P('M3.5 10C3.5 6.5 6 4.5 12 4.5S20.5 6.5 20.5 10') + P('M10.5 12.5H13.5V15.5H10.5Z')),
    soul: S(P('M12 2.5C16 6 17.5 9.5 15.2 13.5C14 15.6 13.8 17.6 14.6 21C10 20 6.5 16.5 7.2 12.2C7.8 8.6 11.5 7.3 12 2.5Z')),
    hand: S(P('M8 13V5.5A1.5 1.5 0 0 1 11 5.5V11M11 10V4A1.5 1.5 0 0 1 14 4V11M14 10.5V5.5A1.5 1.5 0 0 1 17 5.5V14C17 18 14.8 21 11.5 21C8.6 21 7.3 19.5 5.5 16.5L3.8 13.6A1.4 1.4 0 0 1 6.2 12.2L8 14.5')),
    bag: S(P('M5 9H19L18 20.5H6Z') + P('M9 9V6.5A3 3 0 0 1 15 6.5V9')),
    book: S(P('M4 4.5C6.5 4 9.5 4.5 12 6.5C14.5 4.5 17.5 4 20 4.5V19C17.5 18.5 14.5 19 12 21C9.5 19 6.5 18.5 4 19Z') + P('M12 6.5V21')),
    seal: S('<circle cx="12" cy="12" r="9" class="fl"/>'),
  };
  const icon = (k, cls) => ICONS[k].replace('class="ic"', `class="ic ${cls || ''}"`);

  // ---- 人形（解剖图）----
  // 左手画在观者左边，标签写清楚，避免左右混淆
  const REGIONS = {
    head: { shape: '<circle cx="60" cy="25" r="16"/>', c: [60, 25], lab: [90, 14], crack: 'M52 18L58 25L54 30L62 36' },
    torso: { shape: '<path d="M40 48Q60 42 80 48L78 112Q60 118 42 112Z"/>', c: [60, 80], lab: null, crack: '' },
    lh: { shape: '<path d="M37 50L27 54L12 116L23 119L35 79Z"/>', c: [24, 88], lab: [9, 134], crack: 'M30 66L22 80L28 86L18 102' },
    rh: { shape: '<path d="M83 50L93 54L108 116L97 119L85 79Z"/>', c: [96, 88], lab: [111, 134], crack: 'M90 66L98 80L92 86L102 102' },
    legs: { shape: '<path d="M43 116Q60 121 77 116L80 190L66 190L60 140L54 190L40 190Z"/>', c: [60, 158], lab: [60, 205], crack: 'M48 128L56 140L50 150L60 166' },
  };
  const SLOT_NAME = { head: '头', torso: '躯干', lh: '左手', rh: '右手', legs: '双腿' };

  // parts: { slot: { uid, cur, max, broken, acting, incoming, title } }
  function figure(parts, opts) {
    opts = opts || {};
    let g = '';
    for (const sl of ['legs', 'lh', 'rh', 'torso', 'head']) {
      const p = parts[sl]; const R = REGIONS[sl];
      const cls = ['rg', p.broken ? 'broken' : '', p.acting ? 'acting' : '', opts.targeting ? 'tg' : '', p.hint ? 'hint' : ''].join(' ');
      const tgt = opts.targeting ? `data-a="tgt" data-e="${opts.uid}" data-slot="${sl}"` : '';
      g += `<g class="${cls}" ${tgt} data-item="${p.uid}"><title>${p.title}</title>${R.shape}${p.broken && R.crack ? `<path class="crack" d="${R.crack}"/>` : ''}</g>`;
    }
    // 颈
    g += '<path class="neck" d="M55 40V46M65 40V46"/>';
    // 标签（耐久）
    for (const sl of ['head', 'lh', 'rh', 'legs']) {
      const p = parts[sl]; const R = REGIONS[sl];
      g += `<text class="lab ${p.broken ? 'bad' : ''}" x="${R.lab[0]}" y="${R.lab[1]}">${p.broken ? '坏' : p.cur}</text>`;
    }
    // 警示 / 动作标记
    for (const sl of Object.keys(REGIONS)) {
      const p = parts[sl]; const [x, y] = REGIONS[sl].c;
      if (p.incoming) g += `<g class="warn"><circle cx="${x}" cy="${y}" r="11"/><text x="${x}" y="${y + 4}">${p.incoming}</text></g>`;
    }
    return `<svg class="fig ${opts.cls || ''}" viewBox="0 -4 120 216">
      <defs><pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><line x1="0" y1="0" x2="0" y2="5"/></pattern></defs>
      ${g}</svg>`;
  }

  root.ART = { ICONS, icon, figure, SLOT_NAME };
})(window);
