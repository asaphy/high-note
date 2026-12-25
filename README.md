# High Note

Choose the highest note you can sing comfortably, and High Note puts any of 283 hymns and gospel songs in the right key for you, with the full lyrics and chords.

- **Your top note sets the key.** Drag the gold line, use the buttons, or start from a voice preset. The melody's highest note lands exactly on it.
- **Lyrics show where the high notes are.** The words sung on the top note are highlighted.
- **Chords in your key**, plus capo positions for open guitar shapes.
- **Listen first.** Play the melody, full harmony, or a single alto, tenor or bass part, or just get the starting note.
- **Follow my singing** listens through the microphone and keeps the line you are on in view. It matches the sound to the hymn's tune on your device; nothing is recorded or sent. Songs you add have no tune on file, so they scroll steadily while there is sound.
- **Set lists** that remember the key for each song, and copy out as text.
- **Add your own songs** with `[G]chord` lyrics. They are saved in your browser only.

## Run it

There is no build step. Any static server works:

```sh
npm start      # http://localhost:8080
npm test       # Node 22 or later
```

## Deploy

In the repository's **Settings → Pages**, set the source to **GitHub Actions**. Every push to `main` then runs the tests and publishes the site. It also works offline once it has been opened.

## Where the music comes from

`data/songs.json` is generated from the ABC scores of the [Open Hymnal Project](http://openhymnal.org/):

```sh
git clone https://github.com/mzealey/openhymnal
npm run build:songs -- ./openhymnal
```

Hymns whose words, music or setting carry a copyright notice are left out. The rest are marked public domain by the project, which works from United States law; check locally if you publish elsewhere. Modern worship lyrics are under copyright, so they aren't bundled.

Two things are worked out by the script rather than printed in the scores: chord symbols, read from the four-part harmony beat by beat, and minor or modal keys, read from where the melody and bass come to rest.

| File | What it does |
| --- | --- |
| `music.js` | Key, range, capo and chord logic, with no page code |
| `follow.js` | Finds the singer's place in the tune from sound |
| `app.js` | The interface and sound |
| `scripts/build-songs.mjs` | Turns ABC scores into song data |
