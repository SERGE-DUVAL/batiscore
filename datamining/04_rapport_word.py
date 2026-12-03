"""
Étape 4 — Rapport Word final (cahier des charges § 16) : docs/Rapport_Datamining_BatiScore.docx

Le rapport est entièrement généré à partir des résultats des étapes précédentes (public/data/*.json,
datamining/raw/prep/_preparation.json, docs/figures/*.png) : aucun chiffre n'est saisi à la main.
Mise en page : Calibri 11, titres numérotés, table des matières, en-tête « CasaScore — FC Impactant × Geominnov »,
numéros de page.

La table des matières est un vrai champ Word, pré-rempli avec des liens vers chaque titre ; Word propose de la
mettre à jour à l'ouverture (numéros de page). On n'automatise pas Word : le pipeline doit tourner partout sans blocage.
"""
from __future__ import annotations

import json
import platform
from datetime import date
from pathlib import Path
from typing import Any

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib.patches import FancyArrowPatch, FancyBboxPatch  # noqa: E402

from docx import Document  # noqa: E402
from docx.enum.section import WD_SECTION  # noqa: E402
from docx.enum.style import WD_STYLE_TYPE  # noqa: E402
from docx.enum.table import WD_TABLE_ALIGNMENT  # noqa: E402
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK  # noqa: E402
from docx.oxml import OxmlElement  # noqa: E402
from docx.oxml.ns import qn  # noqa: E402
from docx.shared import Cm, Pt, RGBColor  # noqa: E402

from commun import ADRESSES, DOCS, FIGURES, PREP, PUBLIC_DATA, RACINE, RAPPORT, RAW, journal, lire_json, lire_meta  # noqa: E402

TEAL = RGBColor(0x0F, 0x76, 0x6E)
TEAL_CLAIR = RGBColor(0x0D, 0x94, 0x88)
ARDOISE = RGBColor(0x33, 0x41, 0x55)
GRIS = RGBColor(0x64, 0x74, 0x8B)
MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"]


# ---------------------------------------------------------------------------
# Petits outils de mise en forme
# ---------------------------------------------------------------------------

# Ordre imposé par le schéma OOXML dans <w:pPr> : ce qui doit venir APRÈS la bordure (pBdr) et l'ombrage (shd)
_APRES_PBDR = ("w:shd", "w:tabs", "w:suppressAutoHyphens", "w:kinsoku", "w:wordWrap", "w:overflowPunct", "w:topLinePunct",
               "w:autoSpaceDE", "w:autoSpaceDN", "w:bidi", "w:adjustRightInd", "w:snapToGrid", "w:spacing", "w:ind",
               "w:contextualSpacing", "w:mirrorIndents", "w:suppressOverlap", "w:jc", "w:textDirection", "w:textAlignment",
               "w:textboxTightWrap", "w:outlineLvl", "w:divId", "w:cnfStyle", "w:rPr", "w:sectPr", "w:pPrChange")
_APRES_SHD_PPR = _APRES_PBDR[1:]
# Dans <w:tcPr> : ce qui doit venir après l'ombrage d'une cellule
_APRES_SHD_TCPR = ("w:noWrap", "w:tcMar", "w:textDirection", "w:tcFitText", "w:vAlign", "w:hideMark", "w:headers",
                   "w:cellIns", "w:cellDel", "w:cellMerge", "w:tcPrChange")

def fr(x: Any, n: int = 1) -> str:
    if x is None:
        return "—"
    try:
        v = float(x)
    except Exception:
        return str(x)
    texte = f"{v:,.{n}f}".replace(",", " ").replace(".", ",")
    return texte


def fr_ent(x: Any) -> str:
    return fr(x, 0)


def date_fr(iso: str | None) -> str:
    if not iso:
        return "—"
    try:
        a, m, j = (int(t) for t in iso[:10].split("-"))
        return f"{j} {MOIS[m - 1]} {a}"
    except Exception:
        return iso


def date_courte(iso: str | None) -> str:
    if not iso:
        return "—"
    a, m, j = iso[:10].split("-")
    return f"{j}/{m}/{a}"


class Rapport:
    def __init__(self) -> None:
        self.doc = Document()
        self.compteurs = [0, 0, 0]
        self.titres: list[tuple[int, str, str]] = []  # (niveau, texte numéroté, signet)
        self.n_figure = 0
        self.n_tableau = 0
        self._signet = 0
        self._styles()
        self._mise_en_page()

    # --- styles -------------------------------------------------------------
    def _police(self, style, nom: str = "Calibri") -> None:
        style.font.name = nom
        rpr = style.element.get_or_add_rPr()
        rfonts = rpr.find(qn("w:rFonts"))
        if rfonts is None:
            rfonts = OxmlElement("w:rFonts")
            rpr.append(rfonts)
        for attr in ("w:ascii", "w:hAnsi", "w:eastAsia", "w:cs"):
            rfonts.set(qn(attr), nom)
        for attr in ("w:asciiTheme", "w:hAnsiTheme", "w:eastAsiaTheme", "w:cstheme"):
            if rfonts.get(qn(attr)) is not None:
                del rfonts.attrib[qn(attr)]

    def _styles(self) -> None:
        st = self.doc.styles
        normal = st["Normal"]
        self._police(normal)
        normal.font.size = Pt(11)
        normal.paragraph_format.space_after = Pt(6)
        normal.paragraph_format.line_spacing = 1.12
        for niveau, (taille, couleur, avant, apres) in {
            1: (16, TEAL, 6, 10),
            2: (13, TEAL_CLAIR, 14, 6),
            3: (11.5, ARDOISE, 10, 4),
        }.items():
            h = st[f"Heading {niveau}"]
            self._police(h)
            h.font.size = Pt(taille)
            h.font.bold = True
            h.font.italic = False
            h.font.color.rgb = couleur
            h.paragraph_format.space_before = Pt(avant)
            h.paragraph_format.space_after = Pt(apres)
            h.paragraph_format.keep_with_next = True
        st["Heading 1"].paragraph_format.page_break_before = True
        for nom in ("Title", "Subtitle", "Caption", "List Bullet", "List Number", "Table Grid"):
            try:
                if st[nom].type != WD_STYLE_TYPE.TABLE:
                    self._police(st[nom])
            except KeyError:
                pass
        cap = st["Caption"]
        cap.font.size = Pt(9)
        cap.font.italic = True
        cap.font.bold = False
        cap.font.color.rgb = GRIS
        cap.paragraph_format.space_after = Pt(10)
        for niveau, retrait in ((1, 0), (2, 0.6)):
            s = st.add_style(f"Sommaire {niveau}", WD_STYLE_TYPE.PARAGRAPH)
            s.base_style = normal
            s.paragraph_format.left_indent = Cm(retrait)
            s.paragraph_format.space_after = Pt(3 if niveau == 1 else 1)
            s.font.bold = niveau == 1
        code = st.add_style("Code CasaScore", WD_STYLE_TYPE.PARAGRAPH)
        code.base_style = normal
        self._police(code, "Consolas")
        code.font.size = Pt(8)
        code.paragraph_format.space_after = Pt(2)
        code.paragraph_format.line_spacing = 1.0
        code.paragraph_format.left_indent = Cm(0.3)

    def _mise_en_page(self) -> None:
        s = self.doc.sections[0]
        s.page_height, s.page_width = Cm(29.7), Cm(21.0)
        s.top_margin = s.bottom_margin = Cm(2.2)
        s.left_margin = s.right_margin = Cm(2.2)
        s.header_distance = s.footer_distance = Cm(1.1)
        s.different_first_page_header_footer = True  # pas d'en-tête sur la page de garde
        p = s.header.paragraphs[0]
        p.text = ""
        r = p.add_run("CasaScore — FC Impactant × Geominnov")
        r.font.size = Pt(9)
        r.font.color.rgb = GRIS
        p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        self._bordure(p, "bottom", "D0D7DE")
        f = s.footer.paragraphs[0]
        f.alignment = WD_ALIGN_PARAGRAPH.CENTER
        for texte, champ in (("Page ", None), (None, "PAGE"), (" / ", None), (None, "NUMPAGES")):
            if texte:
                r = f.add_run(texte)
                r.font.size = Pt(9)
                r.font.color.rgb = GRIS
            else:
                self._champ(f, champ, "1", taille=9)

    # --- briques XML --------------------------------------------------------
    @staticmethod
    def _bordure(paragraphe, cote: str, couleur: str, taille: int = 6) -> None:
        ppr = paragraphe._p.get_or_add_pPr()
        bdr = ppr.find(qn("w:pBdr"))
        if bdr is None:
            bdr = OxmlElement("w:pBdr")
            ppr.insert_element_before(bdr, *_APRES_PBDR)
        el = OxmlElement(f"w:{cote}")
        el.set(qn("w:val"), "single")
        el.set(qn("w:sz"), str(taille))
        el.set(qn("w:space"), "4")
        el.set(qn("w:color"), couleur)
        bdr.append(el)

    @staticmethod
    def _ombre(element_pr, couleur: str) -> None:
        shd = OxmlElement("w:shd")
        shd.set(qn("w:val"), "clear")
        shd.set(qn("w:color"), "auto")
        shd.set(qn("w:fill"), couleur)
        suivants = _APRES_SHD_TCPR if element_pr.tag == qn("w:tcPr") else _APRES_SHD_PPR
        element_pr.insert_element_before(shd, *suivants)

    @staticmethod
    def _champ(paragraphe, instruction: str, valeur: str, taille: float | None = None) -> None:
        def run_avec(enfant):
            r = paragraphe.add_run()
            if taille:
                r.font.size = Pt(taille)
                r.font.color.rgb = GRIS
            r._r.append(enfant)
            return r

        debut = OxmlElement("w:fldChar")
        debut.set(qn("w:fldCharType"), "begin")
        run_avec(debut)
        instr = OxmlElement("w:instrText")
        instr.set(qn("xml:space"), "preserve")
        instr.text = f" {instruction} "
        run_avec(instr)
        sep = OxmlElement("w:fldChar")
        sep.set(qn("w:fldCharType"), "separate")
        run_avec(sep)
        r = paragraphe.add_run(valeur)
        if taille:
            r.font.size = Pt(taille)
            r.font.color.rgb = GRIS
        fin = OxmlElement("w:fldChar")
        fin.set(qn("w:fldCharType"), "end")
        run_avec(fin)

    def _ajouter_signet(self, paragraphe) -> str:
        self._signet += 1
        nom = f"_Toc_BatiScore_{self._signet}"
        debut = OxmlElement("w:bookmarkStart")
        debut.set(qn("w:id"), str(self._signet))
        debut.set(qn("w:name"), nom)
        fin = OxmlElement("w:bookmarkEnd")
        fin.set(qn("w:id"), str(self._signet))
        paragraphe._p.insert(1 if paragraphe._p.pPr is not None else 0, debut)
        paragraphe._p.append(fin)
        return nom

    # --- contenu ------------------------------------------------------------
    def titre(self, niveau: int, texte: str, numerote: bool = True) -> None:
        if numerote:
            self.compteurs[niveau - 1] += 1
            for i in range(niveau, 3):
                self.compteurs[i] = 0
            numero = ".".join(str(c) for c in self.compteurs[:niveau])
            texte_complet = f"{numero}. {texte}" if niveau == 1 else f"{numero} {texte}"
        else:
            texte_complet = texte
        p = self.doc.add_heading(texte_complet, level=niveau)
        signet = self._ajouter_signet(p)
        if niveau <= 2:
            self.titres.append((niveau, texte_complet, signet))

    def para(self, texte: str = "", *, gras: bool = False, italique: bool = False, taille: float | None = None,
             couleur: RGBColor | None = None, align=None, apres: float | None = None, style: str | None = None):
        p = self.doc.add_paragraph(style=style)
        if texte:
            self._texte_riche(p, texte, gras=gras, italique=italique, taille=taille, couleur=couleur)
        if align is not None:
            p.alignment = align
        if apres is not None:
            p.paragraph_format.space_after = Pt(apres)
        return p

    @staticmethod
    def _texte_riche(p, texte: str, *, gras=False, italique=False, taille=None, couleur=None) -> None:
        """Texte avec **gras** en ligne."""
        morceaux = texte.split("**")
        for i, m in enumerate(morceaux):
            if not m:
                continue
            r = p.add_run(m)
            r.bold = gras or (i % 2 == 1)
            r.italic = italique
            if taille:
                r.font.size = Pt(taille)
            if couleur is not None:
                r.font.color.rgb = couleur

    def puces(self, elements: list[str], numerotees: bool = False) -> None:
        for e in elements:
            p = self.doc.add_paragraph(style="List Number" if numerotees else "List Bullet")
            self._texte_riche(p, e)
            p.paragraph_format.space_after = Pt(3)

    def encadre(self, texte: str, couleur: str = "E6F4F1") -> None:
        p = self.doc.add_paragraph()
        self._texte_riche(p, texte)
        ppr = p._p.get_or_add_pPr()
        self._ombre(ppr, couleur)
        p.paragraph_format.left_indent = Cm(0.2)
        p.paragraph_format.right_indent = Cm(0.2)
        p.paragraph_format.space_before = Pt(4)
        p.paragraph_format.space_after = Pt(8)

    def figure(self, nom: str, legende: str, largeur_cm: float = 16.4) -> bool:
        chemin = FIGURES / nom
        if not chemin.exists():
            self.para(f"(Figure {nom} indisponible : relancer npm run datamining.)", italique=True, couleur=GRIS)
            return False
        p = self.doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.keep_with_next = True
        p.add_run().add_picture(str(chemin), width=Cm(largeur_cm))
        self.n_figure += 1
        c = self.doc.add_paragraph(style="Caption")
        c.alignment = WD_ALIGN_PARAGRAPH.CENTER
        self._texte_riche(c, f"Figure {self.n_figure} — {legende}")
        return True

    def tableau(self, entetes: list[str], lignes: list[list[Any]], largeurs: list[float], legende: str | None = None,
                taille: float = 9.0) -> None:
        if legende:
            self.n_tableau += 1
            c = self.doc.add_paragraph(style="Caption")
            c.paragraph_format.keep_with_next = True
            self._texte_riche(c, f"Tableau {self.n_tableau} — {legende}")
        t = self.doc.add_table(rows=1, cols=len(entetes))
        t.style = "Table Grid"
        t.alignment = WD_TABLE_ALIGNMENT.CENTER
        t.autofit = False
        for i, e in enumerate(entetes):
            cell = t.rows[0].cells[i]
            cell.text = ""
            p = cell.paragraphs[0]
            r = p.add_run(e)
            r.bold = True
            r.font.size = Pt(taille)
            r.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
            self._ombre(cell._tc.get_or_add_tcPr(), "0F766E")
        # Répéter la ligne d'en-tête sur chaque page
        trpr = t.rows[0]._tr.get_or_add_trPr()
        el = OxmlElement("w:tblHeader")
        el.set(qn("w:val"), "true")
        trpr.append(el)
        for j, ligne in enumerate(lignes):
            cells = t.add_row().cells
            for i, v in enumerate(ligne):
                cells[i].text = ""
                p = cells[i].paragraphs[0]
                self._texte_riche(p, "" if v is None else str(v), taille=taille)
                p.paragraph_format.space_after = Pt(0)
                if j % 2 == 1:
                    self._ombre(cells[i]._tc.get_or_add_tcPr(), "F1F5F9")
        for ligne in t.rows:
            for i, w in enumerate(largeurs):
                ligne.cells[i].width = Cm(w)
        self.doc.add_paragraph().paragraph_format.space_after = Pt(2)

    def code(self, lignes: list[str]) -> None:
        for l in lignes:
            p = self.doc.add_paragraph(style="Code CasaScore")
            p.add_run(l)
            self._ombre(p._p.get_or_add_pPr(), "F1F5F9")

    def saut_de_page(self) -> None:
        self.doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)

    # --- table des matières -------------------------------------------------
    def emplacement_sommaire(self):
        p = self.doc.add_paragraph()
        self._sommaire = p
        return p

    def remplir_sommaire(self) -> None:
        """Champ TOC de Word, avec une version pré-remplie (liens vers les titres) en attendant la mise à jour."""
        ancre = self._sommaire
        paragraphes = []
        for k, (niveau, texte, signet) in enumerate(self.titres):
            p = self.doc.add_paragraph(style=f"Sommaire {niveau}")
            if k == 0:
                for type_, contenu in (("begin", None), ("instr", ' TOC \\o "1-2" \\h \\z \\u '), ("separate", None)):
                    r = p.add_run()
                    if type_ == "instr":
                        el = OxmlElement("w:instrText")
                        el.set(qn("xml:space"), "preserve")
                        el.text = contenu
                    else:
                        el = OxmlElement("w:fldChar")
                        el.set(qn("w:fldCharType"), type_)
                    r._r.append(el)
            lien = OxmlElement("w:hyperlink")
            lien.set(qn("w:anchor"), signet)
            lien.set(qn("w:history"), "1")
            r = OxmlElement("w:r")
            t = OxmlElement("w:t")
            t.set(qn("xml:space"), "preserve")
            t.text = texte
            r.append(t)
            lien.append(r)
            p._p.append(lien)
            paragraphes.append(p)
        if paragraphes:
            r = paragraphes[-1].add_run()
            el = OxmlElement("w:fldChar")
            el.set(qn("w:fldCharType"), "end")
            r._r.append(el)
        # Déplacer les paragraphes juste après l'emplacement réservé
        precedent = ancre._p
        for p in paragraphes:
            precedent.addnext(p._p)
            precedent = p._p
        ancre._p.getparent().remove(ancre._p)

    def demander_mise_a_jour_des_champs(self) -> None:
        reglages = self.doc.settings.element
        zoom = reglages.find(qn("w:zoom"))
        if zoom is not None and zoom.get(qn("w:percent")) is None:
            zoom.set(qn("w:percent"), "100")
        el = OxmlElement("w:updateFields")
        el.set(qn("w:val"), "true")
        apres = {qn(f"w:{n}") for n in ("hdrShapeDefaults", "footnotePr", "endnotePr", "compat", "docVars", "rsids")} | {
            "{http://schemas.openxmlformats.org/officeDocument/2006/math}mathPr",
            qn("w:attachedSchema"), qn("w:themeFontLang"), qn("w:clrSchemeMapping"), qn("w:doNotIncludeSubdocsInStats"),
            qn("w:doNotAutoCompressPictures"), qn("w:forceUpgrade"), qn("w:captions"), qn("w:readModeInkLockDown"),
            qn("w:smartTagType"), "{http://schemas.openxmlformats.org/schemaLibrary/2006/main}schemaLibrary",
            qn("w:shapeDefaults"), qn("w:doNotEmbedSmartTags"), qn("w:decimalSymbol"), qn("w:listSeparator"),
        }
        for enfant in reglages:
            if enfant.tag in apres:
                enfant.addprevious(el)
                return
        reglages.append(el)


# ---------------------------------------------------------------------------
# Schéma d'architecture (figure générée ici)
# ---------------------------------------------------------------------------

def figure_architecture() -> str:
    fig, ax = plt.subplots(figsize=(10, 6.2))
    ax.set_xlim(0, 100)
    ax.set_ylim(0, 64)
    ax.axis("off")

    def boite(x, y, w, h, titre, sous_titre, couleur, texte_couleur="#0f172a"):
        ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.6,rounding_size=1.6", fc=couleur, ec="#334155", lw=1))
        ax.text(x + w / 2, y + h * 0.64, titre, ha="center", va="center", fontsize=9.2, fontweight="bold", color=texte_couleur)
        ax.text(x + w / 2, y + h * 0.28, sous_titre, ha="center", va="center", fontsize=7.4, color=texte_couleur)

    def fleche(x1, y1, x2, y2, texte=None):
        ax.add_patch(FancyArrowPatch((x1, y1), (x2, y2), arrowstyle="-|>", mutation_scale=12, lw=1.2, color="#475569"))
        if texte:
            ax.text((x1 + x2) / 2 + 0.8, (y1 + y2) / 2, texte, fontsize=7, color="#475569", va="center")

    sources = [
        ("Base Adresse\nNationale", "IGN / Etalab"), ("Géorisques", "BRGM / MTE"), ("Open-Meteo", "CMIP6, ERA5, prévisions"),
        ("BDNB", "CSTB"), ("DVF", "DGFiP / Etalab"), ("Claude", "vision, rédaction"),
    ]
    for i, (t, s) in enumerate(sources):
        boite(1 + i * 16.5, 52, 14, 9, t, s, "#e0f2f1" if t != "Claude" else "#ede9fe")
    ax.text(50, 63.2, "Sources publiques (gratuites) et IA", ha="center", fontsize=10, fontweight="bold", color="#0f766e")

    boite(3, 30, 40, 11, "Fonctions serverless Vercel /api/*", "délai max 6 s · cache CDN 24 h · clé IA côté serveur", "#fef3c7")
    boite(57, 30, 40, 11, "Datamining Python (npm run datamining)", "collecte → préparation → analyses → rapport Word", "#fde2e4")
    for i in range(5):
        fleche(8 + i * 16.5, 51.3, 18 + i * 2, 41.8)
    fleche(90, 51.3, 35, 41.8)
    for i in range(5):
        fleche(10 + i * 16.5, 51.3, 62 + i * 7, 41.8)

    boite(57, 12, 40, 10, "Cache : public/data/<adresse>.json", "vraies réponses + analyses, date d’extraction", "#e2e8f0")
    fleche(77, 29.3, 77, 22.6, "écrit")
    boite(3, 12, 40, 10, "Application React (navigateur)", "API d’abord, sinon cache, sinon simulé + badge", "#ccfbf1")
    fleche(23, 29.3, 23, 22.6, "JSON")
    fleche(56.4, 17, 43.6, 17, "secours")
    boite(3, 0.5, 94, 7.5, "Score A–E · jumeau 3D et zones de turbulence · argumentaires · page « Données et analyses » · kit AG",
          "chaque chiffre porte un badge « Donnée réelle » (source, date), « Simulé » ou « données en cache du JJ/MM »", "#0f766e", "#ffffff")
    fleche(23, 11.3, 23, 8.6)
    ax.set_title("Architecture : des API publiques à l’application", fontsize=12, fontweight="bold", pad=10)
    chemin = FIGURES / "09_architecture.png"
    fig.savefig(chemin, bbox_inches="tight", dpi=160)
    plt.close(fig)
    return chemin.name


# ---------------------------------------------------------------------------
# Le rapport
# ---------------------------------------------------------------------------

def charger() -> dict[str, Any]:
    donnees = {a["id"]: lire_json(PUBLIC_DATA / f"{a['id']}.json", {}) for a in ADRESSES}
    return {
        "adresses": donnees,
        "prep": lire_json(PREP / "_preparation.json", {}),
        "collecte": lire_json(RAW / "_collecte.json", {}),
        "package": lire_json(RACINE / "package.json", {}),
    }


def versions_python() -> list[list[str]]:
    lignes = [["Python", platform.python_version()]]
    for module, nom in (("pandas", "pandas"), ("numpy", "numpy"), ("sklearn", "scikit-learn"), ("scipy", "SciPy"),
                        ("matplotlib", "matplotlib"), ("docx", "python-docx"), ("requests", "requests")):
        try:
            m = __import__(module)
            v = getattr(m, "__version__", None)
            if v is None and module == "docx":
                from importlib.metadata import version

                v = version("python-docx")
            lignes.append([nom, str(v)])
        except Exception:
            lignes.append([nom, "non installé"])
    return lignes


def construire(d: dict[str, Any]) -> Rapport:
    L = d["adresses"]["lilas"]
    J = d["adresses"]["jaures"]
    P = d["adresses"]["parc"]
    prep = d["prep"]
    a_lilas = ADRESSES[0]
    clim = L.get("climat") or {}
    fen = clim.get("fenetres") or {}
    ref = clim.get("reference_era5") or {}
    rec = clim.get("recent_era5") or {}
    bat = (L.get("analyses") or {}).get("batiments") or {}
    cla = bat.get("classement") or {}
    cat = (L.get("georisques") or {}).get("catnat") or {}
    lien = cat.get("lien_climat") or {}
    dvf = L.get("dvf") or {}
    vv = dvf.get("valeur_verte") or {}
    hedo = vv.get("modele") or {}
    eff = {e["dpe"]: e for e in hedo.get("effets", [])}
    phrases = (L.get("analyses") or {}).get("phrases") or {}
    geo = L.get("georisques") or {}
    date_ext = L.get("date_extraction")

    R = Rapport()

    # ------------------------------------------------------------ Page de garde
    bandeau = R.doc.add_paragraph()
    R._ombre(bandeau._p.get_or_add_pPr(), "0F766E")
    bandeau.paragraph_format.space_before = Pt(60)
    bandeau.paragraph_format.space_after = Pt(0)
    r = bandeau.add_run(" CasaScore")
    r.font.size = Pt(44)
    r.bold = True
    r.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
    sous = R.doc.add_paragraph()
    R._ombre(sous._p.get_or_add_pPr(), "0F766E")
    r = sous.add_run(" Votre immeuble est-il prêt pour 2050 ?")
    r.font.size = Pt(15)
    r.font.color.rgb = RGBColor(0xCC, 0xFB, 0xF1)
    sous.paragraph_format.space_after = Pt(36)
    R.para("Datamining et données du projet CasaScore", gras=True, taille=22, couleur=TEAL, apres=6)
    R.para("Rapport d’analyse des données publiques autour de l’immeuble de démonstration (12 rue des Lilas, Montreuil) "
           "et de deux immeubles de comparaison (Clamart, Versailles).", taille=12, couleur=ARDOISE, apres=40)
    for libelle, valeur in (
        ("Équipe", "FC Impactant — programme « Shift » (design thinking)"),
        ("Partenaire", "Geominnov (données géographiques et climatiques)"),
        ("Date", date_fr(date.today().isoformat())),
        ("Données extraites le", date_fr(date_ext)),
    ):
        p = R.doc.add_paragraph()
        r = p.add_run(f"{libelle} : ")
        r.bold = True
        r.font.color.rgb = TEAL
        p.add_run(valeur)
        p.paragraph_format.space_after = Pt(4)
    R.para("")
    R.para("Document généré automatiquement par datamining/04_rapport_word.py à partir des résultats du pipeline "
           "(npm run datamining). Aucun chiffre n’y est saisi à la main.", italique=True, taille=9, couleur=GRIS)

    # ------------------------------------------------------------ Table des matières
    R.saut_de_page()
    p = R.para("Table des matières", gras=True, taille=16, couleur=TEAL, apres=12)
    R.emplacement_sommaire()

    # ------------------------------------------------------------ 1. Résumé
    R.titre(1, "Résumé")
    R.para(f"CasaScore aide une copropriété à passer de l’inquiétude à l’action face au climat. Ce rapport montre comment les "
           f"**données publiques réelles** (Géorisques, BDNB, Open-Meteo, DVF, Base Adresse Nationale) justifient le score de "
           f"l’immeuble, révèlent des tendances et trouvent des immeubles comparables. Les données ont été extraites le "
           f"{date_fr(date_ext)} pour trois adresses de démonstration.")
    j50 = (fen.get("2050") or {}).get("j35") or {}
    n50 = (fen.get("2050") or {}).get("n20") or {}
    cible = next((eff[c] for c in ("G", "F") if c in eff), None)
    chiffres = [
        [f"{fr(cla.get('score_demo'))} / 100 ({cla.get('lettre_demo', '—')})",
         f"Score de vulnérabilité du 12 rue des Lilas recalculé avec les données réelles (argiles et climat) : plus vulnérable que "
         f"**{fr_ent(cla.get('pourcentage_moins_vulnerables'))} %** des {fr_ent(bat.get('n'))} immeubles collectifs de Montreuil."],
        [f"{fr(ref.get('j35'))} → {fr(j50.get('med'))} j/an",
         f"Jours au-dessus de 35 °C : moyenne observée 1991-2020, puis médiane de 7 modèles climatiques en 2041-2050 "
         f"(fourchette {fr(j50.get('min'))} à {fr(j50.get('max'))}). Les nuits au-dessus de 20 °C passent de {fr(ref.get('n20'))} à "
         f"{fr(n50.get('med'))} par an."],
        [f"{cat.get('secheresse', '—')} arrêtés sécheresse",
         f"Sur {cat.get('total', '—')} arrêtés de catastrophe naturelle à Montreuil depuis 1982 ; sol en **exposition forte** au "
         f"retrait-gonflement des argiles (Géorisques). Les années reconnues ont reçu {fr_ent(lien.get('pluie_ete_moy_secheresse'))} mm "
         f"de pluie l’été, contre {fr_ent(lien.get('pluie_ete_moy_autres'))} mm."],
        [f"{bat.get('k', '—')} profils, 5 jumeaux",
         f"Le K-means classe les immeubles collectifs en {bat.get('k', '—')} profils. L’immeuble de démo appartient au profil "
         f"« {bat.get('nom_cluster_demo', '—')} » ; ses 5 immeubles jumeaux sont à "
         f"{fr_ent(min((j['distance_m'] for j in bat.get('jumeaux', [])), default=0))} à "
         f"{fr_ent(max((j['distance_m'] for j in bat.get('jumeaux', [])), default=0))} m."],
        [f"{fr(cible['effet_pct'])} %" if cible else "—",
         (f"Écart de prix au m² d’un appartement dans un immeuble classé {cible['dpe']} par rapport à D, **à emplacement égal** "
          f"(modèle hédonique sur {fr_ent(hedo.get('n'))} ventes DVF, intervalle de confiance {fr(cible['ic_bas'])} à "
          f"{fr(cible['ic_haut'])} %).") if cible else "Valeur verte : référence nationale des Notaires."],
    ]
    R.tableau(["Chiffre clé", "Ce qu’il veut dire"], chiffres, [4.2, 12.4], "Les 5 chiffres clés", taille=9.5)
    R.para("**Conclusions**", apres=2)
    R.puces([
        "Les données publiques **confirment** le diagnostic : sol argileux fortement exposé, sécheresses reconnues à répétition, "
        "hausse nette des chaleurs extrêmes d’ici 2050. Le danger n’est pas hypothétique.",
        f"Les modèles climatiques mondiaux **sous-estiment déjà** les extrêmes récents : {fr(rec.get('j35'))} jour(s) > 35 °C par an "
        f"observé(s) sur 2016-2025, contre {fr((fen.get('2025') or {}).get('j35', {}).get('med'))} simulé(s) pour 2016-2035. "
        "La donnée locale d’îlot de chaleur (Geominnov) est donc indispensable : c’est la valeur du partenariat.",
        "À Montreuil, l’immeuble de démo fait partie des plus vulnérables, et il a des « jumeaux » dans la ville : "
        "le problème est collectif, ce qui ouvre la voie à des solutions et des achats groupés.",
        "La valeur verte locale existe mais elle est faible face à l’effet de l’emplacement : l’argument financier le plus fort "
        "reste **le coût de ne rien faire** (sinistres évités), pas la plus-value.",
        "Toutes les sorties alimentent l’application (score, 3D, argumentaires, page « Données et analyses ») avec un badge de source.",
    ])

    # ------------------------------------------------------------ 2. Contexte
    R.titre(1, "Contexte et problématique")
    R.titre(2, "Maya et sa copropriété")
    R.para("Les étés sont de plus en plus chauds, les sécheresses fissurent les immeubles, les orages abîment les toits et les vagues de "
           "froid font éclater les canalisations. Des outils informent déjà sur les risques d’une adresse, mais aucun n’aide une "
           "copropriété à **décider ensemble**, ni ne **montre** où l’immeuble va céder.")
    R.para("**Maya**, 33 ans, est propriétaire d’un appartement de 52 m² au 3e étage du **12 rue des Lilas à Montreuil** : un immeuble "
           "de 1965, rez-de-chaussée plus 6 étages, 21 logements, avec un toit-terrasse bitumé sombre non isolé de 420 m² et un DPE E. "
           "Elle a mal vécu la dernière canicule, fait attention à ses dépenses, n’est pas experte et manque de temps. Elle doit "
           "convaincre 20 autres copropriétaires, dont certains peu exposés (rez-de-chaussée côté nord) et des bailleurs.")
    R.encadre("**Question du projet** : « Comment pourrions-nous, avec Geominnov, donner à Maya des arguments simples et chiffrés pour "
              "convaincre sa copropriété d’agir contre la chaleur et les autres risques climatiques ? »")
    R.titre(2, "Ce que le datamining doit apporter")
    R.puces([
        "**Justifier le score** A–E avec des données publiques vérifiables, et non des affirmations.",
        "**Révéler des tendances** : chaleur, gel, sécheresses reconnues, prix de l’immobilier.",
        "**Trouver des immeubles comparables** (« jumeaux ») pour montrer que le problème est partagé.",
        "**Alimenter l’application** : un cache de données réelles pour que la démo ne tombe jamais en panne.",
    ])
    R.para("Les trois adresses de démonstration sont : 12 rue des Lilas (Montreuil, 93), 45 avenue Jean Jaurès (Clamart, 92) et "
           "8 rue du Parc (Versailles, 78). Les caractéristiques détaillées des immeubles (année, toit, habitants) sont **simulées** "
           "pour la démo ; les données de leur environnement (sol, climat, catastrophes, bâti voisin, prix) sont **réelles**.")

    # ------------------------------------------------------------ 3. Sources
    R.titre(1, "Sources de données")
    dates = L.get("dates") or {}
    sources = [
        ["Base Adresse Nationale — IGN / Etalab (Géoplateforme)", "data.geopf.fr/geocodage — Licence Ouverte 2.0",
         date_courte(dates.get("ban")), "Libellé, coordonnées, code INSEE, identifiant d’adresse",
         "Meilleur résultat retenu (à Versailles : « 8 Rue du Parc de Clagny »)"],
        ["Géorisques — ministère de la Transition écologique / BRGM", "georisques.gouv.fr/api/v1 — Licence Ouverte 2.0",
         date_courte(dates.get("georisques")), "Exposition aux argiles au point, arrêtés CatNat (GASPAR), radon, sismicité, mouvements de terrain et cavités à 1 km",
         "Zonage argiles indicatif à la parcelle ; CatNat = reconnaissance administrative, pas les sinistres réels"],
        ["BDNB open — CSTB", "api.bdnb.io — Licence Ouverte 2.0",
         date_courte(dates.get("bdnb")), "Année, hauteur, niveaux, logements, DPE, matériaux des murs et du toit, aléa argile, emprise, position",
         f"DPE absent pour {fr_ent(100 - (bat.get('taux_dpe_reel') or 0))} % des immeubles de Montreuil (imputé) ; 10 lignes par appel, quota mensuel"],
        ["Open-Meteo Climate API — 7 modèles CMIP6 HighResMIP", "climate-api.open-meteo.com — CC BY 4.0",
         date_courte(dates.get("climat")), "Températures maximales et minimales quotidiennes 1990-2050",
         "Modèles mondiaux (~10 km après correction) : pas d’îlot de chaleur urbain ; scénario d’émissions élevé"],
        ["Open-Meteo Historical Weather API — réanalyse ERA5 (Copernicus)", "archive-api.open-meteo.com — CC BY 4.0",
         date_courte(dates.get("historique")), "Températures et pluie quotidiennes 1990-2025",
         "Réanalyse lissée (~25 km), différente d’une station locale"],
        ["DVF géolocalisées — DGFiP / Etalab", "files.data.gouv.fr/geo-dvf — Licence Ouverte 2.0",
         date_courte(dates.get("dvf")), "Ventes 2021-2025 : prix, surface, pièces, parcelle, position",
         "Pas d’étage ni d’état du logement ; interdiction de réidentifier les personnes"],
        ["DRIAS / TRACC — Météo-France", "drias-climat.fr — référence officielle", "—",
         "Trajectoire de réchauffement de référence pour l’adaptation (TRACC)", "Pas d’API : citée comme référence, non téléchargée"],
        ["Geominnov — partenaire", "sur partenariat", "—", "Ensoleillement du toit, îlot de chaleur, végétation",
         "**Simulé** dans le MVP (badge « Simulé ») tant que l’accès n’est pas ouvert"],
    ]
    R.tableau(["Source et producteur", "URL et licence", "Extraction", "Variables utilisées", "Limites"], sources,
              [3.6, 3.3, 1.7, 4.2, 3.8], "Les sources de données", taille=8)
    R.para("Toutes les réponses brutes sont conservées dans datamining/raw/ avec un fichier .meta.json (URL exacte, date et heure "
           "d’extraction, taille). Relancer le pipeline réutilise ce cache : les API ne sont sollicitées qu’une fois.")
    R.para("Volumes collectés par adresse :", apres=2)
    lignes = []
    for a in ADRESSES:
        p_ = prep.get(a["id"], {})
        b_ = p_.get("bdnb") or {}
        d_ = p_.get("dvf") or {}
        g_ = p_.get("georisques") or {}
        lignes.append([
            f"{a['nom']} ({a['commune']})", fr_ent(b_.get("lignes")), fr_ent(b_.get("dans_1km")),
            f"{fr_ent(d_.get('lignes_brutes'))} → {fr_ent(d_.get('ventes_appartements'))}", fr_ent(d_.get("jointes_dpe")),
            f"{g_.get('catnat_total', '—')} (dont {g_.get('catnat_secheresse', '—')})", fr_ent(p_.get("climat_annees")),
        ])
    R.tableau(["Adresse", "Immeubles BDNB", "dont à 1 km", "Lignes DVF → ventes retenues", "Ventes reliées à un DPE",
               "Arrêtés CatNat (sécheresse)", "Années-modèles climat"], lignes, [3.6, 1.9, 1.6, 2.8, 2.1, 2.4, 2.2],
              "Volumes de données par adresse", taille=8.5)

    # ------------------------------------------------------------ 4. Méthodologie
    R.titre(1, "Méthodologie CRISP-DM")
    R.para("Le projet suit les six étapes de la démarche CRISP-DM. Le pipeline est reproductible : npm run datamining lance "
           "datamining/run_all.py, qui enchaîne quatre scripts.")
    R.tableau(["Étape CRISP-DM", "Dans CasaScore", "Script"], [
        ["1. Compréhension du besoin", "Donner à Maya des arguments chiffrés et vérifiables ; montrer où et quand l’immeuble cède", "—"],
        ["2. Compréhension des données", "Inventaire des API, tests des URL et des paramètres, volumes, taux de remplissage", "01_collecte.py"],
        ["3. Préparation", "Nettoyage, imputation, valeurs aberrantes, indicateurs climatiques annuels, jointures", "02_preparation.py"],
        ["4. Modélisation", "Régressions de tendance, K-means, plus proches voisins, score, corrélation, modèle hédonique", "03_analyses.py"],
        ["5. Évaluation", "Silhouette, coude, R², p-valeurs, intervalles de confiance, comparaison avec l’observé", "03_analyses.py"],
        ["6. Déploiement", "Cache JSON de l’application, graphiques, page « Données et analyses », ce rapport", "03 et 04_rapport_word.py"],
    ], [4.0, 9.6, 3.0], "Les étapes du pipeline", taille=9)
    R.titre(2, "Préparation et nettoyage")
    b_l = (prep.get("lilas") or {}).get("bdnb") or {}
    man = b_l.get("manquants") or {}
    abe = b_l.get("aberrantes_iqr") or {}
    d_l = (prep.get("lilas") or {}).get("dvf") or {}
    R.puces([
        f"**Doublons** : suppression par identifiant de bâtiment (BDNB : {b_l.get('doublons', 0)} doublon à Montreuil) et par "
        "identifiant de mutation (DVF).",
        f"**Valeurs manquantes** (Montreuil) : année de construction ({man.get('annee_construction', '—')}), hauteur "
        f"({man.get('hauteur_mean', '—')}), classe DPE ({man.get('classe_bilan_dpe', '—')}), argiles ({man.get('alea_argile', '—')}). "
        "Imputation par la **médiane du même type de bâtiment** (même matériau ou même période de construction), sinon médiane "
        "de la commune ; chaque valeur imputée est signalée par une colonne dédiée.",
        f"**Valeurs aberrantes** (méthode IQR, au-delà de 1,5 écart interquartile) : écrêtées pour le clustering "
        f"(hauteur : {abe.get('hauteur_mean', '—')}, logements : {abe.get('nb_log', '—')}, emprise : {abe.get('surface_emprise_sol', '—')}) ; "
        f"retirées pour les prix au m² ({d_l.get('aberrantes_iqr', '—')} ventes).",
        "**DVF** : ventes (« Vente ») d’un seul appartement, éventuellement avec dépendances ; surface ≥ 9 m², prix ≥ 15 000 €, "
        "prix au m² entre 1 000 et 25 000 €.",
        "**Normalisation** : centrage-réduction (z-score) des variables numériques avant le K-means ; matériau en variables "
        "indicatrices (pondérées 0,8 pour ne pas dominer).",
        "**Jointure DVF–BDNB** : chaque vente est reliée au bâtiment collectif le plus proche (≤ 35 m) qui a un vrai DPE.",
    ])
    R.titre(2, "Indicateurs calculés")
    R.tableau(["Indicateur", "Définition", "Source"], [
        ["Jours > 35 °C", "Nombre de jours par an où la température maximale dépasse 35 °C", "ERA5, CMIP6"],
        ["Nuits > 20 °C", "Nombre de nuits par an où la température minimale dépasse 20 °C (nuits tropicales)", "ERA5, CMIP6"],
        ["Jours de gel", "Nombre de jours par an où la température minimale est sous 0 °C", "ERA5, CMIP6"],
        ["Plus longue vague de chaleur", "Plus longue suite de jours consécutifs à 30 °C ou plus", "ERA5, CMIP6"],
        ["Pluie de l’été", "Cumul de pluie de juin à août (mm)", "ERA5"],
        ["Échéances 2025 / 2030 / 2050", "Moyennes sur 2016-2035, 2021-2040 et 2041-2050, par modèle, puis médiane, minimum et maximum entre modèles", "CMIP6"],
        ["Prix au m² par classe DPE", "Médiane des ventes reliées à un bâtiment de chaque classe", "DVF + BDNB"],
        ["Arrêtés sécheresse par décennie", "Arrêtés CatNat de type sécheresse, par décennie de début d’événement", "Géorisques"],
    ], [4.0, 10.0, 2.6], "Indicateurs", taille=9)
    R.titre(2, "Choix du nombre de profils (k)")
    R.para(f"Le K-means est lancé pour k = 2 à 8 sur les {fr_ent(bat.get('n'))} immeubles collectifs de Montreuil (variables : "
           f"{', '.join(bat.get('variables', []))}). Règle retenue : parmi les k entre 3 et 6 dont le score de silhouette est à "
           f"moins de 0,01 du meilleur, on prend le **coude** de la courbe d’inertie (le k après lequel le gain d’inertie chute le plus). "
           f"Résultat : **k = {bat.get('k', '—')}**.")
    R.figure("03_coude_silhouette.png", "Méthode du coude et score de silhouette (Montreuil). Source : BDNB, CSTB.", 14.5)
    R.tableau(["k", "Inertie intra-classe", "Silhouette"],
              [[c["k"], fr_ent(c["inertie"]), fr(c["silhouette"], 3)] for c in bat.get("coude", [])], [2, 5, 4],
              "Inertie et silhouette selon k (Montreuil)", taille=9)
    R.titre(2, "Calcul du score CasaScore")
    R.para("Principe : **risque = danger climatique × exposition × fragilité du bâtiment**. Cinq critères notés de 0 (très bon) à "
           "100 (très mauvais), pondérés, donnent un score converti en lettre : A < 20 ≤ B < 40 ≤ C < 55 ≤ D < 70 ≤ E. "
           "Ce sont des **règles de calcul transparentes**, pas une prédiction par IA.")
    R.tableau(["Critère", "Poids", "Formule"], [
        ["Toit", "25 %", "(100 − isolation) × 0,5 + ensoleillement × 0,3"],
        ["Façades et fenêtres", "20 %", "35 si protections solaires, sinon 62 ; + 8 si vitrage ancien"],
        ["Ventilation", "15 %", "62 naturelle, 48 simple flux, 30 hygroréglable"],
        ["Environnement", "20 %", "îlot de chaleur × 0,5 + (100 − végétation) × 0,3"],
        ["Avenir", "20 %", "jours > 35 °C × 1,1 + nuits > 20 °C × 0,6 + argile × (1 + 0,25 × indice d’année) + 8 si colonnes non isolées"],
    ], [3.6, 1.6, 11.4], "Les critères du score", taille=9)
    R.para("Pour classer **tous** les immeubles de la commune, les caractéristiques inconnues de la BDNB sont estimées par des règles "
           "documentées : " + (cla.get("hypotheses") or "") + " Le climat utilisé est la médiane réelle des modèles (2016-2035).")
    R.titre(2, "Modèles statistiques utilisés")
    R.puces([
        "**Régression linéaire** du nombre de jours > 35 °C, de nuits > 20 °C et de jours de gel sur 1990-2050 (médiane des 7 modèles), "
        "avec la pente par décennie, son R² et sa p-valeur ; même calcul sur l’observé 1990-2025 (ERA5) pour comparaison.",
        "**K-means** (scikit-learn, 20 initialisations) et **analyse en composantes principales** pour visualiser les profils en 2D.",
        "**Plus proches voisins** (distance euclidienne dans l’espace standardisé) pour les 5 immeubles jumeaux.",
        "**Corrélation point-bisériale** entre « année reconnue en sécheresse » (0/1) et la pluie de l’été (ERA5).",
        "**Régression hédonique** des prix : log(prix au m²) expliqué par la classe DPE du bâtiment (référence D), la surface, l’année "
        "de vente et la section cadastrale (effet fixe d’emplacement), par moindres carrés ordinaires, avec intervalles de confiance à 95 %.",
    ])

    # ------------------------------------------------------------ 5. Résultats
    R.titre(1, "Résultats")
    R.titre(2, "Tendance de la chaleur et du gel")
    ind = clim.get("indicateurs") or {}
    R.figure("01_tendance_chaleur.png", "Jours > 35 °C et nuits > 20 °C à Montreuil : observé (ERA5) et projections de 7 modèles CMIP6, "
             "avec la bande min–max entre modèles. Les losanges sont les valeurs simulées du scénario de démo.")
    R.encadre("**Ce que ça veut dire** — " + phrases.get("tendance_chaleur", ""))
    lignes = []
    for cle, nom in (("j35", "Jours > 35 °C"), ("n20", "Nuits > 20 °C"), ("gel", "Jours de gel")):
        i = ind.get(cle) or {}
        lignes.append([nom, f"{fr(i.get('pente_decennie'), 2)} ({fr(i.get('pente_decennie_min'), 2)} à {fr(i.get('pente_decennie_max'), 2)})",
                       fr(i.get("r2"), 2), f"{i.get('p_valeur', '—')}", fr(i.get("pente_observee_decennie"), 2)])
    R.tableau(["Indicateur", f"Pente par décennie, modèles {(ind.get('j35') or {}).get('periode_projection', '')} (min à max)", "R²",
               "p-valeur", "Pente observée 1990-2025"], lignes, [3.2, 5.6, 1.6, 2.4, 3.8], "Pentes de tendance à Montreuil", taille=9)
    lignes = []
    for e, (y0, y1) in (("2025", ("2016", "2035")), ("2030", ("2021", "2040")), ("2050", ("2041", "2050"))):
        f_ = fen.get(e) or {}
        dm = a_lilas["demo"]
        lignes.append([f"« {e} » ({y0}-{y1})",
                       f"{fr(f_.get('j35', {}).get('med'))} ({fr(f_.get('j35', {}).get('min'))}–{fr(f_.get('j35', {}).get('max'))})",
                       f"{fr(f_.get('n20', {}).get('med'))} ({fr(f_.get('n20', {}).get('min'))}–{fr(f_.get('n20', {}).get('max'))})",
                       f"{fr(f_.get('gel', {}).get('med'), 0)} ({fr(f_.get('gel', {}).get('min'), 0)}–{fr(f_.get('gel', {}).get('max'), 0)})",
                       f"{dm['j35'][e]} / {dm['n20'][e]} / {dm['gel'][e]}"])
    R.tableau(["Échéance", "Jours > 35 °C, médiane (min–max)", "Nuits > 20 °C", "Jours de gel", "Scénario démo (simulé) 35 °C / 20 °C / gel"],
              lignes, [3.0, 3.8, 3.2, 3.0, 3.6], "Valeurs réelles des modèles et valeurs simulées de la démo (Montreuil)", taille=9)
    R.para("Les valeurs simulées de la démo (cahier des charges, d’origine Geominnov) sont nettement plus élevées que la médiane des "
           "modèles mondiaux. Ce n’est pas une erreur : ces modèles ne représentent ni l’îlot de chaleur urbain ni les toits sombres, "
           "et ils sous-estiment déjà les extrêmes observés. L’application affiche les deux, avec leurs badges, et permet de "
           "calculer le score avec l’un ou l’autre.")
    R.figure("02_tendance_gel.png", "Jours de gel à Montreuil : observé et projeté.", 11.5)
    R.encadre("**Ce que ça veut dire** — " + phrases.get("tendance_gel", ""))
    R.figure("08_comparaison_adresses.png", "Jours > 35 °C par an pour les trois adresses : médiane et écart des modèles (barres), "
             "scénario simulé de la démo (losanges).", 14.5)

    R.titre(2, "Profils d’immeubles et immeubles jumeaux")
    R.figure("04_clusters_jumeaux.png", f"Profils d’immeubles collectifs à Montreuil (K-means, k = {bat.get('k', '—')}), projetés sur les "
             f"deux premiers axes d’une ACP. Étoile : l’immeuble de démo ; cercles : ses 5 jumeaux.", 15.5)
    R.encadre("**Ce que ça veut dire** — " + phrases.get("clusters", ""))
    R.tableau(["Profil", "Immeubles", "Année médiane", "Hauteur (m)", "Logements", "DPE médian", "Score moyen"],
              [[p_["nom"], p_["n"], p_["annee_mediane"], fr(p_["hauteur_mediane"]), p_["logements_median"], p_["dpe_median"],
                fr(p_["score_moyen"])] for p_ in bat.get("profils", [])],
              [6.2, 1.6, 1.7, 1.6, 1.7, 1.6, 1.8], "Les profils d’immeubles de Montreuil", taille=8.5)
    R.tableau(["Identifiant BDNB", "Année", "Hauteur", "Logements", "DPE", "Argiles", "Distance", "Similarité", "Score"],
              [[j_["id"], j_["annee"], f"{fr(j_['hauteur'], 0)} m", j_["logements"], j_["dpe"] or "—", j_["argile"],
                f"{fr_ent(j_['distance_m'])} m", f"{fr_ent(j_['similarite'])} %", f"{fr(j_['score'])} ({j_['lettre']})"]
               for j_ in bat.get("jumeaux", [])],
              [3.6, 1.2, 1.4, 1.5, 1.1, 1.4, 1.7, 1.7, 2.0], "Les 5 immeubles jumeaux du 12 rue des Lilas", taille=8.5)

    R.titre(2, "Classement de vulnérabilité de la commune")
    R.figure("05_classement_vulnerabilite.png", "Répartition A–E et distribution des scores des immeubles collectifs de Montreuil, "
             "avec la position de l’immeuble de démo.")
    R.encadre("**Ce que ça veut dire** — " + phrases.get("classement", ""))
    dist = cla.get("distribution") or {}
    R.para(f"Répartition des {fr_ent(bat.get('n'))} immeubles : " + ", ".join(f"{l} : {fr_ent(dist.get(l, 0))}" for l in "ABCDE")
           + f". Score médian de la commune : {fr(cla.get('score_median_commune'))}. Ces scores supposent le même environnement pour "
           "tous (ensoleillement, îlot de chaleur, végétation) : ils comparent les **bâtiments**, pas les rues.")

    R.titre(2, "Sécheresse et sinistres")
    R.figure("06_catnat_secheresse.png", "Frise des arrêtés de catastrophe naturelle à Montreuil et pluie de l’été (ERA5).")
    R.encadre("**Ce que ça veut dire** — " + phrases.get("catnat", ""))
    if lien:
        R.para(f"Sur {lien.get('n_annees')} années ({lien.get('periode')}), dont {lien.get('n_annees_secheresse')} couvertes par un arrêté "
               f"sécheresse : corrélation avec la pluie de l’été r = {fr(lien.get('correlation_pluie_ete'), 2)} (p = {lien.get('p_pluie')}), "
               f"avec le nombre de jours ≥ 30 °C r = {fr(lien.get('correlation_jours_30'), 2)} (p = {lien.get('p_chaleur')}). "
               "Un arrêté couvre souvent plusieurs années (1989-1998 à Montreuil) : la corrélation est un indice, pas une preuve de causalité.")

    R.titre(2, "Prix et valeur verte")
    R.figure("07_prix_valeur_verte.png", "À gauche : prix médian des appartements (DVF). À droite : écart de prix par classe DPE du "
             "bâtiment par rapport à D, à emplacement égal (points, IC 95 %) et écart brut (croix).")
    R.encadre("**Ce que ça veut dire** — " + phrases.get("valeur_verte", ""))
    if hedo:
        R.tableau(["Classe DPE", "Ventes", "Écart à emplacement égal", "IC 95 %", "Significatif", "Écart brut des médianes"],
                  [[e_["dpe"], fr_ent(e_["n"]), f"{fr(e_['effet_pct'])} %", f"{fr(e_['ic_bas'])} à {fr(e_['ic_haut'])} %",
                    "oui" if e_["significatif"] else "non",
                    f"{fr(next((c['ecart_vs_D'] for c in vv.get('classes', []) if c['dpe'] == e_['dpe'] and 'ecart_vs_D' in c), None))} %"]
                   for e_ in hedo.get("effets", [])],
                  [2.2, 1.8, 3.4, 3.4, 2.2, 3.6], f"Modèle hédonique à Montreuil (R² = {fr(hedo.get('r2'), 2)}, "
                  f"{hedo.get('nb_sections')} sections cadastrales)", taille=9)
        R.para("L’écart brut (sans tenir compte de l’emplacement) est trompeur : les immeubles anciens mal classés sont souvent mieux "
               "situés (centre, métro). Une fois l’emplacement contrôlé, l’effet du DPE va dans le sens attendu mais reste faible. "
               f"Limites : {vv.get('limite', '')}")

    R.titre(2, "Comparaison des trois adresses")
    lignes = []
    for a, D in zip(ADRESSES, (L, J, P)):
        g_ = D.get("georisques") or {}
        c_ = (D.get("climat") or {}).get("fenetres", {}).get("2050", {})
        b_ = ((D.get("analyses") or {}).get("batiments") or {}).get("classement") or {}
        dv = D.get("dvf") or {}
        lignes.append([f"{a['nom']}, {a['commune']}", g_.get("argile_libelle") or "—", f"{g_.get('catnat_total', '—')} ({g_.get('catnat_secheresse', '—')})",
                       fr((c_.get("j35") or {}).get("med")), fr((c_.get("n20") or {}).get("med")),
                       f"{fr_ent(dv.get('prix_m2_median_commune'))} €", f"{fr(b_.get('score_demo'))} ({b_.get('lettre_demo', '—')})"])
    R.tableau(["Adresse", "Argiles (Géorisques)", "CatNat (sécheresse)", "Jours > 35 °C 2050", "Nuits > 20 °C 2050",
               f"Prix médian {dvf.get('annee_reference', '')}", "Score réel"], lignes, [3.8, 2.6, 2.0, 1.9, 1.9, 2.2, 2.2],
              "Les trois adresses avec les données réelles", taille=8.5)

    # ------------------------------------------------------------ 6. De la donnée à l'application
    R.titre(1, "De la donnée à l’application")
    R.para("Les résultats ne restent pas dans ce rapport : ils sont écrits dans public/data/<adresse>.json et lus par l’application.")
    R.puces([
        "**Score A–E** : pour les trois immeubles de démo, l’application garde par défaut le scénario du cahier des charges (simulé), "
        "pour une démonstration reproductible (D en 2025, E vers 2039). Un interrupteur « Calculer avec les données réelles » remplace "
        "l’argile (Géorisques) et le climat (médiane CMIP6) par les vraies valeurs. Pour une adresse inconnue, les vraies données sont "
        "utilisées directement quand les API répondent.",
        "**Jumeau 3D** : la taille et l’intensité des zones de turbulence de la vue éclatée suivent les scores par risque (chaleur, "
        "froid, sécheresse, orage), eux-mêmes calculés à partir de l’argile, du climat et du bâtiment ; elles diminuent après travaux.",
        "**Argumentaires** : prix au m² réel du quartier (DVF), frise des sécheresses reconnues (Géorisques), tendance de la chaleur "
        "(Open-Meteo) : des faits vérifiables pour chaque copropriétaire.",
        "**Page « Données et analyses »** : les mêmes séries (tendance avec bande d’incertitude, nuage des profils, distribution A–E, "
        "frise CatNat, jumeaux) redessinées dans l’application, chacune avec sa phrase « Ce que ça veut dire ».",
        "**Mode secours** : si une API ne répond pas pendant la démonstration, l’application bascule sans bruit sur le cache et "
        "affiche « données en cache du JJ/MM ».",
    ])
    R.figure("09_architecture.png", "Architecture : API publiques → fonctions serverless → cache → application.", 15.5)

    # ------------------------------------------------------------ 7. Rôle de l'IA
    R.titre(1, "Rôle de l’IA")
    R.para("CasaScore utilise un modèle de langage (Claude, d’Anthropic) **pour deux tâches seulement**, toujours depuis une fonction "
           "serverless (la clé n’est jamais envoyée au navigateur) :")
    R.puces([
        "**Vision — scanner de fissures** : à partir d’une photo, l’IA décrit la fissure (orientation, forme, largeur estimée par "
        "rapport à un objet de référence) et propose un niveau de gravité et un conseil, dans un format JSON strict. Sans clé, un "
        "mode manuel guide l’utilisateur avec les mêmes critères.",
        "**Rédaction des argumentaires** : l’IA reformule, dans le ton choisi (rassurant, factuel, engagé), un message construit à "
        "partir des chiffres du moteur de calcul. Sans clé, des modèles de textes rédigés à l’avance sont utilisés.",
    ])
    R.encadre("**Ce que l’IA ne fait pas** : elle n’invente **aucun chiffre**. Les montants viennent du moteur de calcul (règles "
              "publiées), les données de risque des API publiques, les projections des modèles climatiques. On n’écrit jamais "
              "« prédiction par IA » pour une projection climatique ou un calcul de score.")

    # ------------------------------------------------------------ 8. Limites et biais
    R.titre(1, "Limites et biais")
    R.puces([
        "**Données Geominnov simulées** : ensoleillement du toit, îlot de chaleur et végétation sont des valeurs de démonstration ; "
        "elles pèsent dans les critères Toit et Environnement.",
        f"**Incertitude climatique** : en 2041-2050, les 7 modèles donnent de {fr(j50.get('min'))} à {fr(j50.get('max'))} jours > 35 °C par an "
        "à Montreuil. Ils ne voient pas l’îlot de chaleur et sous-estiment les extrêmes récents ; le scénario d’émissions est élevé.",
        "**Quotas d’API** : Open-Meteo compte une longue période comme plusieurs appels (limite horaire atteinte pendant la collecte : "
        "projections découpées en deux requêtes) ; la BDNB ouverte renvoie 10 lignes par appel.",
        f"**Couverture partielle des DPE** : {fr_ent(100 - (bat.get('taux_dpe_reel') or 0))} % des immeubles collectifs de Montreuil "
        "n’ont pas de classe DPE dans la BDNB (imputée) ; le DPE utilisé pour les prix est celui du bâtiment, pas de l’appartement.",
        "**Règles d’approximation** pour le classement de la commune (isolation déduite du DPE, équipements déduits de l’année).",
        "**Arrêtés CatNat** : ils mesurent une reconnaissance administrative, pas le nombre réel de maisons fissurées.",
        "**Immeuble de démo** : il est fictif à une adresse réelle. La BDNB décrit à cette adresse un autre bâtiment "
        f"({((L.get('batiment_adresse') or {}).get('adresse_principale') or '—')}, construit en "
        f"{((L.get('batiment_adresse') or {}).get('annee') or '—')}) : l’application le signale.",
        "**Corrélation n’est pas causalité** : les liens sécheresse–pluie et DPE–prix sont des indices sur peu d’années ou de ventes.",
    ])

    # ------------------------------------------------------------ 9. Prochaines étapes
    R.titre(1, "Prochaines étapes")
    R.puces([
        "Brancher les **données Geominnov réelles** (ensoleillement, îlot de chaleur, végétation à l’échelle du bâtiment).",
        "Obtenir les **sinistres de l’assureur** (anonymisés) et entraîner un **modèle prédictif supervisé** de sinistres "
        "(par exemple un gradient boosting), validé sur des années non vues (AUC, calibration).",
        "Ajouter les indicateurs **DRIAS / TRACC** pour l’Île-de-France et l’extension aux **inondations**.",
        "Lancer un **pilote** avec des copropriétés d’Île-de-France, avec un syndic partenaire.",
        "Automatiser la mise à jour mensuelle du cache et suivre les quotas d’API.",
    ])

    # ------------------------------------------------------------ 10. Annexes
    R.titre(1, "Annexes")
    R.titre(2, "Dictionnaire des variables")
    R.tableau(["Variable", "Source", "Description", "Unité ou valeurs"], [
        ["annee_construction", "BDNB", "Année de construction (imputée si manquante)", "année"],
        ["hauteur_mean", "BDNB", "Hauteur moyenne du bâtiment (écrêtée IQR pour le clustering)", "m"],
        ["nb_niveau / nb_log", "BDNB", "Nombre de niveaux / de logements", "entier"],
        ["classe_bilan_dpe → dpe_num", "BDNB", "Classe DPE du bâtiment, codée de 1 (A) à 7 (G)", "1 à 7"],
        ["mat_mur_txt → materiau", "BDNB", "Matériau principal des murs, simplifié", "béton, brique, pierre / meulière, bois, autre"],
        ["mat_toit_txt → toit", "BDNB", "Type de toit simplifié", "toit-terrasse, tuiles, zinc / ardoise, autre"],
        ["alea_argile → argile_num", "BDNB, Géorisques", "Exposition au retrait-gonflement des argiles", "0 nul, 1 faible, 2 moyen, 3 fort"],
        ["dist_m / dans_1km", "calculé", "Distance à l’adresse de démo / à moins de 1 km", "m / booléen"],
        ["j35, n20, gel, j30", "ERA5, CMIP6", "Jours > 35 °C, nuits > 20 °C, jours de gel, jours ≥ 30 °C", "jours par an"],
        ["vague", "ERA5, CMIP6", "Plus longue suite de jours ≥ 30 °C", "jours"],
        ["pluie_ete", "ERA5", "Cumul de pluie de juin à août", "mm"],
        ["prix_m2", "DVF", "Valeur foncière / surface réelle bâtie", "€/m²"],
        ["section", "DVF", "Section cadastrale (10 premiers caractères de l’identifiant de parcelle)", "texte"],
        ["secheresse", "Géorisques", "Arrêté CatNat de type sécheresse", "booléen"],
        ["score / lettre", "calculé", "Score CasaScore et lettre", "0-100 / A à E"],
        ["cluster", "calculé", "Profil d’immeuble (K-means)", f"0 à {max(0, (bat.get('k') or 1) - 1)}"],
    ], [3.8, 2.4, 6.6, 3.8], "Dictionnaire des variables", taille=8.5)
    R.titre(2, "Exemples de requêtes API")
    R.para("URL exactes enregistrées lors de la collecte (fichiers .meta.json) :", apres=2)
    exemples = [
        ("Base Adresse Nationale", RAW / "ban" / "lilas.json"),
        ("Géorisques — argiles", RAW / "georisques" / "lilas" / "rga.json"),
        ("Géorisques — CatNat", RAW / "georisques" / "lilas" / "catnat_p1.json"),
        ("Open-Meteo — projections CMIP6", RAW / "climat" / "lilas_cmip6.json"),
        ("Open-Meteo — historique ERA5", RAW / "climat" / "lilas_era5.json"),
        ("BDNB — bâtiment à l’adresse", RAW / "bdnb" / "batiment_lilas.json"),
        ("BDNB — immeubles collectifs de la commune", RAW / "bdnb" / "93048" / "p000000.json"),
        ("DVF — ventes 2025", RAW / "dvf" / "93048_2025.csv"),
    ]
    for nom, chemin in exemples:
        meta = lire_meta(chemin)
        if not meta.get("url"):
            continue
        R.para(f"**{nom}** (extraction du {date_courte(meta.get('date_extraction'))}) :", apres=1, taille=9.5)
        url = meta["url"]
        R.code([url[i:i + 110] for i in range(0, len(url), 110)])
    R.titre(2, "Versions des librairies")
    deps = {**(d["package"].get("dependencies") or {}), **(d["package"].get("devDependencies") or {})}
    js = [[n, deps[n]] for n in ("react", "three", "@react-three/fiber", "@react-three/drei", "zustand", "@anthropic-ai/sdk",
                                 "vite", "typescript", "tailwindcss", "vitest") if n in deps]
    R.tableau(["Librairie Python", "Version"], versions_python(), [6, 4], "Datamining (Python)", taille=9)
    R.tableau(["Librairie de l’application", "Version demandée"], js, [6, 4], "Application (package.json)", taille=9)
    R.para("Modèle d’IA de l’application : claude-opus-5-5 (Anthropic), appelé uniquement depuis les fonctions serverless.", taille=9.5)
    R.remplir_sommaire()
    return R


def verifier(chemin: Path) -> dict[str, Any]:
    """Recharge le fichier avec python-docx et compte les titres et les images (cahier des charges § 16)."""
    doc = Document(str(chemin))
    titres = [p.text for p in doc.paragraphs if p.style.name.startswith("Heading")]
    images = len(doc.inline_shapes)
    return {
        "titres": len(titres),
        "titres_niveau_1": sum(1 for p in doc.paragraphs if p.style.name == "Heading 1"),
        "images": images,
        "tableaux": len(doc.tables),
        "paragraphes": len(doc.paragraphs),
    }


def main() -> None:
    journal("=== 4/4 Rapport Word ===")
    figure_architecture()
    donnees = charger()
    if not donnees["adresses"].get("lilas"):
        raise SystemExit("Résultats d’analyse absents : lancer d’abord 03_analyses.py")
    R = construire(donnees)
    DOCS.mkdir(parents=True, exist_ok=True)
    R.doc.core_properties.title = "CasaScore — Datamining et données du projet"
    R.doc.core_properties.author = "Équipe FC Impactant"
    R.doc.core_properties.subject = "Rapport de datamining (CRISP-DM)"
    R.doc.core_properties.language = "fr-FR"
    # Word met à jour la table des matières (numéros de page) à l'ouverture du fichier.
    R.demander_mise_a_jour_des_champs()
    R.doc.save(str(RAPPORT))
    v = verifier(RAPPORT)
    taille = RAPPORT.stat().st_size / 1024
    journal(f"  → {RAPPORT.relative_to(RACINE)} ({taille:.0f} Ko) : {v['titres']} titres (dont {v['titres_niveau_1']} de niveau 1), "
            f"{v['images']} images, {v['tableaux']} tableaux. Rechargé avec python-docx : OK.")


if __name__ == "__main__":
    main()
