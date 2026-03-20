import { initializeApp, getApps, getApp } from "firebase/app";

export const firebaseConfig = {
  projectId: "studio-6460757963-3223d",
  appId: "1:650933802080:web:527aa6a263f72c90bc9f05",
  apiKey: "AIzaSyDijgYpg492lCxgJVOMnqvIX1hxZcMRZb8",
  authDomain: "studio-6460757963-3223d.firebaseapp.com",
  storageBucket: "studio-6460757963-3223d.firebasestorage.app",
  measurementId: "",
  messagingSenderId: "650933802080",
};

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);