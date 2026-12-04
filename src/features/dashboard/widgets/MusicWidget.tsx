import { Card } from '@/design-system/components'
import { MusicTabs } from '@/features/music/MusicPanel'

/** Bloco Música: os mesmos sons e playlists do botão redondo (a playlist toca no painel do botão). */
export function MusicWidget() {
  return (
    <Card icon="music" title="Música">
      <MusicTabs compact />
    </Card>
  )
}
