import type { FirebaseApp } from 'firebase/app'
import type { Auth } from 'firebase/auth'
import type { Firestore } from 'firebase/firestore'
import type { FirebaseStorage } from 'firebase/storage'

/**
 * Firebase is optional by design: the app is local-first and the account
 * section only exists when the VITE_FIREBASE_* variables are present at
 * build time. Note that this config is a set of PUBLIC web-app identifiers,
 * not credentials — access control is enforced by the Firestore/Storage
 * rules (docs/FIREBASE_SETUP.md). The SDK loads lazily via dynamic imports
 * so the anonymous experience never pays for it in the main bundle.
 */
export function isFirebaseConfigured(): boolean {
  return Boolean(
    import.meta.env.VITE_FIREBASE_API_KEY &&
      import.meta.env.VITE_FIREBASE_PROJECT_ID &&
      import.meta.env.VITE_FIREBASE_APP_ID,
  )
}

export interface FirebaseBundle {
  app: FirebaseApp
  auth: Auth
  db: Firestore
  storage: FirebaseStorage
}

let bundlePromise: Promise<FirebaseBundle> | null = null

export function getFirebase(): Promise<FirebaseBundle> {
  if (!isFirebaseConfigured()) {
    return Promise.reject(new Error('Firebase is not configured in this build.'))
  }
  bundlePromise ??= (async () => {
    const [{ initializeApp }, { getAuth }, { initializeFirestore }, { getStorage }] = await Promise.all([
      import('firebase/app'),
      import('firebase/auth'),
      import('firebase/firestore'),
      import('firebase/storage'),
    ])
    const app = initializeApp({
      apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
      storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
      appId: import.meta.env.VITE_FIREBASE_APP_ID,
    })
    return {
      app,
      auth: getAuth(app),
      // Optional fields are deliberately written as `undefined` by the forms
      // (isbn, notes, series…). Without this, every `setDoc` with such a field
      // throws "Unsupported field value: undefined" and the whole sync fails.
      db: initializeFirestore(app, { ignoreUndefinedProperties: true }),
      storage: getStorage(app),
    }
  })()
  return bundlePromise
}
