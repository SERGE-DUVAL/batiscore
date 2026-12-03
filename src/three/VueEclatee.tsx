/** PROVISOIRE — remplacé par la vue éclatée « plan technique » (cahier § 6.6). */
import type { PropsVueEclatee } from './contrat'

export default function VueEclatee(props: PropsVueEclatee) {
  return <div className={props.className ?? 'h-[60vh] md:h-[70vh]'}>Vue éclatée (à venir)</div>
}
