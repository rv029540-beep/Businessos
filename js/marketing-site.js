import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

window.addEventListener('DOMContentLoaded', () => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const flowPanel = document.getElementById('flowPanel');
  const signInPanel = document.getElementById('signInPanel');

  function animatePanelIn(panel) {
    if (reduceMotion) return;
    gsap.fromTo(panel, {
      autoAlpha: 0,
      y: 12
    }, {
      autoAlpha: 1,
      y: 0,
      clearProps: 'opacity,visibility,transform',
      duration: 0.35,
      ease: 'power2.out'
    });
  }

  function animatePage() {
    if (reduceMotion) return;

    const entrance = gsap.timeline({ defaults: { ease: 'power2.out' } });
    entrance
      .from('.site-header > *', { autoAlpha: 0, y: -10, duration: 0.4, stagger: 0.07 })
      .from('.hero-copy > .eyebrow, .hero h1, .hero-description, .hero-actions > *, .hero-note', {
        autoAlpha: 0,
        y: 18,
        duration: 0.48,
        stagger: 0.08
      }, '-=0.15');

    if (!signInPanel || signInPanel.hidden) {
      entrance
        .from('#flowPanel .visual-topline', { autoAlpha: 0, y: 10, duration: 0.35 }, '-=0.32')
        .from('#flowPanel .flow-item', { autoAlpha: 0, y: 14, duration: 0.38, stagger: 0.08 }, '-=0.16')
        .from('#flowPanel .visual-footer', { autoAlpha: 0, duration: 0.3 }, '-=0.12');
    }

    const revealOnScroll = (targets, trigger = targets) => {
      gsap.from(targets, {
        autoAlpha: 0,
        y: 20,
        duration: 0.55,
        stagger: 0.06,
        ease: 'power2.out',
        scrollTrigger: {
          trigger,
          start: 'top 88%',
          toggleActions: 'restart none restart none'
        }
      });
    };

    revealOnScroll('.intro-inner > *', '.intro-band');
    revealOnScroll('.section-heading > *', '.section-heading');
    revealOnScroll('.module-card', '.module-grid');
    revealOnScroll('.workflow-copy > *', '.workflow-copy');
    revealOnScroll('.workflow-board');
    revealOnScroll('.pricing-card');
    revealOnScroll('.contact-copy > *', '.contact-copy');
    revealOnScroll('.demo-form');
  }

  function showSignIn() {
    if (!flowPanel || !signInPanel) return;
    flowPanel.hidden = true;
    signInPanel.hidden = false;
    animatePanelIn(signInPanel);
    document.querySelectorAll('[data-show-login]').forEach((button) => {
      button.setAttribute('aria-expanded', 'true');
    });
    document.querySelector('.hero')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    document.getElementById('email')?.focus({ preventScroll: true });
  }

  function showOverview() {
    if (!flowPanel || !signInPanel) return;
    const restoreOverview = () => {
      signInPanel.hidden = true;
      flowPanel.hidden = false;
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
