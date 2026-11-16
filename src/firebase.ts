import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

// Inicializar Firebase
const app = initializeApp(firebaseConfig);

// Inicializar Firestore con la base de datos específica provisionada
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

// Inicializar Auth
export const auth = getAuth(app);

// Validar conexión a Firestore al iniciar
export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error: any) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore offline o modo local.');
      return false;
    }
    // Conexión exitosa o documento no encontrado (lo cual es normal para el test)
    return true;
  }
}
