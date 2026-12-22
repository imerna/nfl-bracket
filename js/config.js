// 1. These values come from Firebase > Project settings > Your apps.
//    They are meant to be public. The rules in firestore.rules are what protect the data.
export const firebaseConfig = {
  apiKey: 'AIzaSyB5Hn5lQS6PXxeIqif8geTcYcyOYeRDjs0',
  authDomain: 'nfl-bracket-48d49.firebaseapp.com',
  projectId: 'nfl-bracket-48d49',
  storageBucket: 'nfl-bracket-48d49.firebasestorage.app',
  messagingSenderId: '515598369695',
  appId: '1:515598369695:web:fc2794bb439dcf36f2b3aa',
};

// 2. The first season. After that, start new ones from the admin page. Nothing here needs to change.
export const SEASON = '2026';
export const DEFAULT_KICKOFF = '2027-01-16T13:30:00-08:00'; // first Wild Card game, you can change it in admin
