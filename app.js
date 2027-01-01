const STORE_KEY = 'mapaLowisk.pins.v1';
const FISHERIES_KEY = 'mapaLowisk.fisheries.v1';
const TRIPS_KEY = 'mapaLowisk.trips.v1';
const CHELM_SEED_KEY = 'mapaLowisk.pzwChełmSeed.v1';
const MAPS_KEY = 'mapaLowisk.googleApiKey.v1';
const CHELM_WATERS = [
  ['Jezioro Sumin', 'Jezioro'],
  ['Jezioro Białe', 'Jezioro'],
  ['Jezioro Glinki', 'Jezioro'],
  ['Jezioro Rotcze', 'Jezioro'],
  ['Jezioro Dubeczyńskie', 'Jezioro'],
  ['Jezioro Płotycze', 'Jezioro'],
  ['Jezioro Syczyn', 'Jezioro'],
  ['Jezioro Święte (NO KILL)', 'Jezioro'],
  ['Jezioro Słone', 'Jezioro'],
  ['Jezioro Lipieniec', 'Jezioro'],
  ['Jezioro Berdyszcze', 'Jezioro'],
  ['Jezioro Wereszczyńskie', 'Jezioro'],
  ['Jezioro Krychowskie', 'Jezioro'],
  ['Starorzecze Starosiele', 'Starorzecze'],
  ['Starorzecze Deusze', 'Starorzecze'],
  ['Starorzecze Pompka', 'Starorzecze'],
  ['Zbiornik Wytyczno', 'Zbiornik'],
  ['Zbiornik Husynne', 'Zbiornik'],
  ['Zbiornik Stańków', 'Zbiornik'],
  ['Zbiornik Żółtańce Duży', 'Zbiornik'],
  ['Zbiornik Żółtańce Mały', 'Zbiornik'],
  ['Zbiornik Staw', 'Zbiornik'],
  ['Zbiornik Tuligłowy', 'Zbiornik'],
  ['Niwa I w Sawinie', 'Zbiornik'],
  ['Niwa II w Sawinie', 'Zbiornik'],
  ['Zbiornik Zahajki', 'Zbiornik'],
  ['Zbiornik Dubienka', 'Zbiornik'],
  ['Zbiornik Siennica Różana', 'Zbiornik'],
  ['Glinianki Horodyszcze', 'Inna woda'],
  ['Glinianka Pawłów', 'Inna woda'],
  ['Torfianki Ruda-Huta', 'Inna woda'],
  ['Torfianki Dubeczno', 'Inna woda'],
  ['Glinianki Horodyszcze Małe (NO KILL)', 'Inna woda'],
];
const TYPES = {
  spot: { label: 'Miejscówka', glyph: '🎣', color: '#138b8d' },
  drop: { label: 'Wywózka zanęty', glyph: '🟠', color: '#ea8b32' },
  access: { label: 'Dojazd / parking', glyph: '🚗', color: '#4b7ed1' },
  hazard: { label: 'Przeszkoda', glyph: '⚠', color: '#d6534f' },
};

const $ = (selector) => document.querySelector(selector);
const els = {
  map: $('#map'), mapEmpty: $('#map-empty'), mapMessage: $('#map-message'), mapType: $('#map-type'),
  addPin: $('#add-pin-button'), addPinMobile: $('#add-pin-mobile'), cancelAdd: $('#cancel-add-button'), addBanner: $('#add-mode-banner'),
  locate: $('#locate-button'), pinList: $('#pin-list'), listEmpty: $('#list-empty'), pinCount: $('#pin-count'),
  search: $('#search-input'), typeFilter: $('#type-filter'), pinDialog: $('#pin-dialog'), pinForm: $('#pin-form'),
  pinTitle: $('#pin-dialog-title'), deletePin: $('#delete-pin-button'), settingsDialog: $('#settings-dialog'),
  settingsForm: $('#settings-form'), apiKey: $('#api-key'), helpDialog: $('#help-dialog'), toast: $('#toast'),
  importFile: $('#import-file'), fisheryFilter: $('#fishery-filter'), fisheryActions: $('#fishery-actions'),
  fisheryDialog: $('#fishery-dialog'), fisheryForm: $('#fishery-form'),
  fisheryTitle: $('#fishery-dialog-title'), deleteFishery: $('#delete-fishery-button'),
  addFishery: $('#add-fishery-button'), pinFishery: $('#pin-fishery'),
  placesTab: $('#places-tab'), journalTab: $('#journal-tab'), placesPanel: $('#places-panel'), journalPanel: $('#journal-panel'),
  journalFisheryFilter: $('#journal-fishery-filter'), journalSummary: $('#journal-summary'), baitStats: $('#bait-stats'),
  tripList: $('#trip-list'), tripEmpty: $('#journal-empty'), tripCount: $('#trip-count'),
  tripDialog: $('#trip-dialog'), tripForm: $('#trip-form'), tripDialogTitle: $('#trip-dialog-title'),
  tripDetailDialog: $('#trip-detail-dialog'), tripDetailTitle: $('#trip-detail-title'), tripDetailMeta: $('#trip-detail-meta'),
  tripCatchList: $('#trip-catch-list'), tripCatchCount: $('#trip-catch-count'),
  catchDialog: $('#catch-dialog'), catchForm: $('#catch-form'), catchDialogTitle: $('#catch-dialog-title'),
  catchPhoto: $('#catch-photo'), catchPhotoPreview: $('#catch-photo-preview'),
};

let pins = readPins();
let fisheries = readFisheries();
seedChełmWaters();
let trips = readTrips();
let map = null;
let AdvancedMarkerElement = null;
let liveMarkers = new Map();
let infoWindow = null;
let addingPin = false;
let addingFishery = false;
let placingFisheryId = null;
let editingId = null;
let editingFisheryId = null;
let currentTripId = null;
let editingTripId = null;
let editingCatchId = null;
let catchPreviewObjectUrl = null;
let deferredInstallPrompt = null;
let toastTimer;
let mapKey = localStorage.getItem(MAPS_KEY) || '';
let cloudSync = null;

function readPins() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
    return Array.isArray(saved) ? saved.filter(isValidPin) : [];
  } catch { return []; }
}

function readFisheries() {
  try {
    const saved = JSON.parse(localStorage.getItem(FISHERIES_KEY) || '[]');
    return Array.isArray(saved) ? saved.filter(isValidFishery) : [];
  } catch { return []; }
}

function readTrips() {
  try {
    const saved = JSON.parse(localStorage.getItem(TRIPS_KEY) || '[]');
    return Array.isArray(saved) ? saved.filter(isValidTrip) : [];
  } catch { return []; }
}

function isValidPin(pin) {
  return pin && typeof pin.id === 'string' && typeof pin.name === 'string' && TYPES[pin.type]
    && Number.isFinite(Number(pin.lat)) && Number(pin.lat) >= -90 && Number(pin.lat) <= 90
    && Number.isFinite(Number(pin.lng)) && Number(pin.lng) >= -180 && Number(pin.lng) <= 180;
}

function isValidFishery(fishery) {
  if (!fishery || typeof fishery.id !== 'string' || typeof fishery.name !== 'string' || !fishery.name.trim()) return false;
  const hasLat = fishery.lat !== null && fishery.lat !== undefined && String(fishery.lat).trim() !== '';
  const hasLng = fishery.lng !== null && fishery.lng !== undefined && String(fishery.lng).trim() !== '';
  if (hasLat !== hasLng) return false;
  if (!hasLat) return true;
  return Number.isFinite(Number(fishery.lat)) && Number(fishery.lat) >= -90 && Number(fishery.lat) <= 90
    && Number.isFinite(Number(fishery.lng)) && Number(fishery.lng) >= -180 && Number(fishery.lng) <= 180;
}

function isValidCatch(item) {
  return item && typeof item.id === 'string' && typeof item.species === 'string' && item.species.trim()
    && (item.weight === null || item.weight === undefined || (Number.isFinite(Number(item.weight)) && Number(item.weight) >= 0))
    && (item.length === null || item.length === undefined || (Number.isFinite(Number(item.length)) && Number(item.length) >= 0))
    && (!item.photo || (typeof item.photo === 'string' && /^data:image\/(jpeg|png|webp);base64,/i.test(item.photo)));
}

function isValidTrip(trip) {
  return trip && typeof trip.id === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(trip.date)
    && Array.isArray(trip.catches) && trip.catches.every(isValidCatch);
}

function seedChełmWaters() {
  if (localStorage.getItem(CHELM_SEED_KEY)) return;
  const knownNames = new Set(fisheries.map((fishery) => fishery.name.toLocaleLowerCase('pl')));
  const createdAt = new Date().toISOString();
  const additions = CHELM_WATERS
    .filter(([name]) => !knownNames.has(name.toLocaleLowerCase('pl')))
    .map(([name, category]) => ({
      id: `pzw-chelm-${name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      name,
      category,
      source: 'PZW Chełm',
      lat: null,
      lng: null,
      note: '',
      createdAt,
      updatedAt: createdAt,
    }));
  fisheries = [...fisheries, ...additions];
  try {
    localStorage.setItem(FISHERIES_KEY, JSON.stringify(fisheries));
    localStorage.setItem(CHELM_SEED_KEY, 'v1');
  } catch {
    // The list remains available in memory for this page session if storage is full.
  }
}

function persist() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(pins));
    localStorage.setItem(FISHERIES_KEY, JSON.stringify(fisheries));
    renderFisheryControls();
    renderList();
    renderMarkers();
    cloudSync?.queueSync(getCloudData());
    return true;
  } catch {
    showToast('Nie udało się zapisać danych. Zrób kopię i zwolnij miejsce w przeglądarce.');
    return false;
  }
}

function persistTrips() {
  try {
    localStorage.setItem(TRIPS_KEY, JSON.stringify(trips));
    renderJournal();
    if (currentTripId && els.tripDetailDialog.open) renderTripDetails();
    cloudSync?.queueSync(getCloudData());
    return true;
  } catch {
    showToast('Nie udało się zapisać dziennika. Spróbuj dodać mniejsze zdjęcie albo usuń część zdjęć.');
    return false;
  }
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove('visible'), 3200);
}

function getCloudData() {
  return { fisheries, pins, trips };
}

window.mapaApplyRemoteData = (data) => {
  fisheries = Array.isArray(data.fisheries) ? data.fisheries : [];
  pins = Array.isArray(data.pins) ? data.pins : [];
  trips = Array.isArray(data.trips) ? data.trips : [];
  try {
    localStorage.setItem(FISHERIES_KEY, JSON.stringify(fisheries));
    localStorage.setItem(STORE_KEY, JSON.stringify(pins));
    localStorage.setItem(TRIPS_KEY, JSON.stringify(trips));
  } catch { /* Local copy remains in memory for this session. */ }
  renderFisheryControls();
  renderList();
  renderMarkers();
  renderJournal();
};

function showAuthError(message) {
  const error = $('#auth-error');
  error.textContent = message;
  error.hidden = false;
}

function firebaseMessage(error) {
  const messages = {
    'auth/invalid-email': 'Sprawdź poprawność adresu e-mail.',
    'auth/user-not-found': 'Nie znaleziono konta z tym adresem e-mail.',
    'auth/wrong-password': 'Hasło jest nieprawidłowe.',
    'auth/invalid-credential': 'E-mail lub hasło są nieprawidłowe.',
    'auth/email-already-in-use': 'Konto z tym adresem e-mail już istnieje.',
    'auth/weak-password': 'Hasło musi mieć co najmniej 6 znaków.',
    'auth/too-many-requests': 'Za dużo prób. Spróbuj ponownie później.',
    'auth/network-request-failed': 'Brak połączenia z internetem.',
  };
  return messages[error?.code] || error?.message || 'Wystąpił nieznany błąd.';
}

function setAuthBusy(busy) {
  $('#auth-login').disabled = busy;
  $('#auth-register').disabled = busy;
  $('#auth-reset').disabled = busy;
}

async function initializeCloudLogin() {
  const gate = $('#auth-gate');
  const description = $('#auth-description');
  const form = $('#auth-form');
  let firebase;
  try {
    if (location.protocol === 'file:') throw new Error('Otwórz aplikację przez HTTPS albo lokalny serwer, np. http://localhost:8000. Firebase nie działa z plików otwieranych bezpośrednio z dysku.');
    const response = await fetch('./firebase-config.json', { cache: 'no-store' });
    if (!response.ok) throw new Error('Brak pliku firebase-config.json. Skopiuj firebase-config.example.json, uzupełnij dane aplikacji Web Firebase i zapisz jako firebase-config.json.');
    const config = await response.json();
    if (!config.apiKey || !config.projectId || !config.appId) throw new Error('Uzupełnij apiKey, projectId i appId w firebase-config.json.');
    const module = await import('./firebase-sync.js');
    firebase = await module.createFirebaseClient(config);
  } catch (error) {
    description.textContent = 'Aplikacja wymaga konfiguracji Firebase, aby bezpiecznie logować użytkowników i synchronizować dane.';
    showAuthError(error.message);
    form.hidden = true;
    return;
  }

  const syncStatus = $('#sync-status');
  const setStatus = (message) => { if (syncStatus) syncStatus.textContent = message; };
  let signedInUser = null;
  firebase.subscribe(async (user) => {
    signedInUser = user;
    cloudSync?.stop();
    cloudSync = null;
    if (!user) {
      document.body.classList.add('auth-locked');
      gate.hidden = false;
      form.hidden = false;
      $('#auth-signout').hidden = true;
      $('#auth-error').hidden = true;
      $('#auth-title').textContent = 'Twoje łowiska na każdym urządzeniu';
      description.textContent = 'Zaloguj się, aby synchronizować łowiska, pinezki i wyprawy między telefonem, tabletem i komputerem.';
      $('#auth-password-wrap').hidden = false;
      $('#auth-password').required = true;
      setStatus('Wylogowano');
      return;
    }
    document.body.classList.add('auth-locked');
    gate.hidden = false;
    form.hidden = true;
    $('#auth-signout').hidden = false;
    $('#auth-title').textContent = 'Synchronizuję Twoje dane';
    description.textContent = `Konto: ${user.email || ''}`;
    $('#auth-error').hidden = true;
    setStatus('Wczytuję dane z chmury…');
    const generation = user.uid;
    const syncer = firebase.createSyncer(user, setStatus);
    cloudSync = syncer;
    try {
      await syncer.start(getCloudData());
      if (signedInUser?.uid !== generation) return;
      document.body.classList.remove('auth-locked');
      gate.hidden = true;
      if (mapKey) loadGoogleMaps(mapKey);
    } catch (error) {
      if (signedInUser?.uid !== generation) return;
      $('#auth-title').textContent = 'Nie udało się wczytać danych';
      description.textContent = 'Sprawdź połączenie internetowe i reguły bazy Firestore, a potem zaloguj się ponownie.';
      showAuthError(firebaseMessage(error));
      form.hidden = true;
      $('#auth-signout').hidden = false;
      setStatus('Synchronizacja niedostępna');
    }
  });

  async function runAuth(action) {
    const email = $('#auth-email').value.trim();
    const password = $('#auth-password').value;
    $('#auth-error').hidden = true;
    setAuthBusy(true);
    try { await action(email, password); }
    catch (error) { showAuthError(firebaseMessage(error)); }
    finally { setAuthBusy(false); }
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    runAuth((email, password) => firebase.signIn(email, password));
  });
  $('#auth-register').addEventListener('click', () => runAuth((email, password) => firebase.createAccount(email, password)));
  $('#auth-reset').addEventListener('click', async () => {
    const email = $('#auth-email').value.trim();
    if (!email) { showAuthError('Najpierw wpisz adres e-mail.'); return; }
    $('#auth-error').hidden = true;
    setAuthBusy(true);
    try { await firebase.sendReset(email); showAuthError('Wysłaliśmy wiadomość z linkiem do zmiany hasła.'); }
    catch (error) { showAuthError(firebaseMessage(error)); }
    finally { setAuthBusy(false); }
  });
  const signOut = () => firebase.signOut().catch((error) => showAuthError(firebaseMessage(error)));
  $('#signout-button').addEventListener('click', signOut);
  $('#mobile-signout-button').addEventListener('click', signOut);
  $('#auth-signout').addEventListener('click', signOut);
}

function setMapMessage(message, visible = true) {
  els.mapMessage.textContent = message;
  els.mapMessage.classList.toggle('visible', visible);
}

function openSettings() {
  els.apiKey.value = mapKey;
  els.settingsDialog.showModal();
}

function loadGoogleMaps(key) {
  if (!key.trim()) {
    els.mapEmpty.classList.remove('hidden');
    setMapMessage('', false);
    return;
  }
  if (window.google?.maps) {
    initializeMap().catch((error) => mapLoadFailed(error));
    return;
  }
  if (document.querySelector('script[data-google-maps]')) return;
  window.gm_authFailure = () => mapLoadFailed(new Error('Google nie zaakceptował klucza API. Sprawdź ograniczenia klucza i Maps JavaScript API.'));
  const script = document.createElement('script');
  script.dataset.googleMaps = 'true';
  script.async = true;
  script.defer = true;
  script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key.trim())}&callback=initGoogleMaps&libraries=marker&v=weekly&language=pl&region=PL`;
  script.onerror = () => mapLoadFailed(new Error('Nie udało się pobrać mapy Google. Sprawdź połączenie z internetem.'));
  document.head.append(script);
}

window.initGoogleMaps = async () => {
  try {
    await initializeMap();
  } catch (error) {
    mapLoadFailed(error);
  }
};

async function initializeMap() {
  const { Map } = await google.maps.importLibrary('maps');
  const markerLibrary = await google.maps.importLibrary('marker');
  AdvancedMarkerElement = markerLibrary.AdvancedMarkerElement;
  map = new Map(els.map, {
    center: { lat: 50.82, lng: 23.0 },
    zoom: 9,
    mapId: 'DEMO_MAP_ID',
    mapTypeId: els.mapType.value,
    clickableIcons: false,
    streetViewControl: false,
    fullscreenControl: true,
    mapTypeControl: false,
  });
  infoWindow = new google.maps.InfoWindow();
  map.addListener('click', (event) => {
    if (!event.latLng) return;
    const position = { lat: event.latLng.lat(), lng: event.latLng.lng() };
    if (addingFishery) {
      const targetFisheryId = placingFisheryId;
      stopAddingMode();
      const existing = fisheries.find((item) => item.id === targetFisheryId);
      openFisheryDialog(existing || null, position);
    } else if (addingPin) {
      stopAddingMode();
      openPinDialog(null, position);
    }
  });
  map.addListener('tilesloaded', () => {
    els.mapEmpty.classList.add('hidden');
    setMapMessage('', false);
  });
  els.mapEmpty.classList.add('hidden');
  renderMarkers();
  const firstLocation = fisheries.find((item) => Number.isFinite(Number(item.lat)) && item.lat !== null) || pins[0];
  if (firstLocation) map.setCenter({ lat: Number(firstLocation.lat), lng: Number(firstLocation.lng) });
}

function mapLoadFailed(error) {
  map = null;
  els.mapEmpty.classList.remove('hidden');
  setMapMessage(error?.message || 'Nie udało się uruchomić mapy.');
}

function markerElement(type) {
  const wrapper = document.createElement('div');
  wrapper.className = `map-marker ${type}`;
  const glyph = document.createElement('span');
  glyph.textContent = type === 'fishery' ? '🌊' : (TYPES[type]?.glyph || '📍');
  wrapper.append(glyph);
  return wrapper;
}

function renderMarkers() {
  if (!map || !AdvancedMarkerElement) return;
  for (const marker of liveMarkers.values()) marker.map = null;
  liveMarkers.clear();
  for (const pin of filteredPins()) {
    const marker = new AdvancedMarkerElement({
      map,
      position: { lat: Number(pin.lat), lng: Number(pin.lng) },
      title: pin.name,
      content: markerElement(pin.type),
    });
    marker.addEventListener('gmp-click', () => showPinInfo(pin, marker));
    liveMarkers.set(`pin:${pin.id}`, marker);
  }
  const selectedFishery = els.fisheryFilter.value;
  for (const fishery of fisheries) {
    if (selectedFishery !== 'all' && fishery.id !== selectedFishery) continue;
    if (fishery.lat === null || fishery.lng === null || fishery.lat === undefined || fishery.lng === undefined) continue;
    const marker = new AdvancedMarkerElement({
      map,
      position: { lat: Number(fishery.lat), lng: Number(fishery.lng) },
      title: fishery.name,
      content: markerElement('fishery'),
    });
    marker.addEventListener('gmp-click', () => showFisheryInfo(fishery, marker));
    liveMarkers.set(`fishery:${fishery.id}`, marker);
  }
}

function showPinInfo(pin, marker) {
  const box = document.createElement('div');
  box.className = 'info-window';
  const title = document.createElement('strong');
  title.textContent = pin.name;
  const type = document.createElement('div');
  type.textContent = TYPES[pin.type].label;
  box.append(title, type);
  if (pin.depth) {
    const depth = document.createElement('div');
    depth.textContent = `Głębokość: ${pin.depth} m`;
    box.append(depth);
  }
  const link = document.createElement('a');
  link.href = mapsDirectionUrl(pin);
  link.target = '_blank';
  link.rel = 'noreferrer';
  link.textContent = 'Nawiguj w Google Maps ↗';
  box.append(link);
  infoWindow.setContent(box);
  infoWindow.open({ map, anchor: marker });
}

function showFisheryInfo(fishery, marker) {
  const box = document.createElement('div');
  box.className = 'info-window';
  const title = document.createElement('strong');
  title.textContent = fishery.name;
  const label = document.createElement('div');
  label.textContent = 'Łowisko';
  box.append(title, label);
  if (fishery.note) {
    const note = document.createElement('div');
    note.textContent = fishery.note;
    box.append(note);
  }
  const directions = document.createElement('a');
  directions.href = mapsDirectionUrl(fishery);
  directions.target = '_blank';
  directions.rel = 'noreferrer';
  directions.textContent = 'Nawiguj do łowiska ↗';
  box.append(directions);
  const edit = document.createElement('button');
  edit.type = 'button';
  edit.className = 'mini-button';
  edit.textContent = 'Edytuj łowisko';
  edit.addEventListener('click', () => openFisheryDialog(fishery));
  box.append(edit);
  infoWindow.setContent(box);
  infoWindow.open({ map, anchor: marker });
}

function filteredPins() {
  const query = els.search.value.trim().toLocaleLowerCase('pl');
  const type = els.typeFilter.value;
  const fisheryId = els.fisheryFilter.value;
  return [...pins].filter((pin) => {
    if (fisheryId !== 'all' && pin.fisheryId !== fisheryId) return false;
    if (type !== 'all' && pin.type !== type) return false;
    if (!query) return true;
    const fisheryName = fisheries.find((item) => item.id === pin.fisheryId)?.name || '';
    return [pin.name, pin.note, pin.bait, fisheryName, TYPES[pin.type].label, pin.lat, pin.lng]
      .some((value) => String(value || '').toLocaleLowerCase('pl').includes(query));
  }).sort((a, b) => String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt)));
}

function renderFisheryControls() {
  const selectedFishery = els.fisheryFilter.value || 'all';
  els.fisheryFilter.replaceChildren(new Option('Wszystkie łowiska', 'all'));
  for (const fishery of [...fisheries].sort((a, b) => a.name.localeCompare(b.name, 'pl'))) {
    const category = fishery.category ? ` · ${fishery.category}` : '';
    const pending = fishery.lat === null || fishery.lng === null ? ' — wskaż punkt' : '';
    els.fisheryFilter.add(new Option(`${fishery.name}${category}${pending}`, fishery.id));
  }
  els.fisheryFilter.value = fisheries.some((item) => item.id === selectedFishery) ? selectedFishery : 'all';
  els.fisheryActions.hidden = els.fisheryFilter.value === 'all';
  const selected = fisheries.find((item) => item.id === els.fisheryFilter.value);
  $('#set-fishery-location-button').textContent = selected?.lat === null || selected?.lat === undefined ? 'Ustaw na mapie' : 'Zmień punkt na mapie';

  const selectedPinFishery = els.pinFishery.value;
  els.pinFishery.replaceChildren(new Option('Bez przypisanego łowiska', ''));
  for (const fishery of [...fisheries].sort((a, b) => a.name.localeCompare(b.name, 'pl'))) {
    els.pinFishery.add(new Option(fishery.name, fishery.id));
  }
  els.pinFishery.value = fisheries.some((item) => item.id === selectedPinFishery) ? selectedPinFishery : '';
}

function renderList() {
  els.pinList.replaceChildren();
  const shown = filteredPins();
  els.pinCount.textContent = String(pins.length);
  els.listEmpty.hidden = pins.length > 0;
  els.pinList.hidden = pins.length === 0;
  for (const pin of shown) {
    const card = document.createElement('article');
    card.className = 'pin-card';
    const top = document.createElement('div');
    top.className = 'pin-card-top';
    const dot = document.createElement('span');
    dot.className = `pin-dot ${pin.type}`;
    const main = document.createElement('div');
    main.className = 'pin-main';
    const title = document.createElement('h3');
    title.className = 'pin-title';
    title.textContent = pin.name;
    const kind = document.createElement('p');
    kind.className = 'pin-kind';
    const fisheryName = fisheries.find((item) => item.id === pin.fisheryId)?.name;
    kind.textContent = fisheryName ? `${TYPES[pin.type].label} · ${fisheryName}` : TYPES[pin.type].label;
    main.append(title, kind);
    top.append(dot, main);
    card.append(top);
    const bits = [];
    if (pin.depth) bits.push(`${pin.depth} m głębokości`);
    if (pin.bait) bits.push(`Przynęta: ${pin.bait}`);
    bits.push(`${Number(pin.lat).toFixed(5)}, ${Number(pin.lng).toFixed(5)}`);
    const meta = document.createElement('p');
    meta.className = 'pin-meta';
    meta.textContent = bits.join(' · ');
    card.append(meta);
    if (pin.note) {
      const note = document.createElement('p');
      note.className = 'pin-note';
      note.textContent = pin.note;
      card.append(note);
    }
    const actions = document.createElement('div');
    actions.className = 'pin-actions';
    actions.append(
      makeMiniButton('Pokaż', () => focusPin(pin)),
      makeMiniButton('Edytuj', () => openPinDialog(pin)),
      makeMiniButton('Nawiguj ↗', () => window.open(mapsDirectionUrl(pin), '_blank', 'noopener,noreferrer')),
    );
    card.append(actions);
    els.pinList.append(card);
  }
  if (pins.length > 0 && shown.length === 0) {
    const noMatches = document.createElement('p');
    noMatches.className = 'pin-meta';
    noMatches.textContent = 'Nie znaleziono pasujących pinezek.';
    els.pinList.append(noMatches);
  }
}

function setSidebarTab(tabName) {
  const journal = tabName === 'journal';
  els.placesTab.classList.toggle('active', !journal);
  els.journalTab.classList.toggle('active', journal);
  els.placesTab.setAttribute('aria-selected', String(!journal));
  els.journalTab.setAttribute('aria-selected', String(journal));
  els.placesPanel.hidden = journal;
  els.journalPanel.hidden = !journal;
  els.addPinMobile.hidden = journal;
  if (journal) renderJournal();
}

function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatJournalDate(date) {
  if (!date) return 'Bez daty';
  return new Date(`${date}T12:00:00`).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' });
}

function weightLabel(value) {
  if (value === null || value === undefined || value === '') return '';
  const weight = Number(value);
  return Number.isFinite(weight) ? `${weight.toLocaleString('pl-PL', { maximumFractionDigits: 2 })} kg` : '';
}

function polishCount(count, one, few, many) {
  const lastTwo = count % 100;
  const last = count % 10;
  if (count === 1) return one;
  if (lastTwo >= 12 && lastTwo <= 14) return many;
  return last >= 2 && last <= 4 ? few : many;
}

function journalTrips() {
  const fisheryId = els.journalFisheryFilter.value;
  return [...trips]
    .filter((trip) => fisheryId === 'all' || trip.fisheryId === fisheryId)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
}

function renderJournalFilters() {
  const selected = els.journalFisheryFilter.value || 'all';
  els.journalFisheryFilter.replaceChildren(new Option('Wszystkie łowiska', 'all'));
  for (const fishery of [...fisheries].sort((a, b) => a.name.localeCompare(b.name, 'pl'))) {
    els.journalFisheryFilter.add(new Option(fishery.name, fishery.id));
  }
  els.journalFisheryFilter.value = fisheries.some((item) => item.id === selected) ? selected : 'all';
}

function renderJournal() {
  renderJournalFilters();
  const shownTrips = journalTrips();
  const catches = shownTrips.flatMap((trip) => trip.catches.map((item) => ({ ...item, tripDate: trip.date })));
  const totalWeight = catches.reduce((sum, item) => sum + (Number.isFinite(Number(item.weight)) ? Number(item.weight) : 0), 0);
  const heaviest = catches.reduce((max, item) => Math.max(max, Number(item.weight) || 0), 0);
  const summaryItems = [
    [String(shownTrips.length), 'wypraw'],
    [String(catches.length), 'złowionych ryb'],
    [weightLabel(totalWeight) || '0 kg', `łącznie · rekord ${weightLabel(heaviest) || '0 kg'}`],
  ];
  els.journalSummary.replaceChildren();
  for (const [value, label] of summaryItems) {
    const card = document.createElement('div');
    card.className = 'summary-card';
    const strong = document.createElement('strong');
    strong.textContent = value;
    const small = document.createElement('span');
    small.textContent = label;
    card.append(strong, small);
    els.journalSummary.append(card);
  }
  renderBaitStats(catches);
  els.tripCount.textContent = String(shownTrips.length);
  els.tripList.replaceChildren();
  els.tripEmpty.hidden = shownTrips.length > 0;
  for (const trip of shownTrips) {
    const card = document.createElement('article');
    card.className = 'trip-card';
    const title = document.createElement('h4');
    title.textContent = formatJournalDate(trip.date);
    const fishery = fisheries.find((item) => item.id === trip.fisheryId);
    const pin = pins.find((item) => item.id === trip.pinId);
    const weight = trip.catches.reduce((sum, item) => sum + (Number(item.weight) || 0), 0);
    const detail = document.createElement('p');
    detail.textContent = [fishery?.name || 'Bez wybranego łowiska', pin?.name, `${trip.catches.length} ${polishCount(trip.catches.length, 'ryba', 'ryby', 'ryb')}`, weight ? weightLabel(weight) : '']
      .filter(Boolean).join(' · ');
    card.append(title, detail);
    if (trip.conditions) {
      const conditions = document.createElement('p');
      conditions.textContent = trip.conditions;
      card.append(conditions);
    }
    const actions = document.createElement('div');
    actions.className = 'trip-card-actions';
    actions.append(
      makeMiniButton('Otwórz', () => openTripDetails(trip.id)),
      makeMiniButton('Edytuj', () => openTripDialog(trip)),
    );
    card.append(actions);
    els.tripList.append(card);
  }
}

function renderBaitStats(catches) {
  els.baitStats.replaceChildren();
  const groups = new Map();
  for (const item of catches) {
    const bait = item.bait?.trim() || 'Bez podanej przynęty';
    const group = groups.get(bait) || { count: 0, weight: 0 };
    group.count += 1;
    group.weight += Number(item.weight) || 0;
    groups.set(bait, group);
  }
  const ranked = [...groups.entries()].sort((a, b) => b[1].count - a[1].count || b[1].weight - a[1].weight);
  if (!ranked.length) {
    const empty = document.createElement('p');
    empty.className = 'bait-stats-empty';
    empty.textContent = 'Dodaj złowione ryby z wpisaną przynętą, a pokażę ich liczbę i łączną wagę.';
    els.baitStats.append(empty);
    return;
  }
  const maxCount = Math.max(...ranked.map(([, group]) => group.count));
  for (const [bait, group] of ranked) {
    const row = document.createElement('div');
    row.className = 'bait-stat';
    const name = document.createElement('span');
    name.className = 'bait-stat-name';
    name.textContent = bait;
    const count = document.createElement('span');
    count.className = 'bait-stat-count';
    count.textContent = `${group.count} ${polishCount(group.count, 'ryba', 'ryby', 'ryb')} · ${weightLabel(group.weight) || '0 kg'}`;
    const track = document.createElement('div');
    track.className = 'bait-stat-track';
    const fill = document.createElement('div');
    fill.className = 'bait-stat-fill';
    fill.style.width = `${Math.max(8, group.count / maxCount * 100)}%`;
    track.append(fill);
    row.append(name, count, track);
    els.baitStats.append(row);
  }
}

function updateTripPinOptions(selectedPinId = '') {
  const fisheryId = $('#trip-fishery').value;
  const available = [...pins].filter((pin) => !fisheryId || pin.fisheryId === fisheryId);
  $('#trip-pin').replaceChildren(new Option('Bez wybranej pinezki', ''));
  for (const pin of available.sort((a, b) => a.name.localeCompare(b.name, 'pl'))) {
    $('#trip-pin').add(new Option(pin.name, pin.id));
  }
  $('#trip-pin').value = available.some((pin) => pin.id === selectedPinId) ? selectedPinId : '';
}

function openTripDialog(trip = null) {
  editingTripId = trip?.id || null;
  els.tripDialogTitle.textContent = trip ? 'Edytuj wyprawę' : 'Nowa wyprawa';
  $('#trip-date').value = trip?.date || localDateString();
  $('#trip-conditions').value = trip?.conditions || '';
  $('#trip-note').value = trip?.note || '';
  $('#trip-fishery').replaceChildren(new Option('Bez wybranego łowiska', ''));
  for (const fishery of [...fisheries].sort((a, b) => a.name.localeCompare(b.name, 'pl'))) {
    $('#trip-fishery').add(new Option(fishery.name, fishery.id));
  }
  const selectedFishery = trip?.fisheryId || (els.fisheryFilter.value !== 'all' ? els.fisheryFilter.value : '');
  $('#trip-fishery').value = selectedFishery;
  updateTripPinOptions(trip?.pinId || '');
  els.tripDialog.showModal();
}

function openTripDetails(tripId) {
  currentTripId = tripId;
  renderTripDetails();
  els.tripDetailDialog.showModal();
}

function renderTripDetails() {
  const trip = trips.find((item) => item.id === currentTripId);
  if (!trip) return;
  els.tripDetailTitle.textContent = formatJournalDate(trip.date);
  const fishery = fisheries.find((item) => item.id === trip.fisheryId);
  const pin = pins.find((item) => item.id === trip.pinId);
  els.tripDetailMeta.replaceChildren();
  for (const value of [fishery?.name, pin?.name, trip.conditions, trip.note].filter(Boolean)) {
    const line = document.createElement('div');
    line.textContent = value;
    els.tripDetailMeta.append(line);
  }
  els.tripCatchCount.textContent = String(trip.catches.length);
  els.tripCatchList.replaceChildren();
  if (!trip.catches.length) {
    const empty = document.createElement('p');
    empty.className = 'bait-stats-empty';
    empty.textContent = 'Nie dodano jeszcze ryb do tej wyprawy.';
    els.tripCatchList.append(empty);
  }
  for (const item of trip.catches) {
    const card = document.createElement('article');
    card.className = 'catch-card';
    const body = document.createElement('div');
    const title = document.createElement('h4');
    title.textContent = item.species;
    const meta = document.createElement('p');
    meta.textContent = [weightLabel(item.weight), item.length ? `${item.length} cm` : '', item.bait, item.time]
      .filter(Boolean).join(' · ') || 'Brak dodatkowych danych';
    body.append(title, meta);
    if (item.note) {
      const note = document.createElement('p');
      note.textContent = item.note;
      body.append(note);
    }
    const actions = document.createElement('div');
    actions.className = 'catch-card-actions';
    actions.append(makeMiniButton('Edytuj', () => openCatchDialog(item)));
    actions.append(makeMiniButton('Usuń', () => deleteCatch(item.id)));
    card.append(body, actions);
    if (item.photo) {
      const img = document.createElement('img');
      img.className = 'catch-card-photo';
      img.src = item.photo;
      img.alt = `Zdjęcie: ${item.species}`;
      card.append(img);
    }
    els.tripCatchList.append(card);
  }
}

function openCatchDialog(item = null) {
  editingCatchId = item?.id || null;
  els.catchDialogTitle.textContent = item ? 'Edytuj rybę' : 'Dodaj rybę';
  $('#catch-species').value = item?.species || '';
  $('#catch-weight').value = item?.weight ?? '';
  $('#catch-length').value = item?.length ?? '';
  $('#catch-bait').value = item?.bait || '';
  $('#catch-time').value = item?.time || '';
  $('#catch-note').value = item?.note || '';
  els.catchPhoto.value = '';
  $('#remove-catch-photo').checked = false;
  $('#remove-photo-wrap').hidden = !item?.photo;
  els.catchPhotoPreview.src = item?.photo || '';
  els.catchPhotoPreview.hidden = !item?.photo;
  els.catchDialog.showModal();
  setTimeout(() => $('#catch-species').focus(), 0);
}

async function compressCatchPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 960 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.68);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function deleteCatch(catchId) {
  const trip = trips.find((item) => item.id === currentTripId);
  const item = trip?.catches.find((entry) => entry.id === catchId);
  if (!trip || !item || !confirm(`Usunąć zapis „${item.species}”?`)) return;
  trip.catches = trip.catches.filter((entry) => entry.id !== catchId);
  trip.updatedAt = new Date().toISOString();
  persistTrips();
  showToast('Usunięto rybę z wyprawy.');
}

function makeMiniButton(label, action) {
  const button = document.createElement('button');
  button.className = 'mini-button';
  button.type = 'button';
  button.textContent = label;
  button.addEventListener('click', action);
  return button;
}

function focusPin(pin) {
  if (!map) {
    showToast('Najpierw podłącz mapę Google w ustawieniach.');
    return;
  }
  map.panTo({ lat: Number(pin.lat), lng: Number(pin.lng) });
  map.setZoom(Math.max(map.getZoom() || 0, 14));
  const marker = liveMarkers.get(`pin:${pin.id}`);
  if (marker) showPinInfo(pin, marker);
}

function openPinDialog(pin = null, position = null) {
  renderFisheryControls();
  editingId = pin?.id || null;
  els.pinTitle.textContent = pin ? 'Edytuj miejsce' : 'Dodaj miejsce';
  $('#pin-name').value = pin?.name || '';
  $('#pin-type').value = pin?.type || 'spot';
  $('#pin-depth').value = pin?.depth || '';
  $('#pin-lat').value = pin ? Number(pin.lat).toFixed(6) : (position?.lat ?? '').toString();
  $('#pin-lng').value = pin ? Number(pin.lng).toFixed(6) : (position?.lng ?? '').toString();
  $('#pin-bait').value = pin?.bait || '';
  $('#pin-note').value = pin?.note || '';
  $('#pin-fishery').value = pin?.fisheryId || (els.fisheryFilter.value !== 'all' ? els.fisheryFilter.value : '');
  els.deletePin.hidden = !pin;
  els.pinDialog.showModal();
  setTimeout(() => $('#pin-name').focus(), 0);
}

function openFisheryDialog(fishery = null, position = null) {
  editingFisheryId = fishery?.id || null;
  els.fisheryTitle.textContent = fishery ? 'Edytuj łowisko' : 'Dodaj łowisko';
  $('#fishery-name').value = fishery?.name || '';
  const lat = position?.lat ?? fishery?.lat;
  const lng = position?.lng ?? fishery?.lng;
  $('#fishery-lat').value = lat === null || lat === undefined ? '' : Number(lat).toFixed(6);
  $('#fishery-lng').value = lng === null || lng === undefined ? '' : Number(lng).toFixed(6);
  $('#fishery-note').value = fishery?.note || '';
  els.deleteFishery.hidden = !fishery;
  els.fisheryDialog.showModal();
  setTimeout(() => $('#fishery-name').focus(), 0);
}

function stopAddingMode() {
  addingPin = false;
  addingFishery = false;
  placingFisheryId = null;
  els.addBanner.hidden = true;
  els.addPin.textContent = '＋ Dodaj pinezkę';
  els.addFishery.textContent = '＋ Dodaj łowisko';
}

function startAddingPin() {
  if (!map) {
    openSettings();
    return;
  }
  addingFishery = false;
  addingPin = true;
  els.addBanner.hidden = false;
  $('#add-mode-text').textContent = 'Kliknij mapę, aby wskazać pinezkę.';
  els.addPin.textContent = 'Kliknij mapę…';
  showToast('Kliknij mapę w miejscu, które chcesz zapisać.');
}

function startAddingFishery(fisheryId = null) {
  if (!map) {
    openSettings();
    return;
  }
  addingPin = false;
  addingFishery = true;
  placingFisheryId = fisheryId;
  els.addBanner.hidden = false;
  $('#add-mode-text').textContent = 'Kliknij mapę, aby wskazać łowisko.';
  els.addFishery.textContent = 'Kliknij mapę…';
  showToast('Kliknij na mapie punkt reprezentujący łowisko.');
}

function mapsDirectionUrl(pin) {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${pin.lat},${pin.lng}`)}`;
}

function downloadJson() {
  const blob = new Blob([JSON.stringify({ version: 3, exportedAt: new Date().toISOString(), fisheries, pins, trips }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const date = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `moja-mapa-lowisk-${date}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
  showToast('Zapisano kopię łowisk, pinezek i dziennika.');
}

function importJson(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      const incoming = Array.isArray(parsed) ? parsed : parsed.pins;
      const incomingFisheries = Array.isArray(parsed) || !Array.isArray(parsed.fisheries) ? fisheries : parsed.fisheries;
      const incomingTrips = Array.isArray(parsed) || !Array.isArray(parsed.trips) ? trips : parsed.trips;
      if (!Array.isArray(incoming) || !incoming.every(isValidPin)) throw new Error('Zły format kopii.');
      if (!Array.isArray(incomingFisheries) || !incomingFisheries.every(isValidFishery)) throw new Error('Lista łowisk w kopii ma zły format.');
      if (!Array.isArray(incomingTrips) || !incomingTrips.every(isValidTrip)) throw new Error('Dziennik wypraw w kopii ma zły format.');
      const catchCount = incomingTrips.reduce((sum, trip) => sum + trip.catches.length, 0);
      if (!confirm(`Wczytać ${incomingFisheries.length} łowisk, ${incoming.length} pinezek i ${incomingTrips.length} wypraw (${catchCount} ryb)? Zastąpią obecne dane na tym urządzeniu.`)) return;
      fisheries = incomingFisheries.map((fishery) => ({
        ...fishery,
        lat: fishery.lat === null || fishery.lat === undefined ? null : Number(fishery.lat),
        lng: fishery.lng === null || fishery.lng === undefined ? null : Number(fishery.lng),
      }));
      const validIds = new Set(fisheries.map((fishery) => fishery.id));
      pins = incoming.map((pin) => ({
        ...pin,
        lat: Number(pin.lat),
        lng: Number(pin.lng),
        fisheryId: validIds.has(pin.fisheryId) ? pin.fisheryId : null,
      }));
      const validPinIds = new Set(pins.map((pin) => pin.id));
      trips = incomingTrips.map((trip) => ({
        ...trip,
        fisheryId: validIds.has(trip.fisheryId) ? trip.fisheryId : null,
        pinId: validPinIds.has(trip.pinId) ? trip.pinId : null,
        catches: trip.catches.map((item) => ({
          ...item,
          weight: item.weight === null || item.weight === undefined || item.weight === '' ? null : Number(item.weight),
          length: item.length === null || item.length === undefined || item.length === '' ? null : Number(item.length),
        })),
      }));
      persist();
      persistTrips();
      showToast(`Wczytano ${fisheries.length} łowisk, ${pins.length} pinezek i ${trips.length} wypraw.`);
    } catch (error) {
      showToast(error.message || 'Nie udało się odczytać kopii JSON.');
    } finally {
      els.importFile.value = '';
    }
  };
  reader.readAsText(file, 'utf-8');
}

function closeDialog(id) { document.getElementById(id)?.close(); }

$('#map-settings-button').addEventListener('click', openSettings);
els.addPin.addEventListener('click', startAddingPin);
els.addPinMobile.addEventListener('click', startAddingPin);
$('#first-pin-button').addEventListener('click', startAddingPin);
els.addFishery.addEventListener('click', () => startAddingFishery());
$('#set-fishery-location-button').addEventListener('click', () => startAddingFishery(els.fisheryFilter.value));
$('#edit-fishery-button').addEventListener('click', () => {
  const fishery = fisheries.find((item) => item.id === els.fisheryFilter.value);
  if (fishery) openFisheryDialog(fishery);
});
els.cancelAdd.addEventListener('click', stopAddingMode);
$('#export-button').addEventListener('click', downloadJson);
$('#import-button').addEventListener('click', () => els.importFile.click());
$('#mobile-export-button').addEventListener('click', () => {
  $('#mobile-actions').open = false;
  $('#export-button').click();
});
$('#mobile-import-button').addEventListener('click', () => {
  $('#mobile-actions').open = false;
  $('#import-button').click();
});
els.importFile.addEventListener('change', (event) => {
  const file = event.target.files?.[0];
  if (file) importJson(file);
});
els.search.addEventListener('input', () => { renderList(); renderMarkers(); });
els.typeFilter.addEventListener('change', () => { renderList(); renderMarkers(); });
els.fisheryFilter.addEventListener('change', () => {
  const selected = fisheries.find((item) => item.id === els.fisheryFilter.value);
  els.fisheryActions.hidden = !selected;
  $('#set-fishery-location-button').textContent = selected?.lat === null || selected?.lat === undefined ? 'Ustaw na mapie' : 'Zmień punkt na mapie';
  renderList();
  renderMarkers();
});
els.mapType.addEventListener('change', () => map?.setMapTypeId(els.mapType.value));
$('#settings-button').addEventListener('click', openSettings);
$('#locate-button').addEventListener('click', () => {
  if (!map) { openSettings(); return; }
  if (!navigator.geolocation) { showToast('Ta przeglądarka nie udostępnia lokalizacji.'); return; }
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => { map.panTo({ lat: coords.latitude, lng: coords.longitude }); map.setZoom(15); },
    () => showToast('Nie udało się pobrać lokalizacji. Sprawdź zgodę przeglądarki.'),
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
  );
});
$('#save-here-button').addEventListener('click', () => {
  if (!navigator.geolocation) { showToast('Ta przeglądarka nie udostępnia lokalizacji.'); return; }
  showToast('Pobieram Twoją lokalizację…');
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      stopAddingMode();
      openPinDialog(null, { lat: Number(coords.latitude.toFixed(6)), lng: Number(coords.longitude.toFixed(6)) });
    },
    () => showToast('Nie udało się pobrać lokalizacji. Sprawdź zgodę przeglądarki.'),
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
  );
});
$('#weather-button').addEventListener('click', async () => {
  if (!map) { openSettings(); return; }
  const center = map.getCenter();
  showToast('Pobieram pogodę…');
  try {
    const response = await fetch(`/api/weather?lat=${center.lat()}&lng=${center.lng()}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Błąd pogody.');
    const parts = [
      data.description,
      data.temperature !== null ? `${Math.round(data.temperature)}°C` : '',
      data.feelsLike !== null ? `odczuwalna ${Math.round(data.feelsLike)}°C` : '',
      data.windKmh !== null ? `wiatr ${Math.round(data.windKmh)} km/h` : '',
      data.rainChance !== null ? `opady ${data.rainChance}%` : '',
    ].filter(Boolean);
    showToast(parts.join(', '));
  } catch (error) {
    showToast(error.message || 'Nie udało się pobrać pogody.');
  }
});
$('#help-button').addEventListener('click', () => els.helpDialog.showModal());
document.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', () => closeDialog(button.dataset.close)));
els.placesTab.addEventListener('click', () => setSidebarTab('places'));
els.journalTab.addEventListener('click', () => setSidebarTab('journal'));
$('#add-trip-button').addEventListener('click', () => openTripDialog());
$('#first-trip-button').addEventListener('click', () => openTripDialog());
els.journalFisheryFilter.addEventListener('change', renderJournal);
$('#trip-fishery').addEventListener('change', () => updateTripPinOptions());
$('#trip-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const previous = trips.find((trip) => trip.id === editingTripId);
  const pin = pins.find((item) => item.id === $('#trip-pin').value);
  const trip = {
    id: editingTripId || crypto.randomUUID(),
    date: $('#trip-date').value,
    fisheryId: $('#trip-fishery').value || pin?.fisheryId || null,
    pinId: $('#trip-pin').value || null,
    conditions: $('#trip-conditions').value.trim(),
    note: $('#trip-note').value.trim(),
    catches: previous?.catches || [],
    createdAt: previous?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  trips = previous ? trips.map((item) => item.id === editingTripId ? trip : item) : [...trips, trip];
  if (!persistTrips()) return;
  els.tripDialog.close();
  if (!previous) openTripDetails(trip.id);
  showToast(previous ? 'Zapisano wyprawę.' : 'Dodano wyprawę. Możesz dopisać złowione ryby.');
});

$('#add-catch-button').addEventListener('click', () => openCatchDialog());
$('#edit-trip-button').addEventListener('click', () => {
  const trip = trips.find((item) => item.id === currentTripId);
  if (trip) openTripDialog(trip);
});
$('#delete-trip-button').addEventListener('click', () => {
  const trip = trips.find((item) => item.id === currentTripId);
  if (!trip || !confirm(`Usunąć wyprawę z ${formatJournalDate(trip.date)} wraz ze wszystkimi rybami?`)) return;
  trips = trips.filter((item) => item.id !== currentTripId);
  currentTripId = null;
  persistTrips();
  els.tripDetailDialog.close();
  showToast('Usunięto wyprawę.');
});
els.catchPhoto.addEventListener('change', () => {
  const file = els.catchPhoto.files?.[0];
  if (!file) return;
  if (catchPreviewObjectUrl) URL.revokeObjectURL(catchPreviewObjectUrl);
  catchPreviewObjectUrl = URL.createObjectURL(file);
  els.catchPhotoPreview.src = catchPreviewObjectUrl;
  els.catchPhotoPreview.hidden = false;
  $('#remove-catch-photo').checked = false;
});
$('#remove-catch-photo').addEventListener('change', (event) => {
  if (event.target.checked) {
    els.catchPhotoPreview.hidden = true;
    return;
  }
  const file = els.catchPhoto.files?.[0];
  const old = trips.find((trip) => trip.id === currentTripId)?.catches.find((item) => item.id === editingCatchId);
  if (file && catchPreviewObjectUrl) {
    els.catchPhotoPreview.src = catchPreviewObjectUrl;
    els.catchPhotoPreview.hidden = false;
  } else if (old?.photo) {
    els.catchPhotoPreview.src = old.photo;
    els.catchPhotoPreview.hidden = false;
  }
});
els.catchForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const trip = trips.find((item) => item.id === currentTripId);
  if (!trip) { showToast('Nie znaleziono wyprawy.'); return; }
  const previous = trip.catches.find((item) => item.id === editingCatchId);
  const weightText = $('#catch-weight').value.trim();
  const lengthText = $('#catch-length').value.trim();
  const weight = weightText ? Number(weightText) : null;
  const length = lengthText ? Number(lengthText) : null;
  if ((weight !== null && (!Number.isFinite(weight) || weight < 0)) || (length !== null && (!Number.isFinite(length) || length < 0))) {
    showToast('Sprawdź wagę i długość ryby.');
    return;
  }
  let photo = $('#remove-catch-photo').checked ? '' : (previous?.photo || '');
  const file = els.catchPhoto.files?.[0];
  if (file) {
    try { photo = await compressCatchPhoto(file); }
    catch { showToast('Nie udało się odczytać tego zdjęcia. Spróbuj wybrać inne.'); return; }
  }
  const item = {
    id: editingCatchId || crypto.randomUUID(),
    species: $('#catch-species').value.trim(),
    weight,
    length,
    bait: $('#catch-bait').value.trim(),
    time: $('#catch-time').value,
    note: $('#catch-note').value.trim(),
    photo,
    createdAt: previous?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  if (!item.species) { showToast('Wpisz gatunek ryby.'); return; }
  trip.catches = previous ? trip.catches.map((entry) => entry.id === editingCatchId ? item : entry) : [...trip.catches, item];
  trip.updatedAt = new Date().toISOString();
  if (!persistTrips()) return;
  els.catchDialog.close();
  showToast(previous ? 'Zapisano rybę.' : 'Dodano rybę do wyprawy.');
});
els.catchDialog.addEventListener('close', () => {
  if (catchPreviewObjectUrl) URL.revokeObjectURL(catchPreviewObjectUrl);
  catchPreviewObjectUrl = null;
  editingCatchId = null;
});
els.tripDetailDialog.addEventListener('close', () => { currentTripId = null; });

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  $('#install-app-button').hidden = false;
  $('#mobile-actions').classList.add('install-available');
});
$('#install-app-button').addEventListener('click', async () => {
  $('#mobile-actions').open = false;
  if (!deferredInstallPrompt) {
    showToast('W Chrome otwórz menu ⋮ i wybierz „Zainstaluj aplikację”.');
    return;
  }
  const prompt = deferredInstallPrompt;
  deferredInstallPrompt = null;
  await prompt.prompt();
  const choice = await prompt.userChoice;
  if (choice?.outcome === 'accepted') showToast('Instalowanie aplikacji…');
  $('#install-app-button').hidden = true;
  $('#mobile-actions').classList.remove('install-available');
});
window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  $('#install-app-button').hidden = true;
  $('#mobile-actions').classList.remove('install-available');
  showToast('Aplikacja została zainstalowana.');
});

els.settingsForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const nextKey = els.apiKey.value.trim();
  if (!nextKey) {
    localStorage.removeItem(MAPS_KEY);
    mapKey = '';
    map = null;
    els.mapEmpty.classList.remove('hidden');
    els.settingsDialog.close();
    window.location.reload();
    return;
  }
  if (nextKey !== mapKey) {
    mapKey = nextKey;
    localStorage.setItem(MAPS_KEY, mapKey);
    els.settingsDialog.close();
    if (window.google?.maps || document.querySelector('script[data-google-maps]')) {
      window.location.reload();
    } else {
      showToast('Łączenie z mapą Google…');
      loadGoogleMaps(mapKey);
    }
  } else {
    els.settingsDialog.close();
    loadGoogleMaps(mapKey);
  }
});

els.pinForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const lat = Number($('#pin-lat').value);
  const lng = Number($('#pin-lng').value);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    showToast('Sprawdź współrzędne geograficzne.');
    return;
  }
  const previous = pins.find((pin) => pin.id === editingId);
  const pin = {
    id: editingId || crypto.randomUUID(),
    name: $('#pin-name').value.trim(),
    type: $('#pin-type').value,
    lat,
    lng,
    depth: $('#pin-depth').value.trim(),
    bait: $('#pin-bait').value.trim(),
    note: $('#pin-note').value.trim(),
    fisheryId: $('#pin-fishery').value || null,
    createdAt: previous?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  if (!pin.name) { showToast('Wpisz nazwę miejsca.'); return; }
  pins = previous ? pins.map((item) => item.id === editingId ? pin : item) : [...pins, pin];
  persist();
  els.pinDialog.close();
  showToast(previous ? 'Zapisano zmiany.' : 'Dodano pinezkę.');
  if (map) focusPin(pin);
});

els.fisheryForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const latText = $('#fishery-lat').value.trim();
  const lngText = $('#fishery-lng').value.trim();
  const hasCoordinates = latText !== '' && lngText !== '';
  const name = $('#fishery-name').value.trim();
  if ((latText !== '') !== (lngText !== '') || (hasCoordinates && (
    !Number.isFinite(Number(latText)) || Number(latText) < -90 || Number(latText) > 90
    || !Number.isFinite(Number(lngText)) || Number(lngText) < -180 || Number(lngText) > 180
  ))) {
    showToast('Sprawdź współrzędne łowiska.');
    return;
  }
  const lat = hasCoordinates ? Number(latText) : null;
  const lng = hasCoordinates ? Number(lngText) : null;
  const duplicate = fisheries.some((item) => item.id !== editingFisheryId && item.name.toLocaleLowerCase('pl') === name.toLocaleLowerCase('pl'));
  if (duplicate) {
    showToast('Łowisko o tej nazwie jest już na liście.');
    return;
  }
  const previous = fisheries.find((item) => item.id === editingFisheryId);
  const fishery = {
    id: editingFisheryId || crypto.randomUUID(),
    name,
    lat,
    lng,
    note: $('#fishery-note').value.trim(),
    createdAt: previous?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  if (!name) { showToast('Wpisz nazwę łowiska.'); return; }
  fisheries = previous ? fisheries.map((item) => item.id === editingFisheryId ? fishery : item) : [...fisheries, fishery];
  persist();
  renderFisheryControls();
  els.fisheryFilter.value = fishery.id;
  els.fisheryActions.hidden = false;
  renderList();
  renderMarkers();
  els.fisheryDialog.close();
  showToast(previous ? 'Zapisano łowisko.' : 'Dodano łowisko do listy.');
  if (map) {
    map.panTo({ lat, lng });
    map.setZoom(Math.max(map.getZoom() || 0, 12));
  }
});

els.deleteFishery.addEventListener('click', () => {
  const fishery = fisheries.find((item) => item.id === editingFisheryId);
  if (!fishery || !confirm(`Usunąć łowisko „${fishery.name}”? Przypisane pinezki pozostaną, ale stracą przypisanie do łowiska.`)) return;
  fisheries = fisheries.filter((item) => item.id !== editingFisheryId);
  pins = pins.map((pin) => pin.fisheryId === editingFisheryId ? { ...pin, fisheryId: null } : pin);
  trips = trips.map((trip) => trip.fisheryId === editingFisheryId ? { ...trip, fisheryId: null } : trip);
  persist();
  persistTrips();
  els.fisheryDialog.close();
  showToast('Usunięto łowisko.');
});

els.deletePin.addEventListener('click', () => {
  const pin = pins.find((item) => item.id === editingId);
  if (!pin || !confirm(`Usunąć pinezkę „${pin.name}”?`)) return;
  pins = pins.filter((item) => item.id !== editingId);
  persist();
  els.pinDialog.close();
  showToast('Usunięto pinezkę.');
});

renderFisheryControls();
renderList();
renderJournal();
initializeCloudLogin();
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('./service-worker.js').catch(() => {}));
}
