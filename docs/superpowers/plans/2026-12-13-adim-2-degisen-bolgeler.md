# Adim 2: Degisen bolgeleri bulma - Plan

**Hedef:** Iki kare arasinda degisen alanlari ayri kutular olarak bulmak ve gostermek.

1. `src/core/diff.ts`: `toGray(rgba)` ve `findChangedRegions(before, after, width, height)`.
   Once test (`diff.test.ts`), sonra kod.
2. Kare genisligi analiz icin en fazla 960 piksele kucultulur.
3. Gecici gorunum: her kucuk resimde onceki kareye gore degisen bolgeler kirmizi kutuyla.

Worker ve "durulmayi bekle" kurali 3. adimda.
