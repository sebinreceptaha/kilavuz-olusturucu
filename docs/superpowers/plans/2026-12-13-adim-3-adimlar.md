# Adim 3: Degisimlerden adim uretme - Plan

1. `src/core/stepDetector.ts`: `createStepDetector(width, height)` -> `push(gray, time)`, `finish()`.
   Sonuc: `{ time, imageTime, box }[]`. Once testler.
2. `src/workers/detector.worker.ts`: motoru arayuz disinda calistirir.
3. `src/hooks/useVideoProcessor.ts`: kare alma, worker, adim gorsellerini cikarma.
4. Kare izgarasi yerine adim listesi.
5. Gercek kayitta deneme ve esik ayari.
