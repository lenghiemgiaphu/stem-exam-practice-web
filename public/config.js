// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyANASc_31f6VwOBvTK9cnW6SU0acJEKDcE",
  authDomain: "labluyen.firebaseapp.com",
  projectId: "labluyen",
  storageBucket: "labluyen.firebasestorage.app",
  messagingSenderId: "835418152384",
  appId: "1:835418152384:web:f3cd668c78710a25f47c25",
  measurementId: "G-BDBTHLB31W"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
