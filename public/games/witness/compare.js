'use strict';
(() => {
  const view = document.querySelector('#r3-scene');
  const divider = document.querySelector('#r3-divider');
  const captions = {
    fisherman: 'Follow the top cord. The wrist stays closer to the forearm as the fingers close on the twine.',
    market: 'Compare the shadows under the table, the wear along the road and the stones beside the doorway.',
    merchant: 'Watch how light falls across the face and picks out the folds of the head covering.',
    shore: 'Look between the moored boats for changes in the shallows and along the edge of the bank.'
  };
  function slide() {
    divider.parentElement.style.setProperty('--cut', divider.value + '%');
    divider.setAttribute('aria-valuetext', divider.value + ' percent earlier');
    const labels = divider.parentElement.querySelectorAll('span');
    labels[0].hidden = divider.valueAsNumber < 22;
    labels[1].hidden = divider.valueAsNumber > 78;
  }
  function update() {
    const key = view.value;
    const title = view.selectedOptions[0].textContent;
    const stem = 'footage/rev-03-' + key;
    for (const [id,version,caption] of [['old','before','Earlier'],['new','after','Updated']]) {
      const photo = document.getElementById('r3-' + id);
      const url = stem + '-' + version + '.jpg';
      photo.src = url;
      photo.alt = caption + ' · ' + title;
      document.getElementById('r3-' + version).href = url;
    }
    document.querySelector('#r3-caption').textContent = captions[key];
    divider.value = '50';
    slide();
  }
  divider.addEventListener('input',slide);
  view.addEventListener('change',update);
  update();
})();
