(() => {
  "use strict";

  // A classic deferred script also works when index.html is opened via file://.
  const root = document.documentElement;
  const findOne = (selector, parent = document) => parent.querySelector(selector);
  const findAll = (selector, parent = document) => Array.from(parent.querySelectorAll(selector));
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  const roles = [
    "AI Systems & Full-Stack Developer",
    "Freelance Consultant (UK Clients)",
    "Cybersecurity Practitioner (Foundational Track)",
    "Software Engineer"
  ];

  function makeElement(tag, className, content) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (content !== undefined) element.textContent = content;
    return element;
  }

  function readStored(key) {
    try { return window.localStorage.getItem(key); } catch { return null; }
  }

  function writeStored(key, value) {
    try { window.localStorage.setItem(key, value); } catch { /* The page also works in memory. */ }
  }

  function onMediaChange(query, listener) {
    if (query.addEventListener) query.addEventListener("change", listener);
    else query.addListener(listener);
  }

  function observeSize(elements, listener) {
    if ("ResizeObserver" in window) {
      const observer = new ResizeObserver(listener);
      elements.forEach(element => observer.observe(element));
    } else {
      window.addEventListener("resize", listener, { passive: true });
    }
  }

  let pausedByVisitor = readStored("ammar.portfolio.pause") === "true";
  const motionAllowed = () => !reduceMotion.matches && !pausedByVisitor;

  // 1. Motion preference, section reveals and the rotating hero headline.
  function setupMotion() {
    const toggle = findOne(".motion-toggle");
    function applyMotion() {
      root.classList.toggle("motion-off", !motionAllowed());
      toggle.setAttribute("aria-pressed", String(pausedByVisitor));
      const action = pausedByVisitor ? "Resume animations" : "Pause animations";
      toggle.setAttribute("aria-label", action);
      toggle.title = action;
      findOne("i", toggle).dataset.icon = pausedByVisitor ? "play" : "debug-pause";
      document.dispatchEvent(new Event("portfoliomotion"));
    }
    toggle.addEventListener("click", () => {
      pausedByVisitor = !pausedByVisitor;
      writeStored("ammar.portfolio.pause", String(pausedByVisitor));
      applyMotion();
    });
    onMediaChange(reduceMotion, applyMotion);
    applyMotion();
  }

  function setupReveals() {
    if (!("IntersectionObserver" in window)) return;
    const nodes = findAll(".reveal-up, .reveal-scale, .reveal-slide-left");
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("in-view");
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.06, rootMargin: "0px 0px 18px 0px" });
    nodes.forEach(node => {
      const siblings = Array.from(node.parentElement.children);
      const index = siblings.indexOf(node);
      node.style.setProperty("--reveal-delay", (Math.max(0, index) % 3) * 55 + "ms");
      node.classList.add("reveal-pending");
      observer.observe(node);
    });
    document.addEventListener("focusin", event => {
      const pending = event.target.closest(".reveal-pending");
      if (pending) pending.classList.add("in-view");
    });
  }

  function setupHero() {
    const hero = findOne(".hero");
    const text = findOne(".role-text");
    const holder = makeElement("span", "role-window");
    text.before(holder);
    holder.append(text);
    roles.forEach(role => {
      const measure = makeElement("span", "role-measure", role);
      measure.setAttribute("aria-hidden", "true");
      holder.append(measure);
    });
    findAll(".name-line").forEach(line => {
      const glint = makeElement("span", "name-glint");
      glint.setAttribute("aria-hidden", "true");
      Array.from(line.textContent.trim()).forEach((letter, index) => {
        const part = makeElement("span", "", letter);
        part.style.setProperty("--glint-delay", index * .13 + "s");
        glint.append(part);
      });
      line.append(glint);
    });

    let roleIndex = 0;
    let intervalId = 0;
    let inView = true;
    let activeAnimation;
    async function rotateRole() {
      if (!motionAllowed() || !inView || document.hidden) return;
      if (text.animate) {
        activeAnimation = text.animate(
          [{ opacity: 1, transform: "translateY(0)" }, { opacity: 0, transform: "translateY(-5px)" }],
          { duration: 145, easing: "ease-in", fill: "forwards" }
        );
        try { await activeAnimation.finished; } catch { return; }
        activeAnimation.cancel();
      }
      if (!motionAllowed() || !inView || document.hidden) return;
      roleIndex = (roleIndex + 1) % roles.length;
      text.textContent = roles[roleIndex];
      if (text.animate) activeAnimation = text.animate(
        [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "translateY(0)" }],
        { duration: 290, easing: "cubic-bezier(.16,1,.3,1)" }
      );
    }
    function updatePlayback() {
      window.clearInterval(intervalId);
      if (activeAnimation) activeAnimation.cancel();
      hero.classList.toggle("scene-idle", !inView || document.hidden);
      if (!motionAllowed()) {
        roleIndex = 0;
        text.textContent = roles[0];
      } else if (inView && !document.hidden) {
        intervalId = window.setInterval(rotateRole, 5200);
      }
    }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(entries => {
        inView = entries[0].isIntersecting;
        updatePlayback();
      }).observe(hero);
    }
    document.addEventListener("visibilitychange", updatePlayback);
    document.addEventListener("portfoliomotion", updatePlayback);
    updatePlayback();
  }

  // 2. Navigation, native scroll timeline fallback and mobile disclosure.
  function setupNavigation() {
    const nav = findOne("#site-nav");
    const menu = findOne(".menu-toggle");
    const links = findAll("a", nav);
    const contactLink = findOne(".nav-contact");
    const header = findOne(".site-header");
    const sections = links.map(link => findOne(link.hash));
    const bar = findOne(".reading-progress");
    const nativeTimeline = window.CSS && CSS.supports("animation-timeline", "scroll()");
    let activeIndex = -1;
    let frame = 0;

    function setMenu(open, restoreFocus = false) {
      menu.setAttribute("aria-expanded", String(open));
      menu.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
      findOne("i", menu).dataset.icon = open ? "close" : "menu";
      nav.classList.toggle("is-open", open);
      if (restoreFocus) menu.focus();
    }
    function updateSection() {
      frame = 0;
      const scrollable = Math.max(0, root.scrollHeight - window.innerHeight);
      const y = window.scrollY;
      const limit = header.offsetHeight + Math.min(150, window.innerHeight * .2);
      let next = 0;
      sections.forEach((section, index) => {
        if (section.getBoundingClientRect().top <= limit) next = index;
      });
      if (scrollable > 0 && y >= scrollable - 2) next = sections.length - 1;
      if (activeIndex !== next) {
        activeIndex = next;
        links.forEach((link, index) => {
          if (index === next) link.setAttribute("aria-current", "location");
          else link.removeAttribute("aria-current");
        });
        const isContact = next === links.length - 1;
        nav.classList.toggle("no-indicator", isContact);
        if (isContact) contactLink.setAttribute("aria-current", "location");
        else contactLink.removeAttribute("aria-current");
        nav.style.setProperty("--nav-index", String(Math.min(next, 3)));
      }
      if (!nativeTimeline) bar.style.setProperty("--progress", String(scrollable ? clamp(y / scrollable, 0, 1) : 0));
    }
    function scheduleUpdate() {
      if (!frame) frame = window.requestAnimationFrame(updateSection);
    }
    menu.addEventListener("click", () => setMenu(menu.getAttribute("aria-expanded") !== "true"));
    nav.addEventListener("click", event => { if (event.target.closest("a")) setMenu(false); });
    document.addEventListener("pointerdown", event => {
      if (!header.contains(event.target)) setMenu(false);
    });
    document.addEventListener("focusin", event => {
      if (!header.contains(event.target)) setMenu(false);
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && nav.classList.contains("is-open")) setMenu(false, true);
    });
    onMediaChange(window.matchMedia("(max-width: 740px)"), () => setMenu(false));
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });
    observeSize([document.body], scheduleUpdate);
    document.addEventListener("portfoliofilter", scheduleUpdate);
    updateSection();
  }

  // 3. Native touch scrolling, keyboard carousel and independent category filters.
  function animateFilter(element) {
    if (!motionAllowed() || !element.animate) return;
    element.animate(
      [{ opacity: .15, transform: "translate3d(0, 7px, 0)" }, { opacity: 1, transform: "translate3d(0, 0, 0)" }],
      { duration: 310, easing: "cubic-bezier(.16,1,.3,1)" }
    );
  }

  function bindFilters(group, onSelect) {
    const buttons = findAll("button", group);
    function select(value) {
      const selected = buttons.find(button => button.dataset.filter === value);
      if (!selected) return;
      buttons.forEach(button => button.setAttribute("aria-pressed", String(button === selected)));
      onSelect(value, selected.textContent.trim());
      document.dispatchEvent(new Event("portfoliofilter"));
    }
    group.addEventListener("click", event => {
      const button = event.target.closest("button[data-filter]");
      if (button && button.getAttribute("aria-pressed") !== "true") select(button.dataset.filter);
    });
    return select;
  }

  function setupProjects() {
    const track = findOne("#project-track");
    const cards = findAll("[data-project]", track);
    const empty = findOne("#project-empty");
    const range = findOne(".carousel-range");
    const feedback = findOne("#project-feedback");
    const previous = findOne('[data-step="-1"]');
    const next = findOne('[data-step="1"]');
    let items = cards.slice();
    let targetIndex = null;
    let settleTimer = 0;
    let frame = 0;

    function columns() {
      return Math.max(1, Number(getComputedStyle(track).getPropertyValue("--columns").trim()) || 1);
    }
    function currentIndex() {
      if (items.length < 2) return 0;
      const stride = items[1].offsetLeft - items[0].offsetLeft;
      return stride ? clamp(Math.round(track.scrollLeft / stride), 0, Math.max(0, items.length - columns())) : 0;
    }
    function updateControls() {
      frame = 0;
      const index = currentIndex();
      const count = items.length;
      const end = Math.min(index + columns(), count);
      const requested = targetIndex ?? index;
      previous.disabled = requested === 0;
      next.disabled = requested + columns() >= count;
      range.textContent = count ? (end === index + 1 ? String(end) : (index + 1) + "–" + end) + " / " + count : "0 / 0";
    }
    function scheduleControls() {
      if (!frame) frame = window.requestAnimationFrame(updateControls);
    }
    function settleAfterScroll() {
      window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(() => { targetIndex = null; updateControls(); }, 180);
      scheduleControls();
    }
    function moveTo(index) {
      if (!items.length) return;
      const destination = clamp(index, 0, Math.max(0, items.length - columns()));
      targetIndex = destination;
      settleAfterScroll();
      track.scrollTo({ left: items[destination].offsetLeft - items[0].offsetLeft, behavior: motionAllowed() ? "smooth" : "instant" });
      feedback.textContent = "Showing projects " + (destination + 1) + " to " + Math.min(destination + columns(), items.length) + " of " + items.length + ".";
    }

    bindFilters(findOne("#project-filters"), (value, label) => {
      targetIndex = null;
      items = cards.filter(card => value === "all" || card.dataset.categories.split(" ").includes(value));
      cards.forEach(card => { card.hidden = !items.includes(card); });
      track.hidden = items.length === 0;
      empty.hidden = items.length !== 0;
      if (items.length) {
        track.scrollTo({ left: 0, behavior: "instant" });
        items.forEach(animateFilter);
      } else animateFilter(empty);
      feedback.textContent = label + ". " + items.length + (items.length === 1 ? " project." : " projects.");
      updateControls();
    });
    previous.addEventListener("click", () => moveTo((targetIndex ?? currentIndex()) - 1));
    next.addEventListener("click", () => moveTo((targetIndex ?? currentIndex()) + 1));
    track.addEventListener("keydown", event => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const moves = { ArrowLeft: -1, ArrowRight: 1, Home: -items.length, End: items.length };
      if (!Object.hasOwn(moves, event.key)) return;
      event.preventDefault();
      if (document.activeElement !== track) track.focus({ preventScroll: true });
      moveTo((targetIndex ?? currentIndex()) + moves[event.key]);
    });
    track.addEventListener("scroll", settleAfterScroll, { passive: true });
    track.addEventListener("pointerdown", () => { targetIndex = null; }, { passive: true });
    observeSize([track], scheduleControls);
    updateControls();
  }

  function setupExpertise() {
    const cards = findAll("[data-skill]");
    const feedback = findOne("#skill-feedback");
    const select = bindFilters(findOne("#skill-filters"), (value, label) => {
      let count = 0;
      cards.forEach(card => {
        card.hidden = value !== "all" && card.dataset.skill !== value;
        if (!card.hidden) { count += 1; animateFilter(card); }
      });
      feedback.textContent = label + ". " + count + (count === 1 ? " expertise area." : " expertise areas.");
    });
    findOne("#security-link").addEventListener("click", () => select("security"));
  }

  // 4. Pointer effects write transform inputs at most once per animation frame.
  function bindPointerEffect(element, paint, reset) {
    let bounds;
    let frame = 0;
    let point;
    function clear() {
      window.cancelAnimationFrame(frame);
      frame = 0;
      bounds = null;
      reset();
    }
    element.addEventListener("pointermove", event => {
      if (!motionAllowed() || !finePointer.matches || event.pointerType === "touch") return;
      if (!bounds) bounds = element.getBoundingClientRect();
      point = { x: event.clientX, y: event.clientY };
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        const x = clamp(point.x - bounds.left, 0, bounds.width);
        const y = clamp(point.y - bounds.top, 0, bounds.height);
        paint(x, y, x / Math.max(1, bounds.width) - .5, y / Math.max(1, bounds.height) - .5);
      });
    }, { passive: true });
    element.addEventListener("pointerleave", clear);
    element.addEventListener("pointercancel", clear);
    window.addEventListener("scroll", () => { bounds = null; if (frame) clear(); }, { passive: true });
    document.addEventListener("portfoliomotion", clear);
  }

  function setupPointerEffects() {
    const scene = findOne(".hero-visual");
    const setPixels = (element, name, value) => element.style.setProperty(name, value.toFixed(2) + "px");
    bindPointerEffect(scene, (x, y, dx, dy) => {
      setPixels(scene, "--mesh-x", dx * 15);
      setPixels(scene, "--mesh-y", dy * 12);
      setPixels(scene, "--particle-x", -dx * 21);
      setPixels(scene, "--particle-y", -dy * 18);
    }, () => ["--mesh-x", "--mesh-y", "--particle-x", "--particle-y"].forEach(name => scene.style.removeProperty(name)));

    findAll(".project-card, .skill-card").forEach(card => {
      bindPointerEffect(card, (x, y, dx, dy) => {
        setPixels(card, "--mouse-x", x);
        setPixels(card, "--mouse-y", y);
        card.style.setProperty("--tilt-x", (-dy * 4).toFixed(2) + "deg");
        card.style.setProperty("--tilt-y", (dx * 5).toFixed(2) + "deg");
      }, () => ["--tilt-x", "--tilt-y", "--mouse-x", "--mouse-y"].forEach(name => card.style.removeProperty(name)));
    });
    findAll(".magnetic").forEach(button => {
      bindPointerEffect(button, (x, y, dx, dy) => {
        setPixels(button, "--magnet-x", dx * 7);
        setPixels(button, "--magnet-y", dy * 5);
      }, () => ["--magnet-x", "--magnet-y"].forEach(name => button.style.removeProperty(name)));
    });
  }

  // 5. Accessible case studies and deterministic, browser-local demonstrations.
  function makeDemoButton(label, onClick) {
    const button = makeElement("button", "", label);
    button.type = "button";
    button.addEventListener("click", onClick);
    return button;
  }

  function renderChoiceDemo(container, description, groupLabel, options) {
    container.append(makeElement("p", "demo-description", description));
    const controls = makeElement("div", "demo-options");
    controls.setAttribute("role", "group");
    controls.setAttribute("aria-label", groupLabel);
    const result = makeElement("p", "demo-result");
    result.setAttribute("role", "status");
    function choose(index) {
      Array.from(controls.children).forEach((button, position) => button.setAttribute("aria-pressed", String(position === index)));
      result.textContent = options[index][1];
    }
    options.forEach(([label], index) => controls.append(makeDemoButton(label, () => choose(index))));
    container.append(controls, result);
    choose(0);
  }

  function renderBooking(container) {
    container.append(makeElement("p", "demo-description", "Try the patient and administrator steps with a sample appointment."));
    const controls = makeElement("div", "demo-options");
    const status = makeElement("p", "demo-result");
    status.setAttribute("role", "status");
    const request = makeDemoButton("Request appointment", () => update("pending"));
    const approve = makeDemoButton("Approve as admin", () => update("approved"));
    const reset = makeDemoButton("Reset", () => update("new"));
    const messages = {
      new: "Patient view · Ready to request an appointment.",
      pending: "Patient view · Pending. The request is waiting for administrative review.",
      approved: "Patient view · Approved. The booking now shows the updated status."
    };
    function update(state) {
      request.disabled = state !== "new";
      approve.disabled = state !== "pending";
      reset.disabled = state === "new";
      status.textContent = messages[state];
    }
    controls.append(request, approve, reset);
    container.append(controls, status);
    update("new");
  }

  function renderTimer(container) {
    container.append(makeElement("p", "demo-description", "Time a focus session. This demo remembers it in this browser when local storage is available."));
    const clock = makeElement("output", "timer-readout");
    clock.setAttribute("aria-label", "Elapsed session time");
    clock.setAttribute("role", "timer");
    clock.setAttribute("aria-live", "off");
    const controls = makeElement("div", "demo-options");
    const feedback = makeElement("p", "demo-result");
    feedback.setAttribute("role", "status");
    const key = "ammar.portfolio.focusTimer";
    let state = renderTimer.session || { elapsed: 0, started: null };
    try {
      const saved = JSON.parse(readStored(key));
      if (saved && Number.isFinite(saved.elapsed) && saved.elapsed >= 0 &&
        (saved.started === null || (Number.isFinite(saved.started) && saved.started >= 0 && saved.started <= Date.now()))) state = saved;
    } catch { /* An old or unavailable record starts a fresh session. */ }
    let intervalId = 0;
    const elapsedTime = () => state.elapsed + (state.started === null ? 0 : Math.max(0, Date.now() - state.started));
    function display() {
      const total = Math.floor(elapsedTime() / 1000);
      const parts = [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60];
      clock.textContent = parts.map(part => String(part).padStart(2, "0")).join(":");
    }
    function sync() {
      window.clearInterval(intervalId);
      const running = state.started !== null;
      start.textContent = running ? "Pause session" : (state.elapsed ? "Resume session" : "Start session");
      reset.disabled = !running && state.elapsed === 0;
      feedback.textContent = running ? "Session running." : (state.elapsed ? "Session paused." : "Ready to focus.");
      renderTimer.session = state;
      writeStored(key, JSON.stringify(state));
      display();
      if (running) intervalId = window.setInterval(display, 500);
    }
    const start = makeDemoButton("Start session", () => {
      if (state.started === null) state.started = Date.now();
      else { state.elapsed = elapsedTime(); state.started = null; }
      sync();
    });
    const reset = makeDemoButton("Reset", () => { state = { elapsed: 0, started: null }; sync(); });
    controls.append(start, reset);
    container.append(clock, controls, feedback);
    sync();
    return () => window.clearInterval(intervalId);
  }

  const demos = {
    rag: {
      title: "Check a claim against a passage",
      render(container) {
        renderChoiceDemo(container, "Sample passage: “The lab opens at 09:00 on weekdays.” Choose a claim to see how an evidence check works.", "Sample claims", [
          ["09:00 on weekdays", "Supported · The passage explicitly gives 09:00 as the weekday opening time."],
          ["08:00 on weekdays", "Contradicted · The passage says 09:00. An answer claiming 08:00 needs correction."],
          ["Open on Sundays", "Insufficient evidence · The passage only covers weekdays. Retrieve a weekend source before answering."]
        ]);
      }
    },
    sentiment: {
      title: "Route a sample review",
      render(container) {
        renderChoiceDemo(container, "Choose a sample to follow its route through the workflow. The labels here are pre-set for this walkthrough.", "Sample reviews", [
          ["“Quick and helpful”", "Positive · Log the review and sentiment in Google Sheets."],
          ["“It was fine”", "Neutral · Log the review for the next feedback summary."],
          ["“Still waiting for help”", "Negative · Log the review and queue a follow-up email."]
        ]);
      }
    },
    healthcare: { title: "Try an appointment request", render: renderBooking },
    tracker: { title: "Run a focus timer", render: renderTimer }
  };

  function setupCaseStudies() {
    const dialog = findOne("#case-dialog");
    if (typeof dialog.showModal !== "function") return; // Native details still expose every study.
    const track = findOne("#project-track");
    const close = findOne(".dialog-close", dialog);
    const body = findOne("#case-body", dialog);
    const demoBody = findOne("#demo-body", dialog);
    let opener;
    let cleanup;
    let closeTimer = 0;
    let pointerStart;
    findAll(".case-details", track).forEach(details => {
      const title = findOne("h3", details.closest("article")).textContent;
      const summary = findOne("summary", details);
      const trigger = makeElement("button", "case-trigger");
      trigger.type = "button";
      trigger.setAttribute("aria-haspopup", "dialog");
      trigger.setAttribute("aria-controls", dialog.id);
      trigger.setAttribute("aria-label", "View case study for " + title);
      trigger.append(...Array.from(summary.childNodes, node => node.cloneNode(true)));
      details.before(trigger);
      details.hidden = true;
    });

    function openProject(card) {
      const demo = demos[card.dataset.project];
      if (!demo || dialog.open) return;
      opener = findOne(".case-trigger", card);
      findOne("#case-title").textContent = findOne("h3", card).textContent;
      findOne("#case-intro").textContent = findOne(".project-copy > p:not(.category)", card).textContent;
      const study = findOne(".study-source", card).cloneNode(true);
      findAll("h4", study).forEach(heading => heading.replaceWith(makeElement("h3", "", heading.textContent)));
      body.replaceChildren(study);
      findOne("#demo-title").textContent = demo.title;
      demoBody.replaceChildren();
      cleanup = demo.render(demoBody);
      dialog.classList.remove("is-closing");
      dialog.showModal();
      dialog.scrollTop = 0;
      document.body.classList.add("dialog-open");
      close.focus({ preventScroll: true });
    }
    function requestClose() {
      if (!dialog.open || dialog.classList.contains("is-closing")) return;
      if (!motionAllowed()) { dialog.close(); return; }
      dialog.classList.add("is-closing");
      closeTimer = window.setTimeout(() => dialog.close(), 160);
    }
    track.addEventListener("pointerdown", event => {
      pointerStart = { x: event.clientX, y: event.clientY };
    }, { passive: true });
    track.addEventListener("pointercancel", () => { pointerStart = null; });
    track.addEventListener("click", event => {
      const card = event.target.closest("[data-project]");
      if (!card || event.target.closest("a, input, button:not(.case-trigger)")) return;
      if (event.detail && pointerStart && Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) > 9) return;
      const selected = window.getSelection();
      if (selected && !selected.isCollapsed && card.contains(selected.anchorNode)) return;
      event.preventDefault();
      openProject(card);
    });
    close.addEventListener("click", requestClose);
    dialog.addEventListener("cancel", event => { event.preventDefault(); requestClose(); });
    dialog.addEventListener("click", event => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) requestClose();
    });
    dialog.addEventListener("close", () => {
      window.clearTimeout(closeTimer);
      if (cleanup) cleanup();
      cleanup = null;
      dialog.classList.remove("is-closing");
      document.body.classList.remove("dialog-open");
      if (opener && opener.isConnected) opener.focus({ preventScroll: true });
    });
  }

  // 6. Clipboard and contact. The email app handles the actual send.
  async function copyText(value) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(value);
        return true;
      }
    } catch { /* Some local-file and embedded contexts only support the selection fallback. */ }
    const priorFocus = document.activeElement;
    const buffer = makeElement("textarea", "clipboard-buffer");
    buffer.value = value;
    buffer.readOnly = true;
    document.body.append(buffer);
    buffer.select();
    let copied = false;
    try { copied = document.execCommand("copy"); } catch { /* The caller offers manual copying. */ }
    buffer.remove();
    if (priorFocus instanceof HTMLElement) priorFocus.focus({ preventScroll: true });
    return copied;
  }

  function setupContact() {
    const form = findOne("#contact-form");
    const emailLink = findOne("#contact-email");
    const recipient = emailLink.textContent.trim();
    const copy = findOne("#copy-email");
    const copyFeedback = findOne("#copy-feedback");
    const feedback = findOne("#form-feedback");
    const recovery = findOne(".draft-recovery");
    const fields = Array.from(form.elements).filter(field => field.matches("input, textarea"));
    const touched = new Set();
    form.noValidate = true;
    copy.addEventListener("click", async () => {
      const ok = await copyText(recipient);
      copyFeedback.textContent = ok ? "Email address copied." : "Select the email address above and copy it.";
    });
    function errorFor(field) {
      const value = field.value.trim();
      if (!value) return { name: "Enter your name.", email: "Enter your email address.", brief: "Add a short project brief." }[field.name];
      if (field.name === "email" && field.validity.typeMismatch) return "Enter a valid email address.";
      if (field.name === "brief" && value.length < 10) return "Use at least 10 characters for your brief.";
      if (field.maxLength > 0 && value.length > field.maxLength) return "Use no more than " + field.maxLength + " characters.";
      return "";
    }
    function validate(field) {
      const error = errorFor(field);
      field.setAttribute("aria-invalid", String(Boolean(error)));
      document.getElementById(field.getAttribute("aria-describedby")).textContent = error;
      return !error;
    }
    fields.forEach(field => {
      field.addEventListener("blur", () => { touched.add(field); validate(field); });
      field.addEventListener("input", () => {
        if (touched.has(field) || field.value.length) validate(field);
        const manualCopy = recovery.querySelector("textarea");
        if (manualCopy) manualCopy.remove();
        recovery.hidden = true;
        feedback.textContent = "";
      });
    });
    function makeDraft() {
      return "Hello Ammar,\r\n\r\n" + form.elements.brief.value.trim() + "\r\n\r\n" +
        form.elements.name.value.trim() + "\r\nReply to: " + form.elements.email.value.trim();
    }
    form.addEventListener("submit", event => {
      event.preventDefault();
      const invalid = fields.filter(field => { touched.add(field); return !validate(field); });
      if (invalid.length) {
        recovery.hidden = true;
        feedback.textContent = "Please check the highlighted " + (invalid.length === 1 ? "field." : "fields.");
        invalid[0].focus();
        return;
      }
      const subject = "Portfolio enquiry from " + form.elements.name.value.trim();
      const query = new URLSearchParams({ subject, body: makeDraft() });
      const url = "mailto:" + recipient + "?" + query.toString().replace(/\+/g, "%20");
      recovery.hidden = false;
      feedback.textContent = "Your draft is ready. If your email app didn’t open, copy the enquiry and email it to Ammar.";
      window.location.assign(url);
    });
    findOne("#copy-draft").addEventListener("click", async () => {
      if (await copyText(makeDraft())) {
        feedback.textContent = "Enquiry copied. Paste it into a message to " + recipient + ".";
      } else {
        const manual = makeElement("textarea");
        manual.setAttribute("aria-label", "Enquiry text for manual copying");
        manual.readOnly = true;
        manual.value = makeDraft();
        const earlier = recovery.querySelector("textarea");
        if (earlier) earlier.remove();
        recovery.append(manual);
        manual.focus();
        manual.select();
        feedback.textContent = "Your enquiry is selected. Use your device’s Copy command.";
      }
    });
  }

  // 7. Original canvas artwork. Rasterise on size changes; pointer motion moves the cached layers.
  const fullTurn = Math.PI * 2;

  function prepareCanvas(canvas) {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return null;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const bufferWidth = Math.max(1, Math.round(width * ratio));
    const bufferHeight = Math.max(1, Math.round(height * ratio));
    if (canvas.dataset.drawn && canvas.width === bufferWidth && canvas.height === bufferHeight) return null;
    const context = canvas.getContext("2d");
    if (!context) return null;
    canvas.width = bufferWidth;
    canvas.height = bufferHeight;
    canvas.dataset.drawn = "true";
    context.setTransform(bufferWidth / width, 0, 0, bufferHeight / height, 0, 0);
    return { context, width, height };
  }

  function seededRandom(seed) {
    let state = seed;
    return () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  function drawPath(context, points, colour, weight = 1, fill = null) {
    context.beginPath();
    context.moveTo(points[0][0], points[0][1]);
    points.slice(1).forEach(point => context.lineTo(point[0], point[1]));
    if (fill) { context.closePath(); context.fillStyle = fill; context.fill(); }
    if (colour) { context.strokeStyle = colour; context.lineWidth = weight; context.stroke(); }
  }

  function drawDot(context, x, y, radius, colour) {
    context.fillStyle = colour;
    context.beginPath();
    context.arc(x, y, radius, 0, fullTurn);
    context.fill();
  }

  function drawNetwork(canvas) {
    const surface = prepareCanvas(canvas);
    if (!surface) return;
    const { context, width, height } = surface;
    const random = seededRandom(5764);
    const count = width > 340 ? 76 : 45;
    const stars = Array.from({ length: count }, () => ({
      x: random() * width, y: random() * height * .92, size: .35 + random() * .9
    }));
    const distance = Math.min(width, height) * .19;
    stars.forEach((star, index) => {
      for (let otherIndex = index + 1; otherIndex < stars.length; otherIndex += 1) {
        const neighbour = stars[otherIndex];
        const length = Math.hypot(star.x - neighbour.x, star.y - neighbour.y);
        if (length > distance) continue;
        const alpha = (1 - length / distance) * .31;
        drawPath(context, [[star.x, star.y], [neighbour.x, neighbour.y]], "rgba(114,182,224," + alpha + ")", .7);
      }
      drawDot(context, star.x, star.y, star.size, index % 4 ? "#6599bb8c" : "#a2c8efb0");
      if (index % 17 === 0) {
        drawPath(context, [[star.x - 2.4, star.y], [star.x + 2.4, star.y]], "#75b8e576", .7);
        drawPath(context, [[star.x, star.y - 2.4], [star.x, star.y + 2.4]], "#75b8e576", .7);
      }
    });
  }

  function normalise(vector) {
    const length = Math.hypot(...vector) || 1;
    return vector.map(component => component / length);
  }

  function cross(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }

  function knotCentre(t) {
    const radial = 1.42 + .57 * Math.cos(3 * t);
    return [radial * Math.cos(2 * t), radial * Math.sin(2 * t), .86 * Math.sin(3 * t)];
  }

  function meshView(point) {
    const [x, y, z] = point;
    const azimuth = -.57;
    const elevation = .6;
    const roll = -.16;
    const ax = x * Math.cos(azimuth) - y * Math.sin(azimuth);
    const ay = x * Math.sin(azimuth) + y * Math.cos(azimuth);
    const by = ay * Math.cos(elevation) - z * Math.sin(elevation);
    const bz = ay * Math.sin(elevation) + z * Math.cos(elevation);
    return [ax * Math.cos(roll) + bz * Math.sin(roll), by, -ax * Math.sin(roll) + bz * Math.cos(roll)];
  }

  function buildMesh() {
    const rings = 184;
    const sides = 32;
    const vertices = [];
    const faces = [];
    const bounds = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
    for (let ring = 0; ring < rings; ring += 1) {
      const t = ring / rings * fullTurn;
      const centre = knotCentre(t);
      const after = knotCentre(t + .001);
      const tangent = normalise(after.map((component, axis) => component - centre[axis]));
      const normal = normalise(cross(tangent, [0, 0, 1]));
      const binormal = cross(tangent, normal);
      for (let side = 0; side < sides; side += 1) {
        const angle = side / sides * fullTurn + .17 * Math.sin(t * 3);
        const outward = normal.map((component, axis) => component * Math.cos(angle) + binormal[axis] * Math.sin(angle));
        const radius = .37 + .045 * Math.sin(t * 3 + .55);
        const position = meshView(centre.map((component, axis) => component + outward[axis] * radius));
        const perspective = 6.8 / (6.8 - position[2] * .44);
        const x = position[0] * perspective;
        const y = -position[1] * perspective;
        const viewNormal = meshView(outward);
        vertices.push({ x, y, z: position[2], normal: viewNormal, ring, side });
        bounds.left = Math.min(bounds.left, x);
        bounds.right = Math.max(bounds.right, x);
        bounds.top = Math.min(bounds.top, y);
        bounds.bottom = Math.max(bounds.bottom, y);
      }
    }
    for (let ring = 0; ring < rings; ring += 1) {
      const nextRing = (ring + 1) % rings;
      for (let side = 0; side < sides; side += 1) {
        const nextSide = (side + 1) % sides;
        const corners = [vertices[ring * sides + side], vertices[nextRing * sides + side], vertices[nextRing * sides + nextSide], vertices[ring * sides + nextSide]];
        const depth = corners.reduce((total, corner) => total + corner.z, 0) * .25;
        faces.push({ corners, depth });
      }
    }
    faces.sort((first, second) => first.depth - second.depth);
    return { faces, bounds };
  }

  function mixColour(first, second, amount) {
    return first.map((channel, index) => Math.round(channel + (second[index] - channel) * amount));
  }

  function rgb(channels) { return "rgb(" + channels.join(",") + ")"; }

  let meshGeometry;
  function drawMesh(canvas) {
    const surface = prepareCanvas(canvas);
    if (!surface) return;
    const { context, width, height } = surface;
    if (!meshGeometry) meshGeometry = buildMesh();
    const { faces, bounds } = meshGeometry;
    const spanX = bounds.right - bounds.left;
    const spanY = bounds.bottom - bounds.top;
    const scale = Math.min(width * .9 / (spanX * 1.14), height * .87 / spanY);
    const scaleX = scale * 1.14;
    const cx = width * .51;
    const cy = height * .465;
    const offsetX = cx - (bounds.left + bounds.right) * scaleX / 2;
    const offsetY = cy - (bounds.top + bounds.bottom) * scale / 2;

    context.save();
    context.translate(cx, cy);
    context.lineWidth = .7;
    context.strokeStyle = "#5399c33b";
    context.setLineDash([2, 5]);
    context.beginPath();
    context.ellipse(0, 2, width * .466, height * .264, -.39, 0, fullTurn);
    context.stroke();
    context.setLineDash([]);
    context.strokeStyle = "#7085d13a";
    context.beginPath();
    context.ellipse(0, 5, width * .429, height * .334, .36, 1.15, 4.7);
    context.stroke();
    context.restore();

    const cold = [67, 218, 250];
    const middle = [69, 156, 255];
    const violet = [178, 147, 255];
    const dark = [7, 17, 34];
    context.lineJoin = "round";
    faces.forEach(({ corners, depth }) => {
      const vertex = corners[0];
      const nx = (vertex.x - bounds.left) / spanX;
      const ny = (vertex.y - bounds.top) / spanY;
      const tint = clamp(.78 * nx + .32 * ny - .06, 0, 1);
      const colour = tint < .49 ? mixColour(cold, middle, tint / .49) : mixColour(middle, violet, (tint - .49) / .51);
      const [normalX, normalY, normalZ] = vertex.normal;
      const light = clamp(-.39 * normalX + .66 * normalY + .66 * normalZ, 0, 1);
      const depthLight = clamp((depth + 2.0) / 4, 0, 1);
      const rim = (1 - Math.min(1, Math.abs(normalZ))) ** 2;
      const surfaceLight = .09 + .23 * light + .16 * rim + .11 * depthLight;
      const wireLight = .43 + .43 * light + .22 * rim + .19 * depthLight;
      const fill = rgb(mixColour(dark, colour, surfaceLight));
      const filament = mixColour(colour, [202, 242, 255], .13 * light + .24 * rim);
      const wire = rgb(mixColour([14, 35, 58], filament, clamp(wireLight, 0, 1)));
      const points = corners.map(corner => [offsetX + corner.x * scaleX, offsetY + corner.y * scale]);
      drawPath(context, points, wire, .48, fill);
      drawPath(context, [points[0], points[1]], wire, vertex.side % 4 === 0 ? 1.08 : .67);
      drawPath(context, [points[0], points[3]], wire, vertex.ring % 4 === 0 ? .94 : .54);
      if (vertex.ring % 8 === 0 && vertex.side % 4 === 0 && normalZ > -.1) {
        const highlight = rgb(mixColour(colour, [211, 244, 255], .35 + .2 * light));
        drawDot(context, points[0][0], points[0][1], .74 + .31 * depthLight, highlight);
      }
    });
    const beacons = [[.09, .56], [.87, .24], [.83, .76]];
    beacons.forEach(([x, y], index) => {
      context.beginPath();
      context.arc(width * x, height * y, 3, 0, fullTurn);
      context.strokeStyle = index === 2 ? "#a193e66b" : "#65bfdb7a";
      context.lineWidth = .8;
      context.stroke();
      drawDot(context, width * x, height * y, 1.05, "#a8d9ee");
    });
    canvas.closest(".hero-visual").classList.add("has-mesh");
  }

  // Project drawings share a small plotting grid, then use domain-specific geometry.
  function drawDraftGrid(context, colour) {
    context.save();
    context.strokeStyle = colour;
    context.lineWidth = .55;
    context.beginPath();
    for (let x = -40; x <= 440; x += 19) { context.moveTo(x, -30); context.lineTo(x, 215); }
    for (let y = -21; y <= 220; y += 19) { context.moveTo(-60, y); context.lineTo(460, y); }
    context.stroke();
    const marks = [[22, 23], [378, 23], [22, 161], [378, 161]];
    marks.forEach(([x, y]) => {
      drawPath(context, [[x - 3, y], [x + 3, y]], "#a7c2dc55", .75);
      drawPath(context, [[x, y - 3], [x, y + 3]], "#a7c2dc55", .75);
    });
    context.restore();
  }

  function drawRagArt(context) {
    const cx = 204;
    const iso = (u, v, y) => [cx + u - v, y + (u + v) * .36];
    const line = (u, v, endU, endV, y, colour, weight) =>
      drawPath(context, [iso(u, v, y), iso(endU, endV, y)], colour, weight);
    context.setLineDash([2, 4]);
    drawPath(context, [[34, 125], [86, 105], [142, 124]], "#51b9d983", .8);
    drawPath(context, [[263, 82], [327, 57], [362, 70]], "#58bce08a", .8);
    context.setLineDash([]);
    for (let layer = 0; layer < 4; layer += 1) {
      const y = 119 - layer * 16;
      const extent = 46 - layer * 1.3;
      const corners = [[-extent, -extent], [extent, -extent], [extent, extent], [-extent, extent]].map(([u, v]) => iso(u, v, y));
      const lower = corners.map(([x, top]) => [x, top + 6]);
      drawPath(context, [corners[3], corners[2], corners[1], lower[1], lower[2], lower[3]], "#3e91b2", .85, "#0c364a");
      drawPath(context, corners, layer === 3 ? "#8be5ff" : "#42acd0", 1.25, layer === 3 ? "#164c63" : "#11394d");
      for (let step = -32; step <= 32; step += 8) {
        line(step, -extent, step, extent, y, "#74cae134", .65);
        line(-extent, step, extent, step, y, "#74cae134", .65);
      }
      corners.forEach(([x, top]) => drawDot(context, x, top, 1.7, "#a4eaff"));
    }
    const topY = 71;
    [24, 16].forEach(size => {
      const points = [[-size, -size], [size, -size], [size, size], [-size, size], [-size, -size]].map(([u, v]) => iso(u, v, topY));
      drawPath(context, points, "#92e5ff", .9);
    });
    [[-27, -26], [26, -15], [17, 25], [-8, 8]].forEach(([u, v]) => {
      const [x, y] = iso(u, v, topY);
      drawDot(context, x, y, 2.3, "#a8edff");
    });
    [34, 362].forEach((x, index) => drawDot(context, x, index ? 70 : 125, 2.1, "#75d4f4"));
  }

  function drawSentimentArt(context) {
    const start = 37;
    const end = 365;
    const layers = 29;
    const signal = (x, phase) => {
      const normal = (x - start) / (end - start);
      const envelope = Math.sin(Math.PI * normal) ** 1.28;
      return envelope * (Math.sin(normal * 12.1 - 1.6 + phase) * 32 + Math.sin(normal * 20.5 + phase * .55) * 11);
    };
    context.setLineDash([3, 5]);
    drawPath(context, [[25, 98], [378, 98]], "#c5afff66", .85);
    context.setLineDash([]);
    for (let layer = 0; layer < layers; layer += 1) {
      const depth = layer / (layers - 1);
      const points = [];
      for (let x = start; x <= end; x += 2) {
        const y = 99 + (depth - .5) * 28 + signal(x, (depth - .5) * 2.12);
        points.push([x, y]);
      }
      const tint = mixColour([88, 95, 172], [213, 172, 255], depth);
      drawPath(context, points, rgb(tint), layer % 7 === 0 ? 1.15 : .68);
    }
    [111, 225, 311].forEach(x => {
      const y = 113 + signal(x, 1.06);
      drawPath(context, [[x, y + 5], [x, 155]], "#bcb5ff50", .7);
      drawDot(context, x, y, 4, "#a88aff41");
      drawDot(context, x, y, 1.8, "#e8ceff");
    });
  }

  function drawHealthcareArt(context) {
    const card = (x, y, w, h, fill, edge) => {
      const points = [[x, y], [x + w, y - 6], [x + w, y + h - 6], [x, y + h]];
      drawPath(context, points, edge, 1.05, fill);
    };
    card(93, 44, 184, 91, "#0d322f", "#3e887c");
    card(106, 53, 184, 91, "#103b37", "#4a9e8d");
    card(120, 62, 184, 91, "#113d3c", "#85d6bb");
    for (let i = 0; i < 7; i += 1) drawPath(context, [[133 + i * 24, 87], [133 + i * 24, 139]], "#84cdaf2b", .7);
    [92, 105, 118, 131].forEach(y => drawPath(context, [[131, y], [293, y - 5]], "#84cdaf32", .7));
    [137, 144, 151].forEach((x, index) => drawDot(context, x, 73, 1.4, index === 0 ? "#9fe9cd" : "#51978b"));
    drawPath(context, [[267, 72], [288, 71]], "#87d0b8ab", 1);
    const waveform = [[130, 114], [154, 113], [162, 108], [170, 115], [181, 113], [191, 91], [199, 130], [210, 80], [221, 116], [229, 107], [237, 110], [252, 110], [261, 97], [267, 109], [291, 108]];
    drawPath(context, waveform, "#71e5c533", 5);
    drawPath(context, waveform, "#9bf6d9", 1.8);
    drawDot(context, 291, 108, 2, "#c5ffea");
    drawPath(context, [[52, 107], [68, 107], [82, 94], [97, 94]], "#78c4b170", .9);
    drawDot(context, 52, 107, 2, "#86cfbb");
    drawPath(context, [[305, 116], [327, 116], [337, 104], [358, 104]], "#78c4b170", .9);
    drawDot(context, 358, 104, 2, "#86cfbb");
  }

  function drawTrackerArt(context) {
    const cx = 202;
    const cy = 94;
    for (let i = 0; i < 60; i += 1) {
      const angle = i / 60 * fullTurn - Math.PI / 2;
      const long = i % 5 === 0;
      const inner = long ? 56 : 60;
      drawPath(context, [[cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner], [cx + Math.cos(angle) * 65, cy + Math.sin(angle) * 65]], long ? "#ffcf98" : "#a98566", long ? 1.5 : .78);
    }
    [[48, .2, 4.98, "#f6b679"], [40, 3.25, 7.58, "#eb9662"], [32, -1.1, 2.8, "#ac8be1"]].forEach(([r, start, end, colour]) => {
      context.lineWidth = 3;
      context.strokeStyle = "#644d42";
      context.beginPath(); context.arc(cx, cy, r, 0, fullTurn); context.stroke();
      context.strokeStyle = colour;
      context.beginPath(); context.arc(cx, cy, r, start, end); context.stroke();
      drawDot(context, cx + Math.cos(end) * r, cy + Math.sin(end) * r, 2.8, "#ffe2bb");
    });
    drawPath(context, [[cx, cy], [cx + 16, cy - 21]], "#ffe1b8", 1.4);
    drawDot(context, cx, cy, 2.2, "#ffe1b8");
    [[65, 84, 114], [286, 109, 343]].forEach(([left, y, right]) => {
      drawPath(context, [[left, y], [right, y]], "#dea57871", .75);
      drawDot(context, left, y, 1.5, "#ecc797");
    });
  }

  function drawProjectArt(canvas) {
    const surface = prepareCanvas(canvas);
    if (!surface) return;
    const { context, width, height } = surface;
    const scale = Math.min(width / 400, height / 185);
    context.translate((width - 400 * scale) / 2, (height - 185 * scale) / 2);
    context.scale(scale, scale);
    drawDraftGrid(context, "#a0cbe11a");
    const illustrations = { rag: drawRagArt, sentiment: drawSentimentArt, healthcare: drawHealthcareArt, tracker: drawTrackerArt };
    illustrations[canvas.dataset.art](context);
  }

  function setupArtwork() {
    const mesh = findOne("#mesh-art");
    const network = findOne("#network-art");
    const thumbnails = findAll("canvas[data-art]");
    let timer = 0;
    function drawAll() {
      drawNetwork(network);
      drawMesh(mesh);
      thumbnails.forEach(drawProjectArt);
    }
    function scheduleDraw() {
      window.clearTimeout(timer);
      timer = window.setTimeout(drawAll, 90);
    }
    drawAll();
    observeSize([mesh, ...thumbnails], scheduleDraw);
    window.addEventListener("resize", scheduleDraw, { passive: true });
    document.addEventListener("portfoliofilter", scheduleDraw);
  }

  root.classList.add("has-js");
  setupMotion();
  setupNavigation();
  setupReveals();
  setupHero();
  setupProjects();
  setupExpertise();
  setupCaseStudies();
  setupContact();
  setupPointerEffects();
  findOne("#copyright-year").textContent = String(new Date().getFullYear());
  window.requestAnimationFrame(setupArtwork);
})();
