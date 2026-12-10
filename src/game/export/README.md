# Whisker Runner HTML5 export

This folder contains the standalone browser entry point for the game. It
reuses the game's TypeScript engine and high-score storage, and does not
require the Next.js app or Firebase to run.

From the repository root, build the uploadable HTML5 game:

```sh
npm ci
npm run build:game-html5
```

The finished build is written to `public/whisker-runner-html5/`. Upload that
folder's contents together, or zip the folder and upload the zip. Keep
`index.html` alongside its `assets` directory.
