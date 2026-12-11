/*
  Calendrier de l'avent statique.
  Ce fichier gère la date actuelle, l'ouverture des cases,
  la sauvegarde dans localStorage et l'affichage de la modale.
*/

const ASSET_CONFIG = {
  background: "images/decor/fond.png",
  frame: "images/decor/cadre.png",
  lockedIcon: "images/decor/icone-verrouille.png",
  openedIcon: "images/decor/icone-ouverte.png",
  giftClosed: "images/gift/gift-close.png",
  giftAnimation: "images/gift/gift-animation.gif",
  giftOpen: "images/gift/gift-open.png",
};
const GIFT_ASSETS_BY_DAY = {
  24: {
    closed: "images/gift/gift-closed_24.png",
    animation: "images/gift/gift-animation_24.gif",
    open: "images/gift/gift-open_24.png",
  },
};

function getGiftAssets(dayNumber) {
  const specialAssets = GIFT_ASSETS_BY_DAY[dayNumber];
  return specialAssets || {
    closed: ASSET_CONFIG.giftClosed,
    animation: ASSET_CONFIG.giftAnimation,
    open: ASSET_CONFIG.giftOpen,
  };
}

const STORAGE_KEY = "calendrier-avent-ouvert-2026";
const WELCOME_STORAGE_KEY = "calendrier-avent-bienvenue-v1";
const CONTENT_PATH = "contenu.json";
const GIFT_ANIMATION_DURATION = 1450;
const SLIDE_ANIMATION_DURATION = 220;
const MUSIC_TRACKS = [
  "sons/music/Last Christmas (8-Bit Version).mp3",
  "sons/music/Let It Snow, Let It Snow, Let It Snow (8-Bit Version).mp3",
  "sons/music/The Christmas Song (Chestnuts Roasting on an Open Fire) (8-Bit Version).mp3",
];
function shuffleTrackIndices() {
  const indices = MUSIC_TRACKS.map((_, index) => index);
  for (let index = indices.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [indices[index], indices[randomIndex]] = [indices[randomIndex], indices[index]];
  }
  return indices;
}

let upcomingTrackIndices = shuffleTrackIndices();
const FOLEY_SOUNDS = {
  slide: new Audio("sons/foley/whoosh.mp3"),
  openGift: new Audio("sons/foley/open_gift.mp3"),
};
const DAYS = Array.from({ length: 24 }, (_, index) => index + 1);

const calendarEl = document.getElementById("calendar");
const previousCaseEl = document.getElementById("previous-case");
const nextCaseEl = document.getElementById("next-case");
const casePositionEl = document.getElementById("case-position");
const modalEl = document.getElementById("modal");
const modalContentEl = document.getElementById("modal-content");
const modalDayEl = document.getElementById("modal-day");
const welcomeTitleEl = document.getElementById("welcome-title");
const lockMessageEl = document.getElementById("lock-message");
const musicToggleEl = document.getElementById("music-toggle");
const devToolsEl = document.getElementById("dev-tools");
const devJumpFormEl = document.getElementById("dev-jump-form");
const devJumpDayEl = document.getElementById("dev-jump-day");
const devWelcomeEl = document.getElementById("dev-welcome");
const devResetEl = document.getElementById("dev-reset");
const gameOverlayEl = document.getElementById("game-overlay");
const gameFrameEl = document.getElementById("game-frame");
const fireworksCanvasEl = document.getElementById("fireworks");
const isLocalDevelopment = ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);
const isDeveloperMode = isLocalDevelopment;
const musicEl = new Audio();
musicEl.volume = 0.25;
let currentTrackIndex = upcomingTrackIndices.pop();

let contenuParJour = [];
let openDays = getStoredOpenDays();
let currentIndex = getInitialCaseIndex();
let isOpeningCase = false;
let isNavigating = false;
let swipeStart = null;
let suppressCaseClickUntil = 0;
let fireworksFrameId = null;

// --- Helpers ---------------------------------------------------------------

function getDateOverride() {
  if (!isLocalDevelopment) return null;

  const params = new URLSearchParams(window.location.search);
  const dateValue = params.get("date");

  if (!dateValue) return null;

  const parsed = new Date(dateValue + "T12:00:00");
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed;
}

function getCurrentLocalDate() {
  return getDateOverride() || new Date();
}

function getInitialCaseIndex() {
  const currentDay = getCurrentLocalDate().getDate();
  return Math.min(Math.max(currentDay, 1), DAYS.length) - 1;
}

function getLetterDate(dayNumber) {
  const monthName = "décembre";
  return `${dayNumber} ${monthName}`;
}

function getDateAtUnlock(dayNumber, baseDate = new Date()) {
  return new Date(baseDate.getFullYear(), 11, dayNumber, 0, 0, 0, 0);
}

function isUnlocked(dayNumber, baseDate = new Date()) {
  if (isDeveloperMode) {
    return true;
  }

  const currentYear = baseDate.getFullYear();
  const dateToUnlock = getDateAtUnlock(dayNumber, new Date(currentYear, 0, 1));
  return baseDate >= dateToUnlock && baseDate.getMonth() === 11;
}

function getStoredOpenDays() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];

    const today = new Date();
    const unlockedThrough = today.getMonth() === 11 ? today.getDate() : 0;
    return normalizeOpenDays(JSON.parse(raw)).filter((dayNumber) => dayNumber <= unlockedThrough);
  } catch (error) {
    return [];
  }
}

function saveOpenDays(days) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(days));
}

function updateMusicToggle() {
  const isPlaying = !musicEl.paused;
  const label = isPlaying ? "Mettre la musique en pause" : "Lancer ou reprendre la musique";
  musicToggleEl.classList.toggle("is-playing", isPlaying);
  musicToggleEl.setAttribute("aria-label", label);
  musicToggleEl.setAttribute("title", label);
  musicToggleEl.setAttribute("aria-pressed", String(isPlaying));
}

function playMusic() {
  musicEl.play().then(updateMusicToggle).catch(updateMusicToggle);
}

function playNextTrack() {
  if (upcomingTrackIndices.length === 0) {
    upcomingTrackIndices = shuffleTrackIndices();
    const lastIndex = upcomingTrackIndices.length - 1;
    if (upcomingTrackIndices.length > 1 && upcomingTrackIndices[lastIndex] === currentTrackIndex) {
      [upcomingTrackIndices[lastIndex], upcomingTrackIndices[lastIndex - 1]] = [
        upcomingTrackIndices[lastIndex - 1],
        upcomingTrackIndices[lastIndex],
      ];
    }
  }
  currentTrackIndex = upcomingTrackIndices.pop();
  musicEl.src = MUSIC_TRACKS[currentTrackIndex];
  playMusic();
}

musicEl.addEventListener("ended", playNextTrack);
musicEl.addEventListener("play", updateMusicToggle);
musicEl.addEventListener("pause", updateMusicToggle);
musicEl.src = MUSIC_TRACKS[currentTrackIndex];

function playFoley(sound) {
  sound.pause();
  sound.currentTime = 0;
  sound.play().catch(() => {});
}

musicToggleEl.addEventListener("click", () => {
  if (musicEl.paused) {
    playMusic();
  } else {
    musicEl.pause();
  }
});
musicToggleEl.addEventListener("pointerdown", () => {
  musicToggleEl.classList.remove("is-pressing-play", "is-pressing-stop");
  musicToggleEl.classList.add(musicEl.paused ? "is-pressing-play" : "is-pressing-stop");
});
["pointerup", "pointercancel", "pointerleave"].forEach((eventName) => {
  musicToggleEl.addEventListener(eventName, () => {
    musicToggleEl.classList.remove("is-pressing-play", "is-pressing-stop");
  });
});

function normalizeOpenDays(days) {
  return Array.from(new Set(days.map(Number).filter((value) => value >= 1 && value <= 24)));
}

function isDayOpen(dayNumber) {
  return openDays.includes(Number(dayNumber));
}

function setLockMessage(text) {
  lockMessageEl.textContent = text;
  lockMessageEl.classList.add("is-visible");

  clearTimeout(setLockMessage.timeoutId);
  setLockMessage.timeoutId = setTimeout(() => {
    lockMessageEl.classList.remove("is-visible");
    lockMessageEl.textContent = "";
  }, 1800);
}

function setCaseGift(button, image) {
  const gift = button.querySelector(".case-gift");
  if (gift) {
    gift.src = image;
  }
}

function createCase(dayNumber) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "case";
  button.dataset.day = String(dayNumber);

  const isOpen = isDayOpen(dayNumber);
  const unlocked = isUnlocked(dayNumber, getCurrentLocalDate());

  if (isOpen) {
    button.classList.add("is-opened");
  } else if (unlocked) {
    button.classList.add("is-unlocked");
  } else {
    button.classList.add("is-locked");
  }

  const inner = document.createElement("span");
  inner.className = "case-inner";

  const gift = document.createElement("img");
  gift.className = "case-gift";
  gift.alt = "";
  inner.appendChild(gift);

  const number = document.createElement("span");
  number.className = "case-number";
  number.textContent = dayNumber;
  inner.appendChild(number);

  if (!isOpen && unlocked) {
    button.setAttribute("title", `Ouvrir le ${getLetterDate(dayNumber)}`);
  } else if (!isOpen) {
    button.setAttribute("title", `Ouvert à partir du ${getLetterDate(dayNumber)}`);
  }

  button.appendChild(inner);
  const giftAssets = getGiftAssets(dayNumber);
  setCaseGift(button, isOpen ? giftAssets.open : giftAssets.closed);

  button.addEventListener("click", () => handleCaseClick(dayNumber, button));
  return button;
}

function updateCarouselControls() {
  previousCaseEl.disabled = currentIndex === 0 || isOpeningCase || isNavigating;
  nextCaseEl.disabled = currentIndex === DAYS.length - 1 || isOpeningCase || isNavigating;
}

function renderCalendar(entryDirection = 0) {
  const day = DAYS[currentIndex];
  const caseButton = createCase(day);
  const enteringClass = entryDirection > 0
    ? "is-entering-from-right"
    : entryDirection < 0
      ? "is-entering-from-left"
      : null;

  if (enteringClass) {
    caseButton.classList.add(enteringClass);
  }

  calendarEl.replaceChildren(caseButton);
  updateCarouselControls();
  casePositionEl.textContent = `${currentIndex + 1} / ${DAYS.length}`;
  if (isDeveloperMode) devJumpDayEl.value = String(day);

  if (enteringClass) {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (!caseButton.isConnected) {
          return;
        }

        caseButton.classList.add("is-entering");
        caseButton.classList.remove(enteringClass);

        setTimeout(() => {
          caseButton.classList.remove("is-entering");
          isNavigating = false;
          updateCarouselControls();
        }, SLIDE_ANIMATION_DURATION);
      });
    });
  }
}

function navigateToCase(index) {
  if (index < 0 || index >= DAYS.length || index === currentIndex || isOpeningCase || isNavigating) {
    return;
  }

  const direction = index > currentIndex ? 1 : -1;
  playFoley(FOLEY_SOUNDS.slide);
  const currentCase = calendarEl.querySelector(".case");
  isNavigating = true;
  updateCarouselControls();

  if (currentCase) {
    currentCase.classList.remove("is-dragging");
    currentCase.style.removeProperty("--swipe-offset");
    currentCase.classList.add(direction > 0 ? "is-swiping-out-left" : "is-swiping-out-right");
  }

  setTimeout(() => {
    currentIndex = index;
    renderCalendar(direction);
  }, SLIDE_ANIMATION_DURATION);
}

function findContentByDay(dayNumber) {
  return contenuParJour.find((item) => Number(item.jour) === Number(dayNumber));
}

function closeModal() {
  stopFireworks();
  modalEl.classList.remove("is-open");
  modalEl.classList.remove("is-welcome");
  modalEl.setAttribute("aria-hidden", "true");
  modalEl.setAttribute("aria-labelledby", "modal-title");
  welcomeTitleEl.hidden = true;
  modalContentEl.innerHTML = "";
}

function openGame(url) {
  gameFrameEl.hidden = false;
  gameFrameEl.src = url;
  gameOverlayEl.classList.add("is-open");
  gameOverlayEl.setAttribute("aria-hidden", "false");
  gameFrameEl.focus();
}

function showWelcomeMessage() {
  modalDayEl.hidden = true;
  welcomeTitleEl.hidden = false;
  modalEl.setAttribute("aria-labelledby", "welcome-title");
  const contentNode = document.createElement("div");
  contentNode.className = "modal-content-inner";

  const message = document.createElement("p");
  message.className = "modal-body";
  message.textContent = "Bienvenue dans ce petit calendrier de l'avent !\nEt oui, héhé, je vous ai concocté une nouvelle version un peu plus aboutie que celle de l'année dernière !\nPour commencer, vous pouvez constater une nouvelle disposition des cases. Il est désormais possible de naviguer avec les flèches ou en slidant avec le doigt.\nVous constaterez aussi un bouton Play/Pause à droite du titre pour satifaire vos oreille.\nJe vous souhaite un très bon mois de décembre !\n\nP.S. : N'hésitez pas à me faire des retours s'il y a des bugs.";

  contentNode.append(message);
  modalContentEl.replaceChildren(contentNode);
  modalEl.classList.add("is-welcome");
  modalEl.classList.add("is-open");
  modalEl.setAttribute("aria-hidden", "false");

  try {
    localStorage.setItem(WELCOME_STORAGE_KEY, "shown");
  } catch (error) {
    // Le message reste visible pour cette visite sans stockage local.
  }
}

function showWelcomeOnFirstVisit() {
  try {
    if (localStorage.getItem(WELCOME_STORAGE_KEY)) return;
  } catch (error) {
    // Affiche le message même si le stockage du navigateur est indisponible.
  }

  showWelcomeMessage();
}

function closeGame() {
  gameOverlayEl.classList.remove("is-open");
  gameOverlayEl.setAttribute("aria-hidden", "true");
  gameFrameEl.src = "about:blank";
  gameFrameEl.hidden = true;
}

function launchFireworks() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  if (fireworksFrameId !== null) window.cancelAnimationFrame(fireworksFrameId);

  const canvas = fireworksCanvasEl;
  const context = canvas.getContext("2d");
  if (!context) return;

  const width = window.innerWidth;
  const height = window.innerHeight;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  canvas.classList.add("is-active");
  document.body.classList.add("is-finale-active");

  const colors = ["#fff16b", "#ff4d6d", "#57f2b3", "#64c7ff", "#ff9f43", "#e987ff", "#ffffff"];
  const bursts = [
    { at: 0, x: 0.12, y: 0.26 }, { at: 170, x: 0.86, y: 0.24 },
    { at: 360, x: 0.5, y: 0.18 }, { at: 560, x: 0.28, y: 0.42 },
    { at: 760, x: 0.72, y: 0.4 }, { at: 960, x: 0.08, y: 0.62 },
    { at: 1160, x: 0.92, y: 0.62 }, { at: 1370, x: 0.5, y: 0.46 },
    { at: 1580, x: 0.18, y: 0.3 }, { at: 1790, x: 0.82, y: 0.3 },
    { at: 2000, x: 0.36, y: 0.2 }, { at: 2210, x: 0.64, y: 0.2 },
    { at: 2440, x: 0.25, y: 0.58 }, { at: 2670, x: 0.75, y: 0.58 },
    { at: 2900, x: 0.5, y: 0.32 }, { at: 3150, x: 0.12, y: 0.42 },
    { at: 3400, x: 0.88, y: 0.42 }, { at: 3700, x: 0.5, y: 0.56 },
    { at: 4050, x: 0.32, y: 0.3 }, { at: 4300, x: 0.68, y: 0.3 },
    { at: 4580, x: 0.5, y: 0.22 },
  ];
  const particles = [];
  const shockwaves = [];
  let startTime = null;
  let nextBurst = 0;
  const cycleDuration = 4800;

  function explode(burst) {
    const count = width < 500 ? 54 : 86;
    const centerX = width * burst.x;
    const centerY = height * burst.y;
    shockwaves.push({ x: centerX, y: centerY, radius: 2, life: 32, color: colors[nextBurst % colors.length] });
    for (let index = 0; index < count; index += 1) {
      const angle = (Math.PI * 2 * index) / count + (Math.random() - 0.5) * 0.12;
      const speed = 1.5 + Math.random() * 5.2;
      const life = 48 + Math.random() * 42;
      particles.push({
        x: centerX,
        y: centerY,
        velocityX: Math.cos(angle) * speed,
        velocityY: Math.sin(angle) * speed,
        life,
        maxLife: life,
        size: 1.5 + Math.random() * 2.8,
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }
    if (nextBurst === bursts.length - 1) {
      for (let index = 0; index < count; index += 1) {
        const angle = (Math.PI * 2 * index) / count;
        const speed = 3 + Math.random() * 5;
        particles.push({
          x: centerX,
          y: centerY,
          velocityX: Math.cos(angle) * speed,
          velocityY: Math.sin(angle) * speed,
          life: 100 + Math.random() * 30,
          maxLife: 130,
          size: 2.5 + Math.random() * 3,
          color: colors[index % colors.length],
        });
      }
    }
  }

  function animate(timestamp) {
    if (startTime === null) startTime = timestamp;
    let elapsed = timestamp - startTime;
    if (elapsed >= cycleDuration) {
      const completedCycles = Math.floor(elapsed / cycleDuration);
      startTime += completedCycles * cycleDuration;
      elapsed = timestamp - startTime;
      nextBurst = 0;
    }
    context.clearRect(0, 0, width, height);
    context.globalCompositeOperation = "lighter";

    while (nextBurst < bursts.length && elapsed >= bursts[nextBurst].at) {
      explode(bursts[nextBurst]);
      nextBurst += 1;
    }

    for (let index = shockwaves.length - 1; index >= 0; index -= 1) {
      const wave = shockwaves[index];
      wave.radius += 3.3;
      wave.life -= 1;
      if (wave.life <= 0) {
        shockwaves.splice(index, 1);
        continue;
      }
      context.globalAlpha = wave.life / 32;
      context.fillStyle = wave.color;
      const ringSize = Math.round(wave.radius / 4) * 4;
      const centerX = Math.round(wave.x / 4) * 4;
      const centerY = Math.round(wave.y / 4) * 4;
      for (let offset = -ringSize; offset <= ringSize; offset += 8) {
        context.fillRect(centerX + offset, centerY - ringSize, 4, 4);
        context.fillRect(centerX + offset, centerY + ringSize, 4, 4);
        context.fillRect(centerX - ringSize, centerY + offset, 4, 4);
        context.fillRect(centerX + ringSize, centerY + offset, 4, 4);
      }
    }

    for (let index = particles.length - 1; index >= 0; index -= 1) {
      const particle = particles[index];
      particle.x += particle.velocityX;
      particle.y += particle.velocityY;
      particle.velocityX *= 0.985;
      particle.velocityY = particle.velocityY * 0.985 + 0.045;
      particle.life -= 1;

      if (particle.life <= 0) {
        particles.splice(index, 1);
        continue;
      }

      context.globalAlpha = particle.life / particle.maxLife;
      context.fillStyle = particle.color;
      const pixelSize = Math.max(4, Math.round(particle.size / 4) * 4);
      const pixelX = Math.round(particle.x / 4) * 4;
      const pixelY = Math.round(particle.y / 4) * 4;
      context.fillRect(pixelX, pixelY, pixelSize, pixelSize);
    }

    context.globalAlpha = 1;
    context.globalCompositeOperation = "source-over";
    fireworksFrameId = window.requestAnimationFrame(animate);
  }

  fireworksFrameId = window.requestAnimationFrame(animate);
}

function stopFireworks() {
  if (fireworksFrameId !== null) {
    window.cancelAnimationFrame(fireworksFrameId);
    fireworksFrameId = null;
  }
  fireworksCanvasEl.classList.remove("is-active");
  document.body.classList.remove("is-finale-active");
  const context = fireworksCanvasEl.getContext("2d");
  if (context) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, fireworksCanvasEl.width, fireworksCanvasEl.height);
  }
}

async function typewriteModalText(root) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const textElements = Array.from(
    root.querySelectorAll(".modal-body:not(.modal-joke-answer)"),
  );

  for (const element of textElements) {
    const characters = Array.from(element.textContent);
    if (characters.length === 0) continue;

    element.setAttribute("aria-label", characters.join(""));
    const typedText = document.createTextNode("");
    element.replaceChildren(typedText);
    element.classList.add("is-typing");

    for (const character of characters) {
      if (!element.isConnected) return;
      typedText.data += character;
      const punctuationPause = /[,.!?;:]/.test(character) ? 125 : 24;
      await new Promise((resolve) => window.setTimeout(resolve, punctuationPause));
    }

    element.classList.remove("is-typing");
  }
}

function openModalForDay(dayNumber) {
  const content = findContentByDay(dayNumber);
  if (!content) {
    return;
  }

  welcomeTitleEl.hidden = true;
  modalEl.classList.toggle("is-final-day", dayNumber === 24);
  modalEl.setAttribute("aria-labelledby", "modal-title");
  const contentNode = document.createElement("div");
  contentNode.className = "modal-content-inner";
  modalDayEl.hidden = false;
  modalDayEl.textContent = `Jour ${dayNumber}`;

  const title = document.createElement("h2");
  title.id = "modal-title";
  title.className = "modal-title";
  title.textContent = content.titre || `Jour ${dayNumber}`;
  contentNode.appendChild(title);

  if (content.image) {
    const imageWrap = document.createElement("div");
    const img = document.createElement("img");
    img.className = "modal-image";
    img.src = content.image;
    img.alt = content.titre || `Image du jour ${dayNumber}`;
    img.loading = "lazy";
    img.onerror = () => {
      const fallback = document.createElement("div");
      fallback.className = "modal-fallback";
      fallback.textContent = "Image à venir\n✨";
      imageWrap.replaceChildren(fallback);
    };
    imageWrap.appendChild(img);
    contentNode.appendChild(imageWrap);
  }

  if (content.texte) {
    const text = document.createElement("p");
    text.className = "modal-body";
    text.textContent = content.texte;
    contentNode.appendChild(text);
  }

  if (content.reponse) {
    const answer = document.createElement("p");
    answer.className = "modal-body modal-joke-answer";
    answer.textContent = content.reponse;
    answer.tabIndex = 0;
    answer.setAttribute("role", "button");
    answer.setAttribute("aria-label", "Réponse de la blague, floutée. Appuyez pour la révéler.");
    answer.setAttribute("aria-pressed", "false");
    const revealAnswer = () => {
      if (answer.classList.contains("is-revealed")) return;
      answer.classList.add("is-revealed");
      answer.setAttribute("aria-pressed", "true");
      answer.setAttribute("aria-label", `Réponse : ${content.reponse}`);

      const accessibleAnswer = document.createElement("span");
      accessibleAnswer.className = "visually-hidden";
      accessibleAnswer.textContent = content.reponse;
      const animatedAnswer = document.createElement("span");
      animatedAnswer.className = "joke-answer-animation";
      animatedAnswer.setAttribute("aria-hidden", "true");
      let letterIndex = 0;
      Array.from(content.reponse).forEach((character) => {
        if (/\s/.test(character)) {
          animatedAnswer.appendChild(document.createTextNode(character));
          return;
        }
        const letter = document.createElement("span");
        letter.className = "joke-answer-letter";
        letter.textContent = character;
        letter.style.setProperty("--recompose-x", `${Math.round((Math.random() - 0.5) * 48)}px`);
        letter.style.setProperty("--recompose-y", `${Math.round((Math.random() - 0.5) * 36)}px`);
        letter.style.setProperty("--recompose-rotation", `${Math.round((Math.random() - 0.5) * 90)}deg`);
        letter.style.setProperty("--recompose-delay", `${letterIndex * 22}ms`);
        letterIndex += 1;
        animatedAnswer.appendChild(letter);
      });
      answer.replaceChildren(accessibleAnswer, animatedAnswer);
    };
    answer.addEventListener("click", revealAnswer, { once: true });
    answer.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        revealAnswer();
      }
    });
    contentNode.appendChild(answer);
  }

  if (content.lien) {
    const link = document.createElement("a");
    link.className = "modal-link";
    link.href = content.lien;
    const targetUrl = new URL(content.lien, window.location.href);
    const launchesGame = targetUrl.origin === window.location.origin && /(^|\/)jeux\.html$/.test(targetUrl.pathname);
    if (launchesGame) {
      link.classList.add("modal-link-game");
      link.setAttribute("aria-label", "Lancer le jeu");
    }
    link.addEventListener("click", (event) => {
      if (launchesGame) {
        event.preventDefault();
        link.classList.add("is-pressed");
        setTimeout(() => {
          link.classList.remove("is-pressed");
          openGame(targetUrl.href);
        }, 220);
      }
    });
    if (/^https?:\/\//i.test(content.lien)) {
      link.target = "_blank";
      link.rel = "noreferrer noopener";
    }
    link.textContent = launchesGame ? "Lancer le jeu" : content.type === "lien" ? "Jouer" : "Ouvrir le lien";
    contentNode.appendChild(link);
  }

  modalContentEl.replaceChildren(contentNode);
  modalEl.classList.remove("is-welcome");
  modalEl.classList.add("is-open");
  modalEl.setAttribute("aria-hidden", "false");
  typewriteModalText(contentNode);
  if (dayNumber === 24) launchFireworks();
}

function handleCaseClick(dayNumber, button) {
  if (isNavigating) {
    return;
  }

  if (Date.now() < suppressCaseClickUntil) {
    return;
  }

  if (isDayOpen(dayNumber)) {
    openModalForDay(dayNumber);
    return;
  }

  if (!isUnlocked(dayNumber, getCurrentLocalDate())) {
    setLockMessage(`Cette case s'ouvre le ${getLetterDate(dayNumber)}.`);
    return;
  }

  button.classList.add("is-opening");
  button.disabled = true;
  isOpeningCase = true;
  playFoley(FOLEY_SOUNDS.openGift);
  previousCaseEl.disabled = true;
  nextCaseEl.disabled = true;
  setCaseGift(button, getGiftAssets(dayNumber).animation);

  setTimeout(() => {
    if (!isDayOpen(dayNumber)) {
      openDays = normalizeOpenDays([...openDays, dayNumber]);
      if (!isDeveloperMode) saveOpenDays(openDays);
    }

    isOpeningCase = false;
    renderCalendar();
    openModalForDay(dayNumber);
  }, GIFT_ANIMATION_DURATION);
}

calendarEl.addEventListener("pointerdown", (event) => {
  if (event.pointerType === "touch" && !isNavigating && !isOpeningCase) {
    const target = event.target instanceof Element ? event.target.closest(".case") : null;
    if (target) {
      swipeStart = { x: event.clientX, y: event.clientY, button: target };
    }
  }
});

calendarEl.addEventListener("pointermove", (event) => {
  if (!swipeStart?.button || isNavigating || isOpeningCase) {
    return;
  }

  const deltaX = event.clientX - swipeStart.x;
  const deltaY = event.clientY - swipeStart.y;

  if (Math.abs(deltaY) > 12 && Math.abs(deltaY) > Math.abs(deltaX)) {
    swipeStart.button.classList.remove("is-dragging");
    swipeStart.button.style.removeProperty("--swipe-offset");
    swipeStart = null;
    return;
  }

  if (Math.abs(deltaX) < 4) {
    return;
  }

  event.preventDefault();
  const maxOffset = Math.min(140, window.innerWidth * 0.45);
  const swipeOffset = Math.max(-maxOffset, Math.min(maxOffset, deltaX));
  swipeStart.button.classList.add("is-dragging");
  swipeStart.button.style.setProperty("--swipe-offset", `${swipeOffset}px`);
});

calendarEl.addEventListener("pointerup", (event) => {
  if (!swipeStart) {
    return;
  }

  const gesture = swipeStart;
  const deltaX = event.clientX - gesture.x;
  const deltaY = event.clientY - gesture.y;
  swipeStart = null;

  if (!gesture.button) {
    return;
  }

  if (Math.abs(deltaX) < 45 || Math.abs(deltaX) < Math.abs(deltaY)) {
    gesture.button.classList.remove("is-dragging");
    gesture.button.style.removeProperty("--swipe-offset");
    return;
  }

  suppressCaseClickUntil = Date.now() + 250;
  const nextIndex = currentIndex + (deltaX < 0 ? 1 : -1);
  if (nextIndex < 0 || nextIndex >= DAYS.length) {
    gesture.button.classList.remove("is-dragging");
    gesture.button.style.removeProperty("--swipe-offset");
    return;
  }

  navigateToCase(nextIndex);
});

calendarEl.addEventListener("pointercancel", () => {
  if (swipeStart?.button) {
    swipeStart.button.classList.remove("is-dragging");
    swipeStart.button.style.removeProperty("--swipe-offset");
  }
  swipeStart = null;
});

async function loadContent() {
  try {
    const response = await fetch(CONTENT_PATH, { cache: "no-store" });
    if (!response.ok) {
      throw new Error("Impossible de charger contenu.json");
    }

    const data = await response.json();
    contenuParJour = Array.isArray(data) ? data : [];
    renderCalendar();
    showWelcomeOnFirstVisit();
  } catch (error) {
    console.error(error);
    document.body.insertAdjacentHTML(
      "beforeend",
      '<p style="color: #ffd98a; text-align:center; font-size:0.55rem; padding:1rem;">Le contenu n’a pas pu être chargé.</p>'
    );
  }
}

previousCaseEl.addEventListener("click", () => navigateToCase(currentIndex - 1));
nextCaseEl.addEventListener("click", () => navigateToCase(currentIndex + 1));

window.addEventListener("click", (event) => {
  if (event.target instanceof HTMLElement && event.target.dataset.close === "true") {
    closeModal();
  }
});

document.querySelector(".modal-close")?.addEventListener("click", (event) => {
  const button = event.currentTarget;
  button.classList.add("is-pressed");
  setTimeout(() => {
    button.classList.remove("is-pressed");
    closeModal();
  }, 220);
});
window.addEventListener("message", (event) => {
  if (event.origin === window.location.origin && event.source === gameFrameEl.contentWindow && event.data?.type === "close-game") {
    closeGame();
  }
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    if (gameOverlayEl.classList.contains("is-open")) {
      closeGame();
    } else {
      closeModal();
    }
  } else if (!modalEl.classList.contains("is-open") && event.key === "ArrowLeft") {
    navigateToCase(currentIndex - 1);
  } else if (!modalEl.classList.contains("is-open") && event.key === "ArrowRight") {
    navigateToCase(currentIndex + 1);
  }
});

if (isDeveloperMode) {
  devToolsEl.hidden = false;
  devJumpFormEl.addEventListener("submit", (event) => {
    event.preventDefault();
    const dayNumber = Number(devJumpDayEl.value);
    if (Number.isInteger(dayNumber) && dayNumber >= 1 && dayNumber <= DAYS.length) {
      navigateToCase(dayNumber - 1);
    }
  });
  devWelcomeEl.addEventListener("click", showWelcomeMessage);
  devResetEl.addEventListener("click", () => {
    if (!window.confirm("Réinitialiser les cadeaux ouverts sur ce navigateur ?")) {
      return;
    }

    openDays = [];
    localStorage.removeItem(STORAGE_KEY);
    renderCalendar();
    setLockMessage("Les cadeaux ont été réinitialisés.");
  });
}

loadContent();
