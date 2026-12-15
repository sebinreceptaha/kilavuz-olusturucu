import { useEffect } from 'react'

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M6 6l12 12M18 6 6 18" />
    </svg>
  )
}

export function InfoPanel({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-6"
      onClick={onClose}
    >
      <div
        className="mt-10 mb-10 w-full max-w-lg rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-start justify-between">
          <h2 className="flex items-center gap-2 font-mono text-lg font-bold tracking-tight">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-red-600" aria-hidden="true" />
            Kılavuz Oluşturucu
          </h2>
          <button
            className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            onClick={onClose}
            aria-label="Kapat"
          >
            <CloseIcon />
          </button>
        </div>

        <div className="space-y-5 text-sm text-zinc-700 dark:text-zinc-300">
          <section>
            <h3 className="mb-1 font-semibold text-zinc-900 dark:text-zinc-100">Hakkında</h3>
            <p>
              Ekran kaydınızdan adım adım, resimli bir kullanım kılavuzu (PDF) çıkarır. Tamamen ücretsizdir, üyelik
              istemez ve her şey kendi tarayıcınızda çalışır.
            </p>
          </section>

          <section>
            <h3 className="mb-1 font-semibold text-zinc-900 dark:text-zinc-100">Nasıl kullanılır?</h3>
            <ol className="list-decimal space-y-1 pl-5">
              <li>Ekranınızı video olarak kaydedin (tarayıcınızın açabildiği her format olur).</li>
              <li>Videoyu yukarıdaki alana sürükleyin; tıklanan yerler kendiliğinden bulunur.</li>
              <li>Her adıma başlık/açıklama yazın. Kutu, çember, ok, çizgi, metin ekleyin; "Seç" aracıyla şekle tıklayıp taşıyın, boyutlandırın ya da silin. Gerekirse gizleyin veya kırpın.</li>
              <li>Videodan elle de adım ekleyebilirsiniz; adımları sürükleyerek ya da oklarla sıralayın. Geri al / ileri al (Ctrl+Z) kullanılabilir.</li>
              <li>"Önizleme" ile PDF'i görün; "PDF indir" ya da "Tüm görselleri indir" (zip) ile çıktınızı alın.</li>
            </ol>
          </section>

          <section>
            <h3 className="mb-1 font-semibold text-zinc-900 dark:text-zinc-100">Bilgileriniz nerede?</h3>
            <p>
              Hiçbir sunucuya gönderilmez. Video ve düzenlemeleriniz yalnızca bu sekmede, tarayıcınızın belleğinde
              tutulur. Sayfayı kapatırsanız video elinizden gider; yalnızca aynı dosyayı tekrar bıraktığınızda son
              düzenlemeleriniz (şekiller, başlıklar) tarayıcınızın yerel depolamasından geri gelir.
            </p>
          </section>

          <section>
            <h3 className="mb-1 font-semibold text-zinc-900 dark:text-zinc-100">Bilmeniz gerekenler</h3>
            <ul className="list-disc space-y-1 pl-5">
              <li>Yalnızca standart beyaz Windows fare oku tanınır.</li>
              <li>Ekranda görünür bir iz bırakmayan tıklamalar otomatik bulunamaz; elle ekleyebilirsiniz.</li>
              <li>Sürekli hareketli ekranlar (oyun, video oynatma) için uygun değildir.</li>
              <li>Üstteki "Tümünü temizle" tüm adımlardaki yazı, çizim ve kırpmaları siler; adımların kendisi kalır.</li>
              <li>Tarayıcınız videonun kodlamasını açamazsa (örneğin bazı MOV dosyaları) MP4 ya da WebM'e çevirmeniz gerekir.</li>
            </ul>
          </section>

          <p className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
            <a
              href="https://github.com/sebinreceptaha/kilavuz-olusturucu"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-red-600 hover:underline dark:text-red-500"
            >
              Projenin GitHub sayfası
            </a>
          </p>
        </div>
      </div>
    </div>
  )
}
