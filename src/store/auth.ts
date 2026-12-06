import { create } from 'zustand'
import { getFirebase, isFirebaseConfigured } from '@/firebase/client'

export interface AuthUser {
  uid: string
  email: string | null
}

/**
 * Optional cloud account. Without sign-in the app keeps working exactly as
 * the local-first version (the store simply stays `user: null`).
 */
interface AuthState {
  user: AuthUser | null
  /** True once the first onAuthStateChanged has resolved (never signed). */
  ready: boolean
  busy: boolean
  /** i18n error key of the last failed auth action, cleared on success. */
  errorKey: string | null
  initAuth: () => Promise<void>
  signInWithGoogle: () => Promise<void>
  signInWithEmail: (email: string, password: string) => Promise<void>
  signUpWithEmail: (email: string, password: string) => Promise<void>
  signOutFirebase: () => Promise<void>
}

let listening = false

export const useAuthStore = create<AuthState>()((set) => ({
  user: null,
  ready: false,
  busy: false,
  errorKey: null,

  initAuth: async () => {
    if (!isFirebaseConfigured() || listening) return
    listening = true
    const { auth } = await getFirebase()
    const { onAuthStateChanged } = await import('firebase/auth')
    onAuthStateChanged(auth, (user) => {
      set({
        user: user ? { uid: user.uid, email: user.email } : null,
        ready: true,
        // Switching accounts must not inherit the previous session's error.
        errorKey: null,
      })
    })
  },

  signInWithGoogle: async () => {
    set({ busy: true, errorKey: null })
    try {
      const { auth } = await getFirebase()
      const { GoogleAuthProvider, signInWithPopup } = await import('firebase/auth')
      await signInWithPopup(auth, new GoogleAuthProvider())
      set({ busy: false })
    } catch {
      set({ busy: false, errorKey: 'errors.authGoogle' })
    }
  },

  signInWithEmail: async (email, password) => {
    set({ busy: true, errorKey: null })
    try {
      const { auth } = await getFirebase()
      const { signInWithEmailAndPassword } = await import('firebase/auth')
      await signInWithEmailAndPassword(auth, email.trim(), password)
      set({ busy: false })
    } catch {
      set({ busy: false, errorKey: 'errors.authEmail' })
    }
  },

  signUpWithEmail: async (email, password) => {
    set({ busy: true, errorKey: null })
    try {
      const { auth } = await getFirebase()
      const { createUserWithEmailAndPassword } = await import('firebase/auth')
      await createUserWithEmailAndPassword(auth, email.trim(), password)
      set({ busy: false })
    } catch {
      set({ busy: false, errorKey: 'errors.authSignup' })
    }
  },

  signOutFirebase: async () => {
    set({ busy: true })
    try {
      const { auth } = await getFirebase()
      const { signOut } = await import('firebase/auth')
      await signOut(auth)
      set({ busy: false, user: null })
    } catch {
      set({ busy: false })
    }
  },
}))

/** Convenience for modules that need "is there an account right now?". */
export function signedInUser(): AuthUser | null {
  return useAuthStore.getState().user
}

/**
 * Cheap check used at startup: Firebase persists its session under
 * `firebase:authUser:*`. Only when that key exists do we pay for loading the
 * Auth SDK and start listening — the anonymous app stays SDK-free.
 */
export function hasPersistedFirebaseSession(): boolean {
  if (!isFirebaseConfigured()) return false
  try {
    return Object.keys(localStorage).some((key) => key.startsWith('firebase:authUser:'))
  } catch {
    return false
  }
}
