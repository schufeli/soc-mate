# SOC-MATE

A snippet and template manager for SOC analysts: find a template, fill in its placeholders, copy the finished text and paste it anywhere. It runs entirely in the browser, with no account and no backend, and nothing leaves your machine. It will be available at [mate.schufeli.app](https://mate.schufeli.app).

## Development

The web app lives in `app/` (Vue 3, Vite, Nuxt UI, TypeScript, Yarn 1).

```sh
cd app
yarn install
yarn dev        # dev server on http://localhost:5173
yarn lint       # ESLint, including the coding style
yarn typecheck  # vue-tsc
yarn test       # Vitest unit tests
yarn build      # production build in app/dist
```

## License

MIT, see [LICENSE](LICENSE).
