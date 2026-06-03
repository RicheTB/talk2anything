# Voice Talk MVP

Expo React Native mobile app plus a lightweight Node API for a real-time-style voice conversation MVP. The first provider is Mock only, so no external AI key is required.

## Structure

- `apps/mobile`: Expo app with voice controls, text chat, and zh/en UI.
- `apps/api`: Express API with a replaceable conversation provider.
- `packages/shared`: Shared TypeScript message and API types.

## Run

```bash
npm install
npm run api
npm run mobile
```

By default the mobile app calls `http://localhost:3001`. For a physical device or Android emulator, set `EXPO_PUBLIC_API_URL` to the reachable host before starting Expo.

## API

- `POST /sessions`
- `POST /sessions/:id/messages`
- `POST /sessions/:id/end`

The Mock provider keeps sessions in memory and does not persist conversation history after the API process stops.
