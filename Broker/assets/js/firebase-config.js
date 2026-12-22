
// Firebase JS SDK v10 — modular API

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-app.js";

import { getAuth } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-auth.js";

import { getDatabase } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-database.js";

import { getStorage } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-storage.js";

import {
  getFunctions,
  httpsCallable
} from "https://www.gstatic.com/firebasejs/10.13.0/firebase-functions.js";


// ------------------------------------
// Firebase Configuration
// ------------------------------------

const firebaseConfig = {
  apiKey: "AIzaSyCPGCctXZmnBwp2mTUqyCvluk0vHtw58",
  authDomain: "villroconnection.firebaseapp.com",
  databaseURL: "https://villroconnection.firebaseio.com",
  projectId: "villroconnection",
  storageBucket: "villroconnection.appspot.com",
  messagingSenderId: "672876428963",
  appId: "1:672876428963:web:4d015abef45c4c0f760916",
  measurementId: "G-1G9EFT09RQ"
};


// ------------------------------------
// Initialize Firebase
// ------------------------------------

export const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);

export const db = getDatabase(app);

export const storage = getStorage(app);


// ------------------------------------
// Firebase Cloud Functions
// ------------------------------------

export const functions = getFunctions(app, "us-central1");


// ------------------------------------
// Callable Function Helper
// ------------------------------------

export { httpsCallable };


// ------------------------------------
// Broker Authentication Functions
// ------------------------------------

export const callCreateBrokerAuth = httpsCallable(
  functions,
  "createBrokerAuth"
);

export const callAdminSetBrokerPin = httpsCallable(
  functions,
  "adminSetBrokerPin"
);

export const callVerifyBrokerPin = httpsCallable(
  functions,
  "verifyBrokerPin"
);

export const callLookupBroker = httpsCallable(
  functions,
  "lookupBroker"
);
