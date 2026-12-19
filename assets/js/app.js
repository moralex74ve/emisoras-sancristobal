(() => {
  "use strict";

  const STATIONS = Array.from(window.RADIO_STATIONS || []);
  if (!STATIONS.length) return;

  const STATION_MAP = new Map(STATIONS.map((station) => [station.id, station]));
  const FAVORITES_KEY = "radio-sc:favorites:v1";
  const VOLUME_KEY = "radio-sc:volume:v1";
  const CONNECT_TIMEOUT = 18000;
  const DEFAULT_STATION = "imaginacion";
  const HOME_TITLE = "Emisoras de San Cristóbal, Táchira en vivo | Radio San Cristóbal";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  const icon = (body) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${body}</svg>`;
  const ICONS = {
    play: icon('<path d="M8 5.14v13.72a1 1 0 0 0 1.52.85l11-6.86a1 1 0 0 0 0-1.7l-11-6.86A1 1 0 0 0 8 5.14Z" fill="currentColor"></path>'),
    pause: icon('<rect x="6.5" y="5" width="4" height="14" rx="1.2" fill="currentColor"></rect><rect x="13.5" y="5" width="4" height="14" rx="1.2" fill="currentColor"></rect>'),
    spinner: '<svg class="orb-spinner" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="34 20"></circle></svg>',
    heart: icon('<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21.2l8.8-8.8a5.5 5.5 0 0 0 0-7.8Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="none"></path>'),
  };

  const state = {
    filter: "all",
    query: "",
    favorites: new Set(),
    selectedId: DEFAULT_STATION,
    playerState: "idle",
    errorMessage: "",
    volume: 0.8,
    muted: false,
    visibleIds: [],
    emptyMode: "all",
    connectTimer: 0,
    toastTimer: 0,
    announceTimer: 0,
  };

  const store = {
    get(key) {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    set(key, value) {
      try {
        window.localStorage.setItem(key, value);
      } catch {
        /* El reproductor sigue funcionando aunque el navegador bloquee storage. */
      }
    },
  };

  const dom = {
    body: document.body,
    grid: $("#stationGrid"),
    empty: $("#emptyState"),
    emptyTitle: $("#emptyTitle"),
    emptyMessage: $("#emptyMessage"),
    emptyAction: $("#emptyAction"),
    resultCount: $("#resultCount"),
    search: $("#stationSearch"),
    searchHint: $("#searchHint"),
    clearSearch: $("#clearSearch"),
    searchKbd: $(".search-box kbd"),
    filterChips: $$(".filter-chip"),
    heroPlay: $("#heroPlay"),
    heroPlayLabel: $("#heroPlayLabel"),
    heroTunerPlay: $("#heroTunerPlay"),
    heroLogo: $("#heroLogo"),
    heroLogoFrame: $("#heroLogoFrame"),
    heroStationName: $("#heroStationName"),
    heroStationMeta: $("#heroStationMeta"),
    heroGhost: $("#tunerGhost"),
    heroBody: $("#tunerBody"),
    heroWave: $("#heroWave"),
    heroStatus: $("#heroStatus"),
    player: $("#player"),
    playerLogoWrap: $("#playerLogoWrap"),
    playerLogo: $("#playerLogo"),
    playerName: $("#playerName"),
    playerMeta: $("#playerMeta"),
    playerState: $("#playerState"),
    playerFavorite: $("#playerFavorite"),
    playPause: $("#playPause"),
    prevStation: $("#prevStation"),
    nextStation: $("#nextStation"),
    playerWave: $("#playerWave"),
    volumeRange: $("#volumeRange"),
    volumeValue: $("#volumeValue"),
    muteToggle: $("#muteToggle"),
    volumeWrap: $("#volumeRange").closest(".player-volume"),
    audio: $("#radioAudio"),
    toast: $("#toast"),
    liveAnnouncer: $("#liveAnnouncer"),
    localTime: $("#localTime"),
    currentYear: $("#currentYear"),
  };

  const LABELS = {
    player: {
      idle: "LISTO",
      loading: "CONECTANDO",
      playing: "EN VIVO",
      paused: "EN PAUSA",
      error: "SIN SEÑAL",
    },
    hero: {
      idle: "Listo para escuchar",
      loading: "Conectando con la señal…",
      playing: "Sonando en vivo",
      paused: "En pausa",
      error: "No pudimos conectar. Pulsa play para reintentar.",
    },
    button: {
      idle: "Escuchar ahora",
      loading: "Conectando…",
      playing: "Pausar",
      paused: "Reanudar",
      error: "Reintentar",
    },
  };

  const clockFormatter = new Intl.DateTimeFormat("es-VE", {
    timeZone: "America/Caracas",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h12",
  });

  function normalize(value) {
    return String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => {
      const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
      return entities[character];
    });
  }

  function isOnline(station) {
    return station.band === "ONLINE";
  }

  function stationLogoSmall(station) {
    return station.logo.replace("/stations/", "/stations/thumbs/");
  }

  function frequencyLabel(station) {
    return isOnline(station) ? "En línea" : `${station.frequency} ${station.band}`;
  }

  function stationLocation(station) {
    return station.location || "San Cristóbal, Táchira";
  }

  function stationMeta(station) {
    return `${frequencyLabel(station)} · ${stationLocation(station)}`;
  }

  function stationSpeechLabel(station) {
    return isOnline(station) ? "en línea" : `${station.frequency} ${station.band}`;
  }

  function selectedStation() {
    return STATION_MAP.get(state.selectedId) || STATIONS[0];
  }

  function loadFavorites() {
    try {
      const saved = JSON.parse(store.get(FAVORITES_KEY) || "[]");
      if (!Array.isArray(saved)) return new Set();
      return new Set(saved.filter((id) => STATION_MAP.has(id)));
    } catch {
      return new Set();
    }
  }

  function loadVolume() {
    const saved = Number.parseFloat(store.get(VOLUME_KEY) || "");
    if (Number.isFinite(saved) && saved >= 0 && saved <= 1) return saved;
    return 0.8;
  }

  function readInitialStation() {
    try {
      const requested = new URL(window.location.href).searchParams.get("emisora");
      if (requested && STATION_MAP.has(requested)) return requested;
    } catch {
      /* No pasa nada si el navegador restringe la URL. */
    }
    return DEFAULT_STATION;
  }

  function updateClock() {
    const now = new Date();
    const parts = clockFormatter.formatToParts(now);
    const part = (type) => parts.find((item) => item.type === type)?.value || "";
    const period = /^p/i.test(part("dayPeriod").replace(/\s/g, "")) ? "PM" : "AM";
    dom.localTime.textContent = `${part("hour")}:${part("minute")} ${period}`;
    dom.localTime.dateTime = now.toISOString();
  }

  function updateDocumentTitle() {
    const station = selectedStation();
    if (state.playerState === "playing" && station) {
      document.title = `▶ ${station.name} ${frequencyLabel(station)} | Radio San Cristóbal`;
    } else {
      document.title = HOME_TITLE;
    }
  }

  function announce(message) {
    if (!message) return;
    window.clearTimeout(state.announceTimer);
    dom.liveAnnouncer.textContent = "";
    state.announceTimer = window.setTimeout(() => {
      dom.liveAnnouncer.textContent = message;
    }, 30);
  }

  function showToast(message) {
    dom.toast.textContent = message;
    dom.toast.classList.add("is-visible");
    window.clearTimeout(state.toastTimer);
    state.toastTimer = window.setTimeout(() => {
      dom.toast.classList.remove("is-visible");
    }, 2600);
  }

  function buttonLabelFor(station, playerState) {
    if (!station) return "";
    if (playerState === "playing" || playerState === "loading") {
      return `Pausar ${station.name} ${stationSpeechLabel(station)}`;
    }
    if (playerState === "paused") {
      return `Reanudar ${station.name} ${stationSpeechLabel(station)}`;
    }
    if (playerState === "error") {
      return `Reintentar ${station.name} ${stationSpeechLabel(station)}`;
    }
    return `Reproducir ${station.name} ${stationSpeechLabel(station)}`;
  }

  function actionWordFor(playerState) {
    if (playerState === "playing" || playerState === "loading") return "Pausar";
    if (playerState === "paused") return "Reanudar";
    if (playerState === "error") return "Reintentar";
    return "Reproducir";
  }

  function cardTemplate(station, index) {
    const online = isOnline(station);
    const bandLabel = online ? "En línea" : station.band;
    const ghost = online ? "SC" : station.frequency;
    const alt = `Logotipo de ${station.name}${online ? "" : ` ${station.frequency} ${station.band}`}`;
    const frequency = frequencyLabel(station);
    return `
      <article class="station-card" data-id="${escapeHtml(station.id)}" style="--accent: ${escapeHtml(station.accent)}; --deep: ${escapeHtml(station.deep)}">
        <button class="station-pick" type="button" data-pick="${escapeHtml(station.id)}">
          <span class="sr-only station-action">Reproducir</span>
          <span class="station-art">
            <span class="art-band">${escapeHtml(bandLabel)}</span>
            <span class="art-freq-ghost" aria-hidden="true">${escapeHtml(ghost)}</span>
            <span class="logo-frame plate--${escapeHtml(station.plate)}">
              <img src="${escapeHtml(stationLogoSmall(station))}" alt="${escapeHtml(alt)}" width="480" height="480" loading="${index < 8 ? "eager" : "lazy"}" decoding="async" draggable="false">
            </span>
            <span class="station-orb" aria-hidden="true">${ICONS.play}</span>
          </span>
          <span class="station-meta">
            <span class="station-info">
              <span class="station-name">${escapeHtml(station.name)}</span>
              <span class="station-sub">
                <span class="station-freq">${escapeHtml(frequency)}</span>
                <span class="dot" aria-hidden="true">·</span>
                <span>${escapeHtml(station.location || "San Cristóbal")}</span>
              </span>
            </span>
          </span>
        </button>
        <button class="favorite-btn" type="button" data-fav="${escapeHtml(station.id)}" aria-label="Añadir ${escapeHtml(station.name)} a favoritas" aria-pressed="false">
          ${ICONS.heart}
        </button>
      </article>`;
  }

  function filteredStations() {
    const query = normalize(state.query);
    const terms = query ? query.split(/\s+/).filter(Boolean) : [];

    return STATIONS.filter((station) => {
      if (state.filter === "favorites" && !state.favorites.has(station.id)) return false;
      if (state.filter === "FM" && station.band !== "FM") return false;
      if (state.filter === "AM" && station.band !== "AM") return false;
      if (state.filter === "ONLINE" && station.band !== "ONLINE") return false;
      if (!terms.length) return true;

      const searchable = normalize(
        [
          station.name,
          station.alias,
          station.frequency,
          station.band,
          frequencyLabel(station),
          stationLocation(station),
          isOnline(station) ? "online internet en linea señal digital" : "",
          "san cristobal tachira venezuela",
        ].join(" "),
      );
      return terms.every((term) => searchable.includes(term));
    });
  }

  function updateCounts() {
    const counts = {
      all: STATIONS.length,
      favorites: state.favorites.size,
      FM: STATIONS.filter((station) => station.band === "FM").length,
      AM: STATIONS.filter((station) => station.band === "AM").length,
      ONLINE: STATIONS.filter((station) => station.band === "ONLINE").length,
    };
    $$("[data-count]").forEach((counter) => {
      const key = counter.dataset.count;
      if (key in counts) counter.textContent = String(counts[key]);
    });
  }

  function updateResultCount() {
    const total = state.visibleIds.length;
    const filtered = state.filter !== "all" || Boolean(state.query.trim());
    if (!filtered) {
      dom.resultCount.textContent = `Mostrando ${total} emisoras`;
    } else {
      dom.resultCount.textContent = `${total} de ${STATIONS.length} emisoras`;
    }
  }

  function updateSearchControls() {
    const hasQuery = Boolean(state.query);
    dom.clearSearch.hidden = !hasQuery;
    dom.searchKbd.hidden = hasQuery;
  }

  function updateNavAvailability() {
    const disabled = state.visibleIds.length === 0;
    dom.prevStation.disabled = disabled;
    dom.nextStation.disabled = disabled;
  }

  function setFilter(filter) {
    state.filter = filter;
    dom.filterChips.forEach((chip) => {
      chip.setAttribute("aria-pressed", String(chip.dataset.filter === filter));
    });
    renderGrid();
  }

  function setQuery(value) {
    state.query = value;
    dom.search.value = value;
    renderGrid();
  }

  function emptyContent() {
    const favoritesOnly = state.filter === "favorites" && !state.query.trim();
    if (favoritesOnly) {
      return {
        title: "Aún no tienes favoritas",
        message: "Toca el corazón de una emisora y la guardaremos aquí para que la encuentres cuando quieras.",
        action: "Explorar todas las emisoras",
        mode: "all",
      };
    }
    return {
      title: "No encontramos esa emisora",
      message: state.query.trim()
        ? `No hay resultados para «${state.query.trim()}». Prueba con otro nombre o frecuencia.`
        : "Prueba con otro filtro o explora todas las emisoras.",
      action: state.query.trim() ? "Limpiar búsqueda" : "Ver todas las emisoras",
      mode: state.query.trim() ? "clear" : "all",
    };
  }

  function renderGrid() {
    const list = filteredStations();
    state.visibleIds = list.map((station) => station.id);

    if (list.length) {
      dom.grid.innerHTML = list.map((station, index) => cardTemplate(station, index)).join("");
      dom.grid.hidden = false;
      dom.empty.hidden = true;
    } else {
      dom.grid.innerHTML = "";
      dom.grid.hidden = true;
      const empty = emptyContent();
      dom.emptyTitle.textContent = empty.title;
      dom.emptyMessage.textContent = empty.message;
      dom.emptyAction.textContent = empty.action;
      state.emptyMode = empty.mode;
      dom.empty.hidden = false;
    }

    updateCounts();
    updateResultCount();
    updateSearchControls();
    updateNavAvailability();
    updateCardStates();
  }

  function applyFavoriteButton(button, station) {
    const active = state.favorites.has(station.id);
    button.setAttribute("aria-pressed", String(active));
    button.setAttribute(
      "aria-label",
      active ? `Quitar ${station.name} de favoritas` : `Añadir ${station.name} a favoritas`,
    );
  }

  function updateCardStates() {
    $$(".station-card", dom.grid).forEach((card) => {
      const station = STATION_MAP.get(card.dataset.id);
      if (!station) return;

      const selected = station.id === state.selectedId;
      card.classList.toggle("is-selected", selected);

      const pick = $(".station-pick", card);
      if (selected) pick.setAttribute("aria-current", "true");
      else pick.removeAttribute("aria-current");
      pick.removeAttribute("aria-label");
      const action = $(".station-action", pick);
      if (action) action.textContent = actionWordFor(selected ? state.playerState : "idle");

      const orb = $(".station-orb", card);
      if (selected && (state.playerState === "playing" || state.playerState === "paused" || state.playerState === "error")) {
        orb.innerHTML = state.playerState === "playing" ? ICONS.pause : ICONS.play;
      } else if (selected && state.playerState === "loading") {
        orb.innerHTML = ICONS.spinner;
      } else {
        orb.innerHTML = ICONS.play;
      }

      const favorite = $(".favorite-btn", card);
      if (favorite) applyFavoriteButton(favorite, station);
    });
  }

  function updateAllFavoriteButtons() {
    $$("[data-fav]").forEach((button) => {
      const station = STATION_MAP.get(button.dataset.fav);
      if (station) applyFavoriteButton(button, station);
    });
  }

  function setPlayerState(nextState, options = {}) {
    const previousState = state.playerState;
    state.playerState = nextState;
    if (nextState !== "error") state.errorMessage = "";
    if (nextState === "error" && options.errorMessage) state.errorMessage = options.errorMessage;

    const station = selectedStation();
    dom.player.dataset.state = nextState;
    dom.body.dataset.playerState = nextState;

    dom.playerState.textContent = LABELS.player[nextState];
    dom.heroStatus.textContent =
      nextState === "error" ? state.errorMessage || LABELS.hero.error : LABELS.hero[nextState];
    dom.heroPlayLabel.textContent = LABELS.button[nextState];

    const controlLabel = buttonLabelFor(station, nextState);
    dom.playPause.setAttribute("aria-label", controlLabel);
    dom.heroTunerPlay.setAttribute("aria-label", controlLabel);
    dom.playPause.setAttribute("aria-busy", String(nextState === "loading"));
    dom.heroPlay.setAttribute("aria-busy", String(nextState === "loading"));
    dom.heroTunerPlay.setAttribute("aria-busy", String(nextState === "loading"));

    updateDocumentTitle();
    updateCardStates();
    updateMediaSessionState();

    if (previousState !== nextState && !options.silent) {
      if (nextState === "playing") {
        announce(`Sonando ${station.name} ${stationSpeechLabel(station)}, en vivo.`);
      } else if (nextState === "loading") {
        announce(`Conectando con ${station.name}.`);
      } else if (nextState === "paused") {
        announce("Reproducción en pausa.");
      } else if (nextState === "error") {
        announce(state.errorMessage || "No pudimos conectar con esta señal.");
      }
    }
  }

  function updateUrlForStation(stationId) {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("emisora", stationId);
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    } catch {
      /* La URL es un extra: el reproductor funciona sin actualizarla. */
    }
  }

  function applyStationUI(station) {
    dom.body.dataset.selected = station.id;
    dom.heroBody.style.setProperty("--hero-accent", station.accent);
    dom.heroBody.style.setProperty("--hero-deep", station.deep);
    dom.heroGhost.textContent = isOnline(station) ? "SC" : station.frequency;

    dom.heroLogoFrame.className = `logo-frame hero-logo plate--${station.plate}`;
    dom.heroLogo.src = station.logo;
    dom.heroLogo.alt = `Logotipo de ${station.name}${isOnline(station) ? " en línea" : ` ${station.frequency} ${station.band}`}`;
    dom.heroStationName.textContent = station.name;
    dom.heroStationMeta.innerHTML = `${escapeHtml(frequencyLabel(station))} <span aria-hidden="true">·</span> ${escapeHtml(stationLocation(station))}`;

    dom.player.style.setProperty("--accent", station.accent);
    dom.playerLogoWrap.className = `player-logo plate--${station.plate}`;
    dom.playerLogo.src = stationLogoSmall(station);
    dom.playerLogo.alt = dom.heroLogo.alt;
    dom.playerName.textContent = station.name;
    dom.playerMeta.textContent = stationMeta(station);
    dom.playerFavorite.dataset.fav = station.id;
    applyFavoriteButton(dom.playerFavorite, station);

    updateMediaMetadata(station);
  }

  function selectStation(stationId, options = {}) {
    const station = STATION_MAP.get(stationId);
    if (!station) return;

    window.clearTimeout(state.connectTimer);
    state.playerState = "idle";
    state.errorMessage = "";
    dom.audio.pause();

    state.selectedId = station.id;
    dom.audio.dataset.stationId = station.id;
    dom.audio.src = station.stream;

    applyStationUI(station);
    if (!options.initial) updateUrlForStation(station.id);
    setPlayerState("idle", { silent: true });

    if (options.autoplay) startPlayback();
  }

  function failPlayback() {
    window.clearTimeout(state.connectTimer);
    if (state.playerState === "error") return;
    dom.audio.pause();
    state.errorMessage = "No pudimos conectar con esta señal. Pulsa play para reintentar.";
    setPlayerState("error");
  }

  function handleAudioError() {
    if (dom.audio.dataset.stationId !== state.selectedId) return;
    if (state.playerState === "loading" || state.playerState === "playing") failPlayback();
  }

  function startPlayback() {
    const station = selectedStation();
    if (!station) return;

    window.clearTimeout(state.connectTimer);
    state.errorMessage = "";

    if (dom.audio.dataset.stationId !== station.id) {
      dom.audio.dataset.stationId = station.id;
      dom.audio.src = station.stream;
    } else if (dom.audio.error) {
      dom.audio.load();
    }

    setPlayerState("loading");
    state.connectTimer = window.setTimeout(() => {
      if (state.playerState === "loading" && state.selectedId === station.id) failPlayback();
    }, CONNECT_TIMEOUT);

    let playRequest;
    try {
      playRequest = dom.audio.play();
    } catch {
      failPlayback();
      return;
    }

    if (playRequest && typeof playRequest.catch === "function") {
      playRequest.catch((error) => {
        if (!error || error.name === "AbortError") return;
        if (error.name === "NotAllowedError") {
          window.clearTimeout(state.connectTimer);
          setPlayerState("paused");
          return;
        }
        if (state.selectedId === station.id && state.playerState === "loading") failPlayback();
      });
    }
  }

  function pausePlayback() {
    window.clearTimeout(state.connectTimer);
    dom.audio.pause();
    setPlayerState("paused");
  }

  function togglePlayback() {
    if (state.playerState === "playing" || state.playerState === "loading") {
      pausePlayback();
    } else {
      startPlayback();
    }
  }

  function stepStation(direction) {
    const ids = state.visibleIds.length ? state.visibleIds : STATIONS.map((station) => station.id);
    if (!ids.length) return;
    const currentIndex = ids.indexOf(state.selectedId);
    const nextIndex =
      currentIndex === -1
        ? direction > 0
          ? 0
          : ids.length - 1
        : (currentIndex + direction + ids.length) % ids.length;
    selectStation(ids[nextIndex], { autoplay: true });
  }

  function toggleFavorite(stationId) {
    const station = STATION_MAP.get(stationId);
    if (!station) return;

    const activeElement = document.activeElement;
    const removedFromVisibleFavorites =
      state.filter === "favorites" && state.favorites.has(stationId) && Boolean(activeElement && activeElement.closest("#stationGrid"));

    if (state.favorites.has(stationId)) state.favorites.delete(stationId);
    else state.favorites.add(stationId);
    store.set(FAVORITES_KEY, JSON.stringify(Array.from(state.favorites)));

    updateAllFavoriteButtons();
    updateCounts();
    showToast(
      state.favorites.has(stationId)
        ? `${station.name} está en tus favoritas.`
        : `${station.name} salió de tus favoritas.`,
    );

    if (state.filter === "favorites") {
      renderGrid();
      if (removedFromVisibleFavorites) {
        const favoritesChip = dom.filterChips.find((chip) => chip.dataset.filter === "favorites");
        if (favoritesChip) favoritesChip.focus({ preventScroll: true });
      }
    }
  }

  function updateVolumeUI() {
    const percent = Math.round(state.volume * 100);
    const muted = state.muted || state.volume === 0;
    dom.audio.volume = state.volume;
    dom.audio.muted = state.muted;
    dom.volumeRange.value = String(percent);
    dom.volumeRange.style.setProperty("--vol", `${percent}%`);
    dom.volumeRange.setAttribute("aria-valuetext", `${percent} por ciento`);
    dom.volumeValue.textContent = `${percent}%`;
    dom.volumeWrap.dataset.muted = String(muted);
    dom.muteToggle.setAttribute("aria-label", muted ? "Activar sonido" : "Silenciar");
    dom.muteToggle.setAttribute("aria-pressed", String(muted));
  }

  function initVolume() {
    state.volume = loadVolume();
    state.muted = false;
    updateVolumeUI();
  }

  function updateMediaMetadata(station) {
    if (!("mediaSession" in navigator) || !("MediaMetadata" in window)) return;
    try {
      const artworkUrl = new URL(station.logo, window.location.href).href;
      navigator.mediaSession.metadata = new MediaMetadata({
        title: station.name,
        artist: stationMeta(station),
        album: "Radio San Cristóbal",
        artwork: [{ src: artworkUrl, sizes: "512x512", type: "image/webp" }],
      });
    } catch {
      /* Media Session es una mejora progresiva. */
    }
  }

  function updateMediaSessionState() {
    if (!("mediaSession" in navigator)) return;
    try {
      navigator.mediaSession.playbackState =
        state.playerState === "playing" ? "playing" : state.playerState === "paused" ? "paused" : "none";
    } catch {
      /* La API puede no estar disponible en todos los navegadores. */
    }
  }

  function setupMediaSession() {
    if (!("mediaSession" in navigator)) return;
    const handlers = {
      play: () => startPlayback(),
      pause: () => {
        if (state.playerState === "playing" || state.playerState === "loading") pausePlayback();
      },
      previoustrack: () => stepStation(-1),
      nexttrack: () => stepStation(1),
      stop: () => pausePlayback(),
    };
    Object.entries(handlers).forEach(([action, handler]) => {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        /* Algunos navegadores no implementan todas las acciones. */
      }
    });
  }

  function jumpToFavorites() {
    if (state.query) setQuery("");
    setFilter("favorites");
    const directory = $("#directorio");
    if (directory) directory.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    const favoritesChip = dom.filterChips.find((chip) => chip.dataset.filter === "favorites");
    if (favoritesChip) favoritesChip.focus({ preventScroll: true });
  }

  function handleEmptyAction() {
    if (state.emptyMode === "clear") {
      setQuery("");
      if (!filteredStations().length) setFilter("all");
      dom.search.focus();
    } else {
      setFilter("all");
    }
  }

  function bindEvents() {
    dom.grid.addEventListener("click", (event) => {
      const favorite = event.target.closest("[data-fav]");
      if (favorite) {
        event.preventDefault();
        event.stopPropagation();
        toggleFavorite(favorite.dataset.fav);
        return;
      }
      const pick = event.target.closest("[data-pick]");
      if (!pick) return;
      const stationId = pick.dataset.pick;
      if (stationId === state.selectedId) togglePlayback();
      else selectStation(stationId, { autoplay: true });
    });

    dom.playerFavorite.addEventListener("click", () => toggleFavorite(state.selectedId));

    dom.heroPlay.addEventListener("click", togglePlayback);
    dom.heroTunerPlay.addEventListener("click", togglePlayback);
    dom.playPause.addEventListener("click", togglePlayback);
    dom.prevStation.addEventListener("click", () => stepStation(-1));
    dom.nextStation.addEventListener("click", () => stepStation(1));

    dom.filterChips.forEach((chip) => {
      chip.addEventListener("click", () => setFilter(chip.dataset.filter));
    });

    $$("[data-jump-filter]").forEach((link) => {
      link.addEventListener("click", (event) => {
        event.preventDefault();
        jumpToFavorites();
      });
    });

    dom.search.addEventListener("input", () => setQuery(dom.search.value));
    dom.clearSearch.addEventListener("click", () => {
      setQuery("");
      dom.search.focus();
    });
    dom.emptyAction.addEventListener("click", handleEmptyAction);

    dom.volumeRange.addEventListener("input", () => {
      state.volume = Math.min(1, Math.max(0, Number(dom.volumeRange.value) / 100));
      state.muted = false;
      updateVolumeUI();
      store.set(VOLUME_KEY, String(state.volume));
    });

    dom.muteToggle.addEventListener("click", () => {
      if (state.volume === 0) {
        state.volume = 0.6;
        state.muted = false;
      } else {
        state.muted = !state.muted;
      }
      updateVolumeUI();
    });

    dom.audio.addEventListener("playing", () => {
      window.clearTimeout(state.connectTimer);
      if (dom.audio.dataset.stationId !== state.selectedId) return;
      setPlayerState("playing");
    });
    dom.audio.addEventListener("pause", () => {
      if (state.playerState === "playing" && dom.audio.dataset.stationId === state.selectedId) {
        setPlayerState("paused");
      }
    });
    dom.audio.addEventListener("ended", () => {
      if (dom.audio.dataset.stationId === state.selectedId) setPlayerState("paused");
    });
    dom.audio.addEventListener("error", handleAudioError);

    document.addEventListener("keydown", (event) => {
      const target = event.target;
      const editing =
        target instanceof Element &&
        (target.matches("input, textarea, select, [contenteditable='true']") || target.isContentEditable);
      const modified = event.ctrlKey || event.metaKey || event.altKey;

      if (event.key === "/" && !editing && !modified) {
        event.preventDefault();
        dom.search.focus();
        dom.search.select();
        return;
      }

      if ((event.key === "k" || event.key === "K") && !editing && !modified) {
        event.preventDefault();
        togglePlayback();
        return;
      }

      if (event.key === "Escape" && document.activeElement === dom.search && state.query) {
        event.preventDefault();
        setQuery("");
      }
    });
  }

  function setupDecorativeWaves() {
    dom.heroWave.innerHTML = "<span></span>".repeat(21);
    dom.playerWave.innerHTML = "<span></span>".repeat(4);
  }

  function init() {
    state.favorites = loadFavorites();
    state.selectedId = readInitialStation();
    setupDecorativeWaves();
    initVolume();
    bindEvents();
    setupMediaSession();

    updateClock();
    window.setInterval(updateClock, 30000);
    dom.currentYear.textContent = String(new Date().getFullYear());

    const initialStation = selectedStation();
    let requestedStation = null;
    try {
      requestedStation = new URL(window.location.href).searchParams.get("emisora");
    } catch {
      requestedStation = null;
    }
    if (requestedStation && !STATION_MAP.has(requestedStation)) updateUrlForStation(initialStation.id);
    selectStation(initialStation.id, { initial: true });
    renderGrid();
  }

  init();
})();
