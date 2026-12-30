import { z } from 'zod'
import { produktSchema, type Produkt } from './logik/modell'
import { auffaelligePreise, mitTagespreisen, tagespreiseSchema } from './logik/preise'

import tagespreisDaten from '../daten/preise.json'
import betriebssystem from '../daten/produkte/betriebssystem.json'
import cpu from '../daten/produkte/cpu.json'
import festplatte from '../daten/produkte/festplatte.json'
import gehaeuse from '../daten/produkte/gehaeuse.json'
import grafikkarte from '../daten/produkte/grafikkarte.json'
import headset from '../daten/produkte/headset.json'
import kabel from '../daten/produkte/kabel.json'
import kuehler from '../daten/produkte/kuehler.json'
import laptop from '../daten/produkte/laptop.json'
import lautsprecher from '../daten/produkte/lautsprecher.json'
import licht from '../daten/produkte/licht.json'
import mainboard from '../daten/produkte/mainboard.json'
import maus from '../daten/produkte/maus.json'
import mikrofon from '../daten/produkte/mikrofon.json'
import monitor from '../daten/produkte/monitor.json'
import nas from '../daten/produkte/nas.json'
import netzteil from '../daten/produkte/netzteil.json'
import netzwerk from '../daten/produkte/netzwerk.json'
import ram from '../daten/produkte/ram.json'
import ssd from '../daten/produkte/ssd.json'
import stuhl from '../daten/produkte/stuhl.json'
import tasche from '../daten/produkte/tasche.json'
import tastatur from '../daten/produkte/tastatur.json'
import tisch from '../daten/produkte/tisch.json'
import webcam from '../daten/produkte/webcam.json'
import zubehoer from '../daten/produkte/zubehoer.json'

const tagespreise = tagespreiseSchema.parse(tagespreisDaten)
/** An diesem Tag wurden die Preise zuletzt automatisch abgerufen. */
export const PREISSTAND = tagespreise.stand
export const auffaellig = auffaelligePreise(tagespreise)

export const katalog: Produkt[] = mitTagespreisen(z.array(produktSchema).parse([
  ...cpu, ...kuehler, ...mainboard, ...ram, ...grafikkarte, ...ssd, ...netzteil, ...gehaeuse, ...laptop,
  ...monitor, ...tastatur, ...maus, ...headset, ...lautsprecher, ...mikrofon, ...webcam, ...betriebssystem,
  ...tisch, ...stuhl, ...licht, ...netzwerk, ...nas, ...festplatte, ...tasche, ...kabel, ...zubehoer,
]), tagespreise)
