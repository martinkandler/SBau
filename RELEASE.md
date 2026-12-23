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
