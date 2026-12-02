// A ten-trial lexical decision task for the homepage.
(function () {
  const root = document.querySelector(".ldt");
  if (!root) return;

  const ITEMS = {
    ar: {
      word: ["كتاب", "شمس", "جبل", "سماء", "شجرة", "قهوة", "مطبخ", "رسالة"],
      nonword: ["مدرطة", "لافذة", "مفتاغ", "خديقة", "سحاضة", "فنحان", "طريخ", "بستاغ"],
    },
    en: {
      word: ["garden", "window", "coffee", "letter", "planet", "river", "candle", "ticket"],
      nonword: ["blick", "frome", "plunt", "drabe", "stelk", "morple", "grenth", "fesk"],
    },
  };
  const TRIALS = 10;
  // Fixation cross, then a forward mask, then the string: the masked-priming sequence.
  const FIXATION_MS = 400;
  const MASK_MS = 250;
  const FEEDBACK_MS = 320;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const stim = root.querySelector("#ldt-stim");
  const result = root.querySelector("#ldt-result");
  const startBtn = root.querySelector("#ldt-start");
  const answerBtns = root.querySelectorAll(".ldt-answer");
  const langBtns = root.querySelectorAll(".ldt-lang button");

  let lang = "ar";
  let trials = [];
  let index = 0;
  let shownAt = 0;
  let accepting = false;
  let log = [];
  let timer = null;

  function shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function buildTrials() {
    const half = TRIALS / 2;
    const words = shuffle(ITEMS[lang].word).slice(0, half).map((s) => ({ s, type: "word" }));
    const nonwords = shuffle(ITEMS[lang].nonword).slice(0, half).map((s) => ({ s, type: "nonword" }));
    return shuffle(words.concat(nonwords));
  }

  function setStim(text, isTarget, state) {
    stim.className = "ldt-stim";
    void stim.offsetWidth; // restart the CSS animation on every trial
    if (state) stim.classList.add(state);
    stim.textContent = text;
    if (isTarget && lang === "ar") {
      stim.setAttribute("lang", "ar");
      stim.setAttribute("dir", "rtl");
    } else {
      stim.removeAttribute("lang");
      stim.removeAttribute("dir");
    }
  }

  function showAnswers(on) {
    startBtn.hidden = on;
    answerBtns.forEach((b) => (b.hidden = !on));
  }

  function start() {
    clearTimeout(timer);
    trials = buildTrials();
    index = 0;
    log = [];
    result.hidden = true;
    showAnswers(true);
    answerBtns[0].focus();
    next();
  }

  function next() {
    accepting = false;
    setStim("+", false);
    timer = setTimeout(() => {
      setStim("#".repeat(trials[index].s.length + 1), false, "is-mask");
      timer = setTimeout(() => {
        setStim(trials[index].s, true, "is-in");
        shownAt = performance.now();
        accepting = true;
      }, MASK_MS);
    }, FIXATION_MS);
  }

  function respond(answer) {
    if (!accepting) return;
    accepting = false;
    const rt = performance.now() - shownAt;
    const correct = answer === trials[index].type;
    log.push({ rt, correct });
    stim.classList.remove("is-in");
    void stim.offsetWidth;
    stim.classList.add(correct ? "is-right" : "is-wrong");
    timer = setTimeout(() => {
      index += 1;
      if (index < trials.length) next();
      else finish();
    }, FEEDBACK_MS);
  }

  function finish() {
    const right = log.filter((t) => t.correct);
    const pool = right.length ? right : log;
    const mean = Math.round(pool.reduce((sum, t) => sum + t.rt, 0) / pool.length);
    setStim("", false);
    let html = `<strong id="ldt-score">${reduceMotion ? right.length : 0}/${TRIALS}</strong> right, ${mean} ms on average.`;
    if (lang === "ar") {
      html +=
        '<br><a href="https://doi.org/10.3758/s13428-026-03115-9">The Arabic Lexicon Project</a> has responses like yours for 10,000 words.';
    }
    result.innerHTML = html;
    result.hidden = false;
    countUp(right.length);
    startBtn.textContent = "Again";
    showAnswers(false);
    startBtn.focus();
  }

  function countUp(target) {
    if (reduceMotion || target === 0) return;
    const el = result.querySelector("#ldt-score");
    let n = 0;
    const step = () => {
      n += 1;
      el.textContent = `${n}/${TRIALS}`;
      if (n < target) setTimeout(step, 45);
    };
    setTimeout(step, 45);
  }

  // Shown once, when the box first scrolls into view: a mask that resolves into a prompt.
  function intro() {
    const prompt = lang === "ar" ? "كلمة؟" : "word?";
    setStim("#".repeat(prompt.length + 1), false, "is-mask");
    timer = setTimeout(() => setStim(prompt, lang === "ar", "is-in"), reduceMotion ? 0 : 500);
  }
  const box = root.getBoundingClientRect();
  if (box.top >= 0 && box.bottom <= window.innerHeight) {
    intro();
  } else if ("IntersectionObserver" in window) {
    const seen = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        seen.disconnect();
        if (!trials.length) intro();
      }
    }, { threshold: 0.6 });
    seen.observe(root);
  } else {
    intro();
  }

  startBtn.addEventListener("click", start);
  answerBtns.forEach((b) => b.addEventListener("click", () => respond(b.dataset.answer)));

  langBtns.forEach((b) =>
    b.addEventListener("click", () => {
      lang = b.dataset.lang;
      langBtns.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      clearTimeout(timer);
      accepting = false;
      trials = [];
      result.hidden = true;
      startBtn.textContent = "Start";
      intro();
      showAnswers(false);
    })
  );

  document.addEventListener("keydown", (e) => {
    if (!accepting || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target;
    if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
    // e.code works with any keyboard layout, including Arabic.
    if (e.code === "KeyF") respond("word");
    else if (e.code === "KeyJ") respond("nonword");
    else return;
    e.preventDefault();
  });
})();
