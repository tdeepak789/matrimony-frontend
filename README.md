# Matrimony Web

Angular (standalone components, signals, zoneless) single-page app for the Shubh Vivah matrimony platform. This is the `rewrite/v2` production rewrite; the previous prototype lives on `main` until cut-over.

## Run locally

```powershell
npm install
npm start          # http://localhost:4200 (needs the API on http://localhost:5113)
npm run lint
npm run build
```

## API client

The typed client in `src/app/api` is generated from the API's OpenAPI document and must not be edited by hand.

```powershell
# with the API running locally
curl http://localhost:5113/openapi/v1.json -o openapi/openapi.json
npm run api:gen
```

## Runtime configuration

`public/config.json` is loaded at start-up (`apiBaseUrl`). Deployments replace this file, so one build serves staging and production.

## Conventions

- The server decides access. Locked data arrives as locked markers and the UI only renders them.
- Access tokens live in memory; the refresh token is an httpOnly cookie. Nothing sensitive in localStorage.
