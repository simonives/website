import { mountVeilGame } from './game.js';

const stage = document.getElementById('veil-stage');
if (stage) {
  const game = mountVeilGame(stage, {
    onLiftVeil: () => {
      window.location.href = '../#site';
    },
  });

  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.key !== 'Escape') return;
    e.preventDefault();
    game.handleEscape();
  });
}
