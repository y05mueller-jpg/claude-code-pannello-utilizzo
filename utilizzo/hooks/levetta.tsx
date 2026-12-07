// Un interruttore a levetta come quelli delle impostazioni di Claude Code, disegnato in SVG:
// una pillola arrotondata (grigia = spento, colorata = acceso) con dentro un pallino bianco
// che sta a sinistra (spento) o a destra (acceso). Cliccandolo avvisa il pannello ({ premi: id }),
// che esegue l'azione registrata in azioniPulsanti. Con info:true, passandoci sopra apre/chiude la finestra.
import type { ClientModule } from 'claude-code'

type Props = { id: string; on: boolean; coloreOn?: string; info?: boolean }

const Levetta: ClientModule<Props, boolean> = (p, s) => {
  const { Svg, Text } = s.elements as any
  if (s.state === undefined) {
    s.onPointer(ev => {
      if (ev.type === 'down') s.post({ premi: p.id })
      else if (p.info && ev.type === 'enter') s.post({ infoSopra: p.id })
      else if (p.info && ev.type === 'leave') s.post({ infoVia: p.id })
    })
    s.setState(true)
  }
  const traccia = p.on ? (p.coloreOn ?? '#2563eb') : '#52525b'
  const cx = p.on ? 21 : 7
  const src = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 16" width="28" height="16"><rect x="0" y="0" width="28" height="16" rx="8" fill="${traccia}"/><circle cx="${cx}" cy="8" r="6" fill="#ffffff"/></svg>`
  return Svg
    ? Svg({ source: src, alt: p.on ? 'acceso' : 'spento', width: 28, height: 16 } as any)
    : Text({ color: traccia, children: [p.on ? '◉' : '◯'] } as any)
}
export default Levetta
