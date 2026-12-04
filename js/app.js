(() => {
  const { PAPERS, Diagrams } = window.StanceAtlas;
  const $ = selector => document.querySelector(selector);
  const byId = new Map(PAPERS.map(p => [p.id, p]));
  const groups = [
    [2024,  "静态与动态专家", ['cola', 'deem']],
    [2025,  "多路径、语用与辩论", ['mprf', 'pamr', 'zsmd', 'd2d']],
    [2025,  "幻觉核验、篇章与大小协同", ['mpvstance', 'joa-icl', 'cover']],
    [2026,  "认知解耦、反讽与自适应算力", ['msme', 'ram-sd', 'smart-d', PAPERS.find(p => p.shortName.startsWith('Systematic')).id]],
    [2026,  "多模态冲突、结构化辩论与 RL", ['mm-stancedet', 'mabpd', 'dal', 'stanceagent-r1']]
  ];
  const evolution = groups.flatMap(group => group[2]);
  const search = $('#search');
  const reading = $('#reading');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const themeKey = 'stance-atlas-theme';
  let tier = '';
  let activeIndex = 0;
  let transition;

  function applyTheme() {
    let value;
    try { value = localStorage.getItem(themeKey); } catch (_) {}
    setTheme(value);
  }
  function setTheme(value) {
    const theme = ['light', 'dark'].includes(value) ? value : 'system';
    $('meta[name="color-scheme"]').content = theme === 'system' ? 'light dark' : theme;
    $('#theme').value = theme;
  }
  applyTheme();
  $('#theme').addEventListener('change', event => {
    setTheme(event.target.value);
    try { localStorage.setItem(themeKey, event.target.value); } catch (_) {}
  });
  window.addEventListener('storage', event => {
    if (event.key === themeKey || event.key === null) applyTheme();
  });

  function escape(value) {
    return String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
  }
  const stamp = p => `<span class="stamp" data-tier="${p.ccfTier}" title="${escape(p.ccfNote)}">${escape(p.ccfLabel)}</span>`;
  const datasets = p => '<ul class="datasets" aria-label="基准数据集">' +
    p.datasets.map(d => '<li>' + escape(d.name) + '</li>').join('') + '</ul>';
  const searchable = new Map(PAPERS.map(p => [p.id, JSON.stringify(p).toLowerCase()]));

  function buildCard(p) {
    const card = document.createElement('article');
    card.className = 'paper-card';
    const pain = p.painPoints.split('。')[0] + '。';
    card.innerHTML = `<header><div class="paper-meta">${stamp(p)}<span>${p.year} · ${escape(p.venue)}</span></div>
      <h3>${escape(p.shortName)}</h3><p class="paper-title-zh">${escape(p.titleZh)}</p>
      <p class="paper-title-en" lang="en">${escape(p.titleEn)}</p><p class="paper-byline">${escape(p.authors)}</p></header>
      <p class="summary"><strong>痛点</strong> ${escape(pain)}</p>
      <p class="summary"><strong>机制</strong> ${escape(p.mechanismSummary)}</p>
      <div class="summary dataset-row"><strong>数据集</strong>${datasets(p)}</div>
      <footer><button type="button" class="card-trigger" data-reading="${p.id}" aria-label="${escape(p.shortName)}，点击全屏展开详览">点击全屏展开详览 ↗</button></footer>`;
    card.querySelector('header').after(Diagrams.renderDiagram(p));
    return card;
  }
  const cards = new Map(evolution.map(id => [id, buildCard(byId.get(id))]));
  function renderPapers() {
    const query = search.value.trim().toLowerCase();
    const visible = evolution.filter(id => (!tier || byId.get(id).ccfTier === tier) && searchable.get(id).includes(query));
    $('#papers').replaceChildren(...visible.map(id => cards.get(id)));
    $('#results').textContent = visible.length ? `${visible.length} / ${PAPERS.length} 篇论文` : '没有符合当前条件的论文。';
  }

  const filters = $('#tier-filter');
  for (const value of ['', 'CCF-A', 'CCF-B', 'Findings', 'SCI', 'Preprint']) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = value ? PAPERS.find(p => p.ccfTier === value).ccfLabel : '全部';
    button.setAttribute('aria-pressed', String(!value));
    button.addEventListener('click', () => {
      tier = value;
      for (const item of filters.children) item.setAttribute('aria-pressed', String(item === button));
      renderPapers();
    });
    filters.append(button);
  }
  $('#stats').innerHTML = [['篇论文', PAPERS.length], ...['CCF-A', 'CCF-B'].map(value => [value, PAPERS.filter(p => p.ccfTier === value).length])]
    .map(([label, count]) => `<div><dt>${label}</dt><dd>${count}</dd></div>`).join('');
  $('#timeline').innerHTML = groups.map(([year, title, ids]) => `<li><time>${year}</time><strong>${title}</strong>
    ${ids.map(id => `<button type="button" data-reading="${id}">${escape(byId.get(id).shortName)}</button>`).join('')}</li>`).join('');
  search.addEventListener('input', renderPapers);
  renderPapers();

  reading.innerHTML = `<header class="dossier-bar">
    <form method="dialog"><button class="return" autofocus>← 返回总览</button></form>
    <div class="dossier-identity"></div>
    <div class="dossier-links"></div>
    <nav class="dossier-nav" aria-label="论文翻页">
      <button type="button" data-page="-1" aria-label="上一篇">← <span>上一篇</span></button>
      <button type="button" data-page="1" aria-label="下一篇"><span>下一篇</span> →</button>
    </nav>
  </header><div class="dossier-scroll"></div>`;
  const identity = reading.querySelector('.dossier-identity');
  const links = reading.querySelector('.dossier-links');
  const scroll = reading.querySelector('.dossier-scroll');
  const previous = reading.querySelector('[data-page="-1"]');
  const next = reading.querySelector('[data-page="1"]');
  const link = (url, label) => url ? `<a href="${escape(url)}" target="_blank" rel="noopener noreferrer">${label} ↗</a>` : '';
  const section = (title, content, className = '') => `<section class="reading-section ${className}"><h3>${title}</h3>${content}</section>`;

  function renderReading() {
    const p = byId.get(evolution[activeIndex]);
    const stages = p.mechanismStages.map(s => `<li><h4>${escape(s.title)}</h4>${s.steps.map(step => `<p>${escape(step)}</p>`).join('')}</li>`).join('');
    const issues = p.limitationsAndImprovements.map(i => `<div class="paired"><div class="defect"><h4>${escape(i.defectTitle)}</h4>
      <p>${escape(i.defectDetail)}</p></div><div class="improvement"><h4>${escape(i.improvementTitle)}</h4>
      <p>${escape(i.improvementDetail)}</p></div></div>`).join('');
    identity.innerHTML = `<strong>${escape(p.shortName)}</strong>${stamp(p)}<span>${p.year} · ${escape(p.venue)}</span>`;
    links.innerHTML = p.links.arxiv === p.links.paper
      ? link(p.links.paper, '原文 · arXiv')
      : link(p.links.paper, '原文') + link(p.links.arxiv, 'arXiv');
    links.insertAdjacentHTML('beforeend', link(p.links.code, 'GitHub'));
    const focused = document.activeElement;
    previous.disabled = activeIndex === 0;
    next.disabled = activeIndex === evolution.length - 1;
    if (focused === previous && previous.disabled) next.focus();
    if (focused === next && next.disabled) previous.focus();
    scroll.innerHTML = `<article class="dossier">
      <header class="reading-meta">
        <h2 id="reading-title" lang="en">${escape(p.titleEn)}</h2>
        <p class="translation">${escape(p.titleZh)}</p>
        <p class="byline">${escape(p.authors)}${p.affiliation ? ` · ${escape(p.affiliation)}` : ''}</p>
        <div class="reading-index"><span>${escape(p.ccfNote)}</span></div>
      </header>
      <div class="spread">
        <div class="spread-column">
          ${section('方法架构', '<div class="reading-figure"></div>')}
          ${section('核心痛点', `<p>${escape(p.painPoints)}</p>`, 'pain-block')}
          ${section('分阶段方法机制', `<p class="mechanism-overview">${escape(p.mechanismSummary)}</p><ol class="stages">${stages}</ol>`)}
        </div>
        <div class="spread-column">
          ${section('评测数据集', '<ul class="dataset-grid">' + p.datasets.map(d =>
            '<li class="dataset-item"><strong class="dataset-name">' + escape(d.name) +
            '</strong><span class="dataset-note">' + escape(d.note) + '</span></li>').join('') +
            '</ul>', 'datasets-section')}
          ${section('核心实验与消融结论', `<p>${escape(p.keyFindings)}</p>`)}
          ${section('方法缺陷诊断 × 对应改进', `<div class="pair-labels" aria-hidden="true"><span>缺陷诊断</span><span>改进切入点</span></div>${issues}`, 'issues')}
          ${section('研读与组会要点', `<p>${escape(p.skimmingGuide)}</p>`, 'guide')}
        </div>
      </div></article>`;
    scroll.querySelector('.reading-figure').replaceWith(Diagrams.renderDiagram(p, { mode: 'detail' }));
    scroll.scrollTop = 0;
  }

  function turnPage(offset) {
    const index = activeIndex + offset;
    if (index < 0 || index >= evolution.length) return;
    activeIndex = index;
    if (transition) {
      transition.skipTransition();
      renderReading();
    } else if (!reducedMotion.matches && document.startViewTransition) {
      const current = document.startViewTransition(() => { if (reading.open) renderReading(); });
      transition = current;
      current.finished.catch(() => {}).finally(() => { if (transition === current) transition = undefined; });
    } else {
      renderReading();
    }
  }

  document.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button?.dataset.reading) {
      activeIndex = evolution.indexOf(button.dataset.reading);
      renderReading();
      reading.showModal();
      scroll.scrollTop = 0;
    }
    if (button?.dataset.page) turnPage(Number(button.dataset.page));
  });
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    if (reading.open && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
      event.preventDefault();
      turnPage(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  reading.addEventListener('close', () => { if (!reading.open) transition?.skipTransition(); });
  let printDossier;
  window.addEventListener('beforeprint', () => {
    if (!reading.open || printDossier) return;
    printDossier = scroll.firstElementChild.cloneNode(true);
    printDossier.classList.add('print-dossier');
    printDossier.querySelector('[id="reading-title"]').removeAttribute('id');
    for (const marker of printDossier.querySelectorAll('marker')) {
      const original = marker.id;
      marker.id = 'print-' + original;
      for (const attribute of ['marker-start', 'marker-end']) {
        const reference = 'url(#' + original + ')';
        printDossier.querySelectorAll('[' + attribute + '="' + reference + '"]').forEach(edge =>
          edge.setAttribute(attribute, 'url(#' + marker.id + ')'));
      }
    }
    document.body.append(printDossier);
  });
  window.addEventListener('afterprint', () => {
    printDossier?.remove();
    printDossier = undefined;
  });
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const outside = event => {
      const r = reading.getBoundingClientRect();
      return event.target === reading && (event.clientX < r.left || event.clientX > r.right ||
        event.clientY < r.top || event.clientY > r.bottom);
    };
    let pointer;
    reading.addEventListener('pointerdown', event => { pointer = outside(event) ? event.pointerId : undefined; });
    reading.addEventListener('pointerup', event => {
      if (pointer === event.pointerId && outside(event)) reading.close();
      pointer = undefined;
    });
    reading.addEventListener('pointercancel', () => { pointer = undefined; });
  }
})();
