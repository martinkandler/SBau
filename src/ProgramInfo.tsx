import {APP_VERSION} from './appVersion';
import {Info,CheckCircle2,History} from 'lucide-react';

const modules=[
 ['Projekt-Dashboard','Bauzeit, Dokumentationsstand und monatliche Abrechnungsbeträge einsehen. Das Projekt-Titelbild lässt sich verschieben und zoomen.'],
 ['Planviewer und Planverwaltung','PDF-Pläne beim Zoomen scharf anzeigen, Pins und Flächen setzen, Revisionen führen und Pläne mehreren Bauwerken und Bauteilen zuordnen.'],
 ['Bauwerke und Bauteilakte','Bauwerke und Bauteile verwalten. Fotos, Qualitätsnachweise, Bestandsänderungen und den Dokumentationsstand je Bauteil einsehen.'],
 ['Fotodokumentation','Fotos mehreren Bauwerken und Bauteilen zuordnen, filtern, mit Anmerkungen versehen und als PDF-Fotobericht mit Deckblatt exportieren.'],
 ['Bestandsplanung','Zeichenelemente zu Bestandsänderungen zusammenfassen, Änderungen einzeln ein- und ausblenden und Bestandspläne exportieren.'],
 ['Qualitätsnachweise','PDFs und Bilder vor dem Import prüfen, klassifizieren und mehreren Bauwerken und Bauteilen zuordnen.'],
 ['Nachweisübersicht','Erkannte und manuell bestätigte Nachweise prüfen. Nachweisarten pro Bauteil als „Nicht zutreffend“ markieren.'],
 ['Gesamtdokumentation','Fotos und Nachweise als Projekt-, Bauwerks- oder Bauteilbericht exportieren. Inhaltsverzeichnis, Deckblätter und Planausschnitte lassen sich einstellen.'],
 ['Leistungsverzeichnis','Hauptvertrag und Nachträge aus GAEB/RIBX81, Excel oder CSV importieren. Titelsummen einsehen und Leistungen direkt aus einer Position erfassen.'],
 ['Abrechnungsvorbereitung für iTWO','Leistungen und Feldaufmaße mit Anlagen erfassen, Nettobeträge prüfen und Abrechnungszettel als PDF oder ZIP exportieren.'],
 ['Abschlagsrechnungen','Kumulierte Rechnungsmengen aus einer XML mit eingebettetem Rechnungs-LV übernehmen. Zuwächse je Position mit der Zuarbeit vergleichen, Differenzen vermerken und offene Mengen übertragen.'],
 ['Projektsicherung und Abgleich','Vollständige Sicherungen exportieren und importieren. Geänderte Datensätze und neue Dateien über einen verbundenen Ordner oder manuell über Änderungsdateien zwischen Geräten abgleichen.'],
];

export default function ProgramInfo(){
 return <section className="program-info" aria-label="Programmübersicht">
  <div className="program-info-heading"><Info size={21}/><div>
   <h3>sbau.akte – Funktionen im Überblick</h3><p>Version {APP_VERSION} · Stand: Dezember 2026</p>
  </div></div>
  <div className="program-info-update"><History size={19}/><div>
   <strong>Aktuell in Version {APP_VERSION}</strong>
   <p>Bauwerke und Bauteile gemeinsam verwalten, LV-Positionen je Bauteil hinterlegen und Abrechnungszettel mit Abschlagsrechnungen vergleichen. Das ZIP enthält eine Word-Datei. Beim Fotoimport wird das Aufnahmedatum geprüft.</p>
  </div></div>
  <div className="program-info-grid">{modules.map(([name,description])=>
   <article key={name}><CheckCircle2 size={17}/><div><strong>{name}</strong><p>{description}</p></div></article>
  )}</div>
  <div className="program-info-note">
   <strong>Hinweis</strong>
   <p>sbau.akte ersetzt keine fachliche Prüfung von Aufmaßen, Nachweisen oder Abrechnungen.</p>
   <p>sbau.akte wurde mit Unterstützung von künstlicher Intelligenz entwickelt und ist ausschließlich zur internen Nutzung durch Mitarbeitende der Sächsischen Bau GmbH bestimmt. Bei Fragen oder Problemen schreib bitte an <a href="mailto:MKandler@saechsische-bau.de">MKandler@saechsische-bau.de</a>.</p>
  </div>
 </section>;
}
