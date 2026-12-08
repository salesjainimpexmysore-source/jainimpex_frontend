import { initializeApp } from 'firebase/app';
import { getDatabase } from 'firebase/database';

const firebaseConfig = {
  apiKey: 'AIzaSyA-DxWI9gsxEJaOcoZCnlqgcTadG4DzjdE',
  authDomain: 'jain-impex.firebaseapp.com',
  projectId: 'jain-impex',
  storageBucket: 'jain-impex.firebasestorage.app',
  messagingSenderId: '401278596317',
  databaseURL: 'https://jain-impex-default-rtdb.asia-southeast1.firebasedatabase.app',
};

const app = initializeApp(firebaseConfig);
export const rtdb = getDatabase(app);
export default app;
