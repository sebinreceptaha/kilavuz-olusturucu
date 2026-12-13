# Otomatik Kullanim Kilavuzu Olusturucu - Tasarim (V1)

## Amac

Ekran kaydi videosundan adim adim resimli kilavuz ureten, acik kaynak bir web araci.
Hedefler: CV projesi, teknik gelisim, acik kaynak yayin. Tum isleme tarayicida yapilir.

## Asamalar

1. Web sitesi (bu belge).
2. Windows kayit programi: tiklamalar, `Ctrl+Shift+M` isaretleri, UI Automation ile oge adlari.
3. Paylasilabilir paket (ham video icermez) ve otomatik hassas veri tespiti.

## V1 kapsami

Var: video yukleme (MP4/WebM), adim bulma, editor (sil, sirala, metin yaz, kutuyu tasi,
videodan elle adim ekle), duz kutuyla kapatma, PDF (Turkce karakterler icin gomulu font).

Yok: OCR, siteden ekran kaydi, Markdown cikisi, otomatik hassas veri tespiti.

## Teknoloji

React, TypeScript (strict), Vite, Tailwind, jsPDF, Vitest.

## Yapi

- `src/core/`: React'ten bagimsiz saf TypeScript. Tipler, fark motoru, cizim, PDF.
- `src/workers/`: analizi arayuzu dondurmadan calistirir.
- `src/components/`: ekranlar.

## Veri modeli

```typescript
type StepSource = 'auto' | 'manual' | 'marker'; // 'marker' V2'de kullanilacak

interface Box { x: number; y: number; width: number; height: number }

interface GuideStep {
  id: string;
  source: StepSource;
  timestamp: number; // saniye
  image: Blob;
  box: Box | null;
  redactions: Box[];
  title: string;
  description: string;
}
```

Adim numarasi listedeki siradan gelir, saklanmaz. Kutular gorsele yalnizca
gosterirken ve disa aktarirken cizilir. `events.json` bicimi V2'de tanimlanir;
zamanlari ayni birimi (saniye) kullanir.

## Adim bulma

1. Videodan saniyede 2 kare alinir (ana is parcacigi), worker'a aktarilir.
2. Kare kucultulur ve gri tona cevrilir.
3. Son duragan kare ile karsilastirilir, degisen pikseller bolgelere ayrilir.
4. Ekran yaklasik 1 saniye sabit kalinca adim olusturulur.
5. Goruntu ve kutu secimi:

| Degisim | Goruntu | Kutu |
|---|---|---|
| Kucuk (onay kutusu, dugme) | Onceki kare | Degisen yer |
| Ayni yerde art arda (yazi) | Sonraki kare | Yazilan alan |
| Buyuk (menu, sayfa) | Onceki kare | Oncesindeki kucuk degisim varsa orasi, yoksa bos |

Esikler sabit degerler olarak tek yerde durur ve gercek kayitlarla ayarlanir.

## Bilinen riskler

- Imlec hareketi ile kucuk tiklamayi ayirmak zor.
- Ekranda degisiklik yaratmayan tiklama bulunamaz (elle adim ekleme bunu kapatir).
- Surekli hareket eden ekranlar (oyun, video) desteklenmez.

## Hata durumlari

- Tarayicinin acamadigi video: acik bir hata mesaji.
- Hic adim bulunamazsa: bos editor ve elle adim ekleme.

## Test

- Fark motoru icin elle uretilmis kucuk goruntulerle birim testleri.
- 3-5 gercek kayitta bulunan / kacirilan / fazladan adim sayisi olculur, README'ye yazilir.

## Yapim sirasi

1. Videoyu yukle, kareleri goster.
2. Degisen bolgeleri bul.
3. Adimlari listele.
4. Editor.
5. PDF.
