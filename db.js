// Connects the page to Firestore. These values identify the project and are meant to be public;
// firestore.rules decides what anyone can read or change.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, connectFirestoreEmulator,
  collection, doc, onSnapshot, setDoc, updateDoc, deleteDoc
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';

const app = initializeApp({
  apiKey: 'AIzaSyCL5_UqcK0GXxzHITYh20t7bwhIZwAB3Wc',
  authDomain: 'split-app-3e053.firebaseapp.com',
  projectId: 'split-app-3e053',
  storageBucket: 'split-app-3e053.firebasestorage.app',
  messagingSenderId: '848947707028',
  appId: '1:848947707028:web:8cc13bba611a4175b58881'
});
// Keeps a copy on the device, so the app opens and saves without a connection
const fs = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
// Opened from http://127.0.0.1, the page uses the local test database instead of the real one
if (location.hostname === '127.0.0.1') connectFirestoreEmulator(fs, '127.0.0.1', 8080);

// Firestore only answers a write once it reaches the server. Offline, the change is already kept
// on the device and sent later, so stop waiting after a few seconds.
let waiting = false;
function settled(write) {
  let timer;
  const later = new Promise(done => {
    timer = setTimeout(() => { waiting = true; dispatchEvent(new Event('saved-offline')); done(); }, waiting ? 0 : navigator.onLine ? 6000 : 300);
  });
  write.then(() => { waiting = false; }, () => {});
  return Promise.race([write, later]).finally(() => clearTimeout(timer));
}
const live = ref => (next, error) => onSnapshot(ref, { includeMetadataChanges: true }, next, error);

export const db = {
  collection: path => ({ onSnapshot: live(collection(fs, path)) }),
  doc: path => {
    const ref = doc(fs, path);
    return {
      onSnapshot: live(ref),
      set: data => settled(setDoc(ref, data)),
      update: data => settled(updateDoc(ref, data)),
      delete: () => settled(deleteDoc(ref))
    };
  }
};
