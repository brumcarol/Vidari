import { useState } from 'react'
import { Crop } from 'lucide-react'
import { uploadPhoto } from '@/data/media'
import { cn } from '@/lib/cn'
import { PhotoEditor } from '../wardrobe/PhotoEditor'

/** “Enquadrar” nas fotos enviadas direto (28/12, item 129): recorta, gira e ajusta. GIF fica de fora, para não parar de mexer. */
export function CropButton({ src, folder, onDone, label = 'Enquadrar', icon, className }: { src: string | null | undefined; folder: string; onDone: (ref: string) => void; label?: string; /** só o ícone, em cima da foto */ icon?: boolean; className?: string }) {
  const [open, setOpen] = useState(false)
  if (!src || /^https?:/.test(src) || /\.gif$|^data:image\/gif/i.test(src)) return null
  return (
    <>
      <button type="button" className={cn(className)} aria-label={icon ? label : undefined} title={icon ? 'Enquadrar a foto' : undefined} onClick={() => setOpen(true)}>
        <Crop aria-hidden /> {!icon && label}
      </button>
      {open && <PhotoEditor open onOpenChange={setOpen} src={src} onApply={async (file) => onDone(await uploadPhoto(file, folder))} />}
    </>
  )
}
