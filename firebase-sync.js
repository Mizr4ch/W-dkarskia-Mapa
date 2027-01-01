const SDK = 'https://www.gstatic.com/firebasejs/13.5.1';

export async function createFirebaseClient(config) {
  const [appSdk, authSdk, storeSdk] = await Promise.all([
    import(`${SDK}/firebase-app.js`),
    import(`${SDK}/firebase-auth.js`),
    import(`${SDK}/firebase-firestore.js`),
  ]);
  const app = appSdk.initializeApp(config, 'MapaLowiskWeb');
  const auth = authSdk.getAuth(app);
  const db = storeSdk.initializeFirestore(app, { localCache: storeSdk.persistentLocalCache({ tabManager: storeSdk.persistentMultipleTabManager() }) });

  const refsFor = (uid) => Object.fromEntries(['fisheries', 'pins', 'trips'].map((name) => [
    name, storeSdk.doc(db, 'users', uid, 'sync', name),
  ]));

  function cleanTrips(items) {
    return items.map((trip) => ({
      ...trip,
      catches: (trip.catches || []).map(({ photo, ...fish }) => ({ ...fish, photo: '' })),
    }));
  }

  function encode(name, items) {
    return JSON.stringify(name === 'trips' ? cleanTrips(items) : items);
  }

  function mergeList(local, remote, name) {
    const merged = new Map((local || []).map((item) => [item.id, item]));
    for (const incoming of remote || []) {
      const current = merged.get(incoming.id);
      if (!current) {
        merged.set(incoming.id, incoming);
        continue;
      }
      const newer = Date.parse(incoming.updatedAt || '') >= Date.parse(current.updatedAt || '') ? incoming : current;
      const older = newer === incoming ? current : incoming;
      if (name === 'fisheries') {
        merged.set(incoming.id, {
          ...newer,
          lat: newer.lat ?? older.lat ?? null,
          lng: newer.lng ?? older.lng ?? null,
        });
      } else if (name === 'trips') {
        const photos = new Map((current.catches || []).map((fish) => [fish.id, fish.photo || '']));
        merged.set(incoming.id, {
          ...newer,
          catches: (newer.catches || []).map((fish) => ({ ...fish, photo: fish.photo || photos.get(fish.id) || '' })),
        });
      } else {
        merged.set(incoming.id, newer);
      }
    }
    return [...merged.values()];
  }

  const subscribe = (callback) => authSdk.onAuthStateChanged(auth, callback);
  const client = {
    subscribe,
    signIn: (email, password) => authSdk.signInWithEmailAndPassword(auth, email, password),
    createAccount: (email, password) => authSdk.createUserWithEmailAndPassword(auth, email, password),
    sendReset: (email) => authSdk.sendPasswordResetEmail(auth, email),
    signOut: () => authSdk.signOut(auth),
    createSyncer(user, onStatus = () => {}) {
      const refs = refsFor(user.uid);
      let listeners = [];
      let timer = null;
      let stopped = false;
      let current = null;
      let writing = Promise.resolve();

      async function writeAll(data) {
        writing = writing.then(async () => {
          if (stopped) return;
          await Promise.all(['fisheries', 'pins', 'trips'].map((name) => storeSdk.setDoc(refs[name], {
            json: encode(name, data[name] || []),
            updatedAt: storeSdk.serverTimestamp(),
          })));
        });
        return writing;
      }

      async function applyRemote(name, snapshot) {
        if (stopped || !current) return;
        let remote = [];
        if (snapshot.exists()) {
          try { remote = JSON.parse(snapshot.data().json || '[]'); } catch { onStatus('Nie można odczytać danych z chmury.'); return; }
        }
        const merged = mergeList(current[name], remote, name);
        const changed = encode(name, merged) !== encode(name, current[name] || []);
        current = { ...current, [name]: merged };
        if (changed) window.mapaApplyRemoteData(current);
        if (encode(name, merged) !== encode(name, remote)) {
          try {
            await storeSdk.setDoc(refs[name], { json: encode(name, merged), updatedAt: storeSdk.serverTimestamp() });
          } catch (error) { onStatus(`Błąd synchronizacji: ${error.message}`); }
        }
      }

      return {
        async start(localData) {
          onStatus('Wczytuję dane z chmury…');
          try {
            const snapshots = await Promise.all(['fisheries', 'pins', 'trips'].map((name) => storeSdk.getDoc(refs[name])));
            const remote = {};
            ['fisheries', 'pins', 'trips'].forEach((name, index) => {
              remote[name] = snapshots[index].exists() ? JSON.parse(snapshots[index].data().json || '[]') : [];
            });
            current = Object.fromEntries(['fisheries', 'pins', 'trips'].map((name) => [name, mergeList(localData[name] || [], remote[name], name)]));
            window.mapaApplyRemoteData(current);
            await writeAll(current);
            listeners = ['fisheries', 'pins', 'trips'].map((name) => storeSdk.onSnapshot(refs[name], (snapshot) => { applyRemote(name, snapshot); }, (error) => onStatus(`Brak synchronizacji: ${error.message}`)));
            onStatus('Synchronizacja włączona');
          } catch (error) {
            onStatus(`Nie udało się połączyć z chmurą: ${error.message}`);
            throw error;
          }
        },
        queueSync(data) {
          if (stopped || !current) return;
          current = data;
          clearTimeout(timer);
          timer = setTimeout(() => writeAll(current).then(() => onStatus('Synchronizacja włączona')).catch((error) => onStatus(`Błąd synchronizacji: ${error.message}`)), 350);
        },
        stop() {
          stopped = true;
          clearTimeout(timer);
          listeners.forEach((unsubscribe) => unsubscribe());
          listeners = [];
          current = null;
        },
      };
    },
  };
  return client;
}
