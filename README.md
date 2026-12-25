# High Note

Choose the highest note you can sing comfortably, and High Note puts any of 511 hymns, Christmas carols and gospel songs in the right key for you, with the full lyrics and chords.

- **Your top note sets the key.** Drag the gold line, use the buttons, or start from a voice preset. The melody's highest note lands exactly on it.
- **Lyrics show where the high notes are.** The words sung on the top note are highlighted.
- **Chords in your key**, plus capo positions for open guitar shapes.
- **Listen first.** Play the melody, full harmony, or a single alto, tenor or bass part, or just get the starting note.
- **Follow my singing** listens through the microphone and keeps the line you are on in view. It matches the sound to the hymn's tune on your device; nothing is recorded or sent. Songs you add have no tune on file, so they scroll steadily while there is sound.
- **Labels** such as Christmas, Easter or Communion. Choose one in the song list, or tap one on a song, to see everything that shares it.
- **Set lists** that remember the key for each song, and copy out as text.
- **Add your own songs** with `[G]chord` lyrics and any labels you like. They are saved in your browser only.

## Run it

There is no build step. Any static server works:

```sh
npm start      # http://localhost:8080
npm test       # Node 22 or later
```

## Deploy

In the repository's **Settings → Pages**, set the source to **GitHub Actions**. Every push to `main` then runs the tests and publishes the site. It also works offline once it has been opened.

## Where the music comes from

`data/songs.json` is generated from three collections:

- the [Open Hymnal Project](http://openhymnal.org/), 283 hymns
- [A Collection of Christmas Carols](https://github.com/bbloomf/christmas-carols), 45 carols
- [Free Hymns](https://github.com/freehymns/hymns), 183 gospel songs and hymns

```sh
git clone https://github.com/mzealey/openhymnal
git clone https://github.com/bbloomf/christmas-carols
git clone https://github.com/freehymns/hymns
npm run build:songs -- ./openhymnal ./christmas-carols ./hymns
```

Hymns whose words, music or setting carry a copyright notice are left out. `scripts/catalog.mjs` lists what is taken from the other two, and is where to add a song. Everything used is marked public domain by its collection, which works from United States law; check locally if you publish elsewhere. Modern worship lyrics are under copyright, so they aren't bundled.

Two things are worked out by the script rather than printed in the scores: chord symbols, read from the four-part harmony beat by beat, and minor or modal keys, read from where the melody and bass come to rest.

| File | What it does |
| --- | --- |
| `music.js` | Key, range, capo and chord logic, with no page code |
| `follow.js` | Finds the singer's place in the tune from sound |
| `app.js` | The interface and sound |
| `scripts/build-songs.mjs` | Turns the scores into song data |
| `scripts/catalog.mjs` | The carols and gospel songs to include, and their labels |
| `scripts/labels.mjs` | Groups the Open Hymnal's themes into labels |
| `scripts/lilypond.mjs`, `scripts/freehymns.mjs`, `scripts/finish.mjs` | Read the two extra collections |
