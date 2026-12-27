{
  document.documentElement.classList.add('js');
  const menu = document.querySelector('.menu');
  const nav = document.querySelector('.top nav');
  const toggle = (open) => {
    nav.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.textContent = open ? 'Close' : 'Menu';
  };
  menu.addEventListener('click', () => toggle(!nav.classList.contains('open')));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('open')) { toggle(false); menu.focus(); }
  });

  // The enquiry form opens the visitor's own email app. Nothing is sent to or stored on this website.
  const form = document.querySelector('#enquiry');
  if (form) {
    const topic = new URLSearchParams(location.search).get('topic');
    const match = [...form.elements.topic].find((r) => r.value === topic);
    if (match) match.checked = true;
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const label = form.querySelector('[name=topic]:checked').dataset.label;
      const launch = form.launch.value.trim();
      const body = [form.message.value.trim(), '', `Name: ${form.fullname.value.trim()}`, `Stage: ${form.elements.stage.value}`,
        ...(launch ? [`Hoped-for date: ${launch}`] : [])].join('\n');
      const status = document.querySelector('#status');
      const copy = document.createElement('button');
      copy.type = 'button'; copy.className = 'btn'; copy.textContent = 'Copy the message';
      copy.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(body); copy.textContent = 'Copied'; }
        catch { copy.textContent = 'Copying was blocked'; }
      });
      const text = document.createElement('p');
      text.textContent = `Your email app should now be open with this message ready to send. If it didn’t open, copy the message and email it to ${form.dataset.to}.`;
      text.style.marginBottom = '14px';
      status.replaceChildren(text, copy);
      location.href = `mailto:${form.dataset.to}?subject=${encodeURIComponent('Enquiry: ' + label)}&body=${encodeURIComponent(body.replace(/\n/g, '\r\n'))}`;
    });
  }
}
