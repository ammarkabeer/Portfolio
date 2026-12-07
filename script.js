/**
 * Ammar Kabeer — Software Engineering Portfolio
 * Pure Vanilla JavaScript (ES6+), strict camelCase, modular IIFE architecture.
 * Compatible with both HTTP(S) servers and direct local file:// execution.
 */
(() => {
  'use strict';

  /* ========================================================================
     01. Application Configuration
     ======================================================================== */
  const appConfig = Object.freeze({
    contactEmail: 'amaleukabileu456@gmail.com',
    scrollThresholdPx: 48,
    backToTopThresholdPx: 480,
    messageMaxLength: 1200,
    messageMinLength: 15,
    submitCooldownMs: 2500,
    toastDurationMs: 3800,
    maxCanvasDpr: 2,
    tiltMaxDegrees: 3.2,
    magneticMaxOffsetPx: 5,
    reducedMotionQuery: '(prefers-reduced-motion: reduce)',
    finePointerQuery: '(hover: hover) and (pointer: fine)'
  });


  /* ========================================================================
     02. DOM Utilities
     ======================================================================== */
  const domUtils = {
    qs(selector, root = document) {
      return root ? root.querySelector(selector) : null;
    },

    qsa(selector, root = document) {
      return root ? Array.from(root.querySelectorAll(selector)) : [];
    },

    createEl(tagName, options = {}) {
      const element = document.createElement(tagName);
      if (options.className) {
        element.className = options.className;
      }
      if (options.text !== undefined) {
        element.textContent = options.text;
      }
      if (options.attrs) {
        Object.entries(options.attrs).forEach(([key, value]) => {
          if (value !== undefined && value !== null) {
            element.setAttribute(key, String(value));
          }
        });
      }
      return element;
    },

    clearChildren(container) {
      if (!container) return;
      while (container.firstChild) {
        container.removeChild(container.firstChild);
      }
    },

    debounce(fn, delayMs = 140) {
      let timerId = null;
      return (...args) => {
        if (timerId !== null) {
          window.clearTimeout(timerId);
        }
        timerId = window.setTimeout(() => {
          timerId = null;
          fn(...args);
        }, delayMs);
      };
    },

    getFocusableElements(container) {
      if (!container) return [];
      const selector = [
        'a[href]',
        'button:not([disabled])',
        'input:not([disabled]):not([type="hidden"])',
        'select:not([disabled])',
        'textarea:not([disabled])',
        '[tabindex]:not([tabindex="-1"])'
      ].join(',');

      return domUtils.qsa(selector, container).filter((el) => {
        return !el.hasAttribute('hidden') && el.offsetParent !== null;
      });
    },

    positionSlidingIndicator(indicatorEl, targetEl, containerEl) {
      if (!indicatorEl || !targetEl || !containerEl) return;
      const containerRect = containerEl.getBoundingClientRect();
      const targetRect = targetEl.getBoundingClientRect();
      if (targetRect.width === 0) {
        indicatorEl.classList.remove('is-visible');
        return;
      }
      const offsetX = targetRect.left - containerRect.left;
      const offsetY = targetRect.top - containerRect.top;
      indicatorEl.style.width = `${targetRect.width}px`;
      indicatorEl.style.height = `${targetRect.height}px`;
      indicatorEl.style.transform = `translate3d(${offsetX}px, ${offsetY}px, 0)`;
      indicatorEl.classList.add('is-visible');
    }
  };


  /* ========================================================================
     03. Motion Preference Management
     ======================================================================== */
  const motionManager = (() => {
    const reducedQuery = typeof window.matchMedia === 'function'
      ? window.matchMedia(appConfig.reducedMotionQuery)
      : null;
    const finePointerQuery = typeof window.matchMedia === 'function'
      ? window.matchMedia(appConfig.finePointerQuery)
      : null;

    const listeners = new Set();

    function prefersReducedMotion() {
      return Boolean(reducedQuery && reducedQuery.matches);
    }

    function supportsFinePointer() {
      return Boolean(finePointerQuery && finePointerQuery.matches);
    }

    function syncRootClass() {
      if (prefersReducedMotion()) {
        document.documentElement.classList.remove('js-motion-ready');
      } else {
        document.documentElement.classList.add('js-motion-ready');
      }
    }

    function notifyChange() {
      syncRootClass();
      listeners.forEach((callback) => {
        try {
          callback({
            reducedMotion: prefersReducedMotion(),
            finePointer: supportsFinePointer()
          });
        } catch (error) {
          console.error('Motion preference listener error:', error);
        }
      });
    }

    function init() {
      syncRootClass();
      if (reducedQuery && typeof reducedQuery.addEventListener === 'function') {
        reducedQuery.addEventListener('change', notifyChange);
      }
      if (finePointerQuery && typeof finePointerQuery.addEventListener === 'function') {
        finePointerQuery.addEventListener('change', notifyChange);
      }
    }

    function subscribe(callback) {
      listeners.add(callback);
      return () => listeners.delete(callback);
    }

    return { init, prefersReducedMotion, supportsFinePointer, subscribe };
  })();


  /* ========================================================================
     04. Toast Notification Controller
     ======================================================================== */
  const toastController = (() => {
    let regionEl = null;

    function init() {
      regionEl = domUtils.qs('#toast-region');
    }

    function show(message, variant = 'info') {
      if (!regionEl || !message) return;

      const toast = domUtils.createEl('div', {
        className: variant === 'error' ? 'toast toast-error' : 'toast',
        attrs: { role: 'status' }
      });

      const messageSpan = domUtils.createEl('span', { text: message });
      const dismissBtn = domUtils.createEl('button', {
        className: 'text-link',
        text: 'Dismiss',
        attrs: { type: 'button', 'aria-label': 'Dismiss notification' }
      });

      let timeoutId = null;
      const removeToast = () => {
        if (timeoutId !== null) {
          window.clearTimeout(timeoutId);
          timeoutId = null;
        }
        if (toast.parentNode) {
          toast.parentNode.removeChild(toast);
        }
      };

      dismissBtn.addEventListener('click', removeToast);
      toast.appendChild(messageSpan);
      toast.appendChild(dismissBtn);

      // Keep at most 2 active toasts to prevent visual clutter
      while (regionEl.children.length >= 2) {
        regionEl.removeChild(regionEl.firstChild);
      }

      regionEl.appendChild(toast);
      timeoutId = window.setTimeout(removeToast, appConfig.toastDurationMs);
    }

    return { init, show };
  })();


  /* ========================================================================
     05. Navigation Controller
     ======================================================================== */
  const navigationController = (() => {
    let headerEl = null;
    let navEl = null;
    let indicatorEl = null;
    let navLinks = [];
    let toggleBtn = null;
    let drawerEl = null;
    let drawerBackdrop = null;
    let drawerCloseBtn = null;
    let isDrawerOpen = false;
    let lastFocusedBeforeDrawer = null;

    function updateIndicator(activeLink) {
      if (!indicatorEl || !navEl || !activeLink) return;
      if (window.getComputedStyle(navEl).display === 'none') return;
      const navRect = navEl.getBoundingClientRect();
      const linkRect = activeLink.getBoundingClientRect();
      if (linkRect.width === 0) return;

      const xOffset = linkRect.left - navRect.left;
      indicatorEl.style.width = `${linkRect.width}px`;
      indicatorEl.style.transform = `translate3d(${xOffset}px, 0, 0)`;
      indicatorEl.classList.add('is-visible');
    }

    function setActiveSection(sectionId) {
      if (!navLinks.length) return;
      let matchedLink = null;
      navLinks.forEach((link) => {
        const isMatch = link.dataset.section === sectionId;
        link.classList.toggle('is-active', isMatch);
        if (isMatch) {
          link.setAttribute('aria-current', 'location');
          matchedLink = link;
        } else {
          link.removeAttribute('aria-current');
        }
      });

      if (matchedLink) {
        updateIndicator(matchedLink);
      }
    }

    function updateScrollAppearance() {
      if (!headerEl) return;
      headerEl.classList.toggle('is-scrolled', window.scrollY > appConfig.scrollThresholdPx);
    }

    function openDrawer() {
      if (!drawerEl || !drawerBackdrop || !toggleBtn || isDrawerOpen) return;
      isDrawerOpen = true;
      lastFocusedBeforeDrawer = document.activeElement;
      drawerEl.hidden = false;
      drawerBackdrop.hidden = false;
      toggleBtn.setAttribute('aria-expanded', 'true');
      toggleBtn.setAttribute('aria-label', 'Close navigation menu');
      document.body.classList.add('has-modal-open');

      window.requestAnimationFrame(() => {
        const focusables = domUtils.getFocusableElements(drawerEl);
        if (drawerCloseBtn) {
          drawerCloseBtn.focus();
        } else if (focusables.length) {
          focusables[0].focus();
        }
      });
    }

    function closeDrawer(restoreFocus = true) {
      if (!drawerEl || !drawerBackdrop || !toggleBtn || !isDrawerOpen) return;
      isDrawerOpen = false;
      drawerEl.hidden = true;
      drawerBackdrop.hidden = true;
      toggleBtn.setAttribute('aria-expanded', 'false');
      toggleBtn.setAttribute('aria-label', 'Open navigation menu');
      document.body.classList.remove('has-modal-open');

      if (restoreFocus && lastFocusedBeforeDrawer && typeof lastFocusedBeforeDrawer.focus === 'function') {
        lastFocusedBeforeDrawer.focus();
      }
      lastFocusedBeforeDrawer = null;
    }

    function handleDrawerKeydown(event) {
      if (!isDrawerOpen) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        closeDrawer(true);
        return;
      }

      if (event.key === 'Tab') {
        const focusables = domUtils.getFocusableElements(drawerEl);
        if (!focusables.length) return;
        const firstEl = focusables[0];
        const lastEl = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === firstEl) {
          event.preventDefault();
          lastEl.focus();
        } else if (!event.shiftKey && document.activeElement === lastEl) {
          event.preventDefault();
          firstEl.focus();
        }
      }
    }

    function init() {
      headerEl = domUtils.qs('#site-header');
      navEl = domUtils.qs('#primary-nav');
      indicatorEl = domUtils.qs('#nav-indicator');
      navLinks = domUtils.qsa('.nav-link', navEl);
      toggleBtn = domUtils.qs('#nav-toggle');
      drawerEl = domUtils.qs('#mobile-drawer');
      drawerBackdrop = domUtils.qs('#mobile-drawer-backdrop');
      drawerCloseBtn = domUtils.qs('#mobile-drawer-close');

      updateScrollAppearance();

      const activeInitial = domUtils.qs('.nav-link.is-active', navEl) || navLinks[0];
      if (activeInitial) {
        updateIndicator(activeInitial);
      }

      if (navEl) {
        navEl.addEventListener('click', (event) => {
          const clickedLink = event.target.closest('.nav-link');
          if (clickedLink && clickedLink.dataset.section) {
            setActiveSection(clickedLink.dataset.section);
          }
        });
      }

      if (toggleBtn) {
        toggleBtn.addEventListener('click', () => {
          if (isDrawerOpen) {
            closeDrawer(true);
          } else {
            openDrawer();
          }
        });
      }

      if (drawerCloseBtn) {
        drawerCloseBtn.addEventListener('click', () => closeDrawer(true));
      }

      if (drawerBackdrop) {
        drawerBackdrop.addEventListener('click', () => closeDrawer(true));
      }

      if (drawerEl) {
        drawerEl.addEventListener('click', (event) => {
          const link = event.target.closest('a[href^="#"]');
          if (link) {
            closeDrawer(false);
          }
        });
      }

      document.addEventListener('keydown', handleDrawerKeydown);

      const handleResize = domUtils.debounce(() => {
        const current = domUtils.qs('.nav-link.is-active', navEl) || navLinks[0];
        if (current) {
          updateIndicator(current);
        }
        if (isDrawerOpen && window.innerWidth >= 1024) {
          closeDrawer(false);
        }
      }, 120);

      window.addEventListener('resize', handleResize, { passive: true });
      window.addEventListener('scroll', updateScrollAppearance, { passive: true });
    }

    return { init, setActiveSection, closeDrawer };
  })();


  /* ========================================================================
     06. Scroll Progress Controller
     ======================================================================== */
  const scrollProgressController = (() => {
    let progressBar = null;
    let rafPending = false;

    function renderProgress() {
      rafPending = false;
      if (!progressBar) return;
      const scrollableHeight = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = scrollableHeight > 0
        ? Math.min(1, Math.max(0, window.scrollY / scrollableHeight))
        : 0;
      progressBar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    }

    function onScroll() {
      if (rafPending) return;
      rafPending = true;
      window.requestAnimationFrame(renderProgress);
    }

    function init() {
      progressBar = domUtils.qs('#scroll-progress');
      if (!progressBar) return;
      renderProgress();
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', domUtils.debounce(renderProgress, 120), { passive: true });
    }

    return { init };
  })();


  /* ========================================================================
     07. Section Observer & Scroll Reveals
     ======================================================================== */
  const sectionObserver = (() => {
    const trackedSectionIds = [
      'overview',
      'expertise',
      'projects',
      'approach',
      'experience',
      'education',
      'credentials',
      'contact'
    ];

    function mapToNavId(sectionId) {
      if (sectionId === 'approach') return 'projects';
      if (sectionId === 'education') return 'credentials';
      return sectionId;
    }

    function revealAllImmediately(items) {
      items.forEach((item) => item.classList.add('is-visible'));
    }

    function init() {
      const revealItems = domUtils.qsa('.reveal-item');

      if (!('IntersectionObserver' in window) || motionManager.prefersReducedMotion()) {
        revealAllImmediately(revealItems);
      } else {
        // Reveal elements already inside or above the initial viewport right away
        const viewportH = window.innerHeight || 800;
        revealItems.forEach((item) => {
          const rect = item.getBoundingClientRect();
          if (rect.top < viewportH * 0.96) {
            item.classList.add('is-visible');
          }
        });

        const revealObserver = new IntersectionObserver((entries, observer) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              observer.unobserve(entry.target);
            }
          });
        }, {
          threshold: 0.08,
          rootMargin: '0px 0px -40px 0px'
        });

        revealItems.forEach((item) => {
          if (!item.classList.contains('is-visible')) {
            revealObserver.observe(item);
          }
        });

        // Safety fallback so reduced-motion switches never leave items hidden
        motionManager.subscribe(({ reducedMotion }) => {
          if (reducedMotion) {
            revealAllImmediately(revealItems);
          }
        });
      }

      if ('IntersectionObserver' in window) {
        const navObserver = new IntersectionObserver((entries) => {
          const visible = entries
            .filter((entry) => entry.isIntersecting)
            .sort((a, b) => b.intersectionRatio - a.intersectionRatio);

          if (visible.length > 0) {
            navigationController.setActiveSection(mapToNavId(visible[0].target.id));
          }
        }, {
          rootMargin: '-28% 0px -52% 0px',
          threshold: [0.05, 0.2, 0.45]
        });

        trackedSectionIds.forEach((id) => {
          const sectionEl = document.getElementById(id);
          if (sectionEl) {
            navObserver.observe(sectionEl);
          }
        });
      }
    }

    return { init };
  })();


  /* ========================================================================
     08. Ambient Canvas Renderer
     ======================================================================== */
  const ambientCanvasController = (() => {
    let canvasEl = null;
    let ctx = null;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let nodes = [];
    let rafId = null;
    let isRunning = false;
    let isCanvasVisible = true;
    const pointer = { x: -9999, y: -9999, active: false };

    function computeNodeCount(viewportWidth) {
      if (viewportWidth < 640) return 18;
      if (viewportWidth < 1024) return 30;
      return 44;
    }

    function createNodes() {
      const count = computeNodeCount(width);
      nodes = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.28,
        vy: (Math.random() - 0.5) * 0.28,
        radius: 1.2 + Math.random() * 1.6
      }));
    }

    function resize() {
      if (!canvasEl) return;
      dpr = Math.min(window.devicePixelRatio || 1, appConfig.maxCanvasDpr);
      width = window.innerWidth;
      height = window.innerHeight;
      canvasEl.width = Math.floor(width * dpr);
      canvasEl.height = Math.floor(height * dpr);
      canvasEl.style.width = `${width}px`;
      canvasEl.style.height = `${height}px`;
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      createNodes();
    }

    function drawStaticFrame() {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);
      drawTechnicalGrid();
      drawConnectionsAndNodes(false);
    }

    function drawTechnicalGrid() {
      const gridStep = width < 640 ? 64 : 84;
      ctx.strokeStyle = 'rgba(182, 217, 184, 0.032)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= width; x += gridStep) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let y = 0; y <= height; y += gridStep) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();
    }

    function drawConnectionsAndNodes(stepMotion) {
      const maxLinkDistance = width < 640 ? 115 : 155;

      if (stepMotion) {
        for (let i = 0; i < nodes.length; i += 1) {
          const node = nodes[i];

          if (pointer.active) {
            const dx = pointer.x - node.x;
            const dy = pointer.y - node.y;
            const distSq = dx * dx + dy * dy;
            if (distSq > 100 && distSq < 28000) {
              node.x += dx * 0.0022;
              node.y += dy * 0.0022;
            }
          }

          node.x += node.vx;
          node.y += node.vy;

          if (node.x < 0 || node.x > width) node.vx *= -1;
          if (node.y < 0 || node.y > height) node.vy *= -1;
          node.x = Math.max(0, Math.min(width, node.x));
          node.y = Math.max(0, Math.min(height, node.y));
        }
      }

      for (let i = 0; i < nodes.length; i += 1) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j += 1) {
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < maxLinkDistance) {
            const alpha = (1 - dist / maxLinkDistance) * 0.17;
            ctx.strokeStyle = `rgba(92, 169, 129, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      for (let i = 0; i < nodes.length; i += 1) {
        const node = nodes[i];
        ctx.fillStyle = 'rgba(182, 217, 184, 0.38)';
        ctx.beginPath();
        ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function tick() {
      if (!isRunning || document.hidden || !isCanvasVisible || motionManager.prefersReducedMotion()) {
        isRunning = false;
        rafId = null;
        return;
      }
      ctx.clearRect(0, 0, width, height);
      drawTechnicalGrid();
      drawConnectionsAndNodes(true);
      rafId = window.requestAnimationFrame(tick);
    }

    function start() {
      if (isRunning || !ctx || document.hidden || !isCanvasVisible || motionManager.prefersReducedMotion()) {
        return;
      }
      isRunning = true;
      rafId = window.requestAnimationFrame(tick);
    }

    function stop() {
      isRunning = false;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function init() {
      canvasEl = domUtils.qs('#ambient-canvas');
      if (!canvasEl || typeof canvasEl.getContext !== 'function') return;
      ctx = canvasEl.getContext('2d');
      if (!ctx) return;

      resize();
      drawStaticFrame();

      if (!motionManager.prefersReducedMotion()) {
        start();
      }

      window.addEventListener('resize', domUtils.debounce(() => {
        resize();
        drawStaticFrame();
      }, 180), { passive: true });

      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          stop();
        } else {
          start();
        }
      });

      if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver((entries) => {
          isCanvasVisible = Boolean(entries[0] && entries[0].isIntersecting);
          if (isCanvasVisible) {
            start();
          } else {
            stop();
          }
        });
        observer.observe(canvasEl);
      }

      if (motionManager.supportsFinePointer()) {
        window.addEventListener('pointermove', (event) => {
          pointer.x = event.clientX;
          pointer.y = event.clientY;
          pointer.active = true;
        }, { passive: true });

        window.addEventListener('pointerleave', () => {
          pointer.active = false;
        }, { passive: true });
      }

      motionManager.subscribe(({ reducedMotion }) => {
        if (reducedMotion) {
          stop();
          drawStaticFrame();
        } else {
          start();
        }
      });
    }

    return { init, stop };
  })();


  /* ========================================================================
     09. Hero Blueprint Interactive Controller
     ======================================================================== */
  const heroBlueprintController = (() => {
    const pipelineStages = {
      ingest: {
        code: 'STAGE 01 // DUAL INDEXING',
        text: 'Splits source documents into structured chunks and indexes them across lexical and dense vector stores for complementary recall.'
      },
      retrieve: {
        code: 'STAGE 02 // HYBRID RETRIEVAL & RE-RANKING',
        text: 'Combines keyword and semantic candidate retrieval before applying cross-encoder scoring on query-passage pairs.'
      },
      verify: {
        code: 'STAGE 03 // NLI EVIDENCE GATE',
        text: 'Evaluates candidate passages via Natural Language Inference to detect conflicts, insufficiency and unsupported claims.'
      },
      serve: {
        code: 'STAGE 04 // GROUNDED API LAYER',
        text: 'Triggers targeted fallback retrieval if evidence is incomplete, then constructs grounded answers behind clean API contracts.'
      },
      trace: {
        code: 'STAGE 05 // CITATION AUDIT & TRACEABILITY',
        text: 'Attaches verifiable passage citations and trace records enabling transparent administrative review.'
      }
    };

    function init() {
      const blueprintEl = domUtils.qs('#hero-blueprint');
      const tabs = domUtils.qsa('.blueprint-tab', blueprintEl);
      const codeEl = domUtils.qs('#blueprint-readout-code');
      const textEl = domUtils.qs('#blueprint-readout-text');

      if (!blueprintEl || !tabs.length || !codeEl || !textEl) return;

      function selectStage(stageKey) {
        const stage = pipelineStages[stageKey];
        if (!stage) return;

        tabs.forEach((tab) => {
          const active = tab.dataset.stage === stageKey;
          tab.classList.toggle('is-active', active);
          tab.setAttribute('aria-selected', String(active));
        });

        codeEl.textContent = stage.code;
        textEl.textContent = stage.text;
      }

      tabs.forEach((tab, index) => {
        tab.addEventListener('click', () => selectStage(tab.dataset.stage));
        tab.addEventListener('keydown', (event) => {
          let nextIndex = null;
          if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
          if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
          if (nextIndex !== null) {
            event.preventDefault();
            tabs[nextIndex].focus();
            selectStage(tabs[nextIndex].dataset.stage);
          }
        });
      });

      // Minimal cursor-responsive depth on desktop fine-pointer devices
      if (motionManager.supportsFinePointer() && !motionManager.prefersReducedMotion()) {
        let rafPending = false;
        let targetX = 0;
        let targetY = 0;

        const applyDepth = () => {
          rafPending = false;
          blueprintEl.style.setProperty('--hero-px', `${targetX.toFixed(2)}px`);
          blueprintEl.style.setProperty('--hero-py', `${targetY.toFixed(2)}px`);
        };

        blueprintEl.addEventListener('pointermove', (event) => {
          if (motionManager.prefersReducedMotion()) return;
          const rect = blueprintEl.getBoundingClientRect();
          const normX = (event.clientX - rect.left) / rect.width - 0.5;
          const normY = (event.clientY - rect.top) / rect.height - 0.5;
          targetX = normX * 10;
          targetY = normY * 8;
          if (!rafPending) {
            rafPending = true;
            window.requestAnimationFrame(applyDepth);
          }
        }, { passive: true });

        blueprintEl.addEventListener('pointerleave', () => {
          targetX = 0;
          targetY = 0;
          blueprintEl.style.setProperty('--hero-px', '0px');
          blueprintEl.style.setProperty('--hero-py', '0px');
        });
      }
    }

    return { init };
  })();


  /* ========================================================================
     10. Spotlight, Tilt & Magnetic Micro-Interaction Controller
     ======================================================================== */
  const spotlightTiltController = (() => {
    function init() {
      if (!motionManager.supportsFinePointer()) return;

      const spotlightElements = domUtils.qsa('[data-spotlight]');
      spotlightElements.forEach((el) => {
        let rafPending = false;
        let clientX = 0;
        let clientY = 0;

        const updatePosition = () => {
          rafPending = false;
          const rect = el.getBoundingClientRect();
          const x = clientX - rect.left;
          const y = clientY - rect.top;
          el.style.setProperty('--mouse-x', `${x.toFixed(1)}px`);
          el.style.setProperty('--mouse-y', `${y.toFixed(1)}px`);

          if (el.hasAttribute('data-tilt') && !motionManager.prefersReducedMotion()) {
            const normX = (x / rect.width) - 0.5;
            const normY = (y / rect.height) - 0.5;
            const rotateY = normX * appConfig.tiltMaxDegrees * 2;
            const rotateX = -normY * appConfig.tiltMaxDegrees * 2;
            el.style.setProperty('--rotate-x', `${rotateX.toFixed(2)}deg`);
            el.style.setProperty('--rotate-y', `${rotateY.toFixed(2)}deg`);
          }
        };

        el.addEventListener('pointermove', (event) => {
          if (event.pointerType === 'touch') return;
          clientX = event.clientX;
          clientY = event.clientY;
          if (!rafPending) {
            rafPending = true;
            window.requestAnimationFrame(updatePosition);
          }
        }, { passive: true });

        el.addEventListener('pointerleave', () => {
          if (el.hasAttribute('data-tilt')) {
            el.style.setProperty('--rotate-x', '0deg');
            el.style.setProperty('--rotate-y', '0deg');
          }
        });
      });

      // Restrained magnetic response on selected primary buttons only
      const magneticButtons = domUtils.qsa('.btn-magnetic');
      magneticButtons.forEach((btn) => {
        btn.addEventListener('pointermove', (event) => {
          if (motionManager.prefersReducedMotion() || event.pointerType === 'touch') return;
          const rect = btn.getBoundingClientRect();
          const relX = ((event.clientX - rect.left) / rect.width) - 0.5;
          const relY = ((event.clientY - rect.top) / rect.height) - 0.5;
          const moveX = relX * appConfig.magneticMaxOffsetPx * 2;
          const moveY = relY * appConfig.magneticMaxOffsetPx * 2;
          btn.style.setProperty('--mag-x', `${moveX.toFixed(2)}px`);
          btn.style.setProperty('--mag-y', `${moveY.toFixed(2)}px`);
        }, { passive: true });

        btn.addEventListener('pointerleave', () => {
          btn.style.setProperty('--mag-x', '0px');
          btn.style.setProperty('--mag-y', '0px');
        });
      });
    }

    return { init };
  })();


  /* ========================================================================
     11. Expertise Filter Controller
     ======================================================================== */
  const expertiseFilterController = (() => {
    function init() {
      const filterGroup = domUtils.qs('#expertise-filters');
      const indicator = domUtils.qs('#expertise-filter-indicator');
      const statusEl = domUtils.qs('#expertise-status');
      const panels = domUtils.qsa('.domain-panel', domUtils.qs('#expertise-grid'));
      const buttons = domUtils.qsa('.filter-btn', filterGroup);

      if (!filterGroup || !buttons.length || !panels.length) return;

      function applyFilter(filterValue) {
        let visibleDomains = 0;
        let visibleTechCount = 0;

        buttons.forEach((btn) => {
          const isSelected = btn.dataset.filter === filterValue;
          btn.classList.toggle('is-active', isSelected);
          btn.setAttribute('aria-pressed', String(isSelected));
          if (isSelected) {
            domUtils.positionSlidingIndicator(indicator, btn, filterGroup);
          }
        });

        panels.forEach((panel) => {
          const matches = filterValue === 'all' || panel.dataset.domain === filterValue;
          panel.hidden = !matches;
          panel.classList.remove('is-filtering-in');
          if (matches) {
            visibleDomains += 1;
            visibleTechCount += domUtils.qsa('.tech-card', panel).length;
            if (!motionManager.prefersReducedMotion()) {
              void panel.offsetWidth;
              panel.classList.add('is-filtering-in');
            }
          }
        });

        if (statusEl) {
          const domainLabel = visibleDomains === 1 ? 'category' : 'categories';
          statusEl.textContent = `Showing ${visibleDomains} ${domainLabel} · ${visibleTechCount} capabilities`;
        }
      }

      buttons.forEach((btn, index) => {
        btn.addEventListener('click', () => applyFilter(btn.dataset.filter));
        btn.addEventListener('keydown', (event) => {
          let nextIdx = null;
          if (event.key === 'ArrowRight') nextIdx = (index + 1) % buttons.length;
          if (event.key === 'ArrowLeft') nextIdx = (index - 1 + buttons.length) % buttons.length;
          if (event.key === 'Home') nextIdx = 0;
          if (event.key === 'End') nextIdx = buttons.length - 1;
          if (nextIdx !== null) {
            event.preventDefault();
            buttons[nextIdx].focus();
            applyFilter(buttons[nextIdx].dataset.filter);
          }
        });
      });

      const initialBtn = domUtils.qs('.filter-btn.is-active', filterGroup) || buttons[0];
      domUtils.positionSlidingIndicator(indicator, initialBtn, filterGroup);

      window.addEventListener('resize', domUtils.debounce(() => {
        const activeBtn = domUtils.qs('.filter-btn.is-active', filterGroup) || buttons[0];
        domUtils.positionSlidingIndicator(indicator, activeBtn, filterGroup);
      }, 120), { passive: true });
    }

    return { init };
  })();


  /* ========================================================================
     12. Project Data Registry
     ======================================================================== */
  const projectDataRegistry = Object.freeze({
    evirag: {
      number: 'PROJECT 01',
      title: 'EviRAG — Evidence-Aware Retrieval-Augmented Generation Platform',
      focus: 'Generative AI & Backend Architecture',
      status: 'Ongoing Final Year Project · Research-Oriented Development',
      overview: 'EviRAG is a web-based multi-agent Retrieval-Augmented Generation platform engineered to improve evidence coverage, verify citations and reduce unsupported model outputs. Rather than relying on single-pass vector lookup, the architecture couples dual indexing, hybrid retrieval, cross-encoder re-ranking and Natural Language Inference (NLI) evidence checking.',
      problem: 'Conventional RAG pipelines frequently return partially relevant chunks, miss exact lexical matches, cite passages that fail to support individual claims or generate answers with insufficient source grounding—while leaving limited trace visibility for system administrators.',
      objective: 'Design a modular multi-agent verification pipeline that systematically retrieves complementary semantic and lexical evidence, re-ranks candidates, checks entailment against citations, initiates targeted fallback retrieval when support is lacking and preserves an inspectable trace.',
      architectureStages: [
        {
          label: 'Document Ingestion',
          detail: 'Accepts source corpora, normalises text encoding and extracts structured document metadata for downstream indexing.'
        },
        {
          label: 'Text Processing',
          detail: 'Segments documents into coherent passages with boundary preservation to protect citation context.'
        },
        {
          label: 'Dual Indexing',
          detail: 'Populates parallel lexical (keyword) and dense semantic indexes so exact terms and conceptual phrasing remain searchable.'
        },
        {
          label: 'Hybrid Retrieval',
          detail: 'Queries both indexes simultaneously and merges candidate passages into a unified candidate pool.'
        },
        {
          label: 'Cross-Encoder Re-ranking',
          detail: 'Scores query-passage pairs jointly to refine contextual ordering before synthesis.'
        },
        {
          label: 'Evidence Verification (NLI)',
          detail: 'Runs Natural Language Inference checks for entailment, conflict or redundancy; triggers additional retrieval if evidence is insufficient.'
        },
        {
          label: 'Grounded Answer & Citations',
          detail: 'Generates an answer constrained to verified passages and attaches an auditable citation trace for administrative error investigation.'
        }
      ],
      technologies: [
        'Python',
        'Multi-Agent RAG',
        'Dual Indexing',
        'Hybrid Retrieval',
        'Cross-Encoder Re-ranking',
        'Natural Language Inference (NLI)',
        'Citation Traceability Layer',
        'Streamlit / Web Interface'
      ],
      considerations: [
        'Evidence coverage and sufficiency checks prior to final answer assembly.',
        'Dual semantic and keyword-based retrieval to balance conceptual recall with exact-term fidelity.',
        'Conflict and redundancy detection across retrieved source passages.',
        'Adaptive fallback retrieval loop when initial candidate passages lack NLI support.',
        'Persistent trace capture enabling administrative error investigation.'
      ],
      decisions: [
        'Separated retrieval, re-ranking and NLI verification into distinct pipeline responsibilities rather than overloading a single prompt.',
        'Paired lexical and semantic indexes instead of dense-only retrieval to safeguard technical terminology and identifiers.',
        'Included an explicit citation-audit trace layer to make verification decisions inspectable.'
      ],
      challenges: [
        'Balancing multi-stage verification thoroughness against end-to-end response latency.',
        'Handling contradictory or overlapping passages without discarding valid contextual nuance.',
        'Designing structured trace outputs that remain clear during administrative inspection.'
      ],
      takeaways: 'Building reliable Generative AI applications depends as much on retrieval discipline, deterministic verification gates and auditability as on the underlying language model.'
    },

    'sentiment-workflow': {
      number: 'PROJECT 02',
      title: 'Automated Sentiment & Customer Intelligence Workflow',
      focus: 'AI Automation & LLM Orchestration',
      status: 'Event-Driven Automation Architecture',
      overview: 'An event-driven automation workflow built using n8n, Groq LLM, Google Sheets and webhook triggers to ingest customer feedback, validate incoming payloads, classify sentiment into structured JSON and route analytical summaries automatically.',
      problem: 'Unstructured customer feedback arriving through disconnected channels often requires manual triage, creating inconsistent categorisation and delayed visibility into emerging operational concerns.',
      objective: 'Create a reliable, low-friction automation pipeline that validates incoming feedback events, applies structured LLM classification and persists predictable records ready for stakeholder review.',
      architectureStages: [
        {
          label: 'Webhook Trigger',
          detail: 'Receives incoming feedback events over HTTP webhooks as customer submissions arrive.'
        },
        {
          label: 'Input Validation',
          detail: 'Inspects required payload keys, trims malformed fields and filters incomplete submissions before model invocation.'
        },
        {
          label: 'LLM Classification',
          detail: 'Submits validated text to Groq-hosted LLM inference with schema constraints for sentiment and topic tagging.'
        },
        {
          label: 'Structured JSON Output',
          detail: 'Normalises model responses into deterministic JSON fields ready for downstream spreadsheet and routing nodes.'
        },
        {
          label: 'Google Sheets Persistence',
          detail: 'Appends classified feedback records and timestamps into a shared tracking workbook.'
        },
        {
          label: 'Summary Routing',
          detail: 'Dispatches structured summary notifications or follow-up alerts according to classification rules.'
        }
      ],
      technologies: [
        'n8n Workflow Orchestration',
        'Groq LLM',
        'Google Sheets',
        'Webhooks',
        'Structured JSON'
      ],
      considerations: [
        'Automated event-driven data ingestion with zero manual polling.',
        'Schema-enforced structured JSON output to protect downstream integrations.',
        'Input validation guards placed upstream of LLM API calls.',
        'Workflow reliability and predictable failure handling across external service steps.'
      ],
      decisions: [
        'Isolated validation logic prior to LLM classification to prevent empty or malformed payloads from reaching inference nodes.',
        'Used structured JSON contracts between workflow stages so spreadsheet persistence and summary routing remain decoupled.'
      ],
      challenges: [
        'Ensuring consistent JSON output formatting across varied customer writing styles.',
        'Designing clean routing branches so ambiguous or malformed inputs degrade gracefully.'
      ],
      takeaways: 'Reliable AI automation relies on deterministic validation boundaries and strict structured outputs rather than treating LLM responses as drop-in replacements for application logic.'
    },

    'healthcare-system': {
      number: 'PROJECT 03',
      title: 'Full-Stack Healthcare Appointment & Administration System',
      focus: 'Backend Systems & Database Design',
      status: 'Relational Full-Stack Web Platform',
      overview: 'A relational web platform implemented with PHP, MySQL, JavaScript, HTML5 and modular CSS3, coordinating patient appointment booking requests, status lifecycle tracking and an administrative approval console.',
      problem: 'Manual or fragmented clinic scheduling creates ambiguity between patient requests, approval states and staff oversight when no shared relational source of truth governs the booking lifecycle.',
      objective: 'Deliver a clear, database-backed appointment platform that preserves relational data integrity across patient submissions, status transitions and administrative reviews.',
      architectureStages: [
        {
          label: 'User Interface',
          detail: 'Responsive patient booking and status-checking interface crafted with semantic HTML5, modular CSS3 and client validation.'
        },
        {
          label: 'Application Logic',
          detail: 'Server-side PHP request handlers separating booking submission, status lookup and administrative actions.'
        },
        {
          label: 'Input Validation',
          detail: 'Server-side checks verifying schedule inputs, required identifiers and valid appointment state transitions.'
        },
        {
          label: 'Relational Database (MySQL)',
          detail: 'Normalised MySQL tables linking patients, appointment records and approval statuses with referential constraints.'
        },
        {
          label: 'Appointment Management',
          detail: 'Coordinates pending, approved and updated booking states consistently across views.'
        },
        {
          label: 'Administrative Console',
          detail: 'Dedicated operational view enabling administrators to review incoming requests and update appointment states.'
        }
      ],
      technologies: [
        'PHP',
        'MySQL',
        'JavaScript',
        'HTML5',
        'CSS3',
        'Relational Schema Design'
      ],
      considerations: [
        'Normalised relational database modelling to maintain consistent appointment state.',
        'Explicit appointment lifecycle transitions between submission and administrative action.',
        'Server-side input validation paired with accessible client feedback.',
        'Separation between patient-facing views and administrative management workflows.'
      ],
      decisions: [
        'Modelled appointment status as explicit relational state rather than free-form labels to safeguard query consistency.',
        'Enforced validation rules in PHP server handlers independently of browser-level JavaScript checks.'
      ],
      challenges: [
        'Keeping patient status visibility synchronised cleanly with administrative state updates.',
        'Structuring server-side PHP and modular CSS3 cleanly without relying on heavy external frameworks.'
      ],
      takeaways: 'Strong relational schema design and explicit state transitions simplify both user-facing workflows and administrative tooling.'
    },

    'time-tracker': {
      number: 'PROJECT 04',
      title: 'Cross-Platform Activity & Time-Tracking Suite',
      focus: 'Mobile & Desktop Engineering',
      status: 'Multi-Platform Application Suite',
      overview: 'A cross-platform productivity suite comprising a Flutter and Dart mobile application with persistent local state storage alongside a Python and SQLite desktop utility designed for structured deep-work activity tracking.',
      problem: 'Tracking focused study or engineering sessions consistently across both mobile and desktop environments often depends on bloated cloud tools when lightweight, offline-first local persistence is preferable.',
      objective: 'Build focused, maintainable mobile and desktop time-tracking clients tailored to each platform’s native strengths while ensuring reliable local persistence.',
      architectureStages: [
        {
          label: 'Flutter / Dart Mobile Client',
          detail: 'Responsive mobile interface built in Flutter/Dart for initiating, pausing and reviewing daily activity sessions.'
        },
        {
          label: 'Local State Management',
          detail: 'Predictable mobile state handling that preserves active and completed session state locally across app restarts.'
        },
        {
          label: 'Python Desktop Utility',
          detail: 'Lightweight Python desktop interface designed for uninterrupted deep-work session logging at the workstation.'
        },
        {
          label: 'SQLite Persistence Layer',
          detail: 'Embedded relational SQLite storage backing structured desktop activity logs without external database dependencies.'
        },
        {
          label: 'Structured Session Logs',
          detail: 'Clear chronological summaries allowing users to inspect time allocation across daily tasks.'
        }
      ],
      technologies: [
        'Flutter',
        'Dart',
        'Python',
        'SQLite',
        'Local State Management'
      ],
      considerations: [
        'Offline-first local persistence across both mobile storage and embedded SQLite.',
        'Structured time-session state transitions (start, stop, log) preventing corrupted durations.',
        'Maintainable separation between UI presentation and storage logic on both platforms.',
        'Usability tailored separately for compact touch screens and keyboard-driven desktop workflows.'
      ],
      decisions: [
        'Used embedded SQLite on desktop for structured relational querying without requiring background database services.',
        'Adopted local persistent state in Flutter so mobile sessions remain reliable without network connectivity.'
      ],
      challenges: [
        'Preserving clean timer state transitions when mobile lifecycle events interrupt an active session.',
        'Keeping data structures consistent in spirit across Dart mobile code and Python desktop code.'
      ],
      takeaways: 'Matching persistence technology and interface ergonomics to each device environment yields reliable software without unnecessary infrastructure complexity.'
    }
  });


  /* ========================================================================
     13. Project Filter & Carousel Controllers
     ======================================================================== */
  const carouselController = (() => {
    let trackEl = null;
    let prevBtn = null;
    let nextBtn = null;
    let dotsContainer = null;
    let counterEl = null;
    let visibleCards = [];
    let currentIndex = 0;
    let scrollRafPending = false;

    function padIndex(num) {
      return String(num).padStart(2, '0');
    }

    function getVisibleCards() {
      return domUtils.qsa('.project-card', trackEl).filter((card) => !card.hidden);
    }

    function rebuildDots() {
      if (!dotsContainer) return;
      domUtils.clearChildren(dotsContainer);
      visibleCards.forEach((_, idx) => {
        const dot = domUtils.createEl('button', {
          className: idx === currentIndex ? 'carousel-dot is-active' : 'carousel-dot',
          attrs: {
            type: 'button',
            'data-slide': idx,
            'aria-label': `Show project ${idx + 1} of ${visibleCards.length}`
          }
        });
        if (idx === currentIndex) {
          dot.setAttribute('aria-current', 'true');
        }
        dot.addEventListener('click', () => goToSlide(idx));
        dotsContainer.appendChild(dot);
      });
    }

    function updateControls() {
      const total = visibleCards.length;
      const safeIndex = total > 0 ? Math.min(currentIndex, total - 1) : 0;
      currentIndex = safeIndex;

      if (counterEl) {
        counterEl.textContent = total > 0
          ? `${padIndex(safeIndex + 1)} / ${padIndex(total)}`
          : '00 / 00';
      }

      if (prevBtn) {
        prevBtn.disabled = safeIndex <= 0 || total <= 1;
      }
      if (nextBtn) {
        nextBtn.disabled = safeIndex >= total - 1 || total <= 1;
      }

      const dots = domUtils.qsa('.carousel-dot', dotsContainer);
      dots.forEach((dot, idx) => {
        const active = idx === safeIndex;
        dot.classList.toggle('is-active', active);
        if (active) {
          dot.setAttribute('aria-current', 'true');
        } else {
          dot.removeAttribute('aria-current');
        }
      });
    }

    function goToSlide(index) {
      if (!trackEl || !visibleCards.length) return;
      const bounded = Math.max(0, Math.min(visibleCards.length - 1, index));
      currentIndex = bounded;
      const targetCard = visibleCards[bounded];
      const leftOffset = targetCard.offsetLeft - trackEl.offsetLeft;

      trackEl.scrollTo({
        left: Math.max(0, leftOffset),
        behavior: motionManager.prefersReducedMotion() ? 'auto' : 'smooth'
      });

      updateControls();
    }

    function syncIndexFromScroll() {
      scrollRafPending = false;
      if (!trackEl || !visibleCards.length) return;

      const trackLeft = trackEl.scrollLeft;
      let closestIdx = 0;
      let smallestDelta = Infinity;

      visibleCards.forEach((card, idx) => {
        const cardOffset = card.offsetLeft - trackEl.offsetLeft;
        const delta = Math.abs(cardOffset - trackLeft);
        if (delta < smallestDelta) {
          smallestDelta = delta;
          closestIdx = idx;
        }
      });

      if (closestIdx !== currentIndex) {
        currentIndex = closestIdx;
        updateControls();
      }
    }

    function refreshVisibleSlides() {
      visibleCards = getVisibleCards();
      currentIndex = 0;
      if (trackEl) {
        trackEl.scrollLeft = 0;
      }
      rebuildDots();
      updateControls();
    }

    function init() {
      trackEl = domUtils.qs('#project-carousel-track');
      prevBtn = domUtils.qs('#carousel-prev');
      nextBtn = domUtils.qs('#carousel-next');
      dotsContainer = domUtils.qs('#carousel-dots');
      counterEl = domUtils.qs('#carousel-counter');

      if (!trackEl) return;

      visibleCards = getVisibleCards();
      rebuildDots();
      updateControls();

      if (prevBtn) {
        prevBtn.addEventListener('click', () => goToSlide(currentIndex - 1));
      }
      if (nextBtn) {
        nextBtn.addEventListener('click', () => goToSlide(currentIndex + 1));
      }

      trackEl.addEventListener('scroll', () => {
        if (scrollRafPending) return;
        scrollRafPending = true;
        window.requestAnimationFrame(syncIndexFromScroll);
      }, { passive: true });

      trackEl.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowRight') {
          event.preventDefault();
          goToSlide(currentIndex + 1);
        } else if (event.key === 'ArrowLeft') {
          event.preventDefault();
          goToSlide(currentIndex - 1);
        } else if (event.key === 'Home') {
          event.preventDefault();
          goToSlide(0);
        } else if (event.key === 'End') {
          event.preventDefault();
          goToSlide(visibleCards.length - 1);
        }
      });

      window.addEventListener('resize', domUtils.debounce(updateControls, 140), { passive: true });
    }

    return { init, refreshVisibleSlides, goToSlide };
  })();

  const projectFilterController = (() => {
    function init() {
      const filterGroup = domUtils.qs('#project-filters');
      const indicator = domUtils.qs('#project-filter-indicator');
      const statusEl = domUtils.qs('#project-filter-status');
      const cards = domUtils.qsa('.project-card', domUtils.qs('#project-carousel-track'));
      const buttons = domUtils.qsa('.filter-btn', filterGroup);

      if (!filterGroup || !buttons.length || !cards.length) return;

      function applyFilter(filterKey) {
        let matchCount = 0;

        buttons.forEach((btn) => {
          const active = btn.dataset.filter === filterKey;
          btn.classList.toggle('is-active', active);
          btn.setAttribute('aria-pressed', String(active));
          if (active) {
            domUtils.positionSlidingIndicator(indicator, btn, filterGroup);
          }
        });

        cards.forEach((card) => {
          const categories = (card.dataset.categories || '').split(/\s+/);
          const matches = filterKey === 'all' || categories.includes(filterKey);
          card.hidden = !matches;
          if (matches) {
            matchCount += 1;
          }
        });

        carouselController.refreshVisibleSlides();

        if (statusEl) {
          const noun = matchCount === 1 ? 'project' : 'projects';
          statusEl.textContent = `Showing ${matchCount} featured ${noun}.`;
        }
      }

      buttons.forEach((btn, index) => {
        btn.addEventListener('click', () => applyFilter(btn.dataset.filter));
        btn.addEventListener('keydown', (event) => {
          let nextIdx = null;
          if (event.key === 'ArrowRight') nextIdx = (index + 1) % buttons.length;
          if (event.key === 'ArrowLeft') nextIdx = (index - 1 + buttons.length) % buttons.length;
          if (event.key === 'Home') nextIdx = 0;
          if (event.key === 'End') nextIdx = buttons.length - 1;
          if (nextIdx !== null) {
            event.preventDefault();
            buttons[nextIdx].focus();
            applyFilter(buttons[nextIdx].dataset.filter);
          }
        });
      });

      const initialBtn = domUtils.qs('.filter-btn.is-active', filterGroup) || buttons[0];
      domUtils.positionSlidingIndicator(indicator, initialBtn, filterGroup);

      window.addEventListener('resize', domUtils.debounce(() => {
        const activeBtn = domUtils.qs('.filter-btn.is-active', filterGroup) || buttons[0];
        domUtils.positionSlidingIndicator(indicator, activeBtn, filterGroup);
      }, 120), { passive: true });
    }

    return { init };
  })();


  /* ========================================================================
     14. Case-Study Modal Controller
     ======================================================================== */
  const caseStudyModalController = (() => {
    let dialogEl = null;
    let closeBtn = null;
    let bodyContainer = null;
    let triggerButton = null;

    function populateBulletList(listEl, items) {
      domUtils.clearChildren(listEl);
      items.forEach((entry) => {
        const li = domUtils.createEl('li', { text: entry });
        listEl.appendChild(li);
      });
    }

    function buildInteractiveArchitecture(stages) {
      const container = domUtils.qs('#modal-architecture-diagram');
      const readoutEl = domUtils.qs('#modal-stage-readout');
      if (!container || !readoutEl) return;

      domUtils.clearChildren(container);
      const nodesRow = domUtils.createEl('div', {
        className: 'modal-pipeline-nodes',
        attrs: { role: 'tablist', 'aria-label': 'Project architecture stages' }
      });

      function selectNode(idx) {
        const buttons = domUtils.qsa('.modal-stage-btn', nodesRow);
        buttons.forEach((btn, btnIdx) => {
          const active = btnIdx === idx;
          btn.classList.toggle('is-active', active);
          btn.setAttribute('aria-selected', String(active));
        });
        const stage = stages[idx];
        if (stage) {
          readoutEl.textContent = `${stage.label}: ${stage.detail}`;
        }
      }

      stages.forEach((stage, idx) => {
        const stageBtn = domUtils.createEl('button', {
          className: idx === 0 ? 'modal-stage-btn is-active' : 'modal-stage-btn',
          text: `${String(idx + 1).padStart(2, '0')} ${stage.label}`,
          attrs: {
            type: 'button',
            role: 'tab',
            'aria-selected': idx === 0 ? 'true' : 'false'
          }
        });

        stageBtn.addEventListener('click', () => selectNode(idx));
        stageBtn.addEventListener('keydown', (event) => {
          if (event.key === 'ArrowRight') {
            event.preventDefault();
            const next = (idx + 1) % stages.length;
            domUtils.qsa('.modal-stage-btn', nodesRow)[next].focus();
            selectNode(next);
          } else if (event.key === 'ArrowLeft') {
            event.preventDefault();
            const prev = (idx - 1 + stages.length) % stages.length;
            domUtils.qsa('.modal-stage-btn', nodesRow)[prev].focus();
            selectNode(prev);
          }
        });

        nodesRow.appendChild(stageBtn);

        if (idx < stages.length - 1) {
          const arrow = domUtils.createEl('span', {
            className: 'modal-stage-arrow',
            text: '→',
            attrs: { 'aria-hidden': 'true' }
          });
          nodesRow.appendChild(arrow);
        }
      });

      container.appendChild(nodesRow);
      selectNode(0);
    }

    function openCaseStudy(projectId, sourceEl) {
      const project = projectDataRegistry[projectId];
      if (!project || !dialogEl) return;

      triggerButton = sourceEl || document.activeElement;

      domUtils.qs('#modal-project-number').textContent = project.number;
      domUtils.qs('#modal-project-status').textContent = project.status;
      domUtils.qs('#modal-project-focus').textContent = project.focus;
      domUtils.qs('#modal-project-title').textContent = project.title;
      domUtils.qs('#modal-project-overview').textContent = project.overview;
      domUtils.qs('#modal-project-problem').textContent = project.problem;
      domUtils.qs('#modal-project-objective').textContent = project.objective;
      domUtils.qs('#modal-development-status').textContent = project.status;

      buildInteractiveArchitecture(project.architectureStages);
      populateBulletList(domUtils.qs('#modal-tech-list'), project.technologies);
      populateBulletList(domUtils.qs('#modal-considerations-list'), project.considerations);
      populateBulletList(domUtils.qs('#modal-decisions-list'), project.decisions);
      populateBulletList(domUtils.qs('#modal-challenges-list'), project.challenges);
      populateBulletList(domUtils.qs('#modal-takeaways-list'), [project.takeaways]);

      if (bodyContainer) {
        bodyContainer.scrollTop = 0;
      }

      document.body.classList.add('has-modal-open');

      if (typeof dialogEl.showModal === 'function') {
        if (!dialogEl.open) {
          dialogEl.showModal();
        }
      } else {
        dialogEl.setAttribute('open', '');
      }

      window.requestAnimationFrame(() => {
        dialogEl.classList.add('is-open');
        if (closeBtn) {
          closeBtn.focus();
        }
      });
    }

    function closeCaseStudy(restoreFocus = true) {
      if (!dialogEl) return;
      dialogEl.classList.remove('is-open');
      document.body.classList.remove('has-modal-open');

      if (typeof dialogEl.close === 'function' && dialogEl.open) {
        dialogEl.close();
      } else {
        dialogEl.removeAttribute('open');
      }

      if (restoreFocus && triggerButton && typeof triggerButton.focus === 'function') {
        triggerButton.focus();
      }
      triggerButton = null;
    }

    function handleDialogKeydown(event) {
      if (!dialogEl || !dialogEl.open) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        closeCaseStudy(true);
        return;
      }

      if (event.key === 'Tab') {
        const focusables = domUtils.getFocusableElements(dialogEl);
        if (!focusables.length) return;
        const firstEl = focusables[0];
        const lastEl = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === firstEl) {
          event.preventDefault();
          lastEl.focus();
        } else if (!event.shiftKey && document.activeElement === lastEl) {
          event.preventDefault();
          firstEl.focus();
        }
      }
    }

    function init() {
      dialogEl = domUtils.qs('#case-study-dialog');
      closeBtn = domUtils.qs('#modal-close-btn');
      bodyContainer = domUtils.qs('#case-dialog-body');
      const discussLink = domUtils.qs('#modal-discuss-link');
      const projectTrack = domUtils.qs('#project-carousel-track');

      if (!dialogEl) return;

      if (projectTrack) {
        projectTrack.addEventListener('click', (event) => {
          const btn = event.target.closest('.open-case-study');
          if (btn && btn.dataset.projectId) {
            openCaseStudy(btn.dataset.projectId, btn);
          }
        });
      }

      if (closeBtn) {
        closeBtn.addEventListener('click', () => closeCaseStudy(true));
      }

      if (discussLink) {
        discussLink.addEventListener('click', () => {
          closeCaseStudy(false);
        });
      }

      // Close on backdrop click (native <dialog> outer rect test)
      dialogEl.addEventListener('click', (event) => {
        if (event.target === dialogEl) {
          closeCaseStudy(true);
        }
      });

      dialogEl.addEventListener('cancel', (event) => {
        event.preventDefault();
        closeCaseStudy(true);
      });

      dialogEl.addEventListener('keydown', handleDialogKeydown);
    }

    return { init, openCaseStudy, closeCaseStudy };
  })();


  /* ========================================================================
     15. Engineering Approach Controller
     ======================================================================== */
  const approachController = (() => {
    const stagesData = {
      '01': {
        code: 'PHASE 01 // REQUIREMENTS ANALYSIS',
        title: 'Understand the Problem',
        body: 'Decompose functional expectations, operational constraints, edge cases and data boundaries before selecting frameworks or writing implementation code.',
        tags: ['Requirements Analysis', 'Constraint Mapping', 'Evidence-Grounded Scoping']
      },
      '02': {
        code: 'PHASE 02 // SYSTEM ARCHITECTURE',
        title: 'Design the Architecture',
        body: 'Establish clear separation of concerns, modular component interfaces and relational data integrity so each layer remains testable and extensible.',
        tags: ['Separation of Concerns', 'Modular Architecture', 'Data Integrity']
      },
      '03': {
        code: 'PHASE 03 // DISCIPLINED IMPLEMENTATION',
        title: 'Implement the Solution',
        body: 'Author readable, maintainable software under clean Git version control, pairing defensive input validation with clear internal module boundaries.',
        tags: ['Maintainable Code', 'Version Control', 'Responsible AI Development']
      },
      '04': {
        code: 'PHASE 04 // VERIFICATION & TESTING',
        title: 'Validate Behaviour',
        body: 'Inspect edge cases, database constraints, schema contracts and evidence-grounding checks so behaviour matches engineering specification.',
        tags: ['Testing & Validation', 'Evidence Verification', 'Schema Contracts']
      },
      '05': {
        code: 'PHASE 05 // ITERATIVE REFINEMENT',
        title: 'Optimise and Refine',
        body: 'Review performance bottlenecks, retrieval precision and code clarity, refining implementation choices based on observed system behaviour.',
        tags: ['Bottleneck Analysis', 'Query Refinement', 'Maintainability Review']
      }
    };

    function init() {
      const stepsContainer = domUtils.qs('#approach-steps');
      const nodeButtons = domUtils.qsa('.approach-node', stepsContainer);
      const sequenceCards = domUtils.qsa('.approach-card');
      const codeEl = domUtils.qs('#approach-detail-code');
      const titleEl = domUtils.qs('#approach-detail-title');
      const bodyEl = domUtils.qs('#approach-detail-body');
      const tagsList = domUtils.qs('#approach-detail-tags');

      if (!stepsContainer || !nodeButtons.length || !codeEl || !titleEl || !bodyEl || !tagsList) return;

      function activateStep(stepKey) {
        const data = stagesData[stepKey];
        if (!data) return;

        nodeButtons.forEach((btn) => {
          const active = btn.dataset.step === stepKey;
          btn.classList.toggle('is-active', active);
          btn.setAttribute('aria-selected', String(active));
        });

        sequenceCards.forEach((card) => {
          card.classList.toggle('is-highlighted', card.dataset.stepCard === stepKey);
        });

        codeEl.textContent = data.code;
        titleEl.textContent = data.title;
        bodyEl.textContent = data.body;

        domUtils.clearChildren(tagsList);
        data.tags.forEach((tag) => {
          tagsList.appendChild(domUtils.createEl('li', { text: tag }));
        });
      }

      nodeButtons.forEach((btn, idx) => {
        btn.addEventListener('click', () => activateStep(btn.dataset.step));
        btn.addEventListener('focus', () => activateStep(btn.dataset.step));
        btn.addEventListener('keydown', (event) => {
          let nextIdx = null;
          if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
            nextIdx = (idx + 1) % nodeButtons.length;
          } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
            nextIdx = (idx - 1 + nodeButtons.length) % nodeButtons.length;
          } else if (event.key === 'Home') {
            nextIdx = 0;
          } else if (event.key === 'End') {
            nextIdx = nodeButtons.length - 1;
          }
          if (nextIdx !== null) {
            event.preventDefault();
            nodeButtons[nextIdx].focus();
            activateStep(nodeButtons[nextIdx].dataset.step);
          }
        });
      });
    }

    return { init };
  })();


  /* ========================================================================
     16. Clipboard Controller
     ======================================================================== */
  const clipboardController = (() => {
    async function copyText(text) {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        try {
          await navigator.clipboard.writeText(text);
          return true;
        } catch (err) {
          // Fall through to legacy textarea selection copy
        }
      }

      try {
        const helper = document.createElement('textarea');
        helper.value = text;
        helper.setAttribute('readonly', '');
        helper.style.position = 'fixed';
        helper.style.opacity = '0';
        helper.style.pointerEvents = 'none';
        document.body.appendChild(helper);
        helper.select();
        const copied = document.execCommand('copy');
        document.body.removeChild(helper);
        return Boolean(copied);
      } catch (err) {
        return false;
      }
    }

    function init() {
      const copyBtn = domUtils.qs('#copy-email-btn');
      const copyStatus = domUtils.qs('#copy-status');
      const copyLabel = domUtils.qs('.copy-btn-label', copyBtn);
      let resetTimer = null;

      if (!copyBtn) return;

      copyBtn.addEventListener('click', async () => {
        const ok = await copyText(appConfig.contactEmail);
        if (ok) {
          copyBtn.classList.add('is-copied');
          if (copyLabel) copyLabel.textContent = 'Copied';
          if (copyStatus) copyStatus.textContent = `Copied ${appConfig.contactEmail} to clipboard.`;
          toastController.show(`Email copied: ${appConfig.contactEmail}`);

          if (resetTimer !== null) window.clearTimeout(resetTimer);
          resetTimer = window.setTimeout(() => {
            copyBtn.classList.remove('is-copied');
            if (copyLabel) copyLabel.textContent = 'Copy';
          }, 2200);
        } else {
          if (copyStatus) copyStatus.textContent = 'Unable to copy automatically. Please select the email link manually.';
          toastController.show('Unable to access clipboard automatically. Please copy the email link directly.', 'error');
        }
      });
    }

    return { init, copyText };
  })();


  /* ========================================================================
     17. Contact Form Controller
     ======================================================================== */
  const contactFormController = (() => {
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    let lastSubmittedAt = 0;
    let lastFormattedDraft = '';

    function setFieldState(fieldEl, errorEl, errorMessage) {
      if (!fieldEl || !errorEl) return true;
      const isValid = !errorMessage;
      fieldEl.classList.toggle('is-invalid', !isValid);
      fieldEl.setAttribute('aria-invalid', String(!isValid));
      errorEl.textContent = errorMessage || '';
      return isValid;
    }

    function validateField(fieldEl) {
      if (!fieldEl) return true;
      const value = fieldEl.value.trim();
      const name = fieldEl.name;

      if (name === 'fullName') {
        const errEl = domUtils.qs('#contact-name-error');
        if (!value) return setFieldState(fieldEl, errEl, 'Please enter your full name.');
        if (value.length < 2) return setFieldState(fieldEl, errEl, 'Name must be at least 2 characters.');
        return setFieldState(fieldEl, errEl, '');
      }

      if (name === 'emailAddress') {
        const errEl = domUtils.qs('#contact-email-error');
        if (!value) return setFieldState(fieldEl, errEl, 'Please provide your email address.');
        if (!emailPattern.test(value)) return setFieldState(fieldEl, errEl, 'Please enter a valid email address.');
        return setFieldState(fieldEl, errEl, '');
      }

      if (name === 'enquiryType') {
        const errEl = domUtils.qs('#contact-type-error');
        if (!value) return setFieldState(fieldEl, errEl, 'Please select an enquiry category.');
        return setFieldState(fieldEl, errEl, '');
      }

      if (name === 'subject') {
        const errEl = domUtils.qs('#contact-subject-error');
        if (!value) return setFieldState(fieldEl, errEl, 'Please add a short subject.');
        if (value.length < 3) return setFieldState(fieldEl, errEl, 'Subject must be at least 3 characters.');
        return setFieldState(fieldEl, errEl, '');
      }

      if (name === 'message') {
        const errEl = domUtils.qs('#contact-message-error');
        if (!value) return setFieldState(fieldEl, errEl, 'Please write a brief message outlining your enquiry.');
        if (value.length < appConfig.messageMinLength) {
          return setFieldState(fieldEl, errEl, `Please provide at least ${appConfig.messageMinLength} characters for context.`);
        }
        return setFieldState(fieldEl, errEl, '');
      }

      return true;
    }

    function buildFormattedEnquiry(payload) {
      const lines = [
        `Enquiry Type: ${payload.enquiryType}`,
        `From: ${payload.fullName} <${payload.emailAddress}>`,
        payload.organisation ? `Organisation: ${payload.organisation}` : null,
        '',
        payload.message
      ].filter((line) => line !== null);

      return {
        subject: `[${payload.enquiryType}] ${payload.subject}`,
        body: lines.join('\n')
      };
    }

    /**
     * Modular handoff function:
     * Opens the visitor's default email client with an encoded mailto URL.
     * To upgrade to a server-backed form API in future, swap this implementation
     * with an async fetch() call while keeping validation and payload untouched.
     */
    function dispatchEnquiry(payload) {
      const formatted = buildFormattedEnquiry(payload);
      lastFormattedDraft = `To: ${appConfig.contactEmail}\nSubject: ${formatted.subject}\n\n${formatted.body}`;

      const mailtoUrl = `mailto:${encodeURIComponent(appConfig.contactEmail)}`
        + `?subject=${encodeURIComponent(formatted.subject)}`
        + `&body=${encodeURIComponent(formatted.body)}`;

      window.location.href = mailtoUrl;
      return formatted;
    }

    function init() {
      const formEl = domUtils.qs('#contact-form');
      const nameInput = domUtils.qs('#contact-name');
      const emailInput = domUtils.qs('#contact-email');
      const orgInput = domUtils.qs('#contact-org');
      const typeSelect = domUtils.qs('#contact-type');
      const subjectInput = domUtils.qs('#contact-subject');
      const messageInput = domUtils.qs('#contact-message');
      const charCountEl = domUtils.qs('#message-char-count');
      const handoffBox = domUtils.qs('#form-handoff-box');
      const statusMessageEl = domUtils.qs('#form-status-message');
      const copyDraftBtn = domUtils.qs('#copy-enquiry-draft-btn');

      if (!formEl) return;

      const requiredFields = [nameInput, emailInput, typeSelect, subjectInput, messageInput];

      function updateCharCounter() {
        if (!messageInput || !charCountEl) return;
        const length = messageInput.value.length;
        charCountEl.textContent = `${length} / ${appConfig.messageMaxLength}`;
      }

      updateCharCounter();

      requiredFields.forEach((field) => {
        if (!field) return;
        field.addEventListener('blur', () => validateField(field));
        field.addEventListener('input', () => {
          if (field === messageInput) {
            updateCharCounter();
          }
          if (field.classList.contains('is-invalid')) {
            validateField(field);
          }
        });
      });

      if (copyDraftBtn) {
        copyDraftBtn.addEventListener('click', async () => {
          if (!lastFormattedDraft) return;
          const copied = await clipboardController.copyText(lastFormattedDraft);
          if (copied) {
            toastController.show('Formatted enquiry text copied to clipboard.');
          } else {
            toastController.show('Could not copy automatically. Please verify your email app draft.', 'error');
          }
        });
      }

      formEl.addEventListener('submit', (event) => {
        event.preventDefault();

        const now = Date.now();
        if (now - lastSubmittedAt < appConfig.submitCooldownMs) {
          toastController.show('Please wait a moment before preparing another draft.');
          return;
        }

        let firstInvalidField = null;
        requiredFields.forEach((field) => {
          const valid = validateField(field);
          if (!valid && !firstInvalidField) {
            firstInvalidField = field;
          }
        });

        if (firstInvalidField) {
          firstInvalidField.focus();
          toastController.show('Please review the highlighted fields before continuing.', 'error');
          return;
        }

        lastSubmittedAt = now;

        const payload = {
          fullName: nameInput.value.trim(),
          emailAddress: emailInput.value.trim(),
          organisation: orgInput ? orgInput.value.trim() : '',
          enquiryType: typeSelect.value.trim(),
          subject: subjectInput.value.trim(),
          message: messageInput.value.trim()
        };

        dispatchEnquiry(payload);

        if (handoffBox && statusMessageEl) {
          statusMessageEl.textContent = 'Email draft handed off to your default mail application. If your browser did not open a mail client, you can copy the formatted enquiry below.';
          handoffBox.hidden = false;
        }

        toastController.show('Opening your email application with your pre-filled draft.');
      });
    }

    return { init };
  })();


  /* ========================================================================
     18. Back-to-Top Controller
     ======================================================================== */
  const backToTopController = (() => {
    function init() {
      const btn = domUtils.qs('#back-to-top');
      if (!btn) return;

      const updateVisibility = () => {
        btn.hidden = window.scrollY < appConfig.backToTopThresholdPx;
      };

      updateVisibility();
      window.addEventListener('scroll', updateVisibility, { passive: true });

      btn.addEventListener('click', () => {
        window.scrollTo({
          top: 0,
          behavior: motionManager.prefersReducedMotion() ? 'auto' : 'smooth'
        });
      });
    }

    return { init };
  })();


  /* ========================================================================
     19. Application Initialisation and Cleanup
     ======================================================================== */
  const appLifecycle = (() => {
    function setDynamicCopyrightYear() {
      const yearEl = domUtils.qs('#copyright-year');
      if (yearEl) {
        yearEl.textContent = String(new Date().getFullYear());
      }
    }

    function safeInit(label, moduleInstance) {
      try {
        if (moduleInstance && typeof moduleInstance.init === 'function') {
          moduleInstance.init();
        }
      } catch (error) {
        console.error(`Failed to initialise ${label}:`, error);
      }
    }

    function initAll() {
      setDynamicCopyrightYear();

      safeInit('motionManager', motionManager);
      safeInit('toastController', toastController);
      safeInit('navigationController', navigationController);
      safeInit('scrollProgressController', scrollProgressController);
      safeInit('sectionObserver', sectionObserver);
      safeInit('ambientCanvasController', ambientCanvasController);
      safeInit('heroBlueprintController', heroBlueprintController);
      safeInit('spotlightTiltController', spotlightTiltController);
      safeInit('expertiseFilterController', expertiseFilterController);
      safeInit('carouselController', carouselController);
      safeInit('projectFilterController', projectFilterController);
      safeInit('caseStudyModalController', caseStudyModalController);
      safeInit('approachController', approachController);
      safeInit('clipboardController', clipboardController);
      safeInit('contactFormController', contactFormController);
      safeInit('backToTopController', backToTopController);

      window.addEventListener('pagehide', () => {
        ambientCanvasController.stop();
      });
    }

    return { initAll };
  })();

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', appLifecycle.initAll, { once: true });
  } else {
    appLifecycle.initAll();
  }
})();
