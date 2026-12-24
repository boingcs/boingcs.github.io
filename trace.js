(() => {
  'use strict';

  // This browser example uses three clients, one in-memory key and one lost reply.
  const write = { client: 0, serial: 0, value: 10 };
  const requests = [write, { client: 1, serial: 0, value: 20 },
                    write, { client: 2, serial: 0 }];
  const demo = document.getElementById('trace');
  const run = document.getElementById('run');
  const dedup = document.getElementById('dedup');
  const value = document.getElementById('value');
  const steps = [...demo.querySelectorAll('[data-step]')];
  const lanes = [...demo.querySelectorAll('[data-lane]')];
  const notes = [...demo.querySelectorAll('[data-note]')];
  let step = 3, cacheEnabled = true, timer = null;

  // Recompute the prefix so jumping to a step gives the same state as playing it.
  function stateAt(index) {
    const completed = new Map();
    let stored, reply;
    for (const request of requests.slice(0, index + 1)) {
      const id = request.client + '/' + request.serial;
      if (cacheEnabled && completed.has(id)) {
        reply = completed.get(id);
      } else {
        if (request.value === undefined) reply = stored;
        else {
          stored = request.value;
          reply = 'ack';
        }
        completed.set(id, reply);
      }
    }
    return { stored, reply };
  }

  function show(index) {
    step = index;
    const {stored, reply} = stateAt(index);
    value.textContent = String(stored);
    const active = requests[index].client;
    lanes.forEach((lane, i) => lane.classList.toggle('active', i === active));
    lanes[2].querySelector('.operation').textContent =
      index === 3 ? 'get(0) → ' + reply : 'get(0)';
    steps.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    const note = !cacheEnabled && index >= 2 ? index + 2 : index;
    notes.forEach((el, i) => { el.hidden = i !== note; });
    demo.dataset.step = String(index);
    demo.dataset.reply = index === 0 ? 'lost' : index === 2 ? (cacheEnabled ? 'cached' : 'fresh') : 'none';
    dedup.setAttribute('aria-checked', String(cacheEnabled));
  }

  function playing(on) {
    clearInterval(timer);
    timer = null;
    run.classList.toggle('running', on);
    run.setAttribute('aria-label', on ? run.dataset.pause : run.dataset.play);
    run.title = run.getAttribute('aria-label');
    if (!on) return;
    if (step === 3) show(0);
    timer = setInterval(() => {
      show(step + 1);
      if (step === 3) playing(false);
    }, 3000);
  }

  steps.forEach((btn, i) => btn.addEventListener('click', () => {
    playing(false);
    show(i);
  }));
  run.addEventListener('click', () => playing(!timer));
  dedup.addEventListener('click', () => {
    playing(false);
    cacheEnabled = !cacheEnabled;
    show(step < 2 ? 3 : step);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) playing(false); });

  function syncLanguage() {
    const hash = location.hash.slice(1);
    const section = document.getElementById(hash);
    const allowed = section && section.matches('details, section, body, figure');
    document.getElementById('switch').hash = allowed ? hash : '';
    if (allowed && section.tagName === 'DETAILS') section.open = true;
  }
  syncLanguage();
  window.addEventListener('hashchange', syncLanguage);
  playing(false);
  show(3);
})();
