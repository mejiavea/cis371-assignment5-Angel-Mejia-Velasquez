// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyDOb6AX0mwFSsN1l1_R-3qt4FaetuC2IHs",
  authDomain: "cis371-assignment5-mejiavea.firebaseapp.com",
  projectId: "cis371-assignment5-mejiavea",
  storageBucket: "cis371-assignment5-mejiavea.firebasestorage.app",
  messagingSenderId: "532393153779",
  appId: "1:532393153779:web:c3c2e923e227f7fcb65386",
  measurementId: "G-9GPE70JDZ2"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const analytics = getAnalytics(app);
export const auth = getAuth(app);
export const db = getFirestore(app);