// Play button for /endless-canopy. The game is free for everyone: no sign-in, and it asks for, stores
// and sends nothing about the player. It loads only its own files from this site.
import { engine } from './endless-canopy-engine.js';

const play = document.getElementById('ec-play');
const note = document.getElementById('ec-note');

play?.addEventListener('click', async () => {
  play.disabled = true;
  play.textContent = 'Loading…';
  try {
    if (!engine.bytes) {
      const res = await fetch('/assets/games/endless-canopy.wasm');
      if (!res.ok) throw new Error(`engine ${res.status}`);
      engine.bytes = await res.arrayBuffer();
    }
    const game = await import('./endless-canopy-game.js');
    await game.start((p) => { play.textContent = `Growing the jungle… ${Math.floor(p * 100)}%`; });
  } catch (err) {
    console.error(err);
    play.disabled = false;
    play.textContent = 'Try again';
    note.textContent = 'The game could not start. It needs a browser with 3D graphics (WebGL 2) turned on. Try reloading, or open this page on another device.';
  }
});
