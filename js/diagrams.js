(() => {
  const namespace = 'http://www.w3.org/2000/svg';
  const measure = document.createElement('canvas').getContext('2d');
  const names = {
    io: '输入 / 输出', memory: '记忆 / 检索库', expert: '分析专家',
    route: '规划 / 核验', debate: '辩论 / 审计', judge: '裁决 / 融合'
  };
  const sizes = { label: 13.5, sub: 11.5, condition: 10.5, group: 11.5 };
  let sequence = 0;

  function element(tag, attributes, text) {
    const result = document.createElementNS(namespace, tag);
    for (const [name, value] of Object.entries(attributes)) result.setAttribute(name, value);
    if (text) result.textContent = text;
    return result;
  }

  function textWidth(value, role) {
    measure.font = (role === 'sub' ? '400 ' : '700 ') + sizes[role] + 'px ' +
      getComputedStyle(document.body).getPropertyValue('--sans');
    return measure.measureText(value).width;
  }

  function wrap(value, width, role) {
    return value.split('\n').flatMap(paragraph => {
      const lines = [];
      let line = '';
      const tokens = (paragraph.match(/[A-Za-z0-9_<>\-]+|./gu) || []).flatMap(token => {
        if (textWidth(token, role) <= width) return [token];
        return token.split(/(?<=[a-z])(?=[A-Z])/u).flatMap(word =>
          textWidth(word, role) > width ? [...word] : [word]);
      });
      for (const part of tokens) {
        if (line.trim() && textWidth(line + part, role) > width) {
          lines.push(line.trim());
          line = '';
        }
        line += part;
      }
      return [...lines, line.trim()];
    });
  }

  function textAt(value, role, x, y) {
    const cls = role === 'group' ? 'diag-group-title' : 'diag-' + role;
    return element('text', { class: cls, x, y,
      'font-size': sizes[role], 'text-anchor': 'middle' }, value);
  }

  function pill(value, role, x, y) {
    const width = Math.ceil(textWidth(value, role)) + 12;
    const g = element('g', { class: 'diag-pill diag-pill-' + role });
    g.append(element('rect', { x: x - width / 2, y: y - 9, width, height: 18, rx: 5 }),
      textAt(value, role, x, y + 4));
    return g;
  }

  function drawNode(n) {
    const g = element('g', { class: 'diag-node', 'data-kind': n.kind, 'data-id': n.id,
      transform: 'translate(' + n.x + ' ' + n.y + ')' });
    const { w, h } = n;
    if (n.kind === 'junction') {
      g.append(element('circle', { r: 2.2 }));
      return g;
    }
    if (n.kind === 'memory') {
      const radius = 7;
      g.append(element('path', { class: 'diag-shape',
        d: 'M0 7 A' + w / 2 + ' 7 0 0 1 ' + w + ' 7 V' + (h - radius) +
          ' A' + w / 2 + ' 7 0 0 1 0 ' + (h - radius) + ' Z' }),
        element('ellipse', { class: 'diag-shape', cx: w / 2, cy: radius, rx: w / 2, ry: radius }));
    } else {
      g.append(element('rect', { class: 'diag-shape', width: w, height: h, rx: n.kind === 'io' ? h / 2 : 7 }));
      if (n.kind !== 'io') g.append(element('rect', { class: 'diag-stripe', x: 3.5,
        y: 6, width: 3.5, height: h - 12, rx: 1.75 }));
    }
    const main = wrap(n.label, w - 14, 'label');
    const sub = n.sub ? wrap(n.sub, w - 14, 'sub') : [];
    const lines = [...main.map(value => ({ value, role: 'label', height: 18 })),
      ...sub.map(value => ({ value, role: 'sub', height: 16 }))];
    let y = (h - lines.reduce((total, line) => total + line.height, 0)) / 2 +
      (n.kind === 'memory' ? 4 : 0);
    for (const line of lines) {
      g.append(textAt(line.value, line.role, w / 2, y + line.height - 3));
      y += line.height;
    }
    return g;
  }

  function anchor(node, side) {
    return [node.x + node.w * ({ left: 0, right: 1 }[side] ?? 0.5),
      node.y + node.h * ({ top: 0, bottom: 1 }[side] ?? 0.5)];
  }

  function route(edge, a, b, mobile) {
    const start = anchor(a, edge.fromSide || (mobile ? 'bottom' : 'right'));
    const end = anchor(b, edge.toSide || (mobile ? 'top' : 'left'));
    const [x, y] = start, [u, v] = end;
    let points = edge.via;
    if (!points && a.kind === 'junction') points = [mobile ? [u, y] : [x, v]];
    if (!points && b.kind === 'junction') points = [mobile ? [x, v] : [u, y]];
    const mid = mobile ? (y + v) / 2 : (x + u) / 2;
    const controls = mobile ? [x, mid, u, mid] : [mid, y, mid, v];
    return { d: points ? 'M' + [start, ...points, end].map(p => p.join(' ')).join(' L') :
      'M' + start.join(' ') + ' C' + controls.join(' ') + ' ' + end.join(' '),
      position: edge.labelPos || [(x + u) / 2, (y + v) / 2 - 11] };
  }

  function mobileLayout(graph) {
    const width = 360;
    const nodes = [], groups = [];
    const original = new Map(graph.nodes.map(n => [n.id, n]));
    const owners = new Map(graph.groups.flatMap(g => g.members.map(id => [id, g])));
    const rows = new Map();
    let y = 12;
    graph.rows.forEach((ids, index) => {
      const owner = owners.get(ids[0]);
      const sameGroup = groups.at(-1)?.id === owner?.id;
      const joint = original.get(ids[0]).kind === 'junction';
      const duel = graph.edges.some(e => e.bidirectional && ids.includes(e.from) && ids.includes(e.to));
      const w = joint ? 0 : ({ 1: 210, 2: duel ? 108 : 138, 3: 102 })[ids.length];
      const gap = duel ? 76 : ids.length === 3 ? 5 : 8;
      const rowWidth = ids.length * w + (ids.length - 1) * gap;
      const left = (width - rowWidth) / 2;
      if (owner && !sameGroup) {
        const mixed = ids.some(id => owners.get(id) !== owner);
        groups.push({ ...owner, x: mixed ? left - 4 : 19, y, w: mixed ? w + 8 : 322 });
        y += 34;
      }
      const h = joint ? 0 : 62;
      ids.forEach((id, i) => {
        nodes.push({ ...original.get(id), x: left + i * (w + gap), y, w, h });
        rows.set(id, index);
      });
      y += h;
      if (owner) groups.at(-1).h = y + 8 - groups.at(-1).y;
      const next = graph.rows[index + 1] || [];
      const hasLabels = graph.edges.some(e => e.label && !e.mobileNote &&
        ids.includes(e.from) && next.includes(e.to));
      y += hasLabels ? 55 : joint ? 22 : 25;
    });

    const positioned = new Map(nodes.map(n => [n.id, n]));
    const edges = graph.edges.filter(e => !e.mobileNote).map(e => {
      const a = positioned.get(e.from), b = positioned.get(e.to);
      const startRow = rows.get(e.from), endRow = rows.get(e.to);
      const ax = a.x + a.w / 2, bx = b.x + b.w / 2;
      const { fromSide, toSide, via, labelPos, labelLeader, ...item } = e;
      if (startRow === endRow) return { ...item, fromSide: 'right', toSide: 'left',
        labelPos: [(a.x + a.w + b.x) / 2, a.y + 13], via: [] };
      if (endRow !== startRow + 1) {
        const right = e.mobileLane ? e.mobileLane === 'right' : endRow > startRow + 2;
        const x = right ? 346 : 14;
        const side = right ? 'right' : 'left';
        const middle = a.y + a.h + 16;
        return { ...item, fromSide: a.kind === 'junction' ? 'bottom' : side, toSide: side,
          via: a.kind === 'junction' ? [[ax, middle], [x, middle], [x, b.y + b.h / 2]] :
            [[x, a.y + a.h / 2], [x, b.y + b.h / 2]],
          labelPos: [right ? 304 : 59, a.kind === 'junction' ? middle : a.y + a.h / 2 + (e.style === 'dashed' ? 44 : -43)] };
      }
      const top = a.y + a.h, middle = (top + b.y) / 2;
      const branching = graph.rows[endRow].length > 1 && e.label;
      if (branching) return { ...item, via: [[ax, top + 13], [bx, top + 13]],
        labelPos: [bx, top + 31] };
      return { ...item, labelPos: [(ax + bx) / 2, middle] };
    });
    return { width, height: y - 10, nodes, groups, edges };
  }

  function buildSvg(paper, graph, mobile) {
    const byId = new Map(graph.nodes.map(n => [n.id, n]));
    const arrow = 'arrow-' + ++sequence;
    const svg = element('svg', { class: mobile ? 'flow-vertical' : 'flow-horizontal',
      viewBox: '0 0 ' + graph.width + ' ' + graph.height, role: 'img',
      'aria-label': paper.shortName + ' 方法架构。' +
        graph.nodes.filter(n => n.kind !== 'junction').map(n => [n.label, n.sub].filter(Boolean).join('，')).join('；') +
        '。' + graph.edges.map(e => e.label).filter(Boolean).join('；') });
    const defs = element('defs', {});
    const marker = element('marker', { id: arrow, markerWidth: 7, markerHeight: 7,
      refX: 6, refY: 3.5, orient: 'auto-start-reverse', markerUnits: 'userSpaceOnUse' });
    marker.append(element('path', { d: 'M0 0 L7 3.5 L0 7 Z', class: 'diag-arrow' }));
    defs.append(marker);
    svg.append(defs);

    const titles = [];
    for (const { id, title, tone, x, y, w, h } of graph.groups) {
      svg.append(element('rect', { class: 'diag-group', 'data-tone': tone, 'data-id': id,
        x, y, width: w, height: h, rx: 9 }));
      const titlePill = pill(title, 'group', x + 14 + textWidth(title, 'group') / 2, y + 14);
      titlePill.dataset.tone = tone;
      titles.push(titlePill);
    }

    const conditions = [];
    for (const e of graph.edges) {
      const a = byId.get(e.from), b = byId.get(e.to);
      const { d, position } = route(e, a, b, mobile);
      const attrs = { d, class: 'diag-edge' + (e.style === 'dashed' ? ' diag-dashed' : '') };
      if (!e.noArrow) attrs['marker-end'] = 'url(#' + arrow + ')';
      if (e.bidirectional) attrs['marker-start'] = 'url(#' + arrow + ')';
      svg.append(element('path', attrs));
      if (e.label) {
        const [x, y] = position;
        if (e.labelLeader) svg.append(element('path', { class: 'diag-leader',
          d: 'M' + position.join(' ') + ' L' + e.labelLeader.join(' ') }));
        conditions.push(pill(e.label, 'condition', x + (e.labelOffset?.[0] || 0),
          y + (e.labelOffset?.[1] || 0)));
      }
    }
    svg.append(...graph.nodes.map(drawNode), ...titles, ...conditions);
    return svg;
  }

  function renderDiagram(paper, { mode = 'card' } = {}) {
    const figure = document.createElement('figure');
    figure.className = 'diagram diagram-' + mode;
    const graph = paper.diagram[mode];
    figure.append(buildSvg(paper, graph, false));
    if (mode === 'detail') {
      figure.append(buildSvg(paper, mobileLayout(graph), true));
      const legend = document.createElement('figcaption');
      legend.className = 'diagram-legend';
      const kinds = new Set(graph.nodes.map(n => n.kind));
      for (const [kind, name] of Object.entries(names)) {
        if (!kinds.has(kind)) continue;
        const item = document.createElement('span');
        item.dataset.kind = kind;
        item.textContent = name;
        legend.append(item);
      }
      if (graph.dashedMeaning) {
        const item = document.createElement('span');
        item.className = 'legend-dashed';
        item.textContent = graph.dashedMeaning;
        legend.append(item);
      }
      figure.append(legend);
    }
    return figure;
  }

  window.StanceAtlas.Diagrams = { renderDiagram };
})();
