import {learnMoreStyles,dialogStyles} from './learn-more-styles.mjs';

const paths = {
  shield: '<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z"/><path d="m8 12 3 3 5-6"/>',
  damaged: '<path d="m12 3 9 5v9l-9 5-9-5V8l9-5Z"/><path d="m3 8 9 5 9-5M12 13v9M8 5l4 3-2 2 5 2"/>',
  lost: '<path d="m10 3 7 4v5M3 7l7 4 7-4M3 7v9l6 4M10 11v4"/><circle cx="16" cy="17" r="4"/><path d="m19 20 3 3"/>',
  stolen: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
  delayed: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  form: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 7h6M9 11h6M9 15h3"/>',
  support: '<path d="M4 13v-1a8 8 0 0 1 16 0v1M20 17v1a3 3 0 0 1-3 3h-4"/><rect x="3" y="11" width="4" height="7" rx="2"/><rect x="17" y="11" width="4" height="7" rx="2"/>',
  arrow: '<path d="M7 17 17 7M7 7h10v10"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
};
const icon = name => `<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`;
let nextId = 0;
let activeClose;

export function mountLearnMore(root, details, rules) {
  const button = root.querySelector('[data-sp-info]');
  if (!button) return () => {};
  const document = root.ownerDocument;
  const id = `sp-learn-more-${++nextId}`;
  const panel = document.createElement('dialog');
  panel.id = id;
  panel.setAttribute('aria-label', 'About Shipping Protection');
  panel.setAttribute('data-sp-learn-more', '');
  const frame = document.createElement('div');
  const shadow = frame.attachShadow({mode:'open'});
  panel.append(frame);
  const outerStyle = document.createElement('style');
  outerStyle.textContent = dialogStyles;
  document.head.append(outerStyle);
  shadow.innerHTML = `<style>${learnMoreStyles}</style>
    <header class="hero">
      <img src="https://us-seel.com/assets/protection-parcel-hero.webp" alt="" width="1200" height="800" decoding="async">
      <div class="brand">${icon('shield')}<span>Shipping Protection</span></div>
      <button class="close" type="button" aria-label="Close service details" autofocus>${icon('close')}</button>
      <h1>A little extra peace of mind.</h1>
      <p>Protection for your delivery<span data-sp-modal-price></span>.</p>
    </header>
    <div class="content">
      <h2>${icon('shield')}What’s protected</h2>
      <ul class="issues">${details.issues.map(issue=>`<li class="issue">${icon(issue.key)}<div><strong>${issue.title}</strong><p>${issue.description}</p></div></li>`).join('')}</ul>
      <div class="steps">
        <div class="step">${icon('form')}<div><strong>Simple online requests</strong><p>Use your order link to describe the issue and send supporting details.</p></div></div>
        <div class="step">${icon('support')}<div><strong>Help along the way</strong><p>Follow your request online or contact our support team.</p></div></div>
      </div>
      <p class="note">With sufficient evidence and an approved request, you may receive a full or partial refund for affected items.</p>
      <p class="note"><strong>Protection fee:</strong> Once your order has been processed or shipped, the Shipping Protection fee is non-refundable, even if you return an item or receive a refund for it.</p>
      <details class="rules"><summary>Coverage exclusions &amp; request periods</summary>
        <strong>What’s excluded</strong>
        <ul>
          <li>Items that do not fit, returns because you changed your mind, and return shipping fees.</li>
          <li>Packages lost because the shipping address you provided was incorrect.</li>
        </ul>
        <strong>When to submit a request</strong>
        <ul>${details.issues.filter(issue=>rules[issue.key]).map(issue=>`<li data-sp-service-window><strong>${issue.title}:</strong> ${rules[issue.key]}</li>`).join('')}</ul>
        <p>${details.completionNote}</p><p>${details.footer}</p>
      </details>
    </div>
    <footer class="actions">
      <button class="primary" data-sp-enable type="button">${icon('shield')}<span>Protect my order</span></button>
      <button class="secondary" data-sp-continue type="button">Continue without protection</button>
      <nav class="links" aria-label="Protection information">
        <a href="https://us-seel.com/protection/help" target="_blank" rel="noopener noreferrer">Details & FAQs ${icon('arrow')}</a>
        <a href="https://us-seel.com/protection/privacy" target="_blank" rel="noopener noreferrer">Privacy Policy ${icon('arrow')}</a>
      </nav>
    </footer>`;
  button.setAttribute('aria-controls', id);
  document.body.append(panel);
  const primary = shadow.querySelector('[data-sp-enable]');
  const secondary = shadow.querySelector('[data-sp-continue]');
  let priorOverflow, opened = false;
  const toggle = () => root.querySelector('input[type="checkbox"]');
  const sync = () => {
    const input = toggle();
    const price = root.querySelector('[data-price], #amao-protection-price')?.textContent?.trim() || '';
    shadow.querySelector('[data-sp-modal-price]').textContent = price ? ` ${price}` : '';
    primary.disabled = !input || input.disabled;
    primary.querySelector('span').textContent = input?.checked ? 'Continue with protection' : 'Protect my order';
    secondary.textContent = input?.checked ? 'Keep current selection' : 'Continue without protection';
  };
  const close = (restore = true) => {
    if (!opened) return;
    opened = false;
    if (typeof panel.close === 'function') panel.close(); else panel.removeAttribute('open');
    document.documentElement.style.overflow = priorOverflow;
    button.setAttribute('aria-expanded', 'false');
    if (activeClose === close) activeClose = undefined;
    if (restore && button.isConnected) button.focus({preventScroll:true});
  };
  const open = event => {
    event.preventDefault();event.stopPropagation();
    if (opened) return;
    activeClose?.(false);
    sync();
    priorOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    opened = true;activeClose = close;
    if (typeof panel.showModal === 'function') panel.showModal(); else panel.setAttribute('open', '');
    panel.scrollTop = 0;
    button.setAttribute('aria-expanded', 'true');
    shadow.querySelector('.close').focus({preventScroll:true});
  };
  const enable = () => {
    const input = toggle();
    if (!input || input.disabled) return;
    close();
    // Reuse the existing component's event handler, quote and error handling.
    if (!input.checked) input.click();
  };
  const cancel = event => { event.preventDefault();close(); };
  const keydown = event => {
    if (event.key !== 'Tab') return;
    const controls = [...shadow.querySelectorAll('button:not(:disabled), a[href], summary')].filter(el=>el.getClientRects().length);
    const first = controls[0], last = controls.at(-1), focused = shadow.activeElement;
    if (event.shiftKey && focused === first) { event.preventDefault();last?.focus(); }
    else if (!event.shiftKey && focused === last) { event.preventDefault();first?.focus(); }
  };
  let pointerOutside = false;
  const outside = event => {
    const box = panel.getBoundingClientRect();
    return event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
  };
  const pointerdown = event => { pointerOutside = outside(event); };
  const backdrop = event => { if (pointerOutside && outside(event)) close();pointerOutside = false; };
  const observer = new document.defaultView.MutationObserver(() => {
    if (opened && (root.hidden || !root.isConnected)) close(false); else if (opened) sync();
  });
  observer.observe(root,{attributes:true,childList:true,subtree:true,characterData:true});
  const closeClick = () => close();
  const listeners = [[button,'click',open],[primary,'click',enable],[secondary,'click',closeClick],[shadow.querySelector('.close'),'click',closeClick],[panel,'cancel',cancel],[panel,'keydown',keydown],[panel,'pointerdown',pointerdown],[panel,'click',backdrop]];
  for (const [target,event,handler] of listeners) target.addEventListener(event,handler);
  return () => {
    close(false);observer.disconnect();
    for (const [target,event,handler] of listeners) target.removeEventListener(event,handler);
    panel.remove();outerStyle.remove();button.removeAttribute('aria-controls');button.setAttribute('aria-expanded','false');
  };
}
