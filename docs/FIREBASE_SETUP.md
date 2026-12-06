# Firebase setup — Beyond the Panels (Phase B)

The app is local-first: without an account everything works and stays in
IndexedDB. When the build is configured with the Firebase web app AND the
reader signs in, the comic library, the Watcher conversations (with their page
photos) and the preset mixes mirror to their private cloud
(`users/{uid}/library/*`, `users/{uid}/conversations/*`,
`users/{uid}/audio/presets` in Firestore; covers and page photos in Storage).
The sync is automatic on sign-in and when the app returns to the foreground;
Ajustes → Cuenta still has a manual **Sincronizar todo** button and shows the
last result.

## 1. Environment

The web `firebaseConfig` is **public by design** — it identifies the app, it
does not grant access. The real security is the Firestore/Storage rules
(below). Keep real values out of git anyway, as with any environment config.

**Local dev:** `.env.local` (gitignored):

```
VITE_FIREBASE_API_KEY=…
VITE_FIREBASE_AUTH_DOMAIN=beyond-the-panels.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=beyond-the-panels
VITE_FIREBASE_STORAGE_BUCKET=beyond-the-panels.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=…
VITE_FIREBASE_APP_ID=…
```

**GitHub Pages:** create the repository secret **`FIREBASE_VITE_ENV`** with
exactly those six `VITE_FIREBASE_*` lines. The deploy workflow writes them to
`.env` before `npm run build`. Without the secret the build ships the app
without the account section — nothing breaks.

## 2. Authentication settings (console)

- Providers enabled: Google + Email/Password.
- **Authorized domains**: `localhost` (sponsors default) must be joined by
  `axgaldo.github.io`, or sign-in popups are blocked in production.

## 3. Firestore rules (paste in Firestore Database → Rules → Publish)

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Everything lives under the user's own document tree. NOTE: Firestore
    // rules do NOT cascade into subcollections — each path needs its own
    // match block.
    match /users/{uid} {
      allow read, write: if request.auth != null && request.auth.uid == uid;

      match /library/{comicId} {
        allow read, write: if request.auth != null && request.auth.uid == uid;
      }
      match /conversations/{conversationId} {
        allow read, write: if request.auth != null && request.auth.uid == uid;
        match /messages/{messageId} {
          allow read, write: if request.auth != null && request.auth.uid == uid;
        }
      }
      match /audio/{docId} {
        allow read, write: if request.auth != null && request.auth.uid == uid;
      }
      match /presets/{docId} {
        allow read, write: if request.auth != null && request.auth.uid == uid;
      }
      match /tombstones/{docId} {
        allow read, write: if request.auth != null && request.auth.uid == uid;
      }
    }
  }
}
```

`audio` holds the preset mixes (last-write-wins with a sync timestamp),
`tombstones` records deleted conversations so a stale device cannot resurrect
a chat another device deleted. The `presets` block is kept for future shapes.

## 4. Storage rules (paste in Storage → Rules → Publish)

```
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    // Covers are private to their owner: users/{uid}/comics/{comicId}.
    match /users/{uid}/comics/{comicId} {
      allow read: if request.auth != null && request.auth.uid == uid;
      allow create, update: if request.auth != null
                            && request.auth.uid == uid
                            && request.resource.size < 3 * 1024 * 1024
                            && request.resource.contentType.matches('image/.*');
      allow delete: if request.auth != null && request.auth.uid == uid;
    }

    // Comic page photos shared by conversations: users/{uid}/pages/{imageId}.
    match /users/{uid}/pages/{imageId} {
      allow read: if request.auth != null && request.auth.uid == uid;
      allow create, update: if request.auth != null
                            && request.auth.uid == uid
                            && request.resource.size < 3 * 1024 * 1024
                            && request.resource.contentType.matches('image/.*');
      allow delete: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```

## 5. How the sync behaves

- Local IndexedDB stays what the UI reads; the cloud is a mirror.
- Saving/deleting a comic with a session open mirrors it (best effort).
- **Automatic:** signing in (or restoring a session on app start) runs one
  sync; returning to the app or recovering the network runs another, throttled
  to one every 5 minutes. The Firebase SDK is only loaded when a persisted
  session exists, so anonymous launches stay SDK-free.
- **Ajustes → Cuenta → Sincronizar todo** merges library, conversations and
  presets sequentially. Each domain is isolated: a failure in one does not
  discard the others, and the panel shows the first Firebase error code in the
  message tooltip. `permission-denied` almost always means the rules in steps 3
  and 4 were not published (or are an older copy).
- Newest `updatedAt` wins per library entry and per conversation meta; messages
  are unioned by id. Presets are one last-write-wins document (mix + reader
  order).
- Optional comic fields (`isbn`, `notes`, `series`…) are written as
  `undefined` by the form; the Firestore client is initialised with
  `ignoreUndefinedProperties` and library writes are JSON-sanitised, so they no
  longer abort the whole sync.
- Signing out changes nothing locally.

## 6. Troubleshooting

- **“Firebase rechazó la sincronización” (`permission-denied`)** → paste and
  publish BOTH rule sets (steps 3 and 4). The subcollection blocks do not
  cascade: an old rules copy without `conversations`, `audio` or `tombstones`
  blocks rejects the full sync.
- **“Sin conexión con Firebase”** → transient; the app retries automatically on
  the next foreground/online event or from the manual button.
- Sign-in popup blocked on Pages → check authorized domains (step 2).
- `auth/unauthorized-domain`, `auth/operation-not-allowed` → provider not
  enabled or domain missing.
- Cover uploads failing from Pages (CORS) → the modern `.firebasestorage.app`
  buckets handle SDK CORS themselves; if an error persists, set bucket CORS
  via `gsutil cors set cors.json gs://beyond-the-panels.firebasestorage.app`
  with `[{ "origin": ["https://axgaldo.github.io"], "method": ["GET","HEAD"],
  "responseHeader": ["Content-Type"], "maxAgeSeconds": 3600 }]`.
