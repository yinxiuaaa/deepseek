(function () {
  'use strict';

  const D = window.ZOOLOGY_DATA;
  if (!D) {
    document.getElementById('app').innerHTML = '<div class="empty">数据加载失败：data.js 未找到。</div>';
    return;
  }

  const KIND_LABEL = { term: '名词解释', fill: '填空题', choice: '单项选择题', short: '简答题' };

  const ITEM_MAP = {};
  const ALL_ITEMS = [];
  function addItems(list, kind) {
    list.forEach(function (item, i) {
      const it = Object.assign({}, item, { kind: kind, no: i + 1 });
      ITEM_MAP[item.id] = it;
      ALL_ITEMS.push(it);
    });
  }
  addItems(D.terms, 'term');
  addItems(D.fills, 'fill');
  addItems(D.choices, 'choice');
  addItems(D.shorts, 'short');
  const TOTAL = ALL_ITEMS.length;

  const STORE_KEY = 'zoology_review_site_v1';

  function freshStore() {
    return { mastered: {}, wrong: {}, fav: {}, stats: { answered: 0, correct: 0 } };
  }

  function loadStore() {
    let s = freshStore();
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        s.mastered = p.mastered || {};
        s.wrong = p.wrong || {};
        s.fav = p.fav || {};
        s.stats = {
          answered: Number(p.stats && p.stats.answered) || 0,
          correct: Number(p.stats && p.stats.correct) || 0
        };
      }
    } catch (e) { /* ignore */ }
    return s;
  }

  let store = loadStore();

  function saveStore() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) { /* ignore */ }
  }

  const ui = {
    tab: 'home',
    bankType: 'term',
    bankQuery: '',
    bankOpen: {},
    practiceMode: 'choice',
    practice: null,
    mock: null,
    labLabeled: {},
    expOpen: {},
    wrongTab: 'wrong',
    wrongOpen: {}
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  function toggleFav(id) {
    if (store.fav[id]) delete store.fav[id]; else store.fav[id] = true;
    saveStore();
  }

  function recordAnswer(id, correct) {
    store.stats.answered = (store.stats.answered || 0) + 1;
    if (correct) {
      store.stats.correct = (store.stats.correct || 0) + 1;
      store.mastered[id] = true;
    } else {
      delete store.mastered[id];
      store.wrong[id] = true;
    }
    saveStore();
  }

  // ---------- shared question rendering ----------
  function questionHTML(it) {
    if (it.kind === 'term') return '<h3 class="q-title">' + esc(it.term) + '</h3>';
    return '<h3 class="q-title">' + esc(it.question) + '</h3>';
  }

  function optionsHTML(it) {
    if (it.kind !== 'choice') return '';
    return '<ul class="opt-list">' + it.options.map(function (o, i) {
      return '<li><span class="opt-letter">' + String.fromCharCode(65 + i) + '.</span><span>' + esc(o) + '</span></li>';
    }).join('') + '</ul>';
  }

  function answerHTML(it) {
    if (it.kind === 'choice') {
      const idx = it.answer.charCodeAt(0) - 65;
      return '<div class="answer-box"><p><strong>答案：' + it.answer + '.</strong> ' + esc(it.options[idx] || '') + '</p>' +
        '<p class="explain">解析：' + esc(it.explain) + '</p></div>';
    }
    return '<div class="answer-box"><p class="answer-label">参考答案</p><p class="pre">' + esc(it.answer) + '</p></div>';
  }

  // ---------- home ----------
  function renderHome(app) {
    const mastered = Object.keys(store.mastered).length;
    const wrongCount = Object.keys(store.wrong).length;
    const favCount = Object.keys(store.fav).length;
    const answered = store.stats.answered;
    const accuracy = answered ? Math.round(store.stats.correct / answered * 100) : 0;

    app.innerHTML =
      '<section class="hero">' +
        '<div class="hero-text">' +
          '<span class="eyebrow">动物学（水产）考试辅导 · 离线复习站</span>' +
          '<h2>把这两本资料，变成能刷的题</h2>' +
          '<p>题库 ' + TOTAL + ' 道题 + 实验结构图 13 幅 + 实验基础问答 4 题。支持刷题、错题本、收藏、模拟组卷；学习进度保存在本机浏览器，断网也能用。</p>' +
          '<div class="hero-actions">' +
            '<button class="btn btn-light" data-go="practice">开始刷题</button>' +
            '<button class="btn btn-outline-light" data-go="bank">浏览题库</button>' +
          '</div>' +
        '</div>' +
        '<div class="hero-stats">' +
          '<div class="hero-stat"><strong>' + TOTAL + '</strong><span>题库题目</span></div>' +
          '<div class="hero-stat"><strong>' + D.figures.length + '</strong><span>实验结构图</span></div>' +
          '<div class="hero-stat"><strong>' + D.experimentQa.length + '</strong><span>实验基础问答</span></div>' +
          '<div class="hero-stat"><strong>' + mastered + ' / ' + TOTAL + '</strong><span>已掌握</span></div>' +
        '</div>' +
      '</section>' +

      '<section class="stat-grid">' +
        '<div class="stat-card"><strong>' + mastered + '</strong><span>已掌握题目</span></div>' +
        '<div class="stat-card"><strong>' + wrongCount + '</strong><span>错题本</span></div>' +
        '<div class="stat-card"><strong>' + favCount + '</strong><span>我的收藏</span></div>' +
        '<div class="stat-card"><strong>' + accuracy + '%</strong><span>累计正确率（' + answered + ' 次作答）</span></div>' +
      '</section>' +

      '<section class="mode-grid">' +
        '<button class="mode-card" data-go="bank"><strong>📚 题库浏览</strong><span>名词解释 · 填空 · 单选 · 简答，共 ' + TOTAL + ' 道题，支持搜索和查看答案。</span><em>' + TOTAL + ' 题</em></button>' +
        '<button class="mode-card" data-go="practice"><strong>✏️ 刷题模式</strong><span>单选自动判分；名解、填空、简答对照参考答案自评。支持错题重练。</span><em>自动记进度</em></button>' +
        '<button class="mode-card" data-go="mock"><strong>🧪 模拟考试</strong><span>按 100 分结构随机组卷：名解 5 + 填空 4 组 + 单选 15 + 简答 5。</span><em>100 分</em></button>' +
        '<button class="mode-card" data-go="lab"><strong>🔬 实验识图</strong><span>13 幅结构图：左侧无标注默写、右侧标注版对照，另有 4 道实验问答。</span><em>13 图 + 4 问</em></button>' +
        '<button class="mode-card" data-go="wrong"><strong>⭐ 错题 / 收藏</strong><span>集中查看刷题时的错题和星标题，考前快速过一遍。</span><em>' + wrongCount + ' 错题</em></button>' +
      '</section>' +

      '<section class="tips-card"><h3>备考提示</h3><ol>' +
        D.tips.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') +
      '</ol><div style="margin-top:12px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">' +
        '<span style="color:var(--muted);font-size:12.5px">资料来源：《动物学（水产）考试辅导题库整理》《26级动物学复习资料（含答案）》《动物学实验结构图对照复习资料（含答案）》</span>' +
        '<button class="btn btn-small" id="resetProgress">重置学习进度</button>' +
      '</div></section>';

    app.querySelectorAll('[data-go]').forEach(function (btn) {
      btn.addEventListener('click', function () { go(btn.dataset.go); });
    });
    const reset = app.querySelector('#resetProgress');
    if (reset) reset.addEventListener('click', function () {
      if (confirm('确定清空所有学习进度（已掌握、错题本、收藏、正确率）吗？')) {
        store = freshStore();
        saveStore();
        ui.bankOpen = {};
        ui.wrongOpen = {};
        ui.practice = null;
        ui.mock = null;
        render();
      }
    });
  }

  // ---------- bank ----------
  const BANK_TYPES = [
    { key: 'term', label: '名词解释', count: D.terms.length },
    { key: 'fill', label: '填空题', count: D.fills.length },
    { key: 'choice', label: '单项选择题', count: D.choices.length },
    { key: 'short', label: '简答题', count: D.shorts.length },
    { key: 'compare', label: '易混知识点', count: D.compare.length }
  ];

  function renderBank(app) {
    app.innerHTML =
      '<div class="page-head"><div><span class="eyebrow">题库浏览</span><h2>完整题库</h2>' +
      '<p>点击「查看答案」展开参考答案；点右上角 ☆ 可收藏，方便考前集中看。</p></div>' +
      '<div class="page-count">' + TOTAL + ' 道题 · ' + D.compare.length + ' 组易混对照</div></div>' +
      '<div class="subtab-row" id="bankTabs">' +
      BANK_TYPES.map(function (t) {
        return '<button class="subtab ' + (ui.bankType === t.key ? 'active' : '') + '" data-btype="' + t.key + '">' +
          t.label + '<span>' + t.count + '</span></button>';
      }).join('') +
      '</div>' +
      '<div class="toolbar">' +
      '<input id="bankSearch" class="search-input" type="search" placeholder="搜索题目、术语或关键词…" value="' + esc(ui.bankQuery) + '">' +
      '<button class="btn btn-small" id="bankHideAll">收起答案</button>' +
      '</div>' +
      '<div id="bankList"></div>';

    app.querySelector('#bankTabs').addEventListener('click', function (e) {
      const b = e.target.closest('[data-btype]');
      if (!b) return;
      ui.bankType = b.dataset.btype;
      ui.bankQuery = '';
      ui.bankOpen = {};
      render();
    });
    const input = app.querySelector('#bankSearch');
    input.addEventListener('input', function () {
      ui.bankQuery = input.value.trim();
      renderBankList();
    });
    app.querySelector('#bankHideAll').addEventListener('click', function () {
      ui.bankOpen = {};
      renderBankList();
    });
    renderBankList();
  }

  function itemSearchText(kind, it) {
    if (kind === 'term') return it.term + ' ' + it.answer;
    if (kind === 'choice') return it.question + ' ' + it.options.join(' ') + ' ' + it.explain;
    return it.question + ' ' + it.answer;
  }

  function renderBankList() {
    const listEl = document.getElementById('bankList');
    if (!listEl) return;
    const q = ui.bankQuery.toLowerCase();

    if (ui.bankType === 'compare') {
      const rows = D.compare.filter(function (r) {
        return !q || (r.name + ' ' + r.content + ' ' + r.tip).toLowerCase().indexOf(q) !== -1;
      });
      if (!rows.length) { listEl.innerHTML = '<div class="empty">没有找到匹配的易混知识点</div>'; return; }
      listEl.innerHTML = '<div class="table-wrap"><table class="compare-table"><thead><tr><th>易混知识点</th><th>内容对应</th><th>记忆提示</th></tr></thead><tbody>' +
        rows.map(function (r) {
          return '<tr><td>' + esc(r.name) + '</td><td>' + esc(r.content) + '</td><td>' + esc(r.tip) + '</td></tr>';
        }).join('') +
        '</tbody></table></div>';
      return;
    }

    const dataKey = { term: 'terms', fill: 'fills', choice: 'choices', short: 'shorts' }[ui.bankType];
    const items = D[dataKey].map(function (x) { return ITEM_MAP[x.id]; });
    const filtered = items.filter(function (it) {
      return !q || itemSearchText(ui.bankType, it).toLowerCase().indexOf(q) !== -1;
    });

    if (!filtered.length) { listEl.innerHTML = '<div class="empty">没有找到匹配的题目</div>'; return; }

    listEl.innerHTML = filtered.map(function (it) {
      const open = !!ui.bankOpen[it.id];
      return '<article class="q-card">' +
        '<div class="q-head"><div class="q-meta"><span class="badge">' + KIND_LABEL[it.kind] + ' ' + it.no + '</span></div>' +
        '<button class="star-btn ' + (store.fav[it.id] ? 'on' : '') + '" data-fav="' + it.id + '" title="收藏">★</button></div>' +
        questionHTML(it) + optionsHTML(it) +
        '<div class="q-actions"><button class="btn btn-small" data-ans-toggle="' + it.id + '">' + (open ? '收起答案' : '查看答案') + '</button></div>' +
        (open ? answerHTML(it) : '') +
        '</article>';
    }).join('');

    listEl.onclick = function (e) {
      const fav = e.target.closest('[data-fav]');
      if (fav) { toggleFav(fav.dataset.fav); renderBankList(); return; }
      const tog = e.target.closest('[data-ans-toggle]');
      if (tog) {
        const id = tog.dataset.ansToggle;
        ui.bankOpen[id] = !ui.bankOpen[id];
        renderBankList();
      }
    };
  }

  // ---------- practice ----------
  const PRACTICE_MODES = [
    { key: 'choice', label: '单项选择题', desc: '共 19 题，自动判分并显示解析', count: D.choices.length },
    { key: 'fill', label: '填空题', desc: '共 11 组，写完对照参考答案自评', count: D.fills.length },
    { key: 'term', label: '名词解释', desc: '共 29 题，先回忆定义再看答案', count: D.terms.length },
    { key: 'short', label: '简答题', desc: '共 12 题，按要点作答对照参考答案', count: D.shorts.length },
    { key: 'all', label: '全部随机', desc: '全部 ' + TOTAL + ' 道题混合打乱，综合检验' },
    { key: 'wrong', label: '错题重练', desc: '把错题本里的题再刷一遍' }
  ];

  function startPractice(mode) {
    let items;
    if (mode === 'wrong') {
      items = ALL_ITEMS.filter(function (it) { return !!store.wrong[it.id]; });
      if (!items.length) { alert('错题本还是空的，先去刷几题吧～'); return; }
    } else if (mode === 'all') {
      items = ALL_ITEMS.slice();
    } else {
      items = ALL_ITEMS.filter(function (it) { return it.kind === mode; });
    }
    shuffle(items);
    ui.practice = {
      mode: mode,
      queue: items,
      idx: 0,
      records: items.map(function () { return defaultRecord(); }),
      finished: false
    };
    render();
  }

  function defaultRecord() {
    return { chosen: null, answered: false, correct: null, revealed: false, draft: '' };
  }

  function roundCorrect(p) {
    return p.records.filter(function (r) { return !!r && r.answered && r.correct === true; }).length;
  }

  function movePractice(delta) {
    const p = ui.practice;
    if (!p) return;
    const nextIdx = p.idx + delta;
    if (nextIdx < 0) return;
    if (nextIdx >= p.queue.length) { p.finished = true; render(); return; }
    p.idx = nextIdx;
    render();
  }

  function redoPractice() {
    const p = ui.practice;
    if (!p) return;
    p.records[p.idx] = defaultRecord();
    render();
  }

  function renderPractice(app) {
    if (!ui.practice) {
      app.innerHTML =
        '<div class="page-head"><div><span class="eyebrow">刷题模式</span><h2>选择一种刷题方式</h2>' +
        '<p>单选自动判分；名词解释、填空、简答对照参考答案自评。答题记录保存在本机浏览器。</p></div></div>' +
        '<div class="mode-select-grid">' +
        PRACTICE_MODES.map(function (m) {
          return '<button class="mode-card ' + (ui.practiceMode === m.key ? 'active' : '') + '" data-pmode="' + m.key + '">' +
            '<strong>' + m.label + '</strong><span>' + m.desc + '</span>' +
            (m.count ? '<em>' + m.count + ' 题</em>' : '') + '</button>';
        }).join('') +
        '</div><div class="start-row"><button class="btn btn-primary" id="startPractice">开始刷题</button></div>';
      app.querySelectorAll('[data-pmode]').forEach(function (btn) {
        btn.addEventListener('click', function () { ui.practiceMode = btn.dataset.pmode; render(); });
      });
      app.querySelector('#startPractice').addEventListener('click', function () { startPractice(ui.practiceMode); });
      return;
    }

    const p = ui.practice;
    if (p.finished) {
      const totalQ = p.queue.length;
      const correctCount = roundCorrect(p);
      const acc = totalQ ? Math.round(correctCount / totalQ * 100) : 0;
      app.innerHTML =
        '<div class="finish-card"><div class="finish-emoji">🎉</div><h2>本轮完成！</h2>' +
        '<p>共 ' + totalQ + ' 题，答对 / 记住 ' + correctCount + ' 题，正确率 ' + acc + '%。</p>' +
        '<div class="finish-actions"><button class="btn btn-primary" id="restartPractice">再来一轮</button>' +
        '<button class="btn" id="changeMode">换个模式</button></div></div>';
      app.querySelector('#restartPractice').addEventListener('click', function () { startPractice(p.mode); });
      app.querySelector('#changeMode').addEventListener('click', function () { ui.practice = null; render(); });
      return;
    }

    const it = p.queue[p.idx];
    const totalQ = p.queue.length;
    const pct = Math.round(p.idx / totalQ * 100);
    const r = p.records[p.idx];
    let body = '';

    if (it.kind === 'choice') {
      body = '<div class="choice-opts">' + it.options.map(function (opt, i) {
        const letter = String.fromCharCode(65 + i);
        let cls = 'opt-btn';
        if (r.answered) {
          if (letter === it.answer) cls += ' correct';
          else if (letter === r.chosen) cls += ' wrong';
        } else if (letter === r.chosen) cls += ' selected';
        return '<button class="' + cls + '" data-opt="' + letter + '"' + (r.answered ? ' disabled' : '') + '>' +
          '<span class="opt-letter">' + letter + '</span><span>' + esc(opt) + '</span></button>';
      }).join('') + '</div>';
      if (r.answered) {
        const ok = r.correct === true;
        const correctIdx = it.answer.charCodeAt(0) - 65;
        body += '<div class="feedback ' + (ok ? 'ok' : 'bad') + '">' +
          (ok ? '✅ 回答正确！' : '❌ 答错了，正确答案是 ' + it.answer + '（' + esc(it.options[correctIdx] || '') + '）') + '</div>' +
          '<div class="answer-box"><p class="explain">解析：' + esc(it.explain) + '</p></div>';
      }
    } else {
      body = '<div class="self-answer">' +
        '<textarea id="answerInput" class="answer-input" rows="3" placeholder="在这里写下你的答案，再点「查看参考答案」对照（不会保存）">' + esc(r.draft || '') + '</textarea>' +
        '<div class="q-actions"><button class="btn btn-small" id="revealAnswer"' + (r.revealed ? ' disabled' : '') + '>' +
        (r.revealed ? '已显示参考答案' : '查看参考答案') + '</button></div></div>';
      if (r.revealed) {
        body += '<div class="answer-box"><p class="answer-label">参考答案</p><p class="pre">' + esc(it.answer) + '</p></div>';
        if (r.answered) {
          body += '<div class="feedback ' + (r.correct ? 'ok' : 'bad') + '">' +
            (r.correct ? '✅ 已记录：本题算答对 / 记住了' : '❌ 已记录：本题算没答对 / 没记住') +
            '<span class="feedback-tip">　可点「本题重做」重新作答，或直接「下一题」。</span></div>';
        } else {
          body += '<div class="self-eval"><span>对照答案后自评：</span>' +
            '<button class="btn btn-small btn-ok" data-eval="ok">答对了 / 记住了</button>' +
            '<button class="btn btn-small btn-bad" data-eval="bad">没答对 / 没记住</button></div>';
        }
      }
    }

    const isLast = p.idx === totalQ - 1;
    app.innerHTML =
      '<div class="practice-wrap">' +
        '<div class="practice-top">' +
          '<button class="btn btn-small" id="practiceBack">← 退出</button>' +
          '<div class="progress"><div class="progress-bar" style="width:' + pct + '%"></div></div>' +
          '<span class="progress-text">' + (p.idx + 1) + ' / ' + totalQ + '</span>' +
        '</div>' +
        '<article class="q-card practice-card">' +
          '<div class="q-head"><div class="q-meta"><span class="badge">' + KIND_LABEL[it.kind] + ' · 第 ' + it.no + ' 题</span></div>' +
          '<button class="star-btn ' + (store.fav[it.id] ? 'on' : '') + '" data-fav="' + it.id + '">★</button></div>' +
          (it.kind === 'term'
            ? '<h3 class="q-title">' + esc(it.term) + '</h3><p class="q-hint">请尝试写出它的名词解释。</p>'
            : '<h3 class="q-title">' + esc(it.question) + '</h3>') +
          body +
          '<div class="practice-nav">' +
            '<button class="btn" id="prevQ"' + (p.idx === 0 ? ' disabled' : '') + '>← 上一题</button>' +
            '<button class="btn" id="redoQ">↺ 本题重做</button>' +
            '<button class="btn btn-primary" id="nextQ">' + (isLast ? '完成本轮 →' : '下一题 →') + '</button>' +
          '</div>' +
        '</article>' +
      '</div>';

    app.querySelector('#practiceBack').addEventListener('click', function () { ui.practice = null; render(); });
    const favBtn = app.querySelector('[data-fav]');
    if (favBtn) favBtn.addEventListener('click', function () {
      toggleFav(favBtn.dataset.fav);
      favBtn.classList.toggle('on');
    });
    app.querySelector('#prevQ').addEventListener('click', function () { movePractice(-1); });
    app.querySelector('#nextQ').addEventListener('click', function () { movePractice(1); });
    app.querySelector('#redoQ').addEventListener('click', redoPractice);

    if (it.kind === 'choice') {
      app.querySelectorAll('[data-opt]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (r.answered) return;
          const letter = btn.dataset.opt;
          r.chosen = letter;
          r.answered = true;
          r.correct = (letter === it.answer);
          recordAnswer(it.id, r.correct);
          render();
        });
      });
    } else {
      const input = app.querySelector('#answerInput');
      input.addEventListener('input', function () { r.draft = input.value; });
      const reveal = app.querySelector('#revealAnswer');
      if (reveal) reveal.addEventListener('click', function () { r.revealed = true; render(); });
      app.querySelectorAll('[data-eval]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const ok = btn.dataset.eval === 'ok';
          r.answered = true;
          r.correct = ok;
          recordAnswer(it.id, ok);
          render();
        });
      });
    }
  }

  // ---------- mock exam ----------
  function sample(arr, n) {
    const a = arr.slice();
    shuffle(a);
    return a.slice(0, Math.min(n, a.length));
  }

  function generateMock() {
    const pick = function (data, n) {
      return sample(data, n).map(function (x) { return ITEM_MAP[x.id]; });
    };
    ui.mock = {
      submitted: false,
      answers: {},
      drafts: {},
      sections: [
        { key: 'term', title: '一、名词解释（每小题 2 分，共 10 分）', items: pick(D.terms, 5) },
        { key: 'fill', title: '二、填空题（每组 5 分，共 20 分）', items: pick(D.fills, 4) },
        { key: 'choice', title: '三、单项选择题（每小题 2 分，共 30 分）', items: pick(D.choices, 15) },
        { key: 'short', title: '四、简答题（每小题 8 分，共 40 分）', items: pick(D.shorts, 5) }
      ]
    };
  }

  function renderMock(app) {
    if (!ui.mock) {
      app.innerHTML =
        '<div class="page-head"><div><span class="eyebrow">模拟考试</span><h2>随机组一套 100 分模拟卷</h2>' +
        '<p>从题库中随机抽题：名词解释 5 题 + 填空 4 组 + 单选 15 题 + 简答 5 题。</p></div></div>' +
        '<div class="q-card"><h3 class="q-title">组卷结构</h3>' +
        '<ul class="opt-list">' +
        '<li><span class="opt-letter">一</span>名词解释 5 题 × 2 分 = 10 分</li>' +
        '<li><span class="opt-letter">二</span>填空题 4 组 × 5 分 = 20 分</li>' +
        '<li><span class="opt-letter">三</span>单项选择题 15 题 × 2 分 = 30 分</li>' +
        '<li><span class="opt-letter">四</span>简答题 5 题 × 8 分 = 40 分</li>' +
        '</ul><p class="mock-note">交卷后：答错的选择题会自动加入错题本；名词解释、填空、简答由你自行选择是否加入。</p>' +
        '<div class="q-actions"><button class="btn btn-primary" id="genMock">生成一套模拟卷</button></div></div>';
      app.querySelector('#genMock').addEventListener('click', function () { generateMock(); render(); });
      return;
    }

    const m = ui.mock;
    let html = '<div class="mock-paper">' +
      '<div class="mock-head"><h2>《普通动物学》模拟试卷</h2><p>满分 100 分 · 考试时间 90 分钟 · 题目随机抽取</p></div>' +
      '<div class="mock-toolbar">' +
      (m.submitted ? '' : '<button class="btn btn-primary" id="submitMock">交卷并查看答案</button>') +
      '<button class="btn" id="newMock">换一套</button>' +
      '</div>';

    if (m.submitted) {
      let correctChoices = 0;
      let subjectTotal = 0;
      let subjectAnswered = 0;
      m.sections.forEach(function (sec) {
        if (sec.key === 'choice') {
          sec.items.forEach(function (it) { if (m.answers[it.id] === it.answer) correctChoices++; });
        } else {
          sec.items.forEach(function (it) {
            subjectTotal++;
            if ((m.drafts[it.id] || '').trim()) subjectAnswered++;
          });
        }
      });
      html += '<div class="mock-result">选择题得分：' + (correctChoices * 2) + ' / 30 分' +
        '<small>共 ' + correctChoices + ' / 15 题正确。非选择题已作答 ' + subjectAnswered + ' / ' + subjectTotal + ' 题，请对照参考答案自评。<br>答错的选择题已自动加入错题本；名词解释、填空、简答可在下方自行选择加入。</small></div>';
    }

    m.sections.forEach(function (sec) {
      html += '<h3 class="mock-section-title">' + sec.title + '</h3>';
      sec.items.forEach(function (it, i) {
        html += '<div class="mock-q">';
        if (it.kind === 'term' || it.kind === 'fill' || it.kind === 'short') {
          const score = it.kind === 'term' ? 2 : (it.kind === 'fill' ? 5 : 8);
          const qtitle = it.kind === 'term' ? esc(it.term) : esc(it.question);
          const ph = it.kind === 'term' ? '写出名词解释…' : (it.kind === 'fill' ? '依次写出各空答案，用顿号或空格隔开…' : '写出答题要点…');
          const rows = it.kind === 'short' ? 6 : 3;
          const draft = m.drafts[it.id] || '';
          html += '<p class="q-title">' + (i + 1) + '. ' + qtitle + '（' + score + ' 分）</p>';
          if (m.submitted) {
            html += '<div class="mock-user-answer"><p class="answer-label">你的作答</p><p class="pre">' +
              (draft.trim() ? esc(draft) : '<span class="muted">（未作答）</span>') + '</p></div>';
            html += '<div class="answer-box"><p class="answer-label">参考答案</p><p class="pre">' + esc(it.answer) + '</p></div>';
            const inWrong = !!store.wrong[it.id];
            html += '<div class="mock-wrong-choice"><button class="btn btn-small ' + (inWrong ? 'btn-ok' : '') + '" data-mock-wrong="' + it.id + '">' +
              (inWrong ? '✓ 已加入错题本（点击移除）' : '加入错题本') + '</button></div>';
          } else {
            html += '<textarea class="answer-input mock-text" data-mock-text="' + it.id + '" rows="' + rows + '" placeholder="' + ph + '">' + esc(draft) + '</textarea>';
          }
        } else {
          const chosen = m.answers[it.id];
          html += '<p class="q-title">' + (i + 1) + '. ' + esc(it.question) + '（2 分）</p><div class="mock-options">';
          it.options.forEach(function (opt, j) {
            const letter = String.fromCharCode(65 + j);
            let cls = 'mock-opt';
            if (m.submitted) {
              if (letter === it.answer) cls += ' correct';
              else if (letter === chosen) cls += ' wrong';
            } else if (chosen === letter) cls += ' selected';
            html += '<button class="' + cls + '" data-mock-opt="' + it.id + ':' + letter + '"' + (m.submitted ? ' disabled' : '') + '>' +
              '<span class="opt-letter">' + letter + '</span><span>' + esc(opt) + '</span></button>';
          });
          html += '</div>';
          if (m.submitted) {
            html += '<div class="answer-box"><p><strong>答案：' + it.answer + '.</strong> ' +
              esc(it.options[it.answer.charCodeAt(0) - 65] || '') + '</p>' +
              '<p class="explain">解析：' + esc(it.explain) + '</p></div>';
            if (chosen && chosen !== it.answer) {
              html += '<p class="mock-wrong-note">已自动加入错题本</p>';
            }
          }
        }
        html += '</div>';
      });
    });
    html += '</div>';
    app.innerHTML = html;

    app.querySelectorAll('[data-mock-opt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (m.submitted) return;
        const parts = btn.dataset.mockOpt.split(':');
        m.answers[parts[0]] = parts[1];
        render();
      });
    });
    app.querySelectorAll('[data-mock-text]').forEach(function (ta) {
      ta.addEventListener('input', function () { m.drafts[ta.dataset.mockText] = ta.value; });
    });
    app.querySelectorAll('[data-mock-wrong]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const wid = btn.dataset.mockWrong;
        if (store.wrong[wid]) delete store.wrong[wid]; else store.wrong[wid] = true;
        saveStore();
        render();
      });
    });
    const submit = app.querySelector('#submitMock');
    if (submit) submit.addEventListener('click', function () {
      m.submitted = true;
      m.sections.forEach(function (sec) {
        if (sec.key === 'choice') {
          sec.items.forEach(function (it) {
            const chosen = m.answers[it.id];
            if (chosen && chosen !== it.answer) store.wrong[it.id] = true;
          });
        }
      });
      saveStore();
      render();
    });
    app.querySelector('#newMock').addEventListener('click', function () { generateMock(); render(); });
  }

  // ---------- lab diagrams ----------
  function renderLab(app) {
    app.innerHTML =
      '<div class="page-head"><div><span class="eyebrow">实验识图</span><h2>实验结构图 · 看图默写</h2>' +
      '<p>左列为无标注版（默写练习），右列为标注版（答案对照）。点击图片可看原图，点按钮切换。</p></div>' +
      '<div class="page-count">' + D.figures.length + ' 幅图 · ' + D.experimentQa.length + ' 道实验问答</div></div>' +
      '<div class="fig-grid">' +
      D.figures.map(function (fig) {
        const labeled = !!ui.labLabeled[fig.id];
        const src = labeled ? fig.right : fig.left;
        return '<article class="fig-card">' +
          '<div class="fig-head"><span class="badge">' + esc(fig.tag) + '</span><h3>图 ' + fig.no + '　' + esc(fig.title) + '</h3></div>' +
          '<a class="fig-frame" href="' + src + '" target="_blank" rel="noopener" title="点击查看原图">' +
          '<img loading="lazy" src="' + src + '" alt="' + esc('图' + fig.no + ' ' + fig.title) + '"></a>' +
          '<div class="fig-actions"><button class="btn btn-small" data-fig-toggle="' + fig.id + '">' +
          (labeled ? '看未标注版' : '显示标注版') + '</button>' +
          '<span class="fig-state">' + (labeled ? '右侧标注版（答案对照）' : '左侧无标注版（默写练习）') + '</span></div>' +
          (labeled && fig.labels ? '<div class="fig-labels"><b>文字答案：</b>' + esc(fig.labels) + '</div>' : '') +
          '</article>';
      }).join('') +
      '</div>' +
      '<section class="exp-section"><h3>实验基础问答</h3>' +
      '<p class="exp-sub">来自《动物学实验结构图对照版》第 14 页的 4 道问答题。</p>' +
      D.experimentQa.map(function (q, i) {
        const open = !!ui.expOpen[q.id];
        return '<article class="q-card"><div class="q-head"><div class="q-meta"><span class="badge">实验问答 ' + (i + 1) + '</span></div></div>' +
          '<h3 class="q-title">' + esc(q.question) + '</h3>' +
          '<div class="q-actions"><button class="btn btn-small" data-exp-toggle="' + q.id + '">' +
          (open ? '收起答案' : '查看参考答案') + '</button></div>' +
          (open ? '<div class="answer-box"><p class="pre">' + esc(q.answer) + '</p></div>' : '') + '</article>';
      }).join('') +
      '</section>';

    app.querySelectorAll('[data-fig-toggle]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.dataset.figToggle;
        ui.labLabeled[id] = !ui.labLabeled[id];
        render();
      });
    });
    app.querySelectorAll('[data-exp-toggle]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.dataset.expToggle;
        ui.expOpen[id] = !ui.expOpen[id];
        render();
      });
    });
  }

  // ---------- wrong / fav ----------
  function renderWrong(app) {
    const tab = ui.wrongTab;
    const srcMap = tab === 'wrong' ? store.wrong : store.fav;
    const ids = Object.keys(srcMap).filter(function (id) { return !!ITEM_MAP[id]; });
    const items = ids.map(function (id) { return ITEM_MAP[id]; });
    const wrongCount = Object.keys(store.wrong).filter(function (id) { return !!ITEM_MAP[id]; }).length;
    const favCount = Object.keys(store.fav).filter(function (id) { return !!ITEM_MAP[id]; }).length;

    app.innerHTML =
      '<div class="page-head"><div><span class="eyebrow">错题 / 收藏</span><h2>集中复习薄弱点</h2>' +
      '<p>错题本记录刷题时答错或自评「没记住」的题；收藏夹保存你星标的题。</p></div></div>' +
      '<div class="subtab-row">' +
      '<button class="subtab ' + (tab === 'wrong' ? 'active' : '') + '" data-wtab="wrong">错题本<span>' + wrongCount + '</span></button>' +
      '<button class="subtab ' + (tab === 'fav' ? 'active' : '') + '" data-wtab="fav">我的收藏<span>' + favCount + '</span></button>' +
      '</div>' +
      (tab === 'wrong' && wrongCount
        ? '<div class="toolbar"><button class="btn btn-small btn-danger" id="clearWrong">清空错题本</button>' +
          '<button class="btn btn-small" id="practiceWrong">去刷错题</button></div>'
        : '') +
      '<div id="wrongList"></div>';

    app.querySelectorAll('[data-wtab]').forEach(function (btn) {
      btn.addEventListener('click', function () { ui.wrongTab = btn.dataset.wtab; render(); });
    });
    const clearBtn = app.querySelector('#clearWrong');
    if (clearBtn) clearBtn.addEventListener('click', function () {
      if (confirm('确定清空全部错题吗？此操作不可撤销。')) { store.wrong = {}; saveStore(); render(); }
    });
    const pracBtn = app.querySelector('#practiceWrong');
    if (pracBtn) pracBtn.addEventListener('click', function () {
      ui.tab = 'practice';
      ui.practiceMode = 'wrong';
      startPractice('wrong');
    });

    const listEl = app.querySelector('#wrongList');
    if (!items.length) {
      listEl.innerHTML = '<div class="empty">' +
        (tab === 'wrong' ? '错题本还是空的，去刷几道题吧～' : '还没有收藏题目，点题目右上角的 ★ 就能收藏。') + '</div>';
      return;
    }

    listEl.innerHTML = items.map(function (it) {
      const open = !!ui.wrongOpen[it.id];
      return '<article class="q-card">' +
        '<div class="q-head"><div class="q-meta"><span class="badge">' + KIND_LABEL[it.kind] + ' ' + it.no + '</span></div>' +
        '<div class="icon-actions"><button class="star-btn ' + (store.fav[it.id] ? 'on' : '') + '" data-fav="' + it.id + '">★</button>' +
        '<button class="btn btn-small btn-danger" data-remove="' + tab + ':' + it.id + '">' +
        (tab === 'wrong' ? '移出错题本' : '取消收藏') + '</button></div></div>' +
        questionHTML(it) + optionsHTML(it) +
        '<div class="q-actions"><button class="btn btn-small" data-wrong-toggle="' + it.id + '">' +
        (open ? '收起答案' : '查看答案') + '</button></div>' +
        (open ? answerHTML(it) : '') + '</article>';
    }).join('');

    listEl.onclick = function (e) {
      const fav = e.target.closest('[data-fav]');
      if (fav) { toggleFav(fav.dataset.fav); renderWrong(app); return; }
      const rm = e.target.closest('[data-remove]');
      if (rm) {
        const parts = rm.dataset.remove.split(':');
        if (parts[0] === 'wrong') delete store.wrong[parts[1]];
        else delete store.fav[parts[1]];
        saveStore();
        renderWrong(app);
        return;
      }
      const tog = e.target.closest('[data-wrong-toggle]');
      if (tog) {
        const id = tog.dataset.wrongToggle;
        ui.wrongOpen[id] = !ui.wrongOpen[id];
        renderWrong(app);
      }
    };
  }

  // ---------- routing ----------
  function render() {
    document.querySelectorAll('.nav-btn').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.tab === ui.tab);
    });
    const app = document.getElementById('app');
    if (ui.tab === 'home') renderHome(app);
    else if (ui.tab === 'bank') renderBank(app);
    else if (ui.tab === 'practice') renderPractice(app);
    else if (ui.tab === 'mock') renderMock(app);
    else if (ui.tab === 'lab') renderLab(app);
    else if (ui.tab === 'wrong') renderWrong(app);
  }

  const TABS = ['home', 'bank', 'practice', 'mock', 'lab', 'wrong'];

  function tabFromHash() {
    const h = (location.hash || '').replace(/^#/, '');
    return TABS.indexOf(h) !== -1 ? h : null;
  }

  function go(tab) {
    ui.tab = tab;
    if (tabFromHash() !== tab) {
      try { history.replaceState(null, '', '#' + tab); } catch (e) { /* ignore */ }
    }
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function init() {
    const initial = tabFromHash();
    if (initial) ui.tab = initial;
    document.getElementById('topNav').addEventListener('click', function (e) {
      const btn = e.target.closest('.nav-btn');
      if (!btn) return;
      go(btn.dataset.tab);
    });
    window.addEventListener('hashchange', function () {
      const t = tabFromHash();
      if (t && t !== ui.tab) { ui.tab = t; render(); }
    });
    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
