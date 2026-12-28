// Play button for /endless-canopy. The 3D library and the game load only when it is pressed.
const play = document.getElementById('ec-play');
const note = document.getElementById('ec-note');

play?.addEventListener('click', async () => {
  play.disabled = true;
  play.textContent = 'Loading…';
  try {
    const game = await import('./endless-canopy-game.js');
    await game.start((p) => { play.textContent = `Growing the jungle… ${Math.floor(p * 100)}%`; });
  } catch (err) {
    console.error(err);
    play.textContent = 'The game could not start';
    note.textContent = 'It needs a browser with 3D graphics (WebGL 2) turned on. Try reloading, or open this page on another device.';
  }
});
if (play) { play.disabled = false; }
