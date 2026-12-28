# Sonora Studio

A local adaptation of a Spanish-language songwriting platform. Explore the public catalog, start a session, draft a song from an idea or your own lyrics, organize a library, and walk through a credit purchase. The original React interface runs against a local Express and SQLite service.

## Start the studio

Use Node.js 24 and pnpm 9.13.2. From this directory run

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm demo
```

Open [Sonora Studio](http://127.0.0.1:8781/). After building, use `pnpm start` to restart and Ctrl+C to stop. For local evaluation only. Keep the server on loopback. All demo accounts, sample media and transactions stay on this machine.

## Try the complete flow

1. On **Inicio**, play a sample. Choose **Probar como invitado** for immediate access. The guest library is shared by anyone who opens that guest profile on this installation.
2. For a separate library, sign out and choose **Crear cuenta**. Use a fictional name, an address such as `artista@example.test`, and a throwaway password. Enter the six digits shown in the simulated inbox. You can request another code, log out and sign in again. **Google simulado** offers two local fictional identities.
3. Under **Crear**, enter an idea and select **Crear borrador local** to get an editable lyric template. Alternatively, paste original text under **Tu letra a canción**. Set the style, instrument notes and voice preference. **Instrumental** skips voice and lyrics.
4. Select **Crear vista previa**. The library updates as the request completes. Search, play, seek, adjust the volume, skip between tracks, open the title for saved lyrics and preferences, or download the MP3. Reload to verify persistence.
5. Open **Planes**, select a package and simulate either outcome. A rejection leaves the balance unchanged. Retry, approve and refresh the receipt. Selecting a package before signing in preserves the destination.

## What runs locally

| Feature | Behavior |
| --- | --- |
| Account access | Password verification, expiring sessions and profile separation run locally. No real email or Google connection. |
| Writing | An editable Spanish template uses the supplied idea. No text-generation API runs. |
| Sound | The requested style selects a 12-second original instrumental sample. The voice, instruments and lyrics are saved as creative notes. The app does not synthesize singing or compose new audio. |
| Credits | A new profile has five credits and three sample tracks. Each saved preview spends one credit. Packages add 5, 15 or 30 credits. COP prices are illustrative. No card fields or live checkout. |

The three samples, **Brisa del sur**, **Órbita** and **Azul de madrugada**, were made for this demo with Sound. Other styles map to one of these recordings. The audio, original artwork and cover photograph are bundled for offline playback.

## Implementation

React, TypeScript, Zustand and React Router provide the interface. Express serves the compiled Vite build and same-origin API. The server identifies the active profile through an HTTP-only cookie. The original guest database remains separate from new account databases. Song metadata lives alongside the existing library, preserving older tracks.

Each creation or checkout carries a request ID. The balance change and result are saved in a single SQLite transaction. Replaying an identical request returns the existing result. A conflicting payload is rejected. Receipt lookups are scoped to the active profile.

Local databases live under the ignored `.local/` folder. Keep that folder, account data, dependency directories and build output out of any distribution. No provider keys or external accounts are required.

## Checks

```sh
pnpm test
pnpm build
```

The Node tests cover registration, code renewal, sign-in, session expiry, account isolation, draft validation, stored preferences, library updates, payment outcomes, retries, credit limits, persistence and media delivery. The build runs the TypeScript checker and Vite. Use the walkthrough above for desktop and mobile browser checks.
