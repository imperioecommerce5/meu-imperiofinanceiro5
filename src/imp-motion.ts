// One delegated pointer listener, only active while pointing at a physical control.
(() => {
  if(typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const precise = matchMedia('(hover: hover) and (pointer: fine)');
  const reset = (art: HTMLElement) => {
    for (const key of ['--tilt-y','--tilt-x','--light-x','--light-y']) art.style.removeProperty(key);
  };
  let frame = 0;
  document.addEventListener('pointermove', event => {
    if (!precise.matches || !motion.matches || !(event.target instanceof Element)) return;
    const art = event.target.closest('.im-art');
    if (!(art instanceof HTMLElement)) return;
    const {clientX,clientY} = event;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const b = art.getBoundingClientRect();
      if (!b.width || !b.height) return;
      const x = clientX / b.width - b.left / b.width;
      const y = clientY / b.height - b.top / b.height;
      art.style.setProperty('--tilt-y', ((x-.5)*19).toFixed(2)+'deg');
      art.style.setProperty('--tilt-x', ((.5-y)*12).toFixed(2)+'deg');
      art.style.setProperty('--light-x', (x*100).toFixed(1)+'%');
      art.style.setProperty('--light-y', (y*100).toFixed(1)+'%');
    });
  }, {passive:true});
  document.addEventListener('pointerout', event => {
    if (!(event.target instanceof Element)) return;
    const art = event.target.closest('.im-art');
    if (!(art instanceof HTMLElement) || (event.relatedTarget instanceof Node && art.contains(event.relatedTarget))) return;
    cancelAnimationFrame(frame);
    reset(art);
  });
  // Position the navigation indicator using the actual width of each label.
  const highlight = (button: HTMLElement) => {
    const nav = button.parentElement!;
    nav.style.setProperty('--left', button.offsetLeft+'px');
    nav.style.setProperty('--size', button.offsetWidth+'px');
  };
  for (const type of ['pointerover','focusin']) document.addEventListener(type, e => {
    if (!(e.target instanceof Element)) return;
    const tab = e.target.closest('.im-links>button');
    if (tab instanceof HTMLElement) highlight(tab);
  });
  for (const type of ['pointerout','focusout']) document.addEventListener(type, e => {
    if (!(e.target instanceof Element)) return;
    const tabs = e.target.closest('.im-links');
    if ((e instanceof FocusEvent || e instanceof MouseEvent) && tabs instanceof HTMLElement && (!(e.relatedTarget instanceof Node) || !tabs.contains(e.relatedTarget))) {
      tabs.style.removeProperty('--left');
      tabs.style.removeProperty('--size');
    }
  });
  document.addEventListener('pointerdown',event=>{
    if (!motion.matches || !(event.target instanceof Element) || !event.isPrimary) return;
    const el=event.target.closest('button:is(.primary,.m-btn,.nav-new-circle),.im-cta button,.im-tools>button,.im-period button,.im-toggle button,.seller-capsule button,.mobile-nav button,#mobileNav button,.im-stats button,.im-node,.im-art');
    if (!el || el.matches(':disabled')) return;
    el.animate?.([{scale:'1'},{scale:'.953', offset:.33},{scale:'1.009',offset:.78},{scale:'1'}],
      {duration:295,easing:'ease-out'});
  },{passive:true});
  // Only vibrate when the person presses a control. Unsupported devices use the visual cue.
  let lastTap = 0;
  document.addEventListener('click',event=>{
    if(!motion.matches || !event.isTrusted || !event.detail || !event.target || !matchMedia('(pointer: coarse)').matches) return;
    if(!(event.target instanceof Element) || !event.target.closest('.im-cta button,.im-art,.im-node,.im-period button,.im-toggle button,.mobile-nav button,#mobileNav button,.seller-capsule button,button.primary,.m-btn.primary'))return;
    if(typeof navigator.vibrate==='function' && performance.now()-lastTap>120) {
      lastTap=performance.now();
      try{navigator.vibrate(8)}catch{}
    }
  },{passive:true});
  // Keep the fixed bar from covering the destination when following a search result.
  document.addEventListener('click',event=>{
    if(!(event.target instanceof Element))return;
    const menu = document.querySelector('.im-menu[open]');
    if(menu && !menu.contains(event.target))menu.removeAttribute('open');
    const current=event.target.closest('.im-links [aria-current=page],.mobile-nav [aria-current=page],#mobileNav [aria-current=page],.seller-capsule [aria-current=page]');
    if(current)window.scrollTo({top:0,behavior:motion.matches?'smooth':'instant'});
  },true);
})();
