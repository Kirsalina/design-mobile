// Local UI simulation. The demo document keeps the Constructor's storage in memory.
window.addEventListener('DOMContentLoaded', () => {
  document.documentElement.classList.add('dv-demo');
  const $ = selector => document.querySelector(selector);
  const copy = value => structuredClone(value);
  const standardRender = render;
  const standardAct = act;
  const catalog = [
    ['Мокко', 'liv-mocha-1.webp', 'KR-D11', 'KR-D10'],
    ['Оливковая', '75fbbb6487de.webp', 'KR-D04', 'KR-D04'],
    ['Светлая', 'c8f12a628526.webp', 'OB-D04', 'OB-D04'],
    ['Тёмный дуб', '97637cf44d3d.webp', 'KR-D03', 'KR-D03'],
    ['Графит', '0991e2e588f1.webp', 'OB-D05', 'OB-D05'],
  ];
  const room = roW1Room('liv-mocha', 'Гостиная');
  S.auth = 'user';
  S.anon = true;
  S.objs = [{ name: 'Моя квартира', rooms: [room] }];
  loadRoom(S, 0, 0);
  S.E.view = '3d';
  S.E.fin.surf = null;
  let editor = S.E;
  let catalogIndex = 0;
  const results = [];
  let resultIndex = -1;
  let mode = 'catalog';
  let active = true;
  let generator = false;
  let origin = 'catalog';
  let draftText = '';
  let used = 0;
  let job = 0;
  let message = '';
  let reply = '';
  let phase = 'input';

  const view = () => ({
    mats: copy(editor.fin.mats),
    items: copy(editor.fur.items),
  });
  const selection = () => {
    if (mode === 'ai') return results[resultIndex]?.view;
    if (mode !== 'catalog') return null;
    const state = copy(catalogBase);
    Object.entries(state.mats).forEach(([key, surface]) => {
      if (/^w\d+$/.test(key)) surface.base = catalog[catalogIndex][key === 'w0' ? 2 : 3];
    });
    return state;
  };
  let catalogBase = view();
  const mobile = () => S.dev === 'm';
  const btn = (key, label, style = '', disabled = false) =>
    `<button type="button" class="btn ${style}" data-dv-action="${key}"${disabled ? ' disabled' : ''}>${label}</button>`;

  function card() {
    const ai = mode === 'ai';
    const list = ai ? results : catalog;
    const index = ai ? resultIndex : catalogIndex;
    const title = ai ? 'Вариант ИИ' : catalog[index][0];
    const photo = ai ? '' : `<img src="../../../assets/${catalog[index][1]}" alt="">`;
    return `<section class="dv-card" aria-label="Варианты дизайна">
      <div class="dv-row">${photo}<div class="dv-title"><strong>${title}</strong>
      <small>${ai ? 'Результаты ИИ' : 'Гостиные'} · ${index + 1} из ${list.length}</small></div>
      <div class="dv-arrows">
        ${btn('prev', '<span aria-hidden="true">‹</span><span class="sr">Предыдущий вариант</span>', '', index === 0)}
        ${btn('next', '<span aria-hidden="true">›</span><span class="sr">Следующий вариант</span>', '', index === list.length - 1)}
      </div>${btn('close', '<span aria-hidden="true">×</span><span class="sr">Закрыть примерку</span>')}</div>
      <div class="dv-actions">${btn('generate', 'Изменить с ИИ', 'pri')}${btn('apply', 'Применить к комнате')}</div>
      ${ai ? btn('return', origin === 'catalog' ? 'К готовым вариантам' : 'К исходному виду') : ''}
    </section>`;
  }

  const originalFin = isoFin;
  isoFin = function () {
    if (S.E !== editor || !active) return originalFin.apply(this, arguments);
    const state = selection();
    if (!state) return isoFur();
    const before = S.E;
    try {
      S.E = { ...before, fin: { ...before.fin, mats: state.mats }, fur: { ...before.fur, items: state.items } };
      return isoFur();
    } finally {
      S.E = before;
    }
  };

  function paint() {
    if (S.E !== editor || editor.stage !== 'finish') return;
    const ai = mobile() ? editor.sheet === 'ai' : editor.rtab === 'ai';
    const host = mobile() ? $('#ui .sheet') : $('#ui .grid-c>.pan:last-child');
    if (ai && host) {
      const chat = host.querySelector('.chat');
      const field = host.querySelector('#chat-in');
      if (!chat || !field) return;
      if (!generator) {
        chat.insertAdjacentHTML('beforeend', `<div class="dv-chat-action">${btn('own', 'Создать дизайн с ИИ')}</div>`);
        return;
      }
      const remaining = 5 - used;
      const price = phase === 'price';
      const waiting = phase === 'wait';
      chat.innerHTML = `<div class="msg a">Вариант комнаты · демо</div>
        ${message ? `<div class="msg u">${esc(message)}</div>` : ''}
        <div class="msg a">${esc(waiting ? 'Подбираю вариант…' : reply || 'Что изменить в комнате?')}</div>
        ${price ? `<div class="msg a">Пять бесплатных вариантов использованы. Ещё один — 99 ₽ (демо).
          <div class="dv-actions">${btn('pay', 'Подтвердить · 99 ₽', 'pri')}${btn('edit', 'Не сейчас')}</div></div>` : ''}
        ${waiting ? btn('stop', 'Отменить ожидание') : ''}
        ${phase === 'result' ? btn('result', 'Посмотреть вариант', 'pri') : ''}`;
      field.value = draftText;
      field.placeholder = 'Что изменить в варианте?';
      field.disabled = waiting || price;
      const sendButton = host.querySelector('[data-act="ai-send"]');
      if (sendButton) {
        sendButton.setAttribute('aria-label', 'Создать вариант');
        sendButton.title = 'Создать вариант';
        sendButton.disabled = waiting || price;
      }
      host.querySelector('.cmp')?.insertAdjacentHTML('beforebegin', `<div class="dv-counter">
        <small>${remaining > 0 ? `Осталось ${remaining} из 5 бесплатных вариантов` : 'Бесплатные варианты закончились'}</small></div>`);
      if (mobile()) sizeSheet(host, 'clamp(180px, calc(100dvh - 430px), 288px)');
      return;
    }
    if (!active || mode === 'own') return;
    if (mobile() && editor.sheet !== 'params') {
      if (!editor.sheet) $('#ui .mbar')?.insertAdjacentHTML('beforebegin', `<div class="dv-compact">
        ${btn('prev', '‹', '', (mode === 'ai' ? resultIndex : catalogIndex) === 0)}
        ${btn('open', mode === 'ai' ? 'Варианты ИИ' : catalog[catalogIndex][0])}
        ${btn('next', '›', '', mode === 'ai' ? resultIndex >= results.length - 1 : catalogIndex >= catalog.length - 1)}</div>`);
      return;
    }
    if (!host) return;
    const keep = host.querySelector(mobile() ? '.sh' : '.tabs');
    if (keep) {
      host.replaceChildren(keep);
      keep.insertAdjacentHTML('afterend', card());
      if (mobile()) sizeSheet(host, 'auto');
    }
  }

  function sizeSheet(sheet, height) {
    Object.entries({ top: 'auto', bottom: '69px', height, 'max-height': '45dvh' }).forEach(([key, value]) => {
      sheet.style.setProperty(key, value, 'important');
    });
  }

  render = function () {
    const result = standardRender.apply(this, arguments);
    paint();
    requestAnimationFrame(fitScene);
    return result;
  };

  function fitScene() {
    if (!mobile()) return;
    const scene = $('#ui .plan svg[data-cam]');
    const plan = scene?.closest('.plan');
    const bottom = $('#ui .sheet, #ui .dv-compact') || $('#ui .mbar');
    if (plan && bottom) {
      const roomHeight = bottom.getBoundingClientRect().top - plan.getBoundingClientRect().top - 8;
      const height = `${Math.max(92, roomHeight)}px`;
      plan.style.setProperty('height', height, 'important');
      plan.style.setProperty('max-height', height, 'important');
      plan.style.setProperty('flex', '0 0 auto', 'important');
      scene.style.setProperty('height', height, 'important');
      scene.style.setProperty('max-height', height, 'important');
    }
  }
  window.addEventListener('resize', fitScene);

  function openCard() {
    generator = false;
    editor.rtab = 'params';
    if (mobile()) editor.sheet = 'params';
    render();
  }
  function openGenerator(from) {
    origin = from;
    generator = true;
    draftText = message = reply = '';
    phase = 'input';
    if (from === 'own') mode = 'own';
    editor.rtab = 'ai';
    if (mobile()) {
      editor.sheet = 'ai';
      editor.w6half = editor.w6halfU = true;
    }
    render();
  }
  function send(paid = false) {
    if (phase === 'wait') return;
    const text = draftText.trim();
    if (!text) return;
    if (used >= 5 && !paid) {
      phase = 'price';
      reply = 'Подтвердите демо-цену перед следующей генерацией.';
      render();
      return;
    }
    phase = 'wait';
    message = text;
    const id = ++job;
    const state = copy(selection() || view());
    render();
    setTimeout(() => {
      if (job !== id || !generator || editor !== S.E) return;
      const light = /светл/i.test(text);
      const dark = /т[её]мн/i.test(text);
      const remove = /без дивана|убрать диван|убери диван/i.test(text);
      const replace = /замен[а-яё]+ диван/i.test(text) && /кресл/i.test(text);
      const arrange = /расстав|перестав|перемести/i.test(text);
      if (!light && !dark && !remove && !replace && !arrange) {
        phase = 'input';
        reply = 'В демопробе можно изменить стены, убрать диван, заменить его креслом или переставить столик. Попытка не потрачена.';
        render();
        return;
      }
      if (light || dark) Object.entries(state.mats).forEach(([key, surface]) => {
        if (/^w\d+$/.test(key)) surface.base = light ? 'KR-D01' : 'KR-D11';
      });
      if (replace) {
        const index = state.items.findIndex(item => item.t === 'sofa');
        if (index >= 0) {
          const { x, y, rot } = state.items[index];
          state.items[index] = mkItem('chair', x, y, rot);
        }
      } else if (remove) state.items = state.items.filter(item => item.t !== 'sofa');
      if (arrange) {
        const table = state.items.find(item => item.t === 'coffee');
        if (table) table.x += 18;
      }
      results.push({ view: state });
      resultIndex = results.length - 1;
      used += 1;
      mode = 'ai';
      active = true;
      phase = 'result';
      reply = [light ? 'Осветлила стены.' : dark ? 'Затемнила стены.' : '',
        replace ? 'Предложила кресло вместо дивана в демокомнате.' : remove ? 'Убрала диван.' : '',
        arrange ? 'Переставила столик.' : '', 'Пол оставила как был.'].filter(Boolean).join(' ');
      draftText = '';
      if (mobile()) openCard();
      else render();
    }, 650);
  }
  function applyVariant() {
    const state = selection();
    if (!state) return;
    commit(editor, 'Вариант дизайна');
    editor.fin.mats = state.mats;
    editor.fur.items = state.items;
    active = false;
    generator = false;
    if (mobile()) editor.sheet = null;
    autosave(editor);
    render();
  }
  function perform(key) {
    switch (key) {
      case 'prev':
      case 'next': {
        const step = key === 'prev' ? -1 : 1;
        if (mode === 'ai') resultIndex = Math.max(0, Math.min(results.length - 1, resultIndex + step));
        else catalogIndex = Math.max(0, Math.min(catalog.length - 1, catalogIndex + step));
        render();
        break;
      }
      case 'open':
      case 'result': openCard(); break;
      case 'own': openGenerator('own'); break;
      case 'generate': openGenerator(mode === 'catalog' ? 'catalog' : origin); break;
      case 'send': send(); break;
      case 'pay': send(true); break;
      case 'edit':
      case 'stop': ++job; phase = 'input'; reply = ''; render(); break;
      case 'apply': applyVariant(); break;
      case 'return':
        mode = origin === 'catalog' ? 'catalog' : 'own';
        active = mode === 'catalog';
        openCard();
        break;
      case 'close': active = false; generator = false; editor.sheet = null; render(); break;
    }
  }
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-dv-action]');
    if (!button && !(generator && event.target.closest('[data-act="ai-send"]'))) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    perform(button?.dataset.dvAction || 'send');
  }, true);
  document.addEventListener('input', event => {
    if (generator && event.target.id === 'chat-in') draftText = event.target.value;
  });
  document.addEventListener('keydown', event => {
    if (!generator || event.target.id !== 'chat-in' || event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    send();
  }, true);
  act = function (action, element) {
    if (S.E === editor && action === 'stage' && Number(element?.dataset.s) !== 1) {
      active = false;
      generator = false;
      ++job;
    }
    if (action === 'sheet-x' || action === 'rt-p') {
      ++job;
      generator = false;
    }
    return standardAct.apply(this, arguments);
  };
  openCard();
});
