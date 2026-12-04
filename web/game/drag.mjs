// 병사 끌어다 놓기. 대기석이 넘칠 때는 가로 밀기는 스크롤로 두고, 위로 끌면 병사를 집는다.
export function bindDrag(root, { source, art, hover, drop }) {
  let drag = null, swallow = false;
  const under = e => document.elementFromPoint(e.clientX, e.clientY);
  const clear = () => {
    drag?.ghost?.remove();
    root.querySelectorAll('.drop-on,.drop-no,.dragging').forEach(n => n.classList.remove('drop-on', 'drop-no', 'dragging'));
    drag = null;
  };
  root.addEventListener('pointerdown', e => {
    swallow = false;
    if (drag || !e.isPrimary || e.button > 0) return;
    const unit = source(e.target);
    if (unit) drag = { unit, id: e.pointerId, x: e.clientX, y: e.clientY, from: e.target.closest('[data-unit],.tile') };
  });
  addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.ghost) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 10) return;
      const ghost = document.createElement('div');
      ghost.className = 'drag-ghost';
      ghost.innerHTML = `<img src="${art(drag.unit)}" alt=""><b></b>`;
      document.body.appendChild(ghost);
      drag.ghost = ghost;
      drag.from?.classList.add('dragging');
    }
    drag.ghost.style.translate = `${e.clientX}px ${e.clientY}px`;
    const to = hover(drag.unit, under(e));
    root.querySelectorAll('.drop-on,.drop-no').forEach(n => n.classList.remove('drop-on', 'drop-no'));
    to?.el?.classList.add(to.kind === 'no' ? 'drop-no' : 'drop-on');
    drag.ghost.lastChild.textContent = to?.text || '';
  });
  addEventListener('pointerup', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const { unit, ghost } = drag;
    clear();
    if (!ghost) return;
    swallow = true; // 끌기 뒤에 따라오는 click은 무시한다.
    drop(unit, under(e));
  });
  addEventListener('pointercancel', e => { if (drag && e.pointerId === drag.id) clear(); });
  root.addEventListener('click', e => { if (swallow) { swallow = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
}
