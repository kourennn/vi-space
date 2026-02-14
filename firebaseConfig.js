import { initializeApp } from 'firebase/app';
import { initializeAuth, getReactNativePersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Firebase project configuration
const firebaseConfig = {
    apiKey: "AIzaSyBr8rYF04iY2Q0OVDbKx98Pf9JR6vNI3HQ",
    authDomain: "vi-space.firebaseapp.com",
    projectId: "vi-space",
    storageBucket: "vi-space.firebasestorage.app",
    messagingSenderId: "908942757998",
    appId: "1:908942757998:web:27c0f47ab7ae5f52d0167f",
    measurementId: "G-3JQG844NF4"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Auth with AsyncStorage persistence (keeps users logged in)
const auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage)
});
const db = getFirestore(app);
const storage = getStorage(app);

export { auth, db, storage };
