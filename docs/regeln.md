# Regelwerk der Empfehlung

Feste Regeln, keine KI. Gleiche Antworten ergeben immer dasselbe Setup.

## 1. Was das Setup können muss
Quelle im Code: `src/logik/bedarf`

| Teil | Mindestens | Gut wäre |
|---|---|---|
| Prozessor | 4 Kerne, mit Gaming 6 | 4 Kerne, mit Gaming oder vielen Programmen 6 |
| Arbeitsspeicher | 16 GB | 16 GB, mit Gaming, großen Tabellen oder vielen Programmen 32 GB |
| Grafikspeicher (nur Gaming) | Full HD 6 GB, WQHD 8 GB, 4K 12 GB | |
| SSD | 500 GB | mit Gaming 1 TB |
| Monitor zum Spielen | genau die gewählte Auflösung | so viel Hertz wie das FPS-Ziel |
| Monitor fürs Büro | jede Auflösung, 60 Hz | ab 4 Stunden höhenverstellbar, ab 6 Stunden WQHD |

Ohne Gaming wird keine Grafikkarte eingeplant, der Prozessor braucht dann eine eigene Grafikeinheit. Ist WLAN
gewünscht, kommen nur Mainboards mit WLAN infrage. Diese Grenzen sind unsere Einschätzung, keine Messung.

## 2. Was zusammenpassen muss
Quelle im Code: `src/logik/kompatibilitaet`

| Regel | Fehler (rot) | Warnung (gelb) |
|---|---|---|
| Sockel | CPU und Mainboard verschieden | |
| RAM-Typ | DDR4 und DDR5 gemischt | |
| RAM-Plätze | zu viele Riegel oder zu viel GB | |
| Kühlung | kein Kühler, falscher Sockel | Kühler schwächer als der Prozessor |
| Bildausgabe | weder Grafikkarte noch Grafikeinheit | |
| Netzteil | weniger Watt als der PC braucht | unter Herstellerempfehlung oder ohne Reserve |
| Mainboard-Format, Kartenlänge, Kühlerhöhe, Netzteil | passt nicht ins Gehäuse | |
| M.2 | mehr SSDs als Plätze | |
| Monitoranschluss | mehr Monitore als Anschlüsse | nur mit Adapter |

Fehlt eine Angabe, lautet das Ergebnis **nicht prüfbar**, nie „passt“. Neue Teile empfiehlt der Planer nur, wenn
alles geprüft und in Ordnung ist. Bei Teilen, die du schon hast, sind Warnungen und „nicht prüfbar“ erlaubt und
werden angezeigt.

Annahmen beim Strom: Ohne Herstellerangabe zieht ein Prozessor höchstens das 1,35-Fache seiner TDP. Mainboard,
RAM, SSD und Lüfter brauchen zusammen 75 W. Dazu kommen 30 Prozent Reserve.

## 3. Punkte
Quelle im Code: `src/logik/empfehlung/punkte.ts`

| Wofür | Höchstens |
|---|---|
| FPS im Verhältnis zum Ziel (Schnitt über alle Spiele) | 100 |
| Arbeitsspeicher, Hertz | je 15 |
| SSD, Auflösung | je 12 |
| Prozessorkerne | 10 |
| Höhenverstellbarer Monitor (ab 4 Stunden am Tag) | 8 |
| Wunsch „leise“ (Zusatzkühler), Wunsch „klein“ (Gehäusevolumen) | je 6 |
| RGB wie gewünscht (sonst Abzug) | 3 je Teil |
| Wunschfarbe | 2 je sichtbarem Teil |

Über dem Ziel gibt es keine weiteren Punkte. Spiele ohne Messwert zählen über den Vergleich mit der Karte, die
Tom's Hardware für die Auflösung empfiehlt: RTX 5060 für Full HD, RTX 5070 für WQHD, RX 9070 XT für 4K. Bei
niedriger oder mittlerer Grafik reichen 40 Prozent davon.

## 4. Auswahl
Es gewinnt die Kombination mit den meisten Punkten, abzüglich **2 Punkten pro 100 €**. Bringt ein Aufpreis
weniger, bleibt das Geld übrig. Das Budget wird nie überschritten.

- **Günstiger:** der Tausch, der je gespartem Euro am wenigsten Punkte kostet
- **Stärker:** der Tausch, der je Euro Aufpreis am meisten bringt. Leistung über dem Ziel zählt hier auch, mit
  abnehmender Wirkung. Das Budget darf überschritten werden, die Seite zeigt es dann rot an
- Beide sehen nur Plätze an, die im Plan besetzt sind. Was du entfernst, kommt nicht von selbst zurück
- CPU, Mainboard und RAM können gemeinsam wechseln. Passt danach Kühler, Gehäuse oder Netzteil nicht mehr, kommt
  das billigste passende dazu

### Festgelegte Teile
Quelle im Code: `src/logik/empfehlung/feste.ts`

Fest sind Teile, die du selbst gewählt oder festgelegt hast, und Teile, die du schon besitzt. Assistent, „Günstiger“,
„Stärker“ und „Rest passend neu planen“ lassen sie stehen und suchen nur für die übrigen Plätze. Ihr Preis zählt zum
Budget, vorhandene Teile kosten nichts. Passt ein festes Teil zu nichts im Katalog, sagt die Seite, welches es ist.

Bestelltes und Gekauftes ist immer fest, auch wenn du beim Neuplanen deine übrigen Teile freigibst.

### Was ein Teil kostet
Quelle im Code: `src/logik/kauf/kosten.ts`

| Status | Zählt mit |
|---|---|
| Will ich | Preis mal Menge |
| Bestellt, Gekauft | bezahlter Betrag für alle Stück. Ist keiner eingetragen, vorerst der Preis |
| Habe ich | nichts |

Damit rechnen Gesamtpreis, Restbudget, „Günstiger“, „Stärker“ und der Assistent gleich.

## 5. Budget reicht nicht
Die Seite zeigt das günstigste Setup, das alle Anforderungen erfüllt, den Fehlbetrag und für jede mögliche
Streichung, wie viel sie spart und ob das allein reicht.

## 6. Wert des jetzigen Setups
Quelle im Code: `src/logik/bauen/bestand.ts`

Die Seite schätzt keine Gebrauchtpreise, dafür fehlt eine belegbare Quelle. Die Summe besteht aus den Beträgen, die du
selbst einträgst. Zum Nachschauen führt je ein Link zur Suche bei willhaben und zu verkauften Artikeln bei eBay. Steht
das Teil im Katalog, siehst du daneben den heutigen Neupreis.

## 7. Was in einem geteilten Link steht
Quelle im Code: `src/logik/teilen`

Name, Teile mit Menge und Preis, die gewählten Spiele und ob ein Teil schon vorhanden ist. Bei selbst eingetragenen
Teilen auch die technischen Daten und der Link zum Shop. Das Format zählt auf, was hinein darf. Budget, Antworten aus
dem Assistenten, Kaufstatus, Kaufdaten, Notizen und Gebrauchtwerte kommen darin nicht vor.

Beim Öffnen wird alles geprüft. Stimmt etwas nicht, zeigt die Seite nichts davon an. Den Namen eines Shops nimmt sie aus
der Adresse, nicht aus dem Link.
