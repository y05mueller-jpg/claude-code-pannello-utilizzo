// Strato invisibile e cliccabile sopra una levetta disegnata (l'SVG sta in register.tsx):
// un clic in qualunque punto accende/spegne ({ premi: id }), come fanno i pulsanti del pannello.
// Con info:true, al passaggio del cursore apre/chiude la finestra di spiegazione.
import type { ClientModule } from 'claude-code'

type Props = { id: string; info?: boolean }

const Clic: ClientModule<Props, boolean> = (p, s) => {
  const { Box } = s.elements
  if (s.state === undefined) {
    s.onPointer(ev => {
      if (ev.type === 'down') s.post({ premi: p.id })
      else if (p.info && ev.type === 'enter') s.post({ infoSopra: p.id })
      else if (p.info && ev.type === 'leave') s.post({ infoVia: p.id })
    })
    s.setState(true)
  }
  return Box({ width: '100%', height: '100%' } as any)
}
export default Clic
