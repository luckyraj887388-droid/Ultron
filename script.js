const toast = document.querySelector('#toast');
let toastTimer;
function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 1800);
}

document.querySelectorAll('[data-action]').forEach(button => {
  button.addEventListener('click', () => showToast(`${button.dataset.action} activated`));
});

document.querySelector('#themeToggle').addEventListener('click', () => {
  document.body.classList.toggle('light-mode');
  showToast(document.body.classList.contains('light-mode') ? 'Ambient mode enabled' : 'Dark mode enabled');
});

document.querySelector('#muteBtn').addEventListener('click', event => {
  event.currentTarget.classList.toggle('active');
  showToast(event.currentTarget.classList.contains('active') ? 'Assistant muted' : 'Assistant unmuted');
});
document.querySelector('#pauseBtn').addEventListener('click', event => {
  event.currentTarget.classList.toggle('active');
  event.currentTarget.querySelector('span').textContent = event.currentTarget.classList.contains('active') ? 'Ⅱ' : '▶';
  event.currentTarget.querySelector('small').textContent = event.currentTarget.classList.contains('active') ? 'Pause' : 'Resume';
  showToast(event.currentTarget.classList.contains('active') ? 'Assistant paused' : 'Assistant resumed');
});
document.querySelector('#stopBtn').addEventListener('click', () => showToast('Session stopped'));
document.querySelector('#settingsBtn').addEventListener('click', () => showToast('Settings panel coming soon'));

function updateClock() {
  const now = new Date();
  document.querySelector('#clock').textContent = now.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
}
updateClock();
setInterval(updateClock, 30000);
