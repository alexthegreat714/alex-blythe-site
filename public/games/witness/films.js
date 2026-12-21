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
  // Only one soundtrack should play, including when starting a live session.
  const recordings = document.querySelectorAll('video, audio');
  for (const preview of document.querySelectorAll('.preview')) {
    const video = preview.querySelector('video');
    const play = preview.querySelector('button');
    // Start from anywhere on the poster. Native controls work without JS.
    function revealPlayer() {
      play.hidden = true;
      video.controls = true;
    }
    play.addEventListener('click', () => {
      revealPlayer();
      video.focus({ preventScroll: true });
      video.play().catch(() => { /* Native play and the direct MP4 remain available. */ });
    });
    video.addEventListener('play', revealPlayer, { once: true });
    video.controls = false;
    play.hidden = false;
  }
  function pauseOthers(active) {
    for (const recording of recordings) {
      if (recording !== active && !recording.paused) recording.pause();
    }
  }
  for (const recording of recordings) {
    recording.addEventListener('play', () => pauseOthers(recording));
  }
  document.querySelector('#alpha').addEventListener('click', () => pauseOthers());
  for (const clip of clips) clip.addEventListener('click', e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    select(clip, true);
  });
  select(clips[1],false);
})();
