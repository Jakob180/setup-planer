/** Kurze Erklärungen für Einsteiger, je ein bis zwei Sätze. */
export const GLOSSAR = {
  fps: ['FPS', 'Bilder pro Sekunde. Je mehr, desto flüssiger wirkt das Spiel. 60 gelten als flüssig, für schnelle Shooter nehmen viele 144 und mehr.'],
  aufloesung: ['Auflösung', 'Wie viele Bildpunkte der Monitor zeigt. Full HD hat rund 2 Millionen, WQHD 3,7 und 4K 8,3 Millionen. Mehr Punkte sind schärfer, brauchen aber eine stärkere Grafikkarte.'],
  grafikstufe: ['Grafikstufe', 'Wie schön das Spiel aussieht. Hohe Stufen kosten viel Leistung. In schnellen Spielen wählen viele absichtlich niedrige Stufen.'],
  hertz: ['Hertz', 'Wie oft pro Sekunde der Monitor ein neues Bild zeigen kann. Mehr FPS als Hertz siehst du nicht.'],
  rgb: ['RGB', 'Bunte, einstellbare Beleuchtung an Lüftern, Tastatur oder Maus.'],
  sockel: ['Sockel', 'Die Fassung am Mainboard, in der der Prozessor sitzt. Beide müssen exakt denselben Typ haben.'],
  netzteil: ['Netzteil', 'Versorgt alle Teile mit Strom. Etwas Reserve ist sinnvoll, weil Grafikkarten kurz deutlich mehr ziehen.'],
  cpu: ['Prozessor', 'Das Rechenwerk des PCs. Mehr Kerne helfen, wenn viel gleichzeitig läuft.'],
  kuehler: ['Kühler', 'Sitzt auf dem Prozessor und führt die Wärme ab. Größere Kühler können langsamer und damit leiser drehen.'],
  mainboard: ['Mainboard', 'Die Hauptplatine. Sie verbindet alle Teile und legt fest, welcher Prozessor und welcher Speicher passen.'],
  ram: ['Arbeitsspeicher', 'Das Kurzzeitgedächtnis des PCs, kurz RAM. Zu wenig davon macht alles zäh.'],
  grafikkarte: ['Grafikkarte', 'Berechnet das Bild. Für Spiele ist sie das wichtigste und meist teuerste Teil.'],
  ssd: ['SSD', 'Der schnelle Speicher für Windows, Programme und Spiele. Die Bauform M.2 wird direkt aufs Mainboard gesteckt.'],
  gehaeuse: ['Gehäuse', 'Hält alles zusammen. Entscheidend ist, ob Mainboard, Grafikkarte und Kühler hineinpassen.'],
  monitor: ['Monitor', 'Wichtig sind Größe, Auflösung und Hertz. Zum Arbeiten zählt auch, ob er sich in der Höhe verstellen lässt.'],
  tastatur: ['Tastatur', 'Achte auf das deutsche Layout, sonst fehlen Umlaute auf den Tasten.'],
  maus: ['Maus', 'Die dpi geben an, wie fein sie Bewegungen misst. Mehr als ein paar Tausend braucht im Alltag niemand.'],
  headset: ['Headset', 'Kopfhörer mit Mikrofon.'],
  garantie: ['Garantie', 'Garantie gibt der Hersteller freiwillig, oft länger als zwei Jahre. Davon unabhängig haftet der Händler zwei Jahre ab der Übergabe für Mängel, das heißt Gewährleistung.'],
  betriebssystem: ['Betriebssystem', 'Zum Beispiel Windows. Bei selbst gebauten PCs ist es nicht dabei.'],
} as const satisfies Record<string, readonly [string, string]>

export type Begriffsname = keyof typeof GLOSSAR
