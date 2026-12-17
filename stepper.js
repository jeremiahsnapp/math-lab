// Turns each <label><span>name</span><input type="range"><output></label> into
// down/up buttons. The input stays in the page, hidden, and still holds the value.
for (const input of document.querySelectorAll('input[type=range]')) {
  const label = input.closest('label'), name = label.querySelector('span'), out = label.querySelector('output');
  const row = document.createElement('div');
  row.className = 'stepper';
  row.setAttribute('role', 'group');
  if (!name.id) name.id = input.id + 'Name';
  row.setAttribute('aria-labelledby', name.id);
  out.setAttribute('aria-live', 'polite');
  input.hidden = true;
  const make = (symbol, word, move) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = symbol; b.setAttribute('aria-label', word);
    let wait, repeat, held = false;
    const step = () => {
      const before = input.value;
      move();
      if (input.value !== before) input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const stop = () => { clearTimeout(wait); clearInterval(repeat); };
    b.addEventListener('pointerdown', () => {
      held = false; stop();
      wait = setTimeout(() => { held = true; repeat = setInterval(step, 130); }, 450);
    });
    for (const e of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(e, stop);
    b.addEventListener('contextmenu', e => e.preventDefault());
    b.addEventListener('click', () => { if (held) held = false; else step(); });
    return b;
  };
  const down = make('▼', 'Down', () => input.stepDown()), up = make('▲', 'Up', () => input.stepUp());
  const limits = () => {
    down.setAttribute('aria-disabled', +input.value <= +input.min);
    up.setAttribute('aria-disabled', +input.value >= +input.max);
  };
  // The page rewrites the output on every change, including changes made by dragging or by code.
  new MutationObserver(limits).observe(out, { childList: true, characterData: true, subtree: true });
  row.append(name, down, out, up, input);
  label.replaceWith(row);
}
