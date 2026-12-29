import { z } from 'zod'
import { produktSchema, type Produkt } from './logik/modell'

import betriebssystem from '../daten/produkte/betriebssystem.json'
import cpu from '../daten/produkte/cpu.json'
import gehaeuse from '../daten/produkte/gehaeuse.json'
import grafikkarte from '../daten/produkte/grafikkarte.json'
import headset from '../daten/produkte/headset.json'
import kuehler from '../daten/produkte/kuehler.json'
import mainboard from '../daten/produkte/mainboard.json'
import maus from '../daten/produkte/maus.json'
import monitor from '../daten/produkte/monitor.json'
import netzteil from '../daten/produkte/netzteil.json'
import ram from '../daten/produkte/ram.json'
import ssd from '../daten/produkte/ssd.json'
import tastatur from '../daten/produkte/tastatur.json'

export const katalog: Produkt[] = z.array(produktSchema).parse([
  ...cpu, ...kuehler, ...mainboard, ...ram, ...grafikkarte, ...ssd, ...netzteil, ...gehaeuse,
  ...monitor, ...tastatur, ...maus, ...headset, ...betriebssystem,
])
