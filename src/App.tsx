import { ExportBar } from './components/ExportBar'
import { ManualCapture } from './components/ManualCapture'
import { StepCard } from './components/StepCard'
import { VideoDropzone } from './components/VideoDropzone'
import { useVideoProcessor } from './hooks/useVideoProcessor'

export default function App() {
  const { steps, video, progress, error, warning, process, update, reorder, remove, addManual } = useVideoProcessor()

  const unchecked = steps.filter((step) => step.needsCheck).length

  return (
    <main className="mx-auto max-w-4xl p-6">
      <h1 className="mb-4 text-2xl font-semibold">Kılavuz Oluşturucu</h1>
      <VideoDropzone onFile={process} />
      {error && <p className="mt-4 text-red-600">{error}</p>}
      {warning && <p className="mt-4">{warning}</p>}
      {progress && <p className="mt-4">{progress}</p>}
      {video && (
        <>
          <p className="mt-4">{steps.length > 0 ? `${steps.length} adım` : 'Adım yok'}</p>
          {unchecked > 0 && (
            <p className="mt-2 text-amber-700 dark:text-amber-400">{unchecked} adımda tıklanan yer bulunamadı, kontrol edin.</p>
          )}
          <ExportBar steps={steps} />
          <ManualCapture key={video.name + video.lastModified} file={video} onCapture={addManual} />
        </>
      )}
      <ol className="mt-4 space-y-6">
        {steps.map((step, index) => (
          <StepCard
            key={step.id}
            step={step}
            index={index}
            count={steps.length}
            onChange={(changes) => update(step.id, changes)}
            onMove={(delta) => reorder(index, delta)}
            onDelete={() => remove(step)}
          />
        ))}
      </ol>
    </main>
  )
}
