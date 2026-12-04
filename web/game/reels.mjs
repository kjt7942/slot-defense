// 릴 연출. 결과는 이미 엔진이 정했고, 여기서는 위에서 아래로 돌다가 왼쪽 열부터 차례로 멈추는 모습만 그린다.
// finals: 최종 심볼 9개의 <img> HTML, fillers: 열마다 최종 심볼 아래에 이어 붙여 먼저 지나가는 심볼들.
export function playReels(box, cols, finals, fillers, durations, onStop, done) {
  const cells = [...box.querySelectorAll('.drawer-symbol')];
  let left = cols.length;
  if (!left) { setTimeout(done, 260); return; }
  cols.forEach((c, n) => {
    const own = [finals[c], finals[c + 3], finals[c + 6]], items = [...own, ...fillers[n]], total = items.length;
    const reel = document.createElement('div');
    reel.className = 'reel';
    reel.style.left = `${c * 100 / 3}%`;
    reel.innerHTML = `<div class="strip" style="height:${total * 100 / 3}%">${items.map(h => `<span>${h}</span>`).join('')}</div>`;
    box.appendChild(reel);
    own.forEach((_, r) => cells[c + r * 3].classList.add('hidden'));
    const strip = reel.firstChild, from = -(total - 3) / total * 100, over = 18 / total;
    if (total > 5) strip.classList.add('fast');
    const slow = setTimeout(() => strip.classList.remove('fast'), durations[n] * .72);
    let stopped = false;
    const timeout = setTimeout(stop, durations[n] + 150);
    function stop() {
      if (stopped) return;
      stopped = true;
      clearTimeout(slow);
      clearTimeout(timeout);
      own.forEach((_, r) => { const cell = cells[c + r * 3]; cell.classList.remove('hidden'); cell.classList.add('land'); });
      reel.remove();
      try {
        onStop(c);
      } finally {
        if (--left === 0) setTimeout(done, 260);
      }
    }
    let animation;
    try {
      animation = strip.animate([
        { transform: `translateY(${from}%)`, easing: 'cubic-bezier(.3,.05,.45,1)' },
        { transform: `translateY(${over}%)`, offset: .86, easing: 'ease-out' },
        { transform: 'translateY(0)' }
      ], { duration: durations[n], fill: 'forwards' });
    } catch {
      stop();
      return;
    }
    animation.finished?.then(stop, stop);
  });
}
