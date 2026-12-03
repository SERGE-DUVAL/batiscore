/**
 * Jumeau 3D interactif (cahier § 6 et § 6.6) : nouvelle version de l'écran « Jumeau 3D ».
 *
 * Parcours :
 * 1. Arrivée : l'immeuble tel qu'on le voit dans la rue, propre et bien peint, qui tourne lentement ;
 *    une grande invitation propose de cliquer dessus.
 * 2. Clic → « Points faibles » : fondu enchaîné vers la vue technique éclatée (fil de fer menthe, éléments en faute
 *    et zones de turbulence rouge-rose fluo, comme reference-vue-eclatee.png) ; l'immeuble s'ouvre tout seul.
 * 3. La barre des années, comme un curseur de volume, fait tout évoluer de 2025 à 2050, au fur et à mesure.
 * 4. « Voir l'état de l'immeuble » : ses vraies couleurs, avec l'usure de l'année choisie.
 * 5. « Climat » : les effets des 4 scénarios, les couleurs des logements et les points de faille.
 *
 * La 3D est TOUJOURS chargée via src/three/Lazy3D.tsx (three.js reste hors du bundle principal).
 */
import { ArrowRight, Camera, Check, ChevronDown, Eye, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import FicheFailleModale from '../components/FicheFailleModale'
import BarreAnnees, { type RepereAnnee } from '../components/jumeau/BarreAnnees'
import BarreCommandes from '../components/jumeau/BarreCommandes'
import {
  anneeAffichee,
  lotLePlusChaud,
  nomEtage,
  risquesAnnee,
  SEUIL_ZONE_ACTIVE,
  tempCaniculeAnnee,
  usureGlobale,
  type Vue,
  type VueRealiste,
} from '../components/jumeau/calculs'
import PanneauArrivee from '../components/jumeau/PanneauArrivee'
import PanneauClimat from '../components/jumeau/PanneauClimat'
import PanneauEtat from '../components/jumeau/PanneauEtat'
import PanneauLot, { ChoixLogement } from '../components/jumeau/PanneauLot'
import PanneauPointsFaibles from '../components/jumeau/PanneauPointsFaibles'
import PhraseCle from '../components/jumeau/PhraseCle'
import Scenes, { type TypeScene } from '../components/jumeau/Scenes'
import SelecteurVue, { VUES } from '../components/jumeau/SelecteurVue'
import { StylesJumeau } from '../components/jumeau/styles'
import { AvantApres, CibleClic, InvitationArrivee, LegendeCouleurs } from '../components/jumeau/Surcouches'
import { useAnnees } from '../components/jumeau/useAnnees'
import { bascule, COULEURS_LETTRES, consequences } from '../engine'
import { degres } from '../format'
import { useImmeuble } from '../hooks'
import { lien, naviguer } from '../router'
import { lotMaya, useBatiScore } from '../store'
import {
  anneeProche,
  constatsEtat,
  couchesImmeuble,
  etatImmeuble,
  faillesScenario,
  zonesTurbulenceAnnee,
  type FicheFaille,
  type IdCouche,
  type PropsScene3D,
  type PropsVueEclatee,
  type RenduRealiste,
} from '../three/contrat'
import { Bouton, Card, cx, LienBouton } from '../ui'

/** Hauteur de la 3D : 60 % de l'écran sur mobile, 70 % sur ordinateur (cahier § 6.5). */
const HAUTEUR_3D = 'h-[60vh] min-h-[360px] md:h-[70vh] md:min-h-[480px] md:max-h-[calc(100vh-7rem)]'

const RENDUS: Record<VueRealiste, RenduRealiste> = { immeuble: 'normal', etat: 'etat', climat: 'scenario' }

const SOUS_TITRES: Record<Vue, string> = {
  immeuble: 'Vu de la rue, il a l’air en bon état. Cliquez dessus pour voir ses points faibles.',
  'points-faibles': 'L’immeuble ouvert comme une maquette : les zones rouges sont celles qui vont céder. Faites avancer les années.',
  etat: 'Ses vraies couleurs, avec l’usure de l’année choisie : fissures, peinture qui s’écaille, humidité, toit abîmé…',
  climat: 'Canicule, grand froid, sécheresse, orage : ce que vivent les logements, scénario par scénario.',
}

const LIBELLES_ATTENTE: Record<TypeScene, string> = {
  eclatee: 'Ouverture de l’immeuble…',
  realiste: 'L’immeuble reprend ses couleurs…',
}

export default function JumeauInteractif() {
  const { b, lots, travaux } = useImmeuble()
  const immeubleId = useBatiScore((s) => s.immeubleId)
  const scenario = useBatiScore((s) => s.scenario)
  const anneeStore = useBatiScore((s) => s.annee)
  const apresTravaux = useBatiScore((s) => s.apresTravaux)
  const afficherValeurs = useBatiScore((s) => s.afficherValeurs)
  const rotationAuto = useBatiScore((s) => s.rotationAuto)
  const lotSelectionne = useBatiScore((s) => s.lotSelectionne)
  const affinage = useBatiScore((s) => s.affinage)
  const mesuresFissures = useBatiScore((s) => s.mesuresFissures)
  const batiment = useBatiScore((s) => s.donnees?.batiment ?? null)
  const modeRepartition = useBatiScore((s) => s.modeRepartition)
  const financement = useBatiScore((s) => s.financement)
  const setScenario = useBatiScore((s) => s.setScenario)
  const setAnnee = useBatiScore((s) => s.setAnnee)
  const setApresTravaux = useBatiScore((s) => s.setApresTravaux)
  const setAfficherValeurs = useBatiScore((s) => s.setAfficherValeurs)
  const setRotationAuto = useBatiScore((s) => s.setRotationAuto)
  const selectionnerLot = useBatiScore((s) => s.selectionnerLot)
  const setLotArgumentaire = useBatiScore((s) => s.setLotArgumentaire)
  const setCapture3D = useBatiScore((s) => s.setCapture3D)

  const { annee, changer, lecture, basculerLecture, arreterLecture } = useAnnees(anneeStore)
  const [vue, setVue] = useState<Vue>('immeuble')
  const [vueRealiste, setVueRealiste] = useState<VueRealiste>('immeuble')
  const [eclatement, setEclatement] = useState(0)
  const [isometrique, setIsometrique] = useState(true)
  const [coucheIsolee, setCoucheIsolee] = useState<IdCouche | null>(null)
  const [fiche, setFiche] = useState<FicheFaille | null>(null)
  const [capture, setCapture] = useState<'aucune' | 'ok' | 'erreur'>('aucune')
  const canvases = useRef<Partial<Record<TypeScene, HTMLCanvasElement>>>({})
  const refScene = useRef<HTMLDivElement>(null)
  const refColonne = useRef<HTMLDivElement>(null)
  const refPhrase = useRef<HTMLDivElement>(null)
  const vueCourante = useRef(vue)
  useEffect(() => {
    vueCourante.current = vue
  }, [vue])

  const technique = vue === 'points-faibles'
  const arrivee = vueRealiste === 'immeuble'
  const apres = apresTravaux && travaux.length > 0
  const horizon = anneeProche(annee)
  const an = anneeAffichee(annee)

  // L'année du store suit la barre (horizon le plus proche) : les autres écrans restent cohérents.
  useEffect(() => {
    if (horizon !== anneeStore) setAnnee(horizon)
  }, [horizon, anneeStore, setAnnee])

  // ---------------------------------------------------------------------------
  // Chiffres de l'année choisie (tous recalculés au fil de la barre des années)
  // ---------------------------------------------------------------------------
  const cons = useMemo(() => consequences(b, lots, travaux), [b, lots, travaux])
  const scores = useMemo(() => risquesAnnee(b, annee, apres ? travaux : undefined, affinage), [b, annee, apres, travaux, affinage])
  const zones = useMemo(
    () => zonesTurbulenceAnnee(b, lots, scenario, annee, travaux, apres, mesuresFissures),
    [b, lots, scenario, annee, travaux, apres, mesuresFissures],
  )
  const etat = useMemo(() => etatImmeuble(b, annee, travaux, apres), [b, annee, travaux, apres])
  const constats = useMemo(() => constatsEtat(etat), [etat])
  const usure = usureGlobale(etat)
  const failles = useMemo(
    () => faillesScenario(b, lots, scenario, horizon, travaux, apres, mesuresFissures),
    [b, lots, scenario, horizon, travaux, apres, mesuresFissures],
  )
  const zonesActives = zones.filter((z) => z.intensite >= SEUIL_ZONE_ACTIVE).length
  const bas = useMemo(() => bascule(b, apres ? travaux : undefined), [b, apres, travaux])
  const repere: RepereAnnee | null = bas ? { annee: bas.annee, libelle: `${bas.vers} vers ${bas.annee}`, couleur: COULEURS_LETTRES[bas.vers] } : null
  const lot = lots.find((l) => l.id === lotSelectionne)
  const nomCouche = coucheIsolee ? (couchesImmeuble(b).find((c) => c.id === coucheIsolee)?.nom ?? coucheIsolee) : null
  const raccourcis = useMemo(() => {
    const ids = [lotLePlusChaud(b, lots, 2050)?.id, lotMaya(immeubleId), lots.find((l) => l.etage === 0)?.id]
    const vus = new Set<string>()
    return ids.flatMap((id) => {
      const l = id ? lots.find((x) => x.id === id) : undefined
      if (!l || vus.has(l.id)) return []
      vus.add(l.id)
      return [l]
    })
  }, [b, lots, immeubleId])

  /** Ce que montre l'année choisie, en quelques mots (barre des années, lecteurs d'écran). */
  const detailAnnee = useMemo(() => {
    if (vue === 'etat') return `usure visible ${Math.round(usure)}/100`
    if (scenario === 'canicule') {
      const l = lotLePlusChaud(b, lots, annee)
      return l ? `${nomEtage(l.etage)} : ${degres(tempCaniculeAnnee(b, l, annee, apres ? travaux : undefined))}` : ''
    }
    if (scenario === 'froid') return `risque grand froid ${Math.round(scores.froid)}/100`
    if (scenario === 'secheresse') return `risque de fissure ${Math.round(scores.secheresse)}/100`
    return `risque d’infiltration ${Math.round(scores.orage)}/100`
  }, [vue, usure, scenario, b, lots, annee, apres, travaux, scores])

  // ---------------------------------------------------------------------------
  // Navigation entre les vues
  // ---------------------------------------------------------------------------

  /**
   * Garde la 3D entière à l'écran quand on change de vue : si possible avec le sélecteur et la phrase clé
   * juste sous l'en-tête collant de l'application, sinon la 3D seule. `decalage` : déplacement à venir de la 3D
   * (la phrase clé se déplie ou se replie), pour viser tout de suite la position finale.
   */
  const assurerVisible = useCallback((decalage: number) => {
    const scene = refScene.current
    const colonne = refColonne.current
    if (!scene || !colonne) return
    const entete = 64 // en-tête collant (56 px) + marge
    const bas = window.innerHeight - 8
    const r = scene.getBoundingClientRect()
    const top = r.top + decalage
    const bottom = r.bottom + decalage
    if (top >= entete && bottom <= bas) return
    const haut = colonne.getBoundingClientRect().top
    let delta: number
    if (bottom - haut <= bas - entete) delta = haut - entete
    else if (r.height <= bas - entete) delta = bottom - bas
    else delta = top - entete
    if (Math.abs(delta) < 4) return
    window.scrollTo({ top: Math.max(0, window.scrollY + delta), behavior: 'smooth' })
  }, [])

  const choisirVue = useCallback(
    (v: Vue) => {
      const avant = vueCourante.current
      if (avant === v) return
      // Mis à jour tout de suite : un même clic peut arriver deux fois (clic R3F sur l'immeuble + clic sur le canvas).
      vueCourante.current = v
      setVue(v)
      if (v !== 'points-faibles') setVueRealiste(v)
      if (v === 'immeuble') arreterLecture()
      setFiche(null)
      window.requestAnimationFrame(() => {
        // La phrase clé (masquée à l'arrivée) se déplie ou se replie : la 3D va descendre ou remonter d'autant.
        const phrase = (refPhrase.current?.offsetHeight ?? 0) + 12
        const decalage = avant === 'immeuble' && v !== 'immeuble' ? phrase : avant !== 'immeuble' && v === 'immeuble' ? -phrase : 0
        assurerVisible(decalage)
      })
    },
    [arreterLecture, assurerVisible],
  )
  const allerPointsFaibles = useCallback(() => {
    if (vueCourante.current === 'immeuble') choisirVue('points-faibles')
  }, [choisirVue])
  const surSelectionArrivee = useCallback(
    (id: string | null) => {
      if (id) allerPointsFaibles()
    },
    [allerPointsFaibles],
  )

  const surCanvas = useCallback((type: TypeScene, c: HTMLCanvasElement) => {
    canvases.current[type] = c
  }, [])
  // L'immeuble s'éclate tout seul peu après l'arrivée de la vue technique.
  const surRevelee = useCallback((type: TypeScene) => {
    if (type !== 'eclatee') return
    window.setTimeout(() => {
      if (vueCourante.current === 'points-faibles') setEclatement(1)
    }, 200)
  }, [])
  const surRetiree = useCallback((type: TypeScene) => {
    delete canvases.current[type]
    if (type === 'eclatee') {
      setEclatement(0)
      setCoucheIsolee(null)
    }
  }, [])
  const surFiche = useCallback((f: FicheFaille) => setFiche(f), [])
  const surCouche = useCallback((id: IdCouche | null) => setCoucheIsolee(id), [])
  const surSelection = useCallback((id: string | null) => selectionnerLot(id), [selectionnerLot])

  useEffect(() => {
    if (capture === 'aucune') return
    const t = window.setTimeout(() => setCapture('aucune'), 6000)
    return () => window.clearTimeout(t)
  }, [capture])

  function capturer() {
    const c = canvases.current[technique ? 'eclatee' : 'realiste']
    if (!c) {
      setCapture('erreur')
      return
    }
    try {
      const k = Math.min(1, 1600 / Math.max(1, c.width))
      let url: string
      if (k < 1) {
        const t = document.createElement('canvas')
        t.width = Math.round(c.width * k)
        t.height = Math.round(c.height * k)
        const ctx = t.getContext('2d')
        if (!ctx) throw new Error('canvas 2D indisponible')
        ctx.drawImage(c, 0, 0, t.width, t.height)
        url = t.toDataURL('image/jpeg', 0.9)
      } else {
        url = c.toDataURL('image/jpeg', 0.9)
      }
      setCapture3D(url)
      setCapture('ok')
    } catch {
      setCapture('erreur')
    }
  }

  function voirArgumentaire(id: string) {
    setLotArgumentaire(id)
    naviguer('convaincre')
  }

  function voirFicheLogement() {
    document.getElementById('fiche-logement-jumeau')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  // ---------------------------------------------------------------------------
  // Props des deux vues 3D (contrat src/three/contrat.ts)
  // ---------------------------------------------------------------------------
  const propsRealiste = useMemo<Omit<PropsScene3D, 'className' | 'onCanvas'>>(
    () => ({
      immeuble: b,
      lots,
      scenario,
      annee: horizon,
      anneeContinue: annee,
      rendu: RENDUS[vueRealiste],
      // L'arrivée montre l'immeuble tel qu'il est aujourd'hui, propre, sans commande ni sélection.
      apresTravaux: arrivee ? false : apres,
      travaux,
      affinage,
      afficherValeurs: arrivee ? false : afficherValeurs,
      rotationAuto: arrivee ? true : rotationAuto,
      lotSelectionne: arrivee ? null : lotSelectionne,
      onSelectLot: arrivee ? surSelectionArrivee : surSelection,
      onOuvrirFiche: surFiche,
      onClicImmeuble: arrivee ? allerPointsFaibles : undefined,
      mesuresFissures,
      batimentReel: batiment,
    }),
    [
      b,
      lots,
      scenario,
      horizon,
      annee,
      vueRealiste,
      arrivee,
      apres,
      travaux,
      affinage,
      afficherValeurs,
      rotationAuto,
      lotSelectionne,
      surSelectionArrivee,
      surSelection,
      surFiche,
      allerPointsFaibles,
      mesuresFissures,
      batiment,
    ],
  )
  const propsEclatee = useMemo<Omit<PropsVueEclatee, 'className' | 'onCanvas'>>(
    () => ({
      immeuble: b,
      lots,
      scenario,
      annee: horizon,
      anneeContinue: annee,
      apresTravaux: apres,
      travaux,
      affinage,
      afficherValeurs,
      rotationAuto,
      lotSelectionne,
      onSelectLot: surSelection,
      onOuvrirFiche: surFiche,
      mesuresFissures,
      batimentReel: batiment,
      eclatement,
      isometrique,
      coucheIsolee,
      onIsolerCouche: surCouche,
    }),
    [b, lots, scenario, horizon, annee, apres, travaux, affinage, afficherValeurs, rotationAuto, lotSelectionne, surSelection, surFiche, mesuresFissures, batiment, eclatement, isometrique, coucheIsolee, surCouche],
  )

  const definitionVue = VUES.find((v) => v.id === vue) ?? VUES[0]
  const titre = b.adresse ? `Le jumeau 3D du ${b.adresse}` : 'Le jumeau 3D de votre immeuble'
  const vueAvecLogement = vue === 'etat' || vue === 'climat'

  const choixLogement = (
    <Card titre="Un logement à la loupe" sousTitre={technique ? 'Choisissez un logement : ses chiffres s’affichent ici.' : 'Cliquez un logement dans la 3D, ou choisissez-le ici.'}>
      <ChoixLogement lots={lots} valeur={null} onChange={(id) => selectionnerLot(id)} raccourcis={raccourcis} />
    </Card>
  )
  const panneauLot = lot && (
    <PanneauLot
      b={b}
      lots={lots}
      lot={lot}
      travaux={travaux}
      annee={annee}
      mode={modeRepartition}
      params={financement}
      onFermer={() => selectionnerLot(null)}
      onArgumentaire={() => voirArgumentaire(lot.id)}
    />
  )
  /** Fiche du logement choisi et, juste dessous, de quoi passer à un autre ; sinon le choix d'un logement. */
  const blocLot = lot ? (
    <div className="space-y-2">
      {panneauLot}
      <div className="flex items-center gap-3 rounded-2xl bg-white px-3 py-2 shadow-carte ring-1 ring-slate-200/80">
        <span className="shrink-0 text-xs font-semibold text-slate-500">Autre logement</span>
        <div className="min-w-0 flex-1">
          <ChoixLogement lots={lots} valeur={lot.id} onChange={(id) => selectionnerLot(id)} raccourcis={[]} id="choix-autre-logement-jumeau" />
        </div>
      </div>
    </div>
  ) : (
    choixLogement
  )

  return (
    <div>
      <StylesJumeau />
      <p className="sr-only" aria-live="polite">
        Vue {definitionVue.libelle} : {definitionVue.aide}.
      </p>

      <header className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold leading-tight text-slate-900 sm:text-3xl">{titre}</h1>
          <p className="mt-1 max-w-3xl text-[15px] text-slate-600">{SOUS_TITRES[vue]}</p>
        </div>
        <div className="hidden shrink-0 flex-wrap gap-2 sm:flex">
          <Bouton variante="secondaire" icone={<Camera size={16} />} onClick={capturer}>
            Ajouter cette vue au Kit AG
          </Bouton>
          <LienBouton href={lien('plan')} iconeDroite={<ArrowRight size={16} />}>
            Voir le plan de travaux
          </LienBouton>
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(320px,380px)] lg:gap-5">
        {/* Colonne principale : vues, phrase clé, 3D, barre des années, commandes */}
        <div ref={refColonne} className="min-w-0 space-y-3">
          <SelecteurVue
            vue={vue}
            onChange={choisirVue}
            compteurs={{
              'points-faibles': { n: zonesActives, ton: 'rouge', titre: `${zonesActives} zone${zonesActives > 1 ? 's' : ''} de turbulence active${zonesActives > 1 ? 's' : ''} en ${an}` },
              etat: { n: constats.length, ton: 'ambre', titre: `${constats.length} signe${constats.length > 1 ? 's' : ''} d’usure visible${constats.length > 1 ? 's' : ''} en ${an}` },
            }}
          />
          {/* Phrase clé : masquée à l'arrivée (l'invitation suffit, l'immeuble garde toute la place), dépliée ensuite. */}
          <div
            className={cx(
              'grid transition-[grid-template-rows,margin-top,opacity] duration-500 ease-out',
              vue === 'immeuble' ? '!mt-0 grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr] opacity-100',
            )}
            inert={vue === 'immeuble'}
          >
            <div className="pointer-events-none -mx-3 -mb-4 -mt-3 min-h-0 overflow-hidden px-3 pb-4 pt-3 [&>*]:pointer-events-auto">
              <div ref={refPhrase}>
                <PhraseCle
                  vue={vue}
                  b={b}
                  lots={lots}
                  travaux={travaux}
                  scenario={scenario}
                  annee={annee}
                  apres={apres}
                  affinage={affinage}
                  cons={cons}
                  constats={constats}
                />
              </div>
            </div>
          </div>

          <div ref={refScene}>
            <Scenes
              type={technique ? 'eclatee' : 'realiste'}
              realiste={propsRealiste}
              eclatee={propsEclatee}
              onCanvas={surCanvas}
              onRevelee={surRevelee}
              onRetiree={surRetiree}
              onClicCanvas={vue === 'immeuble' ? allerPointsFaibles : undefined}
              ondeAuClic={vue === 'immeuble'}
              cleVoile={vueRealiste}
              libelleAttente={LIBELLES_ATTENTE}
              className={HAUTEUR_3D}
            >
              {vue === 'immeuble' ? (
                <>
                  <CibleClic />
                  <InvitationArrivee onClick={allerPointsFaibles} />
                </>
              ) : (
                <div className="pointer-events-none absolute inset-x-2 top-2 z-20 flex items-start justify-between gap-2 sm:inset-x-3 sm:top-3">
                  <div className="pointer-events-auto hidden min-w-0 max-w-[640px] flex-1 md:block">
                    <BarreAnnees
                      valeur={annee}
                      onChange={changer}
                      lecture={lecture}
                      onLecture={basculerLecture}
                      sombre={technique}
                      detail={detailAnnee}
                      repere={repere}
                    />
                  </div>
                  {vueAvecLogement && lot ? (
                    <button
                      type="button"
                      onClick={voirFicheLogement}
                      className="pointer-events-auto inline-flex min-w-0 items-center gap-1 rounded-2xl bg-white/90 px-3 py-2 text-[13px] font-semibold text-slate-800 shadow-lg ring-1 ring-black/5 backdrop-blur-md transition hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 lg:hidden"
                    >
                      <span className="truncate">Logement {lot.numero}</span>
                      <ChevronDown size={15} className="shrink-0" aria-hidden />
                    </button>
                  ) : (
                    <span className="md:hidden" />
                  )}
                  <div className="pointer-events-auto shrink-0">
                    <AvantApres apres={apres} onChange={setApresTravaux} possible={travaux.length > 0} sombre={technique} />
                  </div>
                </div>
              )}
              {vue === 'climat' && (
                <div className="absolute bottom-3 left-3 z-20 hidden sm:block">
                  <LegendeCouleurs scenario={scenario} />
                </div>
              )}
            </Scenes>
          </div>

          {/* Sur mobile, la légende passe sous la 3D pour ne pas cacher les pastilles « ! ». */}
          {vue === 'climat' && <LegendeCouleurs scenario={scenario} pleineLargeur className="sm:hidden" />}

          {vue !== 'immeuble' && (
            <BarreAnnees
              variante="carte"
              className="md:hidden"
              valeur={annee}
              onChange={changer}
              lecture={lecture}
              onLecture={basculerLecture}
              sombre={technique}
              detail={detailAnnee}
              repere={repere}
            />
          )}

          {technique && (
            <button
              type="button"
              onClick={() => choisirVue('etat')}
              className="group flex w-full items-center gap-3 rounded-2xl bg-white px-4 py-3 text-left shadow-carte ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 lg:hidden"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700">
                <Eye size={20} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-[15px] font-bold leading-tight text-slate-900">Voir l’état de l’immeuble en {an}</span>
                <span className="block text-xs text-slate-600">Fissures, peinture qui s’écaille, humidité…</span>
              </span>
              <ArrowRight size={18} className="shrink-0 text-slate-400 transition group-hover:translate-x-0.5" aria-hidden />
            </button>
          )}

          <BarreCommandes
            vue={vue}
            eclatement={eclatement}
            onEclatement={setEclatement}
            isometrique={isometrique}
            onIsometrique={setIsometrique}
            nomCoucheIsolee={nomCouche}
            onToutAfficher={() => setCoucheIsolee(null)}
            afficherValeurs={afficherValeurs}
            onAfficherValeurs={setAfficherValeurs}
            rotationAuto={rotationAuto}
            onRotationAuto={setRotationAuto}
            onCapture={capturer}
          />
        </div>

        {/* Colonne latérale (sous la 3D sur mobile) */}
        <aside className="min-w-0 space-y-4" aria-label="Détails de la vue">
          {vue === 'immeuble' && <PanneauArrivee b={b} onCommencer={allerPointsFaibles} />}

          {vue === 'points-faibles' && (
            <>
              <PanneauPointsFaibles
                annee={annee}
                scenario={scenario}
                onScenario={setScenario}
                scores={scores}
                zones={zones}
                onOuvrir={surFiche}
                onVoirEtat={() => choisirVue('etat')}
                isolantAbsent={b.toit.isolation < 50 && !(apres && travaux.includes('c1'))}
                apres={apres}
              />
              {blocLot}
            </>
          )}

          {vueAvecLogement && (
            <>
              {lot && blocLot}
              {vue === 'etat' ? (
                <PanneauEtat annee={annee} constats={constats} usure={usure} apres={apres} travaux={travaux} onPointsFaibles={() => choisirVue('points-faibles')} />
              ) : (
                <PanneauClimat annee={annee} scenario={scenario} onScenario={setScenario} scores={scores} failles={failles} onOuvrir={surFiche} />
              )}
              {!lot && choixLogement}
            </>
          )}
        </aside>
      </div>

      {/* Rendus dans <body> : <main> garde un transform (animation d'apparition) qui piégerait les éléments fixes. */}
      {createPortal(<FicheFailleModale fiche={fiche} onFermer={() => setFiche(null)} sombre={technique} />, document.body)}

      {capture !== 'aucune' &&
        createPortal(
          <div className="fixed inset-x-3 bottom-4 z-[70] mx-auto max-w-md animate-apparition" role="status">
            <div className={cx('flex items-center gap-3 rounded-2xl px-4 py-3 text-sm text-white shadow-flottant', capture === 'ok' ? 'bg-slate-900' : 'bg-red-700')}>
              {capture === 'ok' ? <Check size={18} className="shrink-0 text-teal-300" aria-hidden /> : <X size={18} className="shrink-0" aria-hidden />}
              <span className="min-w-0 flex-1">{capture === 'ok' ? 'Vue ajoutée au Kit AG.' : 'La vue 3D n’est pas encore prête : réessayez dans un instant.'}</span>
              {capture === 'ok' && (
                <a href={lien('kit-ag')} className="shrink-0 font-semibold text-teal-300 hover:underline">
                  Voir le Kit AG
                </a>
              )}
              <button type="button" onClick={() => setCapture('aucune')} aria-label="Fermer" className="shrink-0 rounded-full p-1 text-white/70 hover:bg-white/10 hover:text-white">
                <X size={16} />
              </button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}
