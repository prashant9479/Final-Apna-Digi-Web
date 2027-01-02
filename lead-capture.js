(() => {
  const services = [
    'Social Media Marketing', 'Website Design & Development', 'Content Creation',
    'Business Automation', 'Search Engine Optimization (SEO)', 'Digital Advertising',
    'Not sure yet — guide me'
  ];
  const budgets = ['Starter (Under ₹10,000)', 'Growth (₹10,000 – ₹20,000)', 'Custom / Larger project', 'Need a quote first'];
  const progress = [
    ['Step 1 of 3', 33],
    ['Almost done!', 66],
    ['Last step!', 100]
  ];
  let nextId = 0;

  function mount(root) {
    if (!root || root.dataset.mounted) return;
    root.dataset.mounted = 'true';
    root.classList.add('lead-capture');
    const id = 'lead-' + ++nextId;
    const options = (items, field) => items.map((item, index) =>
      '<button type="button" class="lead-option" data-field="' + field + '" data-index="' + index +
      '" aria-pressed="false"><span>' + item + '</span><span class="lead-option-mark" aria-hidden="true">↗</span></button>'
    ).join('');
    root.innerHTML = `
      <div class="lead-progress">
        <div class="lead-progress-copy" aria-live="polite"><span class="lead-step-copy"></span><span class="lead-percent" aria-hidden="true"></span></div>
        <div class="lead-track" role="progressbar" aria-label="Form progress" aria-valuemin="0" aria-valuemax="100"><span></span></div>
      </div>
      <form class="lead-form" novalidate>
        <section class="lead-step" data-step="0" aria-labelledby="__ID__-title-0">
          <h3 id="__ID__-title-0" tabindex="-1">What do you need help with?</h3>
          <div class="lead-options">` + options(services, 'service') + `</div>
        </section>
        <section class="lead-step" data-step="1" aria-labelledby="__ID__-title-1" hidden>
          <button class="lead-back" type="button">← Back</button>
          <h3 id="__ID__-title-1" tabindex="-1">What’s your rough budget?</h3>
          <div class="lead-options">` + options(budgets, 'budget') + `</div>
        </section>
        <section class="lead-step" data-step="2" aria-labelledby="__ID__-title-2" hidden>
          <button class="lead-back" type="button">← Back</button>
          <h3 id="__ID__-title-2" tabindex="-1">Where should we send your plan?</h3>
          <div class="lead-fields">
            <label for="__ID__-name">Your Name</label>
            <input id="__ID__-name" name="name" autocomplete="name" maxlength="100" required aria-describedby="__ID__-name-error">
            <p class="lead-error" id="__ID__-name-error" hidden></p>
            <label for="__ID__-phone">WhatsApp Number</label>
            <div class="lead-phone"><span aria-hidden="true">+91</span>
              <input id="__ID__-phone" name="whatsapp" type="tel" inputmode="numeric" autocomplete="tel-national" maxlength="14" required aria-describedby="__ID__-phone-error">
            </div>
            <p class="lead-error" id="__ID__-phone-error" hidden></p>
            <p class="lead-error lead-submit-error" role="alert" hidden></p>
            <a class="lead-preview-link" href="http://127.0.0.1:4173/#contact" hidden>Open the local preview server</a>
            <button class="lead-submit" type="submit">Send Consultation Request →</button>
            <p class="lead-note">Your details will be saved for your consultation request.</p>
          </div>
        </section>
      </form>
      <section class="lead-success" hidden>
        <h3 tabindex="-1">Request Received!</h3>
        <p>Your consultation request has been saved. We’ll reply on WhatsApp within 24 hours.</p>
        <a class="lead-submit lead-whatsapp-link" href="https://wa.me/919479706996?text=Hi%20Apna%20Digi%2C%20I%20want%20to%20know%20about%20your%20services%20and%20discuss%20my%20project." target="_blank" rel="noopener noreferrer">Chat on WhatsApp →</a>
        <button class="lead-restart" type="button">Start over</button>
      </section>
    `.replaceAll('__ID__', id);

    const form = root.querySelector('form');
    const steps = [...root.querySelectorAll('.lead-step')];
    const track = root.querySelector('.lead-track');
    const bar = track.firstElementChild;
    const success = root.querySelector('.lead-success');
    const nameInput = form.elements.name;
    const phoneInput = form.elements.whatsapp;
    const submitError = root.querySelector('.lead-submit-error');
    const answers = { service: '', budget: '' };
    let step = 0;
    let choosing = false;
    let submitting = false;
    let choiceTimer;

    function showStep(index, direction = 'forward', focus = true) {
      step = index;
      steps.forEach((panel, i) => {
        panel.hidden = i !== index;
        panel.classList.remove('lead-enter', 'lead-backward');
      });
      const panel = steps[index];
      if (focus) {
        panel.classList.add('lead-enter');
        if (direction === 'back') panel.classList.add('lead-backward');
        panel.querySelector('h3').focus({ preventScroll: true });
      }
      const [copy, percent] = progress[index];
      root.querySelector('.lead-step-copy').textContent = copy;
      root.querySelector('.lead-percent').textContent = percent + '%';
      track.setAttribute('aria-valuenow', String(percent));
      bar.style.width = percent + '%';
    }
    function selectOption(button) {
      if (choosing || submitting) return;
      const field = button.dataset.field;
      const index = Number(button.dataset.index);
      answers[field] = (field === 'service' ? services : budgets)[index];
      steps[step].querySelectorAll('.lead-option').forEach(option => {
        option.setAttribute('aria-pressed', String(option === button));
      });
      choosing = true;
      choiceTimer = setTimeout(() => {
        choosing = false;
        showStep(step + 1);
      }, 150);
    }
    root.querySelectorAll('.lead-option').forEach(button => {
      button.addEventListener('click', () => selectOption(button));
    });
    root.querySelectorAll('.lead-back').forEach(button => {
      button.addEventListener('click', () => {
        if (!choosing && !submitting) showStep(step - 1, 'back');
      });
    });
    function digits(value) {
      let number = value.replace(/\D/g, '');
      if (number.length === 12 && number.startsWith('91')) number = number.slice(2);
      return number.slice(0, 10);
    }
    phoneInput.addEventListener('input', () => { phoneInput.value = digits(phoneInput.value); });
    function fieldError(input, message) {
      const error = document.getElementById(input.getAttribute('aria-describedby'));
      error.textContent = message;
      error.hidden = !message;
      if (message) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    }
    [nameInput, phoneInput].forEach(input => input.addEventListener('input', () => fieldError(input, '')));

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (step !== 2 || submitting) return;
      const name = nameInput.value.trim();
      const phone = digits(phoneInput.value);
      fieldError(nameInput, name ? '' : 'Please enter your name.');
      fieldError(phoneInput, /^\d{10}$/.test(phone) ? '' : 'Please enter a 10-digit WhatsApp number.');
      if (!name || !/^\d{10}$/.test(phone)) {
        (!name ? nameInput : phoneInput).focus();
        return;
      }
      const payload = {
        name, whatsapp: '+91' + phone, service: answers.service, budget: answers.budget,
        sourcePage: root.dataset.sourcePage || location.pathname,
        timestamp: new Date().toISOString()
      };
      const whatsappUrl = 'https://wa.me/919479706996?text=' +
        encodeURIComponent(
          "Hi Apna Digi, I'm " + name + ' (+91' + phone + '). Service: ' + answers.service + '. Rough budget: ' + answers.budget + '. I want to discuss this project.'
        );
      if (location.protocol === 'file:' && (root.dataset.endpoint || '/api/leads').startsWith('/')) {
        submitError.textContent = 'Open the website through the local server to save your request.';
        submitError.hidden = false;
        root.querySelector('.lead-preview-link').hidden = false;
        return;
      }
      submitting = true;
      const submit = form.querySelector('.lead-submit');
      submit.disabled = true;
      submit.textContent = 'Saving your request...';
      submitError.hidden = true;
      root.querySelector('.lead-preview-link').hidden = true;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      try {
        const response = await fetch(root.dataset.endpoint || '/api/leads', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload), keepalive: true, signal: controller.signal
        });
        if (!response.ok) throw new Error('Save failed');
        const result = await response.json();
        if (!result.saved) throw new Error('Save not confirmed');
        root.querySelector('.lead-whatsapp-link').href = whatsappUrl;
        root.querySelector('.lead-progress').hidden = true;
        form.hidden = true;
        success.hidden = false;
        success.querySelector('h3').focus({ preventScroll: true });
      } catch {
        submitError.textContent = 'We couldn’t save your request. Please try again.';
        submitError.hidden = false;
      } finally {
        clearTimeout(timeout);
        submitting = false;
        submit.disabled = false;
        submit.textContent = 'Send Consultation Request →';
      }
    });
    root.querySelector('.lead-restart').addEventListener('click', () => {
      clearTimeout(choiceTimer);
      choosing = false;
      answers.service = answers.budget = '';
      form.reset();
      root.querySelectorAll('.lead-option').forEach(button => button.setAttribute('aria-pressed', 'false'));
      [nameInput, phoneInput].forEach(input => fieldError(input, ''));
      submitError.hidden = true;
      root.querySelector('.lead-preview-link').hidden = true;
      success.hidden = true;
      form.hidden = false;
      root.querySelector('.lead-progress').hidden = false;
      showStep(0);
    });
    const serviceMap = { social: 0, website: 1, content: 2, automation: 3, branding: 3, seo: 4, ads: 5 };
    const preselect = serviceMap[new URLSearchParams(location.search).get('service')];
    if (Number.isInteger(preselect) && services[preselect]) {
      answers.service = services[preselect];
      const btn = root.querySelector('.lead-option[data-field="service"][data-index="' + preselect + '"]');
      if (btn) btn.setAttribute('aria-pressed', 'true');
      showStep(1, 'forward', false);
    } else {
      showStep(0, 'forward', false);
    }
  }
  window.LeadCapture = { mount };
  document.querySelectorAll('[data-lead-form]').forEach(mount);
})();
