// js/firebase-config.js
// Importar las funciones necesarias de Firebase SDK v9+
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getFirestore, collection, addDoc, getDocs, query, orderBy, where, doc, updateDoc, deleteDoc, Timestamp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// ✅ Tu configuración de Firebase
const firebaseConfig = {
  apiKey: "AIzaSyDyNTsiAJ8JuwcNRj2ufK-qCS3ui_q0zuU",
  authDomain: "hongos-ostras.firebaseapp.com",
  projectId: "hongos-ostras",
  storageBucket: "hongos-ostras.firebasestorage.app",
  messagingSenderId: "206063525437",
  appId: "1:206063525437:web:c2340cdc47d85238cd9454",
  measurementId: "G-VYDWNRYFFF"
};

// Inicializar Firebase
const app = initializeApp(firebaseConfig);

// Inicializar Firestore
const db = getFirestore(app);

// Log de confirmación (para debugging)
console.log('✅ Firebase inicializado correctamente');
console.log('📊 Proyecto:', firebaseConfig.projectId);

// Exportar para usar en otros archivos
export { 
  db, 
  collection, 
  addDoc, 
  getDocs, 
  query, 
  orderBy, 
  where, 
  doc, 
  updateDoc, 
  deleteDoc,
  Timestamp 
};