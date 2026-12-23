# sbau.akte 0.42.0 – Zuarbeit und Abschlagsrechnungen

## Änderungen A bis I

- **A · LV am Bauteil** – Eine oder mehrere Positionen in der Bauteilakte zuordnen und auf weitere Bauteile übertragen. Bei der Erfassung schlägt die App passende Positionen vor. Das gesamte LV bleibt erreichbar.
- **B · Soll und Ist** – Vertragsmenge, kumulierte Rechnungsmenge, Rest, Prozentstand, EP und Gesamtbetrag je Position vergleichen. Im Abgleich stehen Zuarbeit, Zuwachs, Mengen- und Wertdifferenz nebeneinander.
- **C · Verlauf** – Abschlagsrechnungen als XML mit Rechnungs-LV importieren. Mengenverlauf je Position öffnen, Ergebnisse filtern, Vermerke hinterlegen und offene Mengen gezielt weitergeben.
- **D · Eintragsarten** – Leistung mit LV und Menge, Aufmaß oder Nachreichung mit optionaler Positionsauswahl sowie Hinweis ohne Pflichtposition. Hinweise und Sammelaufmaße bleiben ohne Betrag.
- **E · Übergabe** – Das ZIP enthält eine editierbare DOCX-Datei, ein PDF mit gruppiertem Anlagenverzeichnis und je Eintrag nummerierte Anlagen. Export und Übertrag bleiben getrennt.
- **F · Aufnahmedatum** – Die App liest das EXIF-Aufnahmedatum. Fehlt es, zeigt sie die Quelle des vorgeschlagenen Datums. Bestätige oder ändere das Datum für ein Bild oder weitere Bilder ohne Aufnahmedatum.
- **G · Bauwerke & Bauteile** – Bauwerke über die Gruppenüberschrift öffnen, bearbeiten und neue Bauwerke direkt in der gemeinsamen Ansicht anlegen.
- **H · Planverwaltung** – Klappbare, farblich hervorgehobene Gruppen mit Anzahl, Statuspunkt und Revisionsindex je Plan.
- **I · Dashboard** – Letzter Rechnungsstand, Zuwachs, rechnerischer Rest zum LV einschließlich Nachträgen und noch offene Wertdifferenzen aus zugeordneten Zetteln.

## Eine laufende Abrechnung übernehmen

1. Im richtigen Projekt unter **Abrechnung → Abschlagsrechnungen → XML importieren** die ausgestellte Rechnung wählen. Datum, Rechnungsnummer, Projekt, Summe und nicht zugeordnete OZ prüfen.
2. Die erste Datei, beispielsweise die 45. AR, liefert den Ausgangsstand. Frühere Rechnungen sind dafür entbehrlich. Ein Zuwachs je Position lässt sich erst aus zwei Ständen bilden.
3. Die nächste AR importieren. Im **Abgleich** den passenden Zettel zuordnen und die tatsächlich übergebenen Positionen auswählen. Die Auswahl wird samt Mengen gespeichert. Nur „Zettel neu einlesen“ und erneutes Speichern aktualisiert diese Auswahl aus den Zetteldaten.
4. Über die Positionsnummer den Verlauf prüfen. Bei direkt aufeinanderfolgenden Rechnungen lassen sich offene Mengen mit passender LV-Zuordnung einmalig in einen anderen bearbeitbaren Zettel übertragen. Bei Lücken umfasst der Zuwachs den gesamten Vergleichszeitraum.
5. Die Original-XML bleibt im Projekt. Vor dem Löschen von Rechnungen die Projektsicherung aktualisieren. Eine Löschung verändert die Vergleichsbasis, bereits übertragene Zetteleinträge bleiben erhalten.

## Datenbasis und Grenzen

Unterstützt werden UBL-Rechnungen in EUR nach dem getesteten Aufbau mit einem eingebetteten, durchsuchbaren kumulierten Rechnungs-LV als PDF. Die App prüft die Positionsbeträge und deren Summe gegen den XML-Gesamtstand. Andere Layouts, gescannte Rechnungs-LV und XML-Dateien ohne passende PDF-Anlage können abgewiesen werden. D11-Dateien werden nicht benötigt.

Der Zuwachs ist die Differenz der kumulierten Mengen. Die Wertdifferenz bewertet die Mengenabweichung mit dem verfügbaren Einheitspreis. Die Datei belegt die in Rechnung gestellten Mengen. Gründe für Kürzungen, Prüfentscheidungen der Bauüberwachung und Zahlungseingänge lassen sich daraus allein nicht ableiten.

## GitHub und Aktualisierung

Vor dem Versionswechsel eine vollständige Projektsicherung erstellen. Das ZIP entpacken und den Inhalt mit der vorhandenen Verzeichnisstruktur in das Repository übernehmen. Der enthaltene Workflow baut die Anwendung auf dem Branch main. Alle beteiligten Geräte auf dieselbe Version aktualisieren, bevor der Projektabgleich wieder genutzt wird.

Das Projekt enthält 88 Dateien. Die Musterdateien werden beim Build automatisch entpackt. Für einen lokalen Build im Projektverzeichnis nacheinander `npm ci` und `npm run build` ausführen.

## 0.41.23 – Kompakte Bauwerksansichten

- Bauwerke stehen alphabetisch in kompakten, vollständig anklickbaren Karten mit Kurzbezeichnung, Name, Bauteilanzahl und optionaler Beschreibung.
- „Bearbeiten“ und „Löschen“ stehen in der Bauwerksdetailansicht. Dort sind Stammdaten, Bauteile und nach Planebene gegliederte Pläne übersichtlich angeordnet.
- Das GitHub-Paket enthält 83 Dateien. Die Musterdateien werden beim Build automatisch entpackt.

## 0.41.22 – Verknüpfte Pläne und Bauwerksdetails

- Bauwerks- und Bauteilmarkierungen öffnen im Planviewer eine nach Planebene sortierte Planliste. Der Rücksprung stellt die bisherige Seite und den bisherigen Planausschnitt wieder her.
- Die digitale Bauteilakte zeigt zugeordnete und markierte Pläne im Reiter „Pläne“. Weitere Bauwerkspläne stehen in einem aufklappbaren Abschnitt.
- Bauwerksdetails zeigen Stammdaten, durchsuchbare Bauteile sowie zugehörige Pläne mit Plannummer und Revision.
- Die drei Schaltflächen für neue Projekte, Papierkorb und Projektöffnung haben auf der Startseite dieselbe Höhe.

## 0.41.21 – PDF-Dateien in Projektpaketen

- Beim Paketimport werden Dateien unabhängig von der Paketdatei gespeichert. PDF-Pläne, PDF-Revisionen und PDF-Nachweise werden beim Speichern anhand des Dateiverweises geprüft.
- Dokumentvorschau und Link zum separaten Öffnen verwenden dieselbe ausgewählte Datei. Beim Bearbeiten der Dokumentangaben bleibt die aktuell gespeicherte Originaldatei erhalten.

## 0.41.20 – Abrechnung und Papierkorb

- Der Positionsauswahldialog zeigt den LV-Langtext vor der Übernahme. Im Formular bleibt der Langtext unter der gewählten Position einsehbar.
- Die Abrechnungstabelle hält Positionsnummern und Eurobeträge einzeilig. Spaltenköpfe brechen zwischen Wörtern um.
- „Menge geschätzt“ kennzeichnet eine Leistung in Tabelle, Übergabevorschau, Abrechnungs-PDF, ZIP und Datenexport.
- Der Papierkorb auf der Startseite unterstützt das Wiederherstellen und endgültige lokale Löschen von Projekten.

## 0.41.19 – Musterprojekt und Einführungstour

- Die Tour führt mit Kapiteln, direkter Themenwahl und Übungen durch die aktuellen Arbeitsbereiche. Tourfortschritt lässt sich fortsetzen, die Tour ist im Musterprojekt über das Projektmenü erreichbar.
- Das Musterprojekt zeigt mehrere Pläne je Markierung, einen mehrseitigen Übungsplan, Fotos mit und ohne Zuordnung, eine Bildanmerkung, verschiedene QS-Fälle und eine mehrfach zugeordnete Bestandsänderung.
- Ein Leistungsentwurf, ein Beispiel für einen Übertrag, manuelle Nachweisbestätigungen und einstellbare Planausschnitte machen die Abläufe nachvollziehbar.
- Plan, Foto, Nachweis und LV-Beispiel sind in der Tour als Übungsdateien verfügbar. Bestehende Demo-Eingaben bleiben bei der Erweiterung erhalten. „Demo zurücksetzen“ stellt die vollständige Ausgangslage wieder her.

## 0.41.18 – Bestandsplanung und PDF-Export

- Das Mausrad zoomt in der Bestandsplanung am Mauszeiger über der Planfläche. Außerhalb der Fläche wirkt das Mausrad wie gewohnt.
- Bestandsänderungen können mehreren Bauwerken und Bauteilen zugeordnet werden. Vorhandene Zuordnungen bleiben lesbar.
- Planausschnitte lassen sich direkt in der Vorschau mit Mausrad, Mausziehen oder Fingergesten einstellen.
- Das Inhaltsverzeichnis der Gesamtdokumentation zeigt hierarchische Kapitelnummern, gepunktete Linien und rechtsbündige Seitenzahlen. Jede Seite einer Unterlage nennt ihren Dateinamen.

## 0.41.17 – Gesamtdokumentation und Bedienung

- Die Gesamtdokumentation bietet drei Detailstufen für das Inhaltsverzeichnis und separate Optionen für Kapitel-, Bauwerks- und Bauteildeckblätter. Qualitätsnachweise sind nach Bauwerk, Bauteil und QS-Ablagekategorie geordnet.
- Bauwerks- und Bauteildeckblätter können einen wählbaren Planausschnitt mit Markierung enthalten. In der Vorschau lässt sich der Ausschnitt verschieben und zoomen.
- Das Titelblatt der Fotodokumentation verwendet dieselbe Kopfzeile wie die Folgeseiten. Filter und Bemerkungen stehen in einem Block im unteren Seitendrittel.
- Bauwerke und Bauteile lassen sich in den Fotodetails anlegen und dem Foto zuordnen. Dokumente öffnen sich direkt aus der digitalen Bauteilakte.
- Der Abgleich behält die aktuelle Projektansicht bei, der Planviewer sortiert Pläne innerhalb der Ebenen alphabetisch und der Ladehinweis erscheint mittig.

## 0.41.16 – Fotobericht, Projektexporte und Planmarkierungen

- Fotoberichte nutzen den verfügbaren Platz für zwei Bilder pro Seite. Die Bildunterschrift enthält die vorhandenen Angaben einschließlich Beschreibung und Ort/Lage und bricht bei Bedarf um.
- Das Deckblatt zeigt das Logo unten. Beim Export lassen sich aktive Filter für Bauwerk, Bauteil, Kategorie und Zeitraum sowie Bemerkungen ergänzen. Das Exportmenü zeigt die Anzahl der Fotos und Seiten.
- Fotos einer Mehrfachauswahl öffnen nacheinander ihre Fotodetails. Ort und Lage sind in einem Feld zusammengefasst. Die Sammelzuordnung zu Bauteilen und Kategorien entfällt.
- Die optionale Projektkurzbezeichnung wird in Exportdateinamen verwendet. Bei länger laufenden Vorgängen zeigt die App „Lädt. Bitte warten.“
- Die Planattribute zeigen nur Bauteile der ausgewählten Bauwerke, nach Bauwerk gruppiert und alphabetisch sortiert. Pins und Flächen desselben Bauwerks oder Bauteils bleiben auf mehreren Plänen erhalten.
- Die Abrechnung und ihre Übergabe kennzeichnen die Beträge als voraussichtlich.

## 0.41.15 – Fotozuordnung und Fotobericht

- Fotos lassen sich mehreren Bauwerken und Bauteilen zuordnen. Die alphabetische Bauteilauswahl folgt den gewählten Bauwerken. Fotos ohne Zuordnung brauchen einen Ort oder eine Beschreibung.
- Im Fotobericht sind Titel und Projektname auf dem Deckblatt zentriert. Auf Folgeseiten steht „BV: …“ unter der Überschrift. Die Seitenzahl steht unten rechts. Das Druckdatum entfällt.
- Bildunterschriften zeigen das Aufnahmedatum im deutschen Format sowie vorhandene Bauwerke, Bauteile, Ort und Lage.
- Der Hinweis zum Verschieben von Markierungen ist gegliedert und hat ein Schließsymbol oben rechts. In den Bauteildetails steht das Bauwerk in der Angabenliste. Der Hinweis zur Abrechnung nutzt die verfügbare Breite.

## 0.41.14 – Abrechnungsübergabe und Planmarkierungen

- Vor dem PDF-, ZIP- und Datenexport lassen sich einzelne Leistungen auswählen. Der Export übernimmt die Auswahl, ihre Summe und die zugehörigen Anlagen im jeweiligen Format.
- „Verschieben“ überträgt eine Leistung mit Mengen, Notizen, Feldaufmaß und Anlagen separat in einen bestehenden oder neu angelegten Zettel. Der ursprüngliche Zettel zeigt einen Übertragsvermerk.
- Bei der Bauteilauswahl in der Abrechnung wird das zugehörige Bauwerk mit ausgewählt. Die QS-Ablage enthält „1.6 Abnahmen“ mit zehn Unterkategorien.
- „Markierung verschieben“ ist das gemeinsame Werkzeug für Pins und Flächen. Pins und Flächenbeschriftungen lassen sich ziehen. Ein Tippen auf die Flächenbeschriftung schaltet die Eckpunkte ein oder aus. Bauteilmarkierungen verwenden ihre Kategoriefarbe.

## 0.41.13 – Kompaktere Bedienung und sortierte Listen

- Sekundäre Schaltflächen sind etwas dunkler. Die Kopfzeile ist auf Geräten mit Maus kompakter. Werkzeugleisten und Aktionsgruppen haben gleich hohe Bedienelemente mit sichtbaren Abständen.
- Die Dropdowns „Projekte“ und „Bereiche“ verwenden wieder die Darstellung aus 0.41.11.
- Im Planimport stehen Vorschau, Ebene und Zuordnung sowie Planattribute untereinander.
- Plan- und Bauteillisten sind zurückhaltend gestaltet und heben die aktuelle Auswahl hervor. Pläne sind in allen Gruppierungen alphabetisch sortiert.
- Bauteilmarkierungen beginnen mit der alphabetischen Bauwerksauswahl. Danach stehen die Bauteile des gewählten Bauwerks alphabetisch zur Auswahl. Bauteile ohne Zuordnung sind über „Ohne Bauwerk“ erreichbar.

## 0.41.12 – Planimport, Bauteilliste und Darstellung

- Pläne werden nach der Dateiauswahl in einer Vorschau angezeigt. Vor dem Speichern lassen sich Planebene, Bauwerke, zugehörige Bauteile und alle Planattribute festlegen. Pläne sind auch ohne Zuordnung möglich.
- Verschachtelte Flächen sind im Dunkelmodus stufenweise heller und im Hellmodus stufenweise dunkler. Sekundäre Schaltflächen erhalten eine dezente blaue Füllung.
- Die Bauwerksfarbe wird als kompaktes Farbfeld wie bei den Kategorien angezeigt.
- Die Bauteilliste ist nach Bauwerk gruppiert und linksbündig. „Bearbeiten“ steht in den Bauteildetails direkt unter dem Bauwerksnamen.

## 0.41.11 – Bauwerksfarben im Planviewer

Beim Anlegen und Bearbeiten eines Bauwerks lässt sich eine Farbe für seine Pins, Flächen und Beschriftungen im Plan festlegen.

## 0.41.10 – Projektmenüs auf dem Handy

Der quadratische Sync-Button und die beiden Projektmenüs passen in eine Zeile.

## 0.41.9 – Unterlagen direkt öffnen und Synchronisierung anzeigen

Im Dashboard öffnet „Zuletzt hinzugefügt“ das gewählte Foto oder Dokument. Beim Synchronisieren leuchtet der Button auf und sein Symbol dreht sich. Bei reduzierter Bewegung signalisiert die Farbe den Abgleich.

## 0.41.8 – Bauteilliste im Planviewer

Die Bauteile des gewählten Plans sind nach Bauwerk gruppiert. Die Suche berücksichtigt auch das Bauwerk.

## 0.41.7 – Bearbeitbare Kategorienummern

Nummern für Pläne und Qualitätsunterlagen lassen sich bei der Anlage und nachträglich im Projekt festlegen. Das einzeilige Nummernfeld erhält führende Nullen und Punkte.

## 0.41.6 – Sync-Button in der Kopfzeile

Das Sync-Symbol ist zentriert und verwendet das Blau der primären Schaltflächen.

## 0.41.5 – Synchronisieren per Symbol

Der Button neben „Projekte“ zeigt auf allen Bildschirmgrößen das Synchronisierungssymbol. Beim Überfahren mit der Maus erscheint „Mit lokalem Projektordner synchronisieren“.

## 0.41.4 – Synchronisieren im geöffneten Projekt

Neben „Projekte“ lässt sich der lokale Projektordner direkt synchronisieren. Beim ersten Aufruf wird in unterstützten Browsern der Ordner ausgewählt. In den Projekteinstellungen heißt die Aktion ebenfalls „Synchronisieren“.

## 0.41.3 – Navigation und Zwei-Finger-Zoom

- In der Vollbildansicht des Planviewers führt „Vollbild beenden“ zur normalen Ansicht zurück.
- Die Planverwaltung öffnet den gewählten Plan direkt in der Bestandsplanung.
- Zwei Finger zoomen und verschieben den Bestandsplan auch bei ausgewähltem Zeichenwerkzeug.

## 0.41.2 – Mehr Platz für Pläne

- Die Hauptwerkzeuge des Planviewers stehen bei Tabletbreite neben der Planauswahl. Einpassen ist über das Symbol erreichbar.
- Die Bestandsplanung zeigt den Zoom bei den Zeicheneinstellungen. Die seitliche Änderungsliste ist einklappbar und ihre Aktionen sind linksbündig.
- Eingabedialoge vergleichen den aktuellen Inhalt mit dem Zustand beim Öffnen. Bei offenen Änderungen erscheint beim Schließen eine gemeinsame Rückfrage. Auswahlmenüs lassen sich direkt schließen.

## 0.41.1 – Projektabgleich per Datei und Bedienung auf dem iPad

- **Projekt öffnen** bündelt auf der Startseite Projektpakete, den lokalen Projektordner, OneDrive und die bisherige JSON-Sicherung. Der lokale Ordner wird in Browsern mit Ordnerzugriff angeboten.
- Ein vollständiges Projektpaket überträgt den Ausgangsstand. Danach enthalten Änderungsdateien nur geänderte Datensätze, Löschungen und neu benötigte Originaldateien. Abweichende Änderungen an demselben Datensatz werden zur Auswahl angezeigt.
- Projektkarten zeigen den letzten Datei- oder Ordnerabgleich und offene Konflikte. Der lokale Ordnerstatus beschreibt die letzte Aktion der App am Ordner.
- Der Planviewer bündelt Markierungswerkzeuge sowie Anzeige und Filter in zwei einklappbaren Gruppen. Beim Wechsel in die Bauteilakte bleiben die Gruppen zusammen mit dem Planausschnitt erhalten.
- Dokumentimport, Fotofilter und Nachweisstatus sind übersichtlicher angeordnet. Das Titelbild blendet weicher aus. Im Bereichsmenü heißt der Eintrag „Leistungsverzeichnis“.

## Projekt zwischen Laptop und iPad abgleichen

1. Im vorhandenen Projekt unter **Projekteinstellungen → Projektsicherung und Abgleich** ein **Vollständiges Projektpaket** erstellen und in OneDrive ablegen.
2. Auf dem iPad in sbau.akte **Projekt öffnen → Projektpaket oder Änderungsdatei** wählen. Das Ausgangspaket in der Dateien-App unter **OneDrive** auswählen. OneDrive muss dort als Speicherort eingerichtet sein. Das iPad legt eine lokale Projektkopie an.
3. Nach der Arbeit unter **Projekteinstellungen → Projektsicherung und Abgleich** eine **Änderungsdatei erstellen** und in OneDrive ablegen. Auf dem anderen Gerät **Änderungsdatei übernehmen** wählen. Mehrere Dateien in ihrer Erstellungsreihenfolge übernehmen.
4. Bearbeitungen auf dem zweiten Gerät auf dieselbe Weise zurückgeben. Unabhängige Änderungen führt die App zusammen. Bei abweichenden Änderungen am selben Datensatz zeigt sie beide Fassungen zur Auswahl.

Das ist ein manueller Abgleich mit der Dateien-App. Für diesen Weg ist keine eigene Microsoft-Entra-App erforderlich. OneDrive übernimmt den Transport der abgelegten Dateien. Die automatische Ordnerverbindung auf dem PC und die optionale direkte OneDrive-Anbindung bleiben verfügbar.

## 0.41.0 – Projektsicherung und Geräteabgleich

- Projektordner auf dem Desktop verbinden und auf weiteren Geräten öffnen. Der Abgleich speichert neue Dateien je Inhalt einmal und schreibt pro Projektstand nur geänderte Datensätze.
- Änderungen an unterschiedlichen Datensätzen werden zusammengeführt. Bei Änderungen am selben Datensatz lässt sich die gewünschte Fassung auswählen.
- Die bisherige vollständige JSON-Sicherung bleibt verfügbar. Der direkte OneDrive-Zugriff kann über eine Microsoft-Entra-App eingerichtet werden.

## Projektordner abgleichen

### Windows-Pilot

1. Innerhalb des lokal synchronisierten OneDrive einen eigenen Ordner für das Projekt anlegen.
2. Projekt in sbau.akte öffnen und unter **Projekteinstellungen → Projektsicherung und Abgleich** den lokalen Ordner verbinden. Die App legt darin `sbau-akte-sync-v1` an.
3. Auf einem anderen Gerät den Ordner über **Projekt öffnen → Lokalen Projektordner öffnen** auswählen. Für weitere Abgleiche im Projekt **Synchronisieren** verwenden. Bei lokaler Ordnerverbindung den Dateiabgleich von OneDrive abwarten, bevor das zweite Gerät den Ordner einliest.
4. Zum Bearbeiten durch mehrere Personen denselben Ordner für die jeweiligen Konten zum Bearbeiten freigeben. Änderungen am selben Datensatz werden zur Auswahl angezeigt. Bei doppelt vergebenen Feldaufmaßnummern erhält die zweite Leistung die nächste freie Nummer. Bei unvollständig synchronisierten Dateien bleibt der vorhandene lokale Projektstand erhalten.

Die Web-App speichert die laufende Arbeit weiterhin lokal in IndexedDB. Der Projektabgleich startet per Schaltfläche. Beim ersten Öffnen wird eine vollständige lokale Projektkopie angelegt. Bei späteren Abgleichen werden vorhandene Medien wiederverwendet. Der OneDrive-Ordner enthält die getrennten Originaldateien und den Änderungsverlauf. Der Projektordner sollte pro Projekt getrennt geführt und als Ganzes behandelt werden.

### Optionale direkte OneDrive-Verbindung

Die Firmen-IT registriert eine **Single-Page Application** im eigenen Microsoft-Entra-Mandanten. Als SPA-Umleitungsadresse wird die genaue veröffentlichte URL von `microsoft-auth.html` eingetragen, beispielsweise `https://<host>/<repository>/microsoft-auth.html`. Die App verwendet delegierte Microsoft-Graph-Berechtigungen. Für den gewählten Ordner gelten zusätzlich die Freigaberechte des angemeldeten Kontos.

| Build-Variable | Wert |
|---|---|
| `VITE_MS_TENANT_ID` | Verzeichnis-ID des Firmenmandanten |
| `VITE_MS_CLIENT_ID` | Anwendungs-ID der SPA |
| `VITE_MS_GRAPH_SCOPE` | Standard `Files.ReadWrite`. `Files.ReadWrite.All` nur setzen, wenn die IT dies für den Zugriff auf geteilte Ordner geprüft und freigegeben hat. |

Für GitHub Pages werden diese Werte als Repository-Variablen hinterlegt. Lokal lassen sie sich in `.env.local` setzen. Die App braucht kein Client-Secret. Nach der Firmenanmeldung kann ein dienstlicher Freigabelink mit **OneDrive verbinden** oder **Aus OneDrive öffnen** ausgewählt werden. Die Microsoft-Anmeldung und die Berechtigungen müssen im Firmenmandanten geprüft werden.

- [Microsoft Learn – Microsoft-Anmeldung und SPA-Umleitungsseite](https://learn.microsoft.com/en-us/entra/msal/javascript/browser/login-user)
- [Microsoft Learn – Microsoft Graph und geteilte Dateien bzw. Ordner](https://learn.microsoft.com/en-us/graph/api/shares-get?view=graph-rest-1.0)

## 0.40.20 – Nachweise, Dokumentimport und Projektsicherung

- Nachweisarten lassen sich pro Bauteil als „Nicht zutreffend“ markieren. Das gilt für die Auswertung in Bauteilakte, Nachweisübersicht, Dashboard und CSV.
- Der Dokumentimport zeigt Dateinamen und Dateigröße über den Eingabefeldern. PDF und Bilder können vor dem Speichern geprüft werden. Die Bauwerks- und Bauteilzuordnung verwendet dieselbe durchsuchbare Baumansicht wie die Abrechnung.
- Titel und Untertitel im Haupt- und Nachtrags-LV zeigen die Summe der zugehörigen Positionsgesamtpreise. Bereichsüberschriften übernehmen die Icons aus dem Menü. Die Fotofunktion heißt „Anmerkungen“.
- Die Startseite beschreibt den aktuellen Funktionsumfang und enthält einen Hinweis zur KI-gestützten Entwicklung, internen Nutzung und Kontaktadresse.
- Die Projektsicherung übernimmt Standardkategorien für das wiederhergestellte Projekt, den Stand der Dokumentenarten und bewusst entfernte Titelbilder.

## 0.40.19 – Rückfrage beim Schließen von Eingaben

- Eingabedialoge fragen vor dem Schließen über X, Abbrechen, Verwerfen, Escape oder Klick auf den Hintergrund nach.
- „Weiter bearbeiten“ behält die Eingaben im geöffneten Dialog. „Verwerfen“ schließt den betroffenen Dialog. Bei verschachtelten Fenstern betrifft dies nur die oberste Eingabe.
- Das erfolgreiche Speichern und Übernehmen schließt den zugehörigen Dialog direkt.

## 0.40.18 – Titelbild-Ausschnitt und Abrechnungsbeträge

- Der Ausschnitt eines Titelbilds lässt sich verschieben, vergrößern und bis zum ganzen Bild verkleinern. Die Einstellung ist Teil der Projektsicherung.
- Das Dashboard zeigt Titelbilder in einer höheren Kachel mit einem Verlauf zum Kartenhintergrund. Das Bild belegt auf breiten Bildschirmen nur den rechten Teil.
- Die Abrechnung zeigt Nettobeträge pro Leistung und die Summe je Abrechnungszettel. Die Eingabe prüft die Zuwachsmenge und zeigt die LV-Menge daneben an.
- Das Dashboard zeigt die Summe des zuletzt bearbeiteten Zettels, die Gesamtsumme und die letzten sechs Monate nach Enddatum der Zettel. Automatisch gesicherte Leistungsentwürfe sind bei Bedarf in der Abrechnung erreichbar.

## 0.40.17 – Titelbild des Musterprojekts

- „05_Ueberbau_Lindenstrasse.jpg“ ist als Standard-Titelbild für „EÜ Lindenstraße – Neustadt“ hinterlegt.
- Ältere Musterprojekte, die vor Einführung des Titelfelds angelegt wurden, erhalten das Bild beim Öffnen.

## 0.40.16 – Titelbild im Hellmodus

- Das Projekt-Dashboard zeigt Titelbilder im Hellmodus mit hellem Verlauf, dunklen Projektdaten und kontrastreichen Schaltflächen.
- Auf schmalen Bildschirmen bleibt das Foto unter den Projektinformationen sichtbar. Die automatische Darstellung übernimmt das Systemfarbschema.

## 0.40.15 – Einheitliche Arbeitsbereiche

- Arbeitsbereiche, Filter und Dialoge nutzen abgestimmte Ränder, Feldhöhen und Abstände im Hell- und Dunkelmodus.
- Die Projektnavigation passt auch im schmalen Tabletformat. Dokumentationsaktionen und Kategorien passen sich an kleine Bildschirme an.
- Projekteinstellungen sind in Karten gegliedert. In der Gesamtdokumentation stehen Exportumfang und PDF-Aktion zusammen.
- Breite Abrechnungs- und Nachweistabellen lassen sich in ihrer eigenen Fläche horizontal scrollen.

## 0.40.14 – Projektmenü im Stil des Bereichsmenüs

- „Projekte“ verwendet dieselben kompakten Menüzeilen, Gruppenüberschriften, Icons und Hervorhebungen beim Überfahren wie „Bereiche“. Die Aktionen sind in Projekt und Verwaltung gegliedert.

## 0.40.13 – Einheitliche Menüs und Dialoge

- Menüs, Dialoge und Karten verwenden die Farben und Rahmen des Projekt-Dashboards im Hellmodus, Dunkelmodus und bei automatischer Systemdarstellung.
- Im Formular „Leistung zur Abrechnung melden“ sind Auswahlgruppen, Eingabefelder und die Aktionsleiste deutlicher voneinander abgesetzt.
- Werkzeugleisten und aufklappbare Exportmenüs verwenden dieselben Farben.

## 0.40.12 – Dashboard, Bereichsmenü und Titelbild

- Dashboard-Kacheln und Menüs heben sich mit klareren Rahmen und leicht aufgehellten Flächen vom Hintergrund ab. Die helle Variante nutzt weiße Flächen auf Hellgrau.
- Das Bereichsmenü ist in Projekt, Pläne und Bauteile, Dokumentation, Vertrag und Abrechnung sowie Verwaltung gegliedert. In beiden Darstellungen ist der aktive Bereich blau hervorgehoben.
- Über „Projekt bearbeiten“ lässt sich ein Titelbild hinzufügen, wechseln oder entfernen. Farbverlauf und separate Schaltflächenhintergründe halten den Dashboard-Kopf lesbar. Das Bild wird lokal gespeichert und ist Teil der Projektsicherung.
- „Position abrechnen“ steht in der LV-Position unter Langtext und Vertragssumme.

## 0.40.11 – Abrechnung direkt aus dem LV

Geöffnete LV-Positionen lassen sich einem vorhandenen oder neuen Abrechnungszettel zuweisen. Bei bereits erfassten Leistungen derselben Position stehen die vorhandenen Einträge und eine neue Leistung zur Auswahl. Der Leistungsdialog bietet Speichern und Verwerfen. Die automatische Entwurfssicherung bleibt für Unterbrechungen verfügbar.

## 0.40.10 – Kompaktere LV-Zeilen

Die Bezeichnung steht näher an der Positionsnummer. Die Textlabels „Titel“ und „Untertitel“ entfallen. Hintergrund, Schrift und Einrückung zeigen weiterhin die Gliederung.

## 0.40.9 – Klarere Gliederung im Leistungsverzeichnis

Titel sind mit einem blauen Rand, kräftigerem Hintergrund und dem Label „Titel“ hervorgehoben. Untertitel haben einen helleren Blauton, eine eigene Einrückung und das Label „Untertitel“. Positionen bleiben neutral und haben ein Dateisymbol sowie eine weitere Einrückung. Das Layout ist für helle und dunkle Darstellung sowie schmale Bildschirme ausgelegt.

## 0.40.8 – Leistungsverzeichnis mit zugeklappten Titeln

- Hauptvertrag und Nachtrags-LV öffnen mit zugeklappten Titeln und Untertiteln.
- Die Suche findet Positionen auch in zugeklappten Titeln. Positionen ohne zugehörigen Titel bleiben in der Liste sichtbar.

## 0.40.7 – Scharfe PDF-Pläne beim Zoomen

- Planviewer und Bestandsplanung zeichnen den sichtbaren Ausschnitt beim Zoomen und Verschieben direkt aus dem PDF in passender Bildschirmauflösung neu. Die Größe der Zeichenfläche ist begrenzt, damit auch bei starkem Zoom nur der benötigte Ausschnitt Speicher belegt.
- Pins, Flächen und Bestandsmarkierungen liegen weiterhin auf den ursprünglichen Planpositionen.
- „Original-PDF öffnen“ öffnet die unveränderte PDF-Datei auf der aktuellen Seite im PDF-Betrachter des Browsers. Vektorlinien und Text bleiben dort als PDF-Objekte erhalten.
- Eingescannte Planinhalte behalten ihre ursprüngliche Bildauflösung.

## 0.40.6 – GitHub-Pages-Build

TypeScript prüft die Anwendung ab `src/main.tsx` sowie die über diesen Einstieg verwendeten Module. Die Prüfung ungenutzter Variablen und Parameter gilt weiterhin für diese Dateien. Dadurch blockiert eine vom früheren Upload übrig gebliebene, unreferenzierte `src/BillingWorkspace.tsx` den Build nicht mehr.

Das ZIP enthält den vollständigen Quellstand. Beim Überkopieren mindestens die neue `tsconfig.json` übernehmen. Die alte `src/BillingWorkspace.tsx` kann aus dem Repository entfernt werden.

## 0.40.5 – Leistungsentwürfe und Projektsicherung

- Geänderte Leistungsmeldungen werden lokal als Entwurf gesichert. Das Projekt-Dashboard zeigt offene Entwürfe mit direktem Einstieg.
- Eine Änderung an einer bereits gespeicherten Leistung bleibt bis zum Speichern separat. Entwürfe zählen nicht zur Abrechnung und erscheinen nicht im PDF-, ZIP- oder Datenexport eines Abrechnungszettels.
- Neue Feldaufmaßnummern werden beim Speichern vergeben. „Speichern und PDF herunterladen“ speichert die Leistung und vergibt dabei die Nummer.
- Projektsicherungen enthalten Abrechnungszettel, Positionen, Anlagen, Feldaufmaßskizzen mit Bildern, Entwürfe und den Nummernstand. Frühere Sicherungsformate können weiterhin importiert werden.
- Unbenutzte Abrechnungs- und Exportmodule sowie doppelte Planviewer-Logik entfernt. Gemeinsame CSV- und Downloadfunktionen verwendet. Der TypeScript-Build prüft auf ungenutzte lokale Variablen und Parameter.

## 0.40.4 – Vom Plan zur Abrechnung

- Leistungen aus der Bauteilakte erfassen. Bauwerk, Bauteil und zuletzt geöffneter Plan sind vorausgewählt. Abrechnungszettel, LV-Position und Anlagen bleiben wählbar.
- Feldaufmaß-Skizze groß öffnen und mit Maus, Finger oder Stift bearbeiten. Beim Verwerfen geänderter Leistungsdaten erscheint eine Rückfrage.
- Abrechnungszettel vor PDF- und ZIP-Export prüfen. Die Übersicht zeigt OZ, Menge, Einheit, Feldaufmaß und Anlagen je Leistung. Fehlende Anlagen lassen sich direkt am Eintrag korrigieren.
- Planviewer merkt sich die zuletzt betrachtete Seite, den Ausschnitt und die Sichtbarkeit der Markierungen je Plan während der Sitzung.
- Im Musterprojekt DEMO-0404 lässt sich der Ablauf am Fundament F01 mit der LV-Position „Fundamentbeton C30/37“ prüfen. Der Plan „Baustelleneinrichtung und Verkehrsführung“ enthält zwei Seiten für den Rückkehrtest.

## 0.40.3 – Bedienung und Musterprojekt

- Sichtbare Button-Rahmen, blaue und neutrale Oberflächen, Hinweise und Meldungen als Pop-ups.
- Fotos nach Bauwerk und Bauteil filtern und sortieren. PDF-Berichte bekommen ein Deckblatt mit Titel, Bauvorhaben und ausgewählten Zuordnungen.
- Zeichenwerkzeuge als Icons. Exportmenüs bündeln die jeweils verfügbaren Formate.
- Planverwaltung mit Gesamtliste, Bauwerks- und Bauteilansicht sowie Mehrfachzuordnungen. Planlisten in Planviewer und Bestandsplanung behalten ihre Auflistung.
- Flächen im Planviewer öffnen das zugehörige Objekt. Die Bauteilakte bündelt Bestandsänderungen nach Änderungsnummer. Änderungen lassen sich im Bestandsplan einzeln ausblenden.
- Fotos im Feldaufmaß lassen sich verschieben, proportional skalieren und löschen. Die Nummerierung läuft projektweit über alle Abrechnungszettel.
- LV im Bereichsmenü sichtbar. Das Dashboard zeigt Abrechnungszettel, Leistungen und Feldaufmaße.
- Aktualisiertes Musterprojekt DEMO-0403 mit einklappbaren Übungen, passenden Bauteilkategorien und Beispieldaten für die neuen Funktionen.

## 0.40.2 – Musterprojekt EÜ Lindenstraße

- 12 technische PDF-Musterpläne in vier Planebenen, plus ein archivierter Vorabzug.
- Sechs fotorealistische, KI-generierte Baustellenfotos mit Datum, Ort und Bauteilzuordnung.
- Frischbetonprüfung, Lieferschein und Feldaufmaß als fiktive PDF-Musterunterlagen.
- Fundament F01 mit 84,00 m³ und verknüpften Plänen, Fotos und Nachweisen im Abrechnungszettel.
- Das Musterprojekt wird unter der eigenen Projektkennung DEMO-0402 angelegt. Frühere Demo-Projekte bleiben verfügbar.

## 0.40.1 – Muster-LV und Abrechnung

Erweitertes Muster-LV, acht Feldaufmaße, separate Demo-Projektkennung. Schematische Bild- und Planunterlagen bleiben vorerst erhalten.

## 0.40.0 – Präsentationsprojekt und Spotlight

Neues separates Musterprojekt mit fachlich strukturiertem LV, sieben Leistungsmeldungen mit Feldaufmaßen, Spotlight und kompaktem Tourmodus. Bestehende Demo bleibt erhalten. Pläne und Fotos sind weiterhin schematische Muster.

## 0.39.29 – Erweiterte Einführungstour

- 38 Schritte in fünf direkt anwählbaren Kapiteln; aktualisierte Hinweise zu Planmarkierungen, Fotodetails, QS, LV und Abrechnung.
- Fiktiver Muster-Abrechnungszettel mit zugeordneten Dateien und Feldaufmaß; Demo-Reset berücksichtigt Abrechnungsdaten.
- Übungen für PDF- und ZIP-Export; globale Einstellungen nur ansehen.

## 0.39.28 – Fotodetails und Dialoge

- Fotodetails direkt nach Aufnahme oder Auswahl; freiwillige Zuordnung und gefilterte Bauteile.
- Einheitliche Schließen-Schaltflächen; Feldaufmaß ohne Seitenangabe und Gewerke-Eingabefeld.

## 0.39.27 – Kompakter Feldaufmaßkopf

- Dynamische Kopfhöhe abhängig von Bauvorhaben und Gewerken; Seitenzahl neben dem Datum.
- Gewonnener Platz steht dem Aufmaßinhalt zur Verfügung; A4 und Unterschriften unverändert.

## 0.39.26 – Feldaufmaß: automatische Gewerke

- Größerer PDF-Titel; Gewerk aus den zugeordneten Bauteilkategorien, ohne Dubletten.
- Gewerk mit eigener Beschriftung im Kopf; keine manuelle Eingabe.
- Beide ungenutzten Info.txt entfernt.

## 0.39.25 – Feldaufmaßkopf und Paketbereinigung

- Bauvorhaben, Feldaufmaßnummer und Gewerk neben dem Logo im Kopf; Leistungszuordnung und Ausgeführte Leistungen – Maße und Berechnung.
- Eine aktuelle RELEASE.md; bisherige Release-Notizen im CHANGELOG archiviert. Nicht verwendete Excel-Vorlage entfernt.

## 0.39.24 – Reihenfolge Feldaufmaß

- Ausgeführte Leistungen / Maße vor der Aufmaßskizze; Abschnittsnummern angepasst. Einseitiges Layout und alle Exportwege unverändert.

## 0.39.23 – Feldaufmaß Kopf und Textumbruch

- Bauvorhaben, Feldaufmaßnummer und Gewerk im Kopfbereich; Abrechnungszettel entfällt. Aufmaßtext nutzt die volle Breite mit begrenzter PDF-Textbreite.

## 0.39.22 – Kompaktes Feldaufmaß

- LV-Position mit Kurztext in einer Zeile; Bauwerke und Bauteile getrennt. Kostenstelle, doppeltes Datum und allgemeine Erläuterungen/Hinweise entfallen nur im Feldaufmaß. Eigene Aufmaßtexte bleiben erhalten.
- Feldaufmaß-Checkbox linksbündig; einseitiges A4-Layout und alle Exportwege bleiben erhalten.

## 0.39.21 – Einseitiges Feldaufmaß

- Festes A4-Formblatt mit dynamischem Skizzenbereich und Unterschriften am Seitenende.
- Gemeinsames Layout für Einzel-, PDF- und ZIP-Export; Warnung bei nicht lesbar unterzubringenden Inhalten.

## 0.39.20 – ZIP-Export

- Separater ZIP-Export mit Abrechnungs-PDF ohne eingebettete Anlagen, Dateipfadverzeichnis, Originalplänen, QS-Nachweisen, Originalfotos und einzelnen aktiven Feldaufmaßen.
- Doppelte Dateizuordnungen werden zusammengeführt; gleichnamige Dateien erhalten eindeutige Namen. PDF-Gesamtexport bleibt erhalten.

## 0.39.19 – Vektor-PDF und Feldaufmaß

- Gemeinsame PDF-Ausgabe mit selektierbaren Texten, Tabellen und Feldaufmaßskizzen.
- Neues Feldaufmaßlayout; Anlagenverzeichnis mit tatsächlichen Startseiten ohne Anlagendeckblätter.
- Original-PDF-Nachweise bleiben erhalten. Bestandsplan-Komposit und Fotos bleiben rasterbasiert.

## 0.39.18 – Optionales Feldaufmaß

- Feldaufmaß per Checkbox aktivieren; nur aktivierte Aufmaße werden exportiert. Bestehende Daten bleiben erhalten.

## 0.39.17 – Tabellarischer Abrechnungs-PDF-Export

- Vier bisherige Tabellenspalten wiederhergestellt.
- Zwischenüberschriften, Trennlinien, Textumbruch und dynamische Zeilenhöhen.
- Wiederholter Tabellenkopf bei Seitenwechsel; Anlagenexport unverändert.

## 0.39.16 – Abrechnungs-PDF und Feldaufmaß

- Getrennte Erläuterungen, Hinweise und Zuordnungen im PDF.
- Positionsbezogene Anlagen: Feldaufmaße, ausgewählte Lieferscheine und Fotos.
- Automatische Feldaufmaßnummern je Abrechnungszettel und LV-Übernahme.
- Flächenfüllung und Deckkraft in Zeichenwerkzeugen.
- Neue Abhängigkeit pdf-lib für Original-PDF-Seiten.

## 0.39.15 – Abrechnungsleistungen übertragen

- Einzelne Leistungen duplizieren oder verschieben; bestehende oder neue Zielzettel.
- Kopien ohne Zuwachsmenge; QS, Fotos und Feldaufmaß optional.
- Linksbündige Auswahlbäume und größere Fotovorschau.
- Veraltete Aktion „Offene übernehmen“ entfernt.

## 0.39.14 – Hierarchische Leistungsauswahl

- Separate Mehrfachauswahl für Bauwerke und Bauteile mit aufklappbaren Bauwerken.
- Separate Planauswahl nach den vier Ebenen der Planverwaltung.
- Fotos und QS-Nachweise nach gewählten Bauwerken und Bauteilen gefiltert.

## 0.39.13 – LV-Baum und Leistungserfassung

- Separater LV-Auswahldialog mit Titelhierarchie und Suche.
- Mehrfachzuordnung von Bauwerken und Bauteilen, QS-Filter nach Zuordnung.
- Status aus Leistungserfassung entfernt.
- Kreiswerkzeug in Feldaufmaß, Fotoeditor, Bestandsplanung und grafischem Aufmaß.
- Zentrale Fehlerdialoge oberhalb der Arbeitsfenster.

## 0.39.11 – Leistungserfassung

- Vollständige paginierte HLV-/NT-Auswahl, Mengeneinheit aus LV, mehrere Pläne, Fotos im Feldaufmaß, sichtbare Speicherfehler.

## 0.39.10 – Firmenlogo als Favicon

- Originales Firmenlogo ohne Schriftzug als SVG-Browser-Icon; GitHub-Pages-kompatibler Pfad.

## 0.39.9 – Feldaufmaß-Zeicheneditor

Freihand, Linie, Rechteck, Pfeil, Text, Farbe, Strichstärke, Undo/Redo; Skizzen werden mit der Leistung gespeichert und im PDF ausgegeben.

# sbau.akte 0.39.6

Offlinefähige digitale Baustellenakte. Dokumentenimport mit Bauteilzuordnung, QS-Ablagekategorie und unabhängiger Dokumentenart.

# sbau.akte – Digitale Baustellendokumentation

**Aktuelle Version: 0.41.23 (Entwicklungsstand)** · React, TypeScript, Vite, Dexie/IndexedDB

## Funktionsumfang
- Projekt-Dashboard, Projektverwaltung und JSON-Sicherung
- Planviewer für PDF/Bilder mit Pin- und Flächenmarkierungen, Zoom, Filter und Revisionsverwaltung
- Getrennte globale und projektbezogene Kategorien für Bauteile, Pläne und Qualitätsunterlagen
- Bauteilakten, Fotodokumentation, Bestandsplanung und Qualitätsnachweise
- LV-Import (Excel, CSV und GAEB), Aufmaß und Abrechnung

## Neuerungen in 0.39.4
- Flächenlinien und Bearbeitungsgriffe beim Zoom besser lesbar; unabhängige Schalter für Transparenz und Sichtbarkeit von Pins/Flächen
- Ausgewählten Plan direkt aus der Planverwaltung öffnen
- Versionsanzeige und Funktionsübersicht aktualisiert, UI-Branding vereinheitlicht
- Dashboard weist bei außergewöhnlich hohen Vertragssummen auf möglicherweise fehlerhafte importierte LV-Werte hin

## Entwicklung und Deployment
```bash
npm install
npm run dev
npm run build
```

Für GitHub Pages den Workflow `.github/workflows/deploy.yml` verwenden. Die veröffentlichte Anwendung läuft im Browser; Projektdateien liegen lokal in IndexedDB. Vor Änderungen oder Neuimporten Projekt-Backup erstellen.

Die Dateien des Musterprojekts liegen gebündelt in `demo-assets.json.gz`. Vite entpackt sie beim Start der Entwicklungsumgebung und beim Build automatisch nach `src/demo-assets-generated/`. Für den GitHub-Upload genügt der entpackte Inhalt des Release-Pakets mit seiner Ordnerstruktur.

**Wichtig zur LV-Summe:** Der Mengenparser interpretiert `1.000` als Menge `1`. Bereits zuvor falsch importierte Datensätze werden nicht stillschweigend umgerechnet. Die Vertragssumme berechnet sich aus der Summe von Vertragsmenge × Einheitspreis. Bei Abweichungen LV-Daten prüfen und korrigieren.

**Build:** `npm run build` prüft TypeScript und erzeugt das Verzeichnis `dist`.

## Versionspflege
Bei jeder Veröffentlichung `src/appVersion.ts`, `package.json`, `CHANGELOG.md` und die Funktionsübersicht in `src/ProgramInfo.tsx` prüfen und gemeinsam aktualisieren. Historische Release-Dateien bleiben als Archiv erhalten.

### 0.39.8
Leistungserfassung mit Suchfiltern, Fotovorschau und Feldaufmaß-PDF (Freitext, keine digitale Skizze).
