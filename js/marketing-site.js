import { gsap } from 'gsap';

window.addEventListener('DOMContentLoaded', () => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const flowPanel = document.getElementById('flowPanel');
  const signInPanel = document.getElementById('signInPanel');

  function animatePanelIn(panel) {
    if (reduceMotion) return;
    gsap.fromTo(panel, {
      autoAlpha: 0,
      y: 8
    }, {
      autoAlpha: 1,
      y: 0,
      clearProps: 'opacity,visibility,transform',
      duration: 0.3,
      ease: 'power2.out'
    });
  }

  function animatePage() {
    if (reduceMotion) return;

    const entrance = gsap.timeline({ defaults: { ease: 'power2.out' } });
    entrance
      .from('.site-header > *', { autoAlpha: 0, duration: 0.3, stagger: 0.05 })
      .from('.hero-copy > .eyebrow, .hero h1, .hero-description, .hero-actions, .hero-note', {
        autoAlpha: 0,
        y: 8,
        duration: 0.35,
        stagger: 0.05
      }, '-=0.15');

    if (!signInPanel || signInPanel.hidden) {
      entrance
        .from('#flowPanel .visual-topline', { autoAlpha: 0, y: 6, duration: 0.25 }, '-=0.2')
        .from('#flowPanel .flow-item', { autoAlpha: 0, y: 8, duration: 0.3, stagger: 0.05 }, '-=0.1')
        .from('#flowPanel .visual-footer, #flowPanel .hero-floating-card', {
          autoAlpha: 0,
          y: 6,
          duration: 0.25,
          stagger: 0.05
        }, '-=0.1');
    }
  }

  function showSignIn() {
    if (!flowPanel || !signInPanel) return;
    flowPanel.hidden = true;
    signInPanel.hidden = false;
    document.querySelector('.hero')?.classList.add('is-signing-in');
    animatePanelIn(signInPanel);
    document.querySelectorAll('[data-show-login]').forEach((button) => {
      button.setAttribute('aria-expanded', 'true');
    });
    const panelBounds = signInPanel.getBoundingClientRect();
    if (panelBounds.top < 0 || panelBounds.bottom > window.innerHeight) {
      signInPanel.scrollIntoView({
        behavior: reduceMotion ? 'auto' : 'smooth',
        block: 'center'
      });
    }
    document.getElementById('email')?.focus({ preventScroll: true });
  }

  function showOverview() {
    if (!flowPanel || !signInPanel) return;
    const restoreOverview = () => {
      signInPanel.hidden = true;
      flowPanel.hidden = false;
      document.querySelector('.hero')?.classList.remove('is-signing-in');
      document.querySelectorAll('[data-show-login]').forEach((button) => {
        button.setAttribute('aria-expanded', 'false');
      });
      animatePanelIn(flowPanel);
    };

    if (reduceMotion) restoreOverview();
    else gsap.to(signInPanel, { autoAlpha: 0, y: -8, duration: 0.18, onComplete: restoreOverview });
  }

  document.querySelectorAll('[data-show-login]').forEach((button) => {
    button.addEventListener('click', showSignIn);
  });
  document.querySelector('[data-show-overview]')?.addEventListener('click', showOverview);
  if (new URLSearchParams(window.location.search).get('signin') === '1') {
    showSignIn();
  } else {
    animatePage();
  }

  const form = document.getElementById('demoRequestForm');
  const status = document.getElementById('demoFormStatus');
  if (!form || !status) return;

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const contactEmail = form.dataset.contactEmail?.trim();
    if (!contactEmail) {
      status.textContent = 'Demo requests are not configured yet. Please use the contact email shown on this page.';
      return;
    }

    const values = new FormData(form);
    const subject = 'Business OS demo request';
    const body = [
      `Name: ${values.get('name')}`,
      `Work email: ${values.get('email')}`,
      `Company: ${values.get('company')}`,
      '',
      'What I would like to explore:',
      values.get('needs')
    ].join('\n');

    status.textContent = 'Your email app should open with this request. Review it and press Send to contact us.';
    window.location.href = `mailto:${contactEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  });
});
