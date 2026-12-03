/**
 * Champ d'adresse avec suggestions (cahier § 7.1 et § 4 bis) : Base Adresse Nationale via /api/adresse,
 * anti-rebond de 250 ms, navigation au clavier (↑ ↓ Entrée Échap) et rôle « combobox » accessible (ARIA 1.2).
 * Sans saisie, la liste propose les 3 adresses de démonstration.
 */
import { ArrowRight, MapPin, Sparkles, X } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { choisirImmeuble, IMMEUBLES } from '../../data'
import { suggererAdresses } from '../../donnees/charger'
import type { SuggestionAdresse } from '../../donnees/types'
import { lettre, scoreGlobal } from '../../engine'
import type { IdImmeuble } from '../../types'
import { Badge, cx, PastilleLettre } from '../../ui'
import { ADRESSES_DEMO, validerAdresse } from './valider'

type Option =
  | { type: 'demo'; cle: string; texte: string; voie: string; commune: string; detail: string; id: IdImmeuble }
  | { type: 'ban'; cle: string; s: SuggestionAdresse; demo: boolean }

const ANTI_REBOND_MS = 250

/** Identifiant du champ, pour y revenir depuis un autre bouton de la page. */
export const ID_CHAMP_ADRESSE = 'adresse-immeuble'

export default function RechercheAdresse({ className }: { className?: string }) {
  const [texte, setTexte] = useState('')
  const [suggestions, setSuggestions] = useState<SuggestionAdresse[]>([])
  const [recherche, setRecherche] = useState(false)
  const [ouvert, setOuvert] = useState(false)
  const [actif, setActif] = useState(-1)
  const [requeteFaite, setRequeteFaite] = useState('')
  const idListe = useId()
  const numero = useRef(0)
  const refChamp = useRef<HTMLInputElement>(null)

  const q = texte.trim()
  const courte = q.length < 3

  // Anti-rebond : on n'interroge la Base Adresse Nationale que 250 ms après la dernière frappe.
  useEffect(() => {
    if (courte) {
      numero.current++
      setSuggestions([])
      setRecherche(false)
      setRequeteFaite('')
      return
    }
    setRecherche(true)
    const n = ++numero.current
    const minuteur = window.setTimeout(async () => {
      const res = await suggererAdresses(q, 5)
      if (n !== numero.current) return // une frappe plus récente a pris le relais
      setSuggestions(res)
      setRequeteFaite(q)
      setRecherche(false)
      setActif(-1)
    }, ANTI_REBOND_MS)
    return () => window.clearTimeout(minuteur)
  }, [q, courte])

  const options: Option[] = useMemo(() => {
    if (courte) {
      return ADRESSES_DEMO.map((d) => ({ type: 'demo' as const, cle: `demo-${d.id}`, ...d }))
    }
    return suggestions.map((s, i) => {
      const choix = choisirImmeuble(s.label)
      return {
        type: 'ban' as const,
        cle: `${s.banId || s.label}-${i}`,
        s,
        // Une des 3 adresses de démo (même commune) : ses vraies données sont pré-enregistrées.
        demo: choix.connue && s.insee === IMMEUBLES[choix.id].codeInsee,
      }
    })
  }, [courte, suggestions])

  const listeVisible = ouvert && (options.length > 0 || (!courte && (recherche || requeteFaite === q)))
  const idOption = (i: number) => `${idListe}-option-${i}`

  function choisir(o: Option) {
    setOuvert(false)
    if (o.type === 'demo') {
      setTexte(o.texte)
      validerAdresse(o.texte, null)
    } else {
      setTexte(o.s.label)
      validerAdresse(o.s.label, o.s)
    }
  }

  function soumettre(e: FormEvent) {
    e.preventDefault()
    setOuvert(false)
    validerAdresse(texte, null)
  }

  function clavier(e: KeyboardEvent<HTMLInputElement>) {
    const n = options.length
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOuvert(true)
      if (n > 0) setActif((a) => (a + 1) % n)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setOuvert(true)
      if (n > 0) setActif((a) => (a <= 0 ? n - 1 : a - 1))
    } else if (e.key === 'Enter') {
      if (listeVisible && actif >= 0 && actif < n) {
        e.preventDefault()
        choisir(options[actif])
      }
    } else if (e.key === 'Escape') {
      if (listeVisible) {
        e.preventDefault()
        setOuvert(false)
        setActif(-1)
      } else if (texte) {
        e.preventDefault()
        setTexte('')
      }
    } else if (e.key === 'Tab') {
      setOuvert(false)
    }
  }

  const annonce = courte
    ? ''
    : recherche
      ? 'Recherche des adresses…'
      : requeteFaite === q
        ? suggestions.length > 0
          ? `${suggestions.length} suggestion${suggestions.length > 1 ? 's' : ''} d’adresse. Utilisez les flèches pour choisir.`
          : 'Aucune suggestion. Vous pouvez lancer le diagnostic avec l’adresse tapée.'
        : ''

  return (
    <form role="search" aria-label="Adresse de votre immeuble" onSubmit={soumettre} className={cx('relative', className)}>
      <div className="flex flex-col gap-2 rounded-2xl bg-white p-2 shadow-2xl shadow-black/30 ring-1 ring-black/5 md:flex-row md:items-center">
        <div className="relative flex min-w-0 flex-1 items-center rounded-xl transition focus-within:bg-slate-50 focus-within:ring-2 focus-within:ring-teal-500">
          <MapPin size={20} className="pointer-events-none absolute left-3.5 text-teal-600" aria-hidden />
          <input
            ref={refChamp}
            id={ID_CHAMP_ADRESSE}
            type="text"
            inputMode="search"
            enterKeyHint="go"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            role="combobox"
            aria-label="Adresse de l’immeuble"
            aria-autocomplete="list"
            aria-haspopup="listbox"
            aria-expanded={listeVisible && options.length > 0}
            aria-controls={idListe}
            aria-activedescendant={listeVisible && actif >= 0 ? idOption(actif) : undefined}
            placeholder="Adresse de votre immeuble"
            value={texte}
            onChange={(e) => {
              setTexte(e.target.value)
              setOuvert(true)
              setActif(-1)
            }}
            onFocus={() => setOuvert(true)}
            onClick={() => setOuvert(true)}
            onBlur={() => setOuvert(false)}
            onKeyDown={clavier}
            className={cx(
              'h-14 w-full min-w-0 rounded-xl bg-transparent pl-11 text-base font-medium text-slate-900 placeholder:font-normal placeholder:text-slate-500 focus:outline-none',
              texte || recherche ? 'pr-11' : 'pr-3',
            )}
          />
          {recherche ? (
            <span className="absolute right-4 h-4 w-4 animate-spin rounded-full border-2 border-teal-600 border-t-transparent" aria-hidden />
          ) : texte ? (
            <button
              type="button"
              aria-label="Effacer l’adresse"
              onClick={() => {
                setTexte('')
                setOuvert(true)
                refChamp.current?.focus()
              }}
              className="absolute right-2 grid h-9 w-9 place-items-center rounded-full text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            >
              <X size={16} />
            </button>
          ) : null}
        </div>
        <button
          type="submit"
          className="inline-flex h-14 shrink-0 items-center justify-center gap-2 text-balance rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-4 text-center text-base font-bold leading-tight text-slate-950 shadow-lg sm:px-5 shadow-orange-500/30 transition hover:from-amber-300 hover:to-orange-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 focus-visible:ring-offset-2 active:scale-[0.99]"
        >
          Obtenir mon BatiScore en 30 secondes
          <ArrowRight size={19} aria-hidden />
        </button>
      </div>

      <p className="sr-only" aria-live="polite" role="status">
        {annonce}
      </p>

      {listeVisible && (
        <div className="absolute left-0 right-0 top-full z-30 mt-2 animate-apparition overflow-hidden rounded-2xl bg-white text-left text-slate-800 shadow-flottant ring-1 ring-slate-200">
          <p className="flex items-center gap-1.5 border-b border-slate-100 px-4 pb-2 pt-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500" aria-hidden>
            {courte ? (
              <>
                <Sparkles size={12} className="text-teal-600" /> Adresses de démonstration · données complètes
              </>
            ) : (
              <>
                <MapPin size={12} className="text-teal-600" /> Base Adresse Nationale
              </>
            )}
          </p>
          <ul role="listbox" id={idListe} aria-label="Suggestions d’adresses" className="max-h-[19rem] overflow-y-auto py-1">
            {options.map((o, i) => {
              const selectionnee = i === actif
              return (
                <li
                  key={o.cle}
                  id={idOption(i)}
                  role="option"
                  aria-selected={selectionnee}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActif(i)}
                  onClick={() => choisir(o)}
                  className={cx('flex cursor-pointer items-center gap-3 px-4 py-2.5 transition-colors', selectionnee ? 'bg-teal-50' : 'hover:bg-slate-50')}
                >
                  {o.type === 'demo' ? (
                    <>
                      <PastilleLettre lettre={lettre(scoreGlobal(IMMEUBLES[o.id], 2025))} taille={30} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-semibold text-slate-900">
                          {o.voie}, {o.commune}
                        </span>
                        <span className="block truncate text-xs text-slate-500">{o.detail}</span>
                      </span>
                    </>
                  ) : (
                    <>
                      <span className={cx('grid h-[30px] w-[30px] shrink-0 place-items-center rounded-lg', selectionnee ? 'bg-teal-100 text-teal-700' : 'bg-slate-100 text-slate-500')}>
                        <MapPin size={16} aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-semibold text-slate-900">{o.s.voie || o.s.label}</span>
                        <span className="block truncate text-xs text-slate-500">
                          {[o.s.codePostal, o.s.commune].filter(Boolean).join(' ')}
                        </span>
                      </span>
                      {o.demo && <Badge ton="teal">Démo</Badge>}
                    </>
                  )}
                </li>
              )
            })}
          </ul>
          {!courte && options.length === 0 && (
            <p className="px-4 pb-3 pt-1 text-sm text-slate-500">
              {recherche ? 'Recherche des adresses…' : 'Aucune suggestion. Appuyez sur Entrée pour lancer le diagnostic avec l’adresse tapée.'}
            </p>
          )}
        </div>
      )}
    </form>
  )
}
