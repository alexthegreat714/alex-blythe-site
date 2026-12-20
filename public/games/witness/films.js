(() => {
  const section = document.querySelector('#footage');
  const player = section.querySelector('video');
  const clips = Array.from(section.querySelectorAll('.clip'));
  const error = document.querySelector('#failure');
  function select(clip, play) {
    for (const item of clips) {
      if (item === clip) item.setAttribute('aria-current', 'true');
      else item.removeAttribute('aria-current');
    }
    document.querySelector('#now').textContent = clip.querySelector('span').firstChild.data;
    document.querySelector('#direct').href = clip.href;
    player.parentElement.classList.toggle('tall', clip.id.endsWith('-phone'));
    error.hidden = true;
    if (player.src !== clip.href) {
      player.poster = clip.href.replace('.mp4','.jpg');
      player.src = clip.href;
    }
    if (play) {
      player.parentElement.scrollIntoView({block:'nearest'});
      player.play().catch(e => { if (e.name !== 'AbortError') error.hidden = false; });
    }
  }
  player.addEventListener('error', () => error.hidden = false);
  player.addEventListener('playing', () => error.hidden = true);
  document.querySelector('#alpha').addEventListener('click', () => player.pause());
  for (const clip of clips) clip.addEventListener('click', e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    select(clip, true);
  });
  select(clips[1],false);
})();
