# Regelwerk der Empfehlung

Feste Regeln, keine KI. Gleiche Antworten ergeben immer dasselbe Setup.

## 1. Was das Setup können muss
Quelle im Code: `src/logik/bedarf`

Jede Zelle heißt „mindestens, gut wäre“. Bei mehreren Zwecken gilt überall der höhere Wert.

| Aufgabe | Kerne | Arbeitsspeicher | SSD | Grafikspeicher |
|---|---|---|---|---|
| Einfaches: Texte, Browser, Videoanrufe | 4, 4 | 16, 16 GB | 500, 500 GB | |
| Große Tabellen, vieles gleichzeitig, Websites | 4, 6 | 16, 32 GB | 500, 500 GB | |
| Gaming | 6, 6 | 16, 32 GB | 500, 1000 GB | Full HD 6 GB, WQHD 8 GB, 4K 12 GB |
| Schule: Programmieren | 4, 6 | 16, 16 GB | 500, 500 GB | |
| Schule: Bilder und Videos | 4, 6 | 16, 32 GB | 500, 1000 GB | |
| Schule: CAD und 3D | 4, 6 | 16, 32 GB | 500, 1000 GB | 4, 8 GB |
| Apps und große Projekte, Docker | 6, 8 (doppelt) | 16, 32 GB | 500, 1000 GB | |
| Spiele entwickeln | 6, 8 (doppelt) | 16, 32 GB | 1000, 2000 GB | 8, 12 GB |
| KI-Modelle am eigenen Rechner | 6, 8 (doppelt) | 16, 32 GB | 1000, 2000 GB | 8, 16 GB, nur NVIDIA |
| Fotos | 4, 6 | 16, 32 GB | 500, 1000 GB | |
| Videos in Full HD | 6, 8 (doppelt) | 16, 32 GB | 1000, 2000 GB | 4, 8 GB |
| Videos in 4K | 8, 12 (doppelt) | 32, 64 GB | 1000, 2000 GB | 8, 12 GB |
| Streaming | 6, 8 (doppelt) | 16, 32 GB | 500, 1000 GB | |

„Doppelt“ heißt: Hier wartet man oft auf den Prozessor, deshalb zählen Kerne in der Bewertung doppelt.

- **Monitor zum Spielen:** genau die gewählte Auflösung, so viel Hertz wie das FPS-Ziel
- **Monitor zum Arbeiten:** jede Auflösung, 60 Hz. Ab 4 Stunden am Tag höhenverstellbar, ab 6 Stunden und bei Fotos und
  Videos WQHD, bei 4K-Videos 4K
- **Grafikkarte:** nur, wenn eine Aufgabe Grafikspeicher braucht. Sonst muss der Prozessor eine eigene Grafikeinheit haben
- **WLAN:** ist es gewünscht, kommen nur Mainboards mit WLAN infrage
- **Laptop:** muss dasselbe können. Für einfache Aufgaben genügen 8 GB Arbeitsspeicher und 256 GB. Für Gaming und CAD
  kommen nur Windows-Geräte infrage, dafür und für die meisten Programmier-Aufgaben keine mit ARM-Prozessor
- **Tisch:** 120 cm für einen Monitor, 140 für zwei, 180 für drei
- **Server:** entweder ein eigenes NAS oder der PC. Mit Ausfallschutz zwei gleiche Festplatten, jede fasst alles. Ein NAS
  nur für Dateien braucht 1 GB Arbeitsspeicher, gut wären 2. Laufen darauf eigene Dienste, 4 und 8 GB

### Woher die Werte kommen
Die Hersteller geben Folgendes an. Wo sie nichts sagen oder weit auseinanderliegen, haben wir selbst entschieden.

- [Adobe Premiere Pro](https://helpx.adobe.com/premiere-pro/system-requirements/2024.html): 16 GB Arbeitsspeicher für HD,
  32 GB für 4K. Grafikspeicher 4 GB für HD, 6 GB und mehr für 4K
- [Lightroom Classic](https://helpx.adobe.com/lightroom-classic/desktop/introduction-to-lightroom-classic/system-requirements.html):
  mindestens 8 GB, empfohlen 16 GB und mehr
- [Android Studio](https://developer.android.com/studio/install): 16 GB mit Emulator, empfohlen 32 GB
- [Unreal Engine](https://dev.epicgames.com/documentation/unreal-engine/hardware-and-software-specifications-for-unreal-engine):
  Vierkern-Prozessor, 32 GB, Grafikspeicher 8 GB und mehr
- [Autodesk Inventor 2026](https://autodesk.com/support/technical/article/System-requirements-for-Autodesk-Inventor-2026):
  empfohlen 64 GB und eine Grafikkarte mit 8 GB. Für Schulprojekte halten wir 32 GB für genug
- [Docker Desktop](https://docs.docker.com/desktop/setup/install/windows-install/): 8 GB
- [Ollama](https://docs.ollama.com/gpu) läuft auf NVIDIA und AMD. Dass wir für KI nur NVIDIA vorschlagen, ist eine
  Vereinfachung: Viele andere Programme setzen CUDA voraus. Offizielle Angaben zum Grafikspeicher gibt es dort nicht
- [OBS](https://obsproject.com/kb/system-requirements) nennt keine Werte für Prozessor und Arbeitsspeicher, die beim
  Streaming sind unsere Einschätzung

Die Werte fürs Spielen, die Kerne und die SSD-Größen sind ebenfalls unsere Einschätzung, keine Messung.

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
| Festplatten | mehr als ins NAS oder in den PC passen | |
| Laptop und Monitor | | mehr Monitore als Anschlüsse, oder nur mit Adapter |
| Tasche | | Laptop größer, als die Tasche angibt |
| Tischbreite | | Monitore nebeneinander breiter als der Tisch |
| Monitorarm | | Monitor größer, als der Arm trägt |

Fehlt eine Angabe, lautet das Ergebnis **nicht prüfbar**, nie „passt“. Neue Teile empfiehlt der Planer nur, wenn
alles geprüft und in Ordnung ist. Ausgenommen sind Laptop und Monitor, Tischbreite und Monitorarm, das ist unpraktisch,
aber lösbar. Bei Teilen, die du schon hast, sind Warnungen und „nicht prüfbar“ erlaubt und
werden angezeigt.

### Wann der PC in der Zeichnung angeht
Quelle im Code: `src/logik/betrieb`

Der Bildschirm zeigt ein Bild, wenn kein unverzichtbares Teil fehlt und die Tabelle keinen Fehler (rot) enthält, der das
Einschalten verhindert. Sonst steht dort „Kein Signal“.

- **PC startet, aber kein Bild:** bei einem Fehler bei Bildausgabe oder Monitoranschluss
- **Ohne Einfluss:** Laptop und Monitor, Tasche, Tischbreite, Monitorarm und Festplatten
- **Warnungen und „nicht prüfbar“** schalten nichts aus. Teile mit Fehler oder Warnung bekommen ein Rufzeichen
- **Was am Schirm steht:** das erste gewählte Spiel, zu dem es eine Schätzung gibt, mit seinem FPS-Bereich. Sonst ein
  gezeichnetes Muster passend zum ersten Zweck

Das ist keine eigene Prüfung, sondern dieselben Ergebnisse als Bild.

Annahmen beim Strom: Ohne Herstellerangabe zieht ein Prozessor höchstens das 1,35-Fache seiner TDP. Mainboard,
RAM, SSD und Lüfter brauchen zusammen 75 W. Dazu kommen 30 Prozent Reserve.

## 3. Punkte
Quelle im Code: `src/logik/empfehlung/punkte.ts`

| Wofür | Höchstens |
|---|---|
| FPS im Verhältnis zum Ziel (Schnitt über alle Spiele) | 100 |
| Hertz des Monitors, gemessen am FPS-Ziel | 30 |
| Arbeitsspeicher, Grafikspeicher (außer beim Spielen) | je 15 |
| SSD, Auflösung | je 12 |
| Prozessorkerne | 10, bei Rechenlast 20 |
| Gewicht des Laptops, wenn er täglich mitkommt | 10, voll bis 1,4 kg |
| Breite des Tischs | 10 |
| Höhenverstellbarer Monitor (ab 4 Stunden am Tag), Stehtisch (ab 6 Stunden), Größe je Festplatte | je 8 |
| Akku des Laptops, wenn er täglich mitkommt | 6, voll ab 60 Wh |
| Webcam (Full HD genügt), WLAN-Version des Routers (6 genügt), Arbeitsspeicher des NAS | je 6 |
| Stuhl: Rückenstütze, verstellbare Armlehnen | je 4, unter 4 Stunden am Tag ein Viertel |
| Lautsprecher (8 W genügen) | 4 |
| Maus (3.200 dpi genügen, nur Gaming) | 3 |
| Dimmbares Licht | 2 |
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
- Keiner der beiden bringt eine Warnung, die vorher nicht da war, auch nicht bei Teilen, die du festgelegt hast
- Beide sehen nur Plätze an, die im Plan besetzt sind. Was du entfernst, kommt nicht von selbst zurück. Auch beim
  Neuplanen lässt der Assistent Entferntes weg, außer es ist ein PC-Teil, ohne das der Rechner nicht läuft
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

### Budget-Regler
Quelle im Code: `fuerBudget` in `src/logik/empfehlung/index.ts`

Der Regler stellt den Plan für das neue Budget neu zusammen, mit denselben Regeln wie der Assistent. Festgelegte Teile
bleiben, ebenso Anzahl und Notizen. Was du entfernt hast, kommt nicht zurück. Reicht das Geld nicht, zeigt er das
günstigste Setup, das deine Angaben erfüllt, und wie viel fehlt. Ohne Angaben aus dem Assistenten ändert er nur das Budget
und lässt alle Teile stehen.

## 6. Upgrade finden
Quelle im Code: `src/logik/upgrade`

Gerechnet wird mit denselben Punkten wie oben: Wie viele hat das jetzige Setup, wie viele hätte es danach? Jeder Vorschlag
ändert eine Sache und gilt für sich allein.

- **Was mit muss, zählt zum Preis.** Passt das Neue nicht zu Netzteil, Gehäuse, Kühler, Mainboard oder Speicher, kommt das
  billigste passende dazu. Als Grund steht dabei, was mit dem alten Teil nicht ginge
- **Ergänzen vor Wegwerfen.** Arbeitsspeicher, SSDs und Festplatten kommen dazu, solange Platz ist und es sich mehr lohnt
- **Reihenfolge:** Zuerst alles, was unter dem Mindestwert aus Abschnitt 1 liegt. Danach nach Punkten je 100 €. Für einfache
  Aufgaben genügen hier 8 GB Arbeitsspeicher, und beim Spielen entscheiden die FPS statt Kernen und Grafikspeicher
- **Kleinkram fehlt:** Ein Vorschlag muss mindestens 3 Punkte bringen und mindestens 2 je 100 €
- **Monitor und Grafikkarte:** Mehr Hertz zählen nur so weit, wie der PC die Bilder schafft. Ist der Monitor zu langsam für
  die neue Grafikkarte, steht das dabei
- **Laptops** werden als Ganzes getauscht. Ob sich darin etwas einzeln tauschen lässt, steht nicht in unseren Daten
- **Fehlt eine Angabe,** gibt es statt einer geratenen Zahl den Satz, was fehlt. Ohne Messwerte zu Prozessor oder
  Grafikkarte schlagen wir beim Spielen keines von beiden vor
- **Nicht prüfbar:** Beim Sockel und beim Speichertyp verlassen wir uns nie auf Unbekanntes, dann wird das Mainboard
  mitgetauscht. Alles andere steht unter „Vor dem Kauf“

## 7. Setups vergleichen
Quelle im Code: `src/logik/vergleich`

Die FPS werden für alle Setups mit denselben Spielen und Einstellungen geschätzt, sonst wären sie nicht vergleichbar. Als
„am schnellsten“ gilt ein Setup nur, wenn sein Bereich ganz über dem der anderen liegt.

## 8. Wert des jetzigen Setups
Quelle im Code: `src/logik/bauen/bestand.ts`

Die Seite schätzt keine Gebrauchtpreise, dafür fehlt eine belegbare Quelle. Die Summe besteht aus den Beträgen, die du
selbst einträgst. Zum Nachschauen führt je ein Link zur Suche bei willhaben und zu verkauften Artikeln bei eBay.

### Was es heute neu kostet
Quelle im Code: `src/logik/vergleichspreis`

Hinter jedem Betrag steht ein Angebot, das man anklicken kann. Das Erste, was es gibt, zählt:
1. Das Teil steht im Katalog: sein Preis
2. Alternate verkauft genau dieses Teil: dessen Preis
3. Das günstigste vergleichbare Neuteil bei Alternate

| Teil | Vergleichbar heißt, von streng nach locker. Die erste Regel mit einem Treffer gilt |
|---|---|
| Prozessor | mindestens 95 % der Spieleleistung im selben Sockel, sonst in irgendeinem, sonst gleicher Sockel und gleich viele Kerne |
| Grafikkarte | mindestens 95 % der Leistung in Full HD. Karten ohne Messwert bekommen keinen Vergleich |
| Arbeitsspeicher | Art, Größe und Zahl der Riegel, sonst Art und Größe |
| SSD | Anschluss, Größe und mindestens dieselbe PCIe-Generation, sonst Anschluss und Größe. 960 GB und 1 TB gelten als gleich |
| Festplatte | Größe |
| Mainboard | Chipsatz, RAM-Art und Format, sonst ohne das Format, sonst Sockel, RAM-Art und Format, sonst Sockel und RAM-Art |
| Netzteil | mindestens so viel Watt, gleiche Bauform, mindestens dieselbe 80-PLUS-Stufe, sonst ohne die Stufe |
| Monitor | Größe auf 1 Zoll genau, gleiche Auflösung, mindestens 95 % der Hertz |

Bei allem anderen, zum Beispiel Gehäuse, Maus oder Headset, zählt nur genau dasselbe Modell. Dort hängt der Preis zu sehr
an Dingen, die in keinem Datenblatt stehen.

## 9. Was in einem geteilten Link steht
Quelle im Code: `src/logik/teilen`

Name, Teile mit Menge und Preis, die gewählten Spiele und ob ein Teil schon vorhanden ist. Bei selbst eingetragenen
Teilen auch die technischen Daten und der Link zum Shop. Das Format zählt auf, was hinein darf. Budget, Antworten aus
dem Assistenten, Kaufstatus, Kaufdaten, Notizen und Gebrauchtwerte kommen darin nicht vor.

Beim Öffnen wird alles geprüft. Stimmt etwas nicht, zeigt die Seite nichts davon an. Den Namen eines Shops nimmt sie aus
der Adresse, nicht aus dem Link.
