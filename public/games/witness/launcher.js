'use strict';
const home = document.querySelector('#home');
const alpha = document.querySelector('#alpha');
const connect = document.querySelector('#connect');
const sky = new URL(alpha.href);
let frame, timer;
document.querySelector('#download').onclick = () => document.querySelector('#copies').showModal();
for (const close of document.querySelectorAll('.close')) {
  close.onclick = () => close.closest('dialog').close();
}
function leave() {
  clearTimeout(timer);
  frame?.remove();
  frame = null;
  home.hidden = false;
  alpha.focus({preventScroll:true});
}
connect.onclose = () => { if (frame?.hidden) leave(); };
alpha.onclick = event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (frame) return;
  document.querySelector('#connect-title').textContent = 'Connecting to Sky…';
  document.querySelector('#status').textContent = 'Checking your Sky session. Keep your PC on while you play.';
  connect.showModal();
  frame = document.createElement('iframe');
  frame.title = 'The Witness · Live alpha';
  frame.hidden = true;
  frame.allow = 'fullscreen; autoplay; gamepad';
  frame.src = sky.href + '#witness-embed';
  document.body.append(frame);
  timer = setTimeout(() => {
    document.querySelector('#connect-title').textContent = 'Open Sky to continue';
    document.querySelector('#status').textContent = 'If your browser needs a Sky sign-in, open Sky directly and choose Play the alpha. The demo works here without signing in.';
  }, 4500);
};
window.addEventListener('message', event => {
  if (!frame || event.origin !== sky.origin || event.source !== frame.contentWindow) return;
  if (event.data === 'witness:ready' && frame.hidden && connect.open) {
    clearTimeout(timer);
    frame.hidden = false;
    connect.close();
    home.hidden = true;
    frame.focus();
    frame.contentWindow.postMessage('witness:play', sky.origin);
  } else if (event.data === 'witness:exit') leave();
});
window.addEventListener('pagehide', () => { if (frame) leave(); });
