import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyBYBAxBFM9YYxVPaFJ4FsbC5fUmYX_z4ts",
  authDomain: "cultapp-b272c.firebaseapp.com",
  projectId: "cultapp-b272c",
  storageBucket: "cultapp-b272c.firebasestorage.app",
  messagingSenderId: "97333198280",
  appId: "1:97333198280:web:75edfd1a72a5d6819ad4fd",
  measurementId: "G-1M1BMD8BK3"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize and Export the specific "Modules" we need
export const auth = getAuth(app);         // For Login
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({tabManager: persistentMultipleTabManager()})
});      
export const storage = getStorage(app);    // For Photos, Videos & PDFs