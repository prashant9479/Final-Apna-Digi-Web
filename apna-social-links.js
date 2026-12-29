(() => {
  // Add the official URLs here when the profiles are ready.
  const profiles = {
    linkedin: 'https://www.linkedin.com/company/apna-digi/',
    instagram: 'https://www.instagram.com/apnadigiii?cnvx=eGNtN2xiaTA4dHNs',
    youtube: ''
  };
  const names = { linkedin: 'LinkedIn', instagram: 'Instagram', youtube: 'YouTube' };
  const buttons = [...document.querySelectorAll('[data-social-profile]')];
  if (!buttons.length) return;

  const dialog = document.createElement('dialog');
  dialog.className = 'social-dialog';
  dialog.setAttribute('aria-labelledby', 'social-dialog-title');
  dialog.innerHTML = '<h2 id="social-dialog-title"></h2><p>The official profile link will be available here once it is added.</p>' +
    '<div class="social-dialog-actions"><a href="mailto:apnadigiii@gmail.com">Email apnadigiii@gmail.com ↗</a>' +
    '<button type="button" class="social-dialog-close">Close</button></div>';
  document.body.append(dialog);
  const title = dialog.querySelector('h2');
  const close = dialog.querySelector('.social-dialog-close');
  let trigger;
  for (const button of buttons) {
    const key = button.dataset.socialProfile;
    if (profiles[key]) button.removeAttribute('aria-haspopup');
    button.addEventListener('click', () => {
      if (profiles[key]) {
        window.open(profiles[key], '_blank', 'noopener,noreferrer');
        return;
      }
      trigger = button;
      title.textContent = names[key];
      dialog.showModal();
    });
  }
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => trigger?.focus());
})();
