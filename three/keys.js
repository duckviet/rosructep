/* The four arrow keys, shown for 5 seconds when a world opens, with what they do there: data-keys on the script tag. A pressed one lights up. */
(function () {
  'use strict';
  if (matchMedia('(pointer: coarse)').matches) return; // no keys on a phone
  const says = document.currentScript.dataset.keys, hue = getComputedStyle(document.getElementById('hint')).backgroundColor, css = document.createElement('style'), box = document.createElement('div');
  css.textContent = `#keys { --hue: ${hue}; position: fixed; right: 24px; bottom: 88px; display: grid; grid-template-columns: repeat(3, 46px); gap: 6px; justify-content: center; pointer-events: none; transition: opacity .6s; }
    #keys.gone { opacity: 0; } #keys kbd { height: 46px; display: grid; place-items: center; border-radius: 12px; background: var(--hue); color: #fff; font: 700 20px/1 system-ui, sans-serif; transition: background-color .15s, color .15s; } #keys kbd.on { background: #fff; color: #222; } #keys kbd:first-child { grid-column: 2; } #keys kbd:nth-child(2) { grid-column: 1; }
    #keys p { grid-column: 1 / -1; justify-self: center; margin: 2px 0 0; padding: 5px 12px; width: max-content; max-width: 190px; border-radius: 16px; background: var(--hue); text-align: center; line-height: 1.25; }
    @media (max-width: 1100px) { #keys { bottom: 140px; } }`;
  box.id = 'keys'; box.innerHTML = '<kbd data-k="ArrowUp">↑</kbd><kbd data-k="ArrowLeft">←</kbd><kbd data-k="ArrowDown">↓</kbd><kbd data-k="ArrowRight">→</kbd><p></p>'; box.lastChild.textContent = says; document.head.append(css); document.body.append(box);
  for (const n of ['keydown', 'keyup']) addEventListener(n, (e) => box.querySelector(`[data-k="${e.key}"]`)?.classList.toggle('on', n === 'keydown'));
  let left = 20; const start = () => { if (left--) { requestAnimationFrame(start); return; } setTimeout(() => { box.classList.add('gone'); setTimeout(() => box.remove(), 700); }, 5000); }; start(); // the 5 seconds begin once pictures flow: the first ones can take seconds to build
})();
