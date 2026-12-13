# Adim 1: Video yukleme ve kare gosterme - Plan

**Hedef:** Kullanici video birakir, saniyede 2 kare cikarilip ekranda listelenir.

**Kisitlar:** Tum isleme tarayicida. TypeScript strict. `src/core` React'e bagimli degildir.

## Gorevler

1. `src/core/frameTimes.ts`: `frameTimes(duration: number, fps: number): number[]`.
   Once test (`frameTimes.test.ts`), sonra kod.
2. `src/core/frameExtractor.ts`: `extractFrames(file, fps, signal)` async generator,
   `{ time, canvas, total }` uretir. Suresi `Infinity` gelen WebM dosyalarini da okur.
3. `src/components/VideoDropzone.tsx` ve `src/App.tsx`: dosya secme/surukleme,
   ilerleme, kare listesi, hata mesaji. Yeni video secilince eski islem iptal edilir.
4. Dogrulama: `npm test`, `npm run build`, tarayicida ornek video ile deneme.
