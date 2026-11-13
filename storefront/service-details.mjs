// Shared presentation only: this module never changes cart contents or prices.
export const serviceDetails = Object.freeze({
  title: 'Shipping Protection',
  introduction: 'Shipping Protection helps with these shipping and delivery issues. With sufficient evidence and an approved request, you may receive a full or partial refund for affected items:',
  issues: [
    { key: 'damaged', title: 'Damage', description: 'An item is damaged during shipping or delivery.' },
    { key: 'lost', title: 'Loss', description: 'Your package has not arrived, or items are missing from it.' },
    { key: 'stolen', title: 'Theft', description: 'Your order is marked complete, but your package cannot be found.' },
    { key: 'delayed', title: 'Delay', description: 'Your shipment is significantly delayed.' },
  ],
  completionNote: 'Store completion is a status recorded by the store. It does not confirm that you received the package.',
  footer: 'The store reviews each request and decides any refund amount. Approval does not mean funds have already been sent. Other product issues are outside this service.',
});

export function serviceWindowRules(basis) {
  if (!['shipment', 'completion'].includes(basis)) return {};
  const start = basis === 'completion' ? 'the store marks your order complete' : 'your item ships';
  return {
    damaged: 'Request within 7 days after the store marks your order complete.',
    stolen: 'Request within 7 days after the store marks your order complete.',
    delayed: `Request from 30 days after ${start}, no later than 90 days after the order date.`,
    lost: `Request from 60 days after ${start}, no later than 90 days after the order date.`,
  };
}

export function servicePolicyBasis(version) {
  return typeof version === 'string' ? version.match(/(?:^|[-_:])(shipment|completion)$/)?.[1] : undefined;
}

export function popoverPosition(anchor, panel, viewport) {
  const gap = 8, edge = 12;
  const width = Math.min(360, Math.max(0, viewport.width - edge * 2));
  const availableAbove = Math.max(0, Math.min(viewport.height - edge * 2, anchor.top - gap - edge));
  const availableBelow = Math.max(0, Math.min(viewport.height - edge * 2, viewport.height - edge - anchor.bottom - gap));
  const placeBelow = panel.height <= availableBelow || availableBelow >= availableAbove;
  const maxHeight = placeBelow ? availableBelow : availableAbove;
  const height = Math.min(panel.height, maxHeight);
  const top = placeBelow ? Math.max(edge, anchor.bottom + gap) : Math.max(edge, anchor.top - height - gap);
  return { width, maxHeight, left: Math.max(edge, Math.min(anchor.right - width, viewport.width - edge - width)), top };
}

// Hover and focus reveal; click pins. Escape/outside click always dismiss.
export function attachInfoPopover(button, panel) {
  const document = button.ownerDocument, window = document.defaultView;
  let opened = false, pinned = false, timer, pointerFocus = false, suppressFocus = false;
  const native = typeof panel.showPopover === 'function';
  panel.setAttribute('popover', 'manual');
  panel.hidden = true;
  const position = () => {
    if (!opened) return;
    const viewport = { width: window.innerWidth, height: window.innerHeight };
    panel.style.width = Math.min(360, viewport.width - 24) + 'px';
    const next = popoverPosition(button.getBoundingClientRect(), { height: panel.scrollHeight }, viewport);
    Object.assign(panel.style, { width: next.width + 'px', maxHeight: next.maxHeight + 'px', left: next.left + 'px', top: next.top + 'px' });
  };
  const close = (restore = false) => {
    clearTimeout(timer); pinned = false; opened = false;
    if (native && panel.matches(':popover-open')) panel.hidePopover();
    panel.hidden = true; button.setAttribute('aria-expanded', 'false');
    if (restore) { suppressFocus = true; button.focus(); suppressFocus = false; }
  };
  const open = () => {
    clearTimeout(timer);
    if (opened || !button.isConnected) return;
    opened = true; panel.hidden = false;
    if (native) panel.showPopover();
    button.setAttribute('aria-expanded', 'true'); position();
  };
  const leave = () => { clearTimeout(timer); timer = window.setTimeout(() => { if (!pinned && !panel.contains(document.activeElement) && document.activeElement !== button) close(); }, 140); };
  const enter = event => { if (event.pointerType !== 'touch') open(); };
  const focus = () => { if (!pointerFocus && !suppressFocus) open(); };
  const pointerDown = () => { pointerFocus = true; window.setTimeout(() => { pointerFocus = false; }, 0); };
  const click = event => { event.preventDefault(); event.stopPropagation(); if (opened && pinned) close(); else { open(); pinned = true; } };
  const outside = event => { if (!button.contains(event.target) && !panel.contains(event.target)) close(); };
  const key = event => { if (opened && event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(panel.contains(document.activeElement)); } };
  const blur = () => { window.setTimeout(() => { if (!button.contains(document.activeElement) && !panel.contains(document.activeElement)) close(); }, 0); };
  const closeButton = panel.querySelector('[data-sp-info-close]');
  const closeClick = () => close(true);
  const scroll = () => { if (opened && (!button.isConnected || button.closest('[hidden]'))) close(); else position(); };
  const listeners = [[button, 'pointerenter', enter], [button, 'pointerleave', leave], [button, 'pointerdown', pointerDown], [button, 'focus', focus], [button, 'blur', blur], [button, 'click', click], [panel, 'pointerenter', open], [panel, 'pointerleave', leave], [panel, 'focusout', blur], [document, 'pointerdown', outside], [document, 'keydown', key], [window, 'resize', position]];
  for (const [target, event, handler] of listeners) target.addEventListener(event, handler);
  document.addEventListener('scroll', scroll, true);
  closeButton?.addEventListener('click', closeClick);
  return () => { close(); for (const [target, event, handler] of listeners) target.removeEventListener(event, handler); document.removeEventListener('scroll', scroll, true); closeButton?.removeEventListener('click', closeClick); };
}

const infoIcon = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9"/><path d="M12 10v7M12 6.5v1.5"/></svg>';
export const infoButtonMarkup = `<button data-sp-info type="button" aria-label="About Shipping Protection" aria-expanded="false" aria-haspopup="dialog" style="display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;width:28px;height:28px;min-width:28px;padding:0;border:0;border-radius:5px;background:transparent;color:#536579;cursor:pointer;line-height:1">${infoIcon}</button>`;
let nextId = 0;
export function mountServiceDetails(root, basis) {
  const button = root.querySelector('[data-sp-info]');
  if (!button) return () => {};
  const id = 'sp-service-details-' + (++nextId);
  const rules = serviceWindowRules(basis);
  const panel = root.ownerDocument.createElement('div');
  panel.id = id; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-labelledby', id + '-title');
  panel.style.cssText = 'position:fixed;inset:auto;margin:0;padding:18px;border:0;border-radius:12px;background:#fff;color:#203348;box-shadow:0 10px 40px rgba(22,44,66,.2);font:13px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;text-align:left;overflow:auto;z-index:2147483646;box-sizing:border-box;overscroll-behavior:contain';
  panel.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between;gap:16px"><strong id="${id}-title" style="font-size:16px">${serviceDetails.title}</strong><button data-sp-info-close type="button" aria-label="Close service details" style="width:32px;height:32px;display:grid;place-items:center;background:transparent;border:0;border-radius:4px;color:#536579;cursor:pointer;padding:0"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="m6 6 12 12M6 18 18 6"/></svg></button></div><p style="margin:12px 0">${serviceDetails.introduction}</p><ul style="list-style:none;margin:0;padding:0">${serviceDetails.issues.map(issue => `<li style="padding:10px 0;border-top:1px solid #e3e9ef"><strong>${issue.title}</strong><span style="display:block;color:#526477">${issue.description}</span>${rules[issue.key] ? `<span data-sp-service-window style="display:block;color:#284d6e;font-size:12px;margin-top:6px">${rules[issue.key]}</span>` : ''}</li>`).join('')}</ul><p style="margin:12px 0;font-size:12px;color:#526477">${serviceDetails.completionNote}</p><p style="margin:12px 0 0;font-size:12px;color:#526477">${serviceDetails.footer}</p>`;
  button.setAttribute('aria-controls', id);
  root.append(panel);
  // Older browsers without the top layer must escape the cart's scroll container.
  if (typeof panel.showPopover !== 'function') root.ownerDocument.body.append(panel);
  const detach = attachInfoPopover(button, panel);
  return () => { detach(); panel.remove(); };
}
