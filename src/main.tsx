import '@fontsource/commissioner/latin-400.css';
import '@fontsource/commissioner/latin-600.css';
import '@fontsource/commissioner/latin-800.css';
import '@fontsource/commissioner/greek-400.css';
import '@fontsource/commissioner/greek-600.css';
import '@fontsource/commissioner/greek-800.css';
import '@fontsource/jetbrains-mono/latin-400.css';
import '@fontsource/jetbrains-mono/greek-400.css';
import './ui/styles.css';

import { render } from 'preact';
import { App } from './ui/App';
import { Game } from './ui/game';
import { GameContext } from './ui/hooks';

const game = new Game(
  () => new Worker(new URL('./brain/worker.ts', import.meta.url), { type: 'module' }),
  () => new Worker(new URL('./brain/compareWorker.ts', import.meta.url), { type: 'module' }),
);

render(
  <GameContext.Provider value={game}>
    <App />
  </GameContext.Provider>,
  document.getElementById('app')!,
);

void game.start();
game.pwa.register();

let last = performance.now();
function loop(now: number) {
  game.frame(Math.min(0.1, (now - last) / 1000), now);
  last = now;
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && game.ready) void game.save();
});

// For end-to-end tests and the curious: the game object.
(window as unknown as { __game: Game }).__game = game;
