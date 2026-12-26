(() => {
  const film = document.querySelector('#lake-film');
  const chapters = [...document.querySelectorAll('.r4-chapters a')];
  const overlay = film.parentElement.querySelector('button');
  function highlight() {
    const here = chapters.filter(link => Number(link.dataset.start) <= film.currentTime).pop();
    for (const link of chapters) {
      if (link === here && !film.ended) link.setAttribute('aria-current', 'time');
      else link.removeAttribute('aria-current');
    }
  }
  for (const link of chapters) {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      overlay.hidden = true;
      film.controls = true;
      film.currentTime = Number(link.dataset.start);
      film.scrollIntoView({ block: 'nearest' });
      film.focus({preventScroll: true});
      film.play().catch(() => { /* Keep native controls and the MP4 link available. */ });
    });
  }
  film.addEventListener('timeupdate', highlight);
  film.addEventListener('ended', highlight);
})();
