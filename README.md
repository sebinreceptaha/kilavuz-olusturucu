# Stepwise

Hemen kullanın: https://sebinreceptaha.github.io/stepwise/

Ekran kaydından adım adım resimli kullanım kılavuzu (PDF) üreten web aracı.
Video hiçbir sunucuya gönderilmez, tüm işlem tarayıcıda yapılır. Üyelik yoktur.

*In short: turns a screen recording into an illustrated step-by-step PDF guide, entirely in the browser.*

## Özellikler

- MP4 / WebM ekran kaydından adımları bulur
- Windows fare okunu tanıyıp tıklanan yeri işaretler
- Şekil araçları: kutu, çember, ok, çizgi, metin — 5 renkten seçilir
- Kırpma: görüntünün istenmeyen kenarları atılır, tutamaçla ayarlanır
- Her adımın görselini tek tek, ya da tümünü zip olarak indirme
- Hassas bilgiyi düz siyah kutuyla kapatma (çıktıda altındaki pikseller bulunmaz)
- Editör: başlık ve açıklama, sürükleyerek ya da yukarı/aşağı ile sıralama, silme,
  videodan elle adım ekleme, geri al / ileri al (Ctrl+Z)
- Aynı video tekrar bırakılırsa (sayfa yenilense bile) şekiller ve başlıklar zaman
  damgasına göre eşleştirilip geri getirilir — orijinal video hiç saklanmaz
- Türkçe karakterleri destekleyen PDF çıktısı

## Çalıştırma

Node.js 20.19+ ya da 22.12+ gerekir.

```
npm install
npm run dev
```

Windows: `baslat.bat` dosyasına çift tıklayın.

```
npm test
npm run lint
npm run build
```

## Nasıl çalışır

```mermaid
flowchart LR
  V[Video] --> F[Saniyede 2 kare]
  F --> W[Web Worker]
  subgraph W[Web Worker]
    C[İmleci bul] --> D[Değişen bölgeler] --> S[Adım kuralları]
  end
  W --> E[Editör]
  E --> P[PDF]
```

| Klasör | İçerik |
|---|---|
| `src/core` | React'ten bağımsız, test edilen TypeScript: fark, imleç, adım kuralları, PDF |
| `src/workers` | Analizi arayüzü dondurmadan çalıştırır |
| `src/hooks`, `src/components` | Arayüz |

### Kararlar

- **Sunucu yok:** gizlilik ve sıfır işletme maliyeti.
- **Hazır kütüphane yerine kendi fark kodu:** toplam değişim oranı yetmiyor; değişen bölgelerin ayrı ayrı koordinatları gerekiyor.
- **Değişimden önceki kare:** kullanıcı neye tıkladığını, tıklamadan önceki ekranda görür.
- **İmleç şablon eşleştirme:** video tıklama bilgisi taşımaz; tıklanan yer okun konumundan tahmin edilir.

## Sınırlar

- Yalnızca standart beyaz Windows oku tanınır. El, yazı imleci ve özel temalar tanınmaz.
- Ekranda değişiklik yaratmayan tıklama bulunamaz (elle eklenebilir).
- Sürekli hareket eden ekranlar (oyun, video) desteklenmez.
- Düzenlemeler yalnızca aynı video dosyası (ad, boyut, değiştirme tarihi) tekrar
  bırakıldığında geri gelir; farklı bir video ya da dışa aktarılmış PDF'ten geri
  yükleme yoktur.

## Doğruluk

Eşikler şimdiye kadar **tek bir kayıt** üzerinde ayarlandı (38 sn, 1286x978, Windows 11):
tekrarlanabilir biçimde 14 adım üretiyor, yaklaşık 8-9'unda kutu doğru yerdeydi. Farklı bilgisayar ve ölçeklerde henüz ölçülmedi.

Önceden aynı video art arda verildiğinde 13-16 arasında değişen sayıda adım çıkıyordu:
sebebi, kare yakalamanın bazen videodaki bir önceki kareyi almasıydı. `frameExtractor.ts`
artık gerçek karenin çizilmeye hazır olduğu anı (`requestVideoFrameCallback`) bekliyor;
bu haliyle aynı video 3 denemede birebir aynı kareleri veriyor.

## Yol haritası

1. Daha fazla kayıtla doğruluk ölçümü
2. Windows kayıt programı: tıklama listesi, `Ctrl+Shift+M` işareti, öğe adları (UI Automation)
3. Paylaşılabilir kılavuz paketi ve otomatik hassas veri tespiti

## Üçüncü taraf lisansları

[THIRD_PARTY_LICENSES.txt](public/THIRD_PARTY_LICENSES.txt)

## Lisans

[MIT](LICENSE)
