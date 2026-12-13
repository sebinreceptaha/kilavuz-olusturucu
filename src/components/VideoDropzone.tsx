export function VideoDropzone({ onFile }: { onFile: (file: File) => void }) {
  return (
    <label
      className="block cursor-pointer rounded-lg border-2 border-dashed border-gray-400 p-10 text-center hover:bg-gray-50 dark:hover:bg-gray-800"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        const file = e.dataTransfer.files[0]
        if (file) onFile(file)
      }}
    >
      Videoyu buraya sürükle ya da tıklayıp seç (MP4, WebM)
      <input
        type="file"
        accept="video/mp4,video/webm"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) onFile(file)
          e.target.value = ''
        }}
      />
    </label>
  )
}
