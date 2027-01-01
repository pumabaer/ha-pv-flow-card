# PV Flow Card

**[English](#english) · [Deutsch](#deutsch)**

---

## English

One card for a whole photovoltaic system in Home Assistant: animated energy flow, key figures, inverters with panels and battery,
24-hour history, daily balance, forecast and savings. Everything can be set up in the visual editor.

![Day](images/day.webp)

| Night | Light mode | Phone |
|---|---|---|
| ![Night](images/night.webp) | ![Light mode](images/light.webp) | ![Phone](images/mobile.webp) |

The pictures show made-up demo data.

### What the card shows

- **Energy flow:** The sun moves across the sky with the time of day, at night the moon and the next sunrise appear. Every panel or string on the roof lights up according to its power: pale orange at low power, rich yellow from 60 % of its maximum. The dots show where the power is flowing, and the more power, the more dots: grid, battery and the three largest consumers out of up to ten, the rest is shown as "Other".
- **Where the power comes from:** Below the house the dots carry the colours of the sources, split by power: purple from the grid, yellow from the sun, green from the battery. Every consumer shows the same mix, because the power mixes in the house. While the battery charges, yellow dots mean power from the sun and red dots power from the grid.
- **Heat pump (optional):** An outdoor unit with its own line below the house. The fan turns while it runs, faster at higher power. It no longer appears among the consumers then.
- **Several batteries:** Two to four batteries appear one below the other, each with its own line, state of charge, power and size. The card takes them from the producers, there is nothing extra to set up. A single battery keeps the large symbol, more than four are combined into one.
- **Key figures:** Yield compared to the forecast, self-sufficiency, self-consumption and today's savings.
- **Battery time:** How long the battery lasts or takes to charge: first to the minimum, then to the restart level, then to 100 %. It uses the mean power of the last ten minutes, while charging of the last thirty, so it is an estimate. While the sun is up, charging is assumed to follow the sun until sunset. If that is not enough, the card shows how full the battery will get today. Each battery needs its `battery_capacity`.
- **Producers:** Any number of inverters with output, panels, temperature and battery. Optionally with an on/off switch and a slider for the output limit.
- **History:** Solar, home and battery over the last 24 hours, with values when you point at it.
- **Daily balance:** Own and grid power, export, battery charged and discharged, yield of the month and in total.
- **Forecast:** Up to seven days. The bar for today fills up with the yield so far.
- **Savings:** Bars per day or month, plus the payback in percent, days left and date.

Tapping a value opens its details. The switch asks first: the first tap shows "Turn off?", only the second one switches.

One file without external libraries, dark or following the Home Assistant theme, in German and English. `prefers-reduced-motion` is respected.

<!-- ha-marketplace:exclude-start -->

### Installation

[![Open in the Marketplace of your Home Assistant](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=pumabaer&repository=ha-pv-flow-card&category=plugin)

The button opens this repository in the Marketplace (Home Assistant 2026.11 or newer) or in HACS (older versions). The Marketplace needs a connection to GitHub as long as this repository is not in its catalog.

**Marketplace / HACS:** add `https://github.com/pumabaer/ha-pv-flow-card` as a custom repository (type *Dashboard*) and install it.

**Manual:** copy `dist/pv-flow-card.js` to `/config/www/` and add it as a dashboard resource (`/local/pv-flow-card.js`, *JavaScript module*).

Reload the page afterwards.

<!-- ha-marketplace:exclude-end -->

### Configuration

Add the *PV Flow Card* to a dashboard and pick your entities in the editor. In a sections view it looks best at full width.

![Editor](images/editor.webp)

Every field is optional, sections without entities stay hidden. The same in YAML:

```yaml
type: custom:pv-flow-card
title: Photovoltaics
pv_power: sensor.pv_power
pv_max: 9500
home_power: sensor.home_power
grid_power: sensor.grid_power            # positive = import
battery_power: sensor.battery_power      # positive = discharging
inverters:
  - name: South roof
    power: sensor.inverter_power
    strings:
      - sensor.string_1_power
      - sensor.string_2_power
    string_max: 3000
    temperature: sensor.inverter_temperature
    battery_soc: sensor.battery_soc
    battery_power: sensor.battery_power
    battery_temperature: sensor.battery_temperature
    battery_capacity: 10
    limit: number.inverter_output_limit
  - name: Balcony
    power: sensor.balcony_power
    strings: [sensor.balcony_panel_power]
    switch: switch.balcony
heat_pump: sensor.heat_pump_power
consumers:
  - entity: sensor.washing_machine_power
    name: Washing machine
    icon: mdi:washing-machine
day_pv: sensor.pv_energy_today
day_home: sensor.home_energy_today
day_import: sensor.grid_import_today
day_export: sensor.grid_export_today
forecast:
  - sensor.forecast_today
  - sensor.forecast_tomorrow
savings_day: sensor.savings_today
savings_total: sensor.savings_total
extras:
  - entity: sensor.outside_temperature
    name: Outside
    icon: mdi:thermometer
```

#### General and live values

| Option | Meaning |
|---|---|
| `title` | Heading (default: "Photovoltaik") |
| `theme` | `dark` = always dark (default), `auto` = follows Home Assistant |
| `pv_power` / `pv_max` | Total PV power / maximum in W for the scale (default: 3000). Without `pv_power` the producers are added up |
| `home_power` | Home consumption (empty = calculated) |
| `grid_power` / `invert_grid` | Grid power, positive = import / `true` flips the sign |
| `battery_power` / `invert_battery` | Battery power, positive = discharging / `true` flips the sign, also for the producers |
| `battery_soc` | Total state of charge (empty = calculated from the producers, weighted by `battery_capacity`) |
| `battery_min` | State of charge in % at which the battery stops discharging (default 10), for the remaining time |
| `battery_restart` | State of charge in % from which it discharges again after being empty, e.g. 15 (empty = not shown) |
| `heat_pump` / `heat_pump_min` | Power of the heat pump, drawn as an outdoor unit below the house / power in W above which it counts as running (default 100). Up to that it only draws standby power, stays grey, the fan stands still and only a few slow dots run on its line |
| `heat_pump_heat` | Heat output of the heat pump (kW or W, not an energy counter in kWh). Colours the running unit from yellow over orange to red; without it the unit stays blue |
| `heat_pump_heat_low` / `heat_pump_heat_mid` / `heat_pump_heat_high` | Thresholds in kW: yellow up to (default 2) / orange at (default halfway) / red from (default 10) |
| `autarky` / `self_consumption` | Self-sufficiency in % / self-consumption as power (empty = calculated) |
| `extras` | Values at the top right: `entity`, `name`, `icon` |
| `show_kpis`, `show_inverters`, `show_history`, `show_balance`, `show_forecast`, `show_savings` | `false` hides the section |

#### Producers (`inverters`) and consumers (`consumers`)

| Option | Meaning |
|---|---|
| `name` / `power` | Name / output power of the inverter |
| `strings` / `string_max` | List of panel or string powers / maximum of each in W for the bar (default: 500) |
| `temperature` | Inverter temperature |
| `battery_soc` / `battery_power` / `battery_temperature` | State of charge, power and temperature of the battery on this inverter |
| `battery_capacity` | Battery size in kWh |
| `switch` / `limit` | On/off switch / output limit (`number` or `input_number`) |
| `consumers` | `entity`, `name`, `icon` – up to ten. The card shows the three with the highest power, the largest first, and next to them "Other": the house consumption minus these three (and minus `heat_pump`) |

#### Roof plan (`roof`, optional)

Without a roof plan the card arranges the modules by itself. With a plan every module sits where it really is, so you can watch shade move across the roof.
The roof is a grid: set how many fields it has, tap a field in the editor and assign a module. Fields without a module stay empty, so gaps look like they do on your roof. "Take modules from producers" gives you a start, the arrows move a module to the next field.

```yaml
roof:
  - {entity: sensor.string_1_power, name: top left, x: 0, y: 0}
  - {entity: sensor.string_2_power, name: bottom left, x: 0, y: 1}
  - {entity: sensor.balcony_panel_power, name: right, x: 3, y: 0}
roof_columns: 4   # fields 1 and 2 stay empty
roof_rows: 2
invert_sun: true
```

| Option | Meaning |
|---|---|
| `entity` | Power of the module or string, usually one from `strings`. Its `string_max` then also applies here |
| `name` | Shown in the producer instead of "Panel 1" (optional) |
| `x` / `y` | Field from the left / row from the top, whole numbers starting at 0 |
| `roof_columns` / `roof_rows` | Size of the grid (optional, otherwise it ends at the outermost module). Set next to `roof`, not inside it |
| `invert_sun` | `true` = the sun moves from right to left. Fits a south-facing roof seen from the garden, where west is on the left. Set next to `roof`, not inside it |

Only modules listed in the plan are drawn on the roof.

#### Daily values, forecast and savings

| Option | Meaning |
|---|---|
| `day_pv`, `day_home`, `day_import`, `day_export`, `day_charge`, `day_discharge` | Energy today: yield, consumption, import, export, battery charged and discharged |
| `month_pv` / `total_pv` | Yield this month / in total |
| `forecast` | List of daily forecasts, today first (up to 7) |
| `savings_total` | Total savings. The bars per day and month need long-term statistics for this sensor |
| `savings_day` / `savings_month` / `savings_rate` / `savings_average` | Savings today / this month / per hour / average per day |
| `payback` / `payback_days` / `payback_date` | Payback in % / days left / date |

Power may be in W, kW or MW, energy in Wh, kWh or MWh. The 24-hour history uses the statistics; sensors without statistics are read from the normal history.

### Second card: PV Detail Card

The same file also brings `pv-detail-card`. It shows the technology behind it: every panel on top, below it the inverters with efficiency and loss, then battery or metering plug, and the home at the bottom. The arrows show the current direction and get thicker with more power. On a phone everything stays side by side in a compact form; battery temperature and the cell difference are then in the details.
Tapping an inverter opens its energy balance, the loss per month, temperatures and more values.

![PV Detail Card](images/detail.webp)

<details><summary>On the phone</summary>

![PV Detail Card on the phone](images/detail-mobile.webp)

</details>

```yaml
type: custom:pv-detail-card
title: PV overview
grid_power: sensor.grid_power
devices:
  - name: Roof
    modules:
      - {name: top left, power: sensor.string_1_power, voltage: sensor.string_1_voltage, current: sensor.string_1_current}
      - {name: top right, power: sensor.string_2_power}
    power: sensor.inverter_ac_power
    temperature: sensor.inverter_temperature
    battery_soc: sensor.battery_soc
    battery_power: sensor.battery_power
    battery_capacity: 5.12
    pv_energy: sensor.pv_energy_total
    export_energy: sensor.ac_export_total
    import_energy: sensor.ac_import_total
  - name: Balcony
    modules:
      - {name: right, power: sensor.balcony_panel_power}
    power: sensor.balcony_plug_power
    switch: switch.balcony_plug
    pv_energy: sensor.balcony_pv_total
    export_energy: sensor.balcony_plug_total
```

| Option | Meaning |
|---|---|
| `title`, `theme`, `show_kpis` | Heading / `dark` or `auto` / `false` hides the key figures |
| `grid_power` / `invert_grid` | Power at the house meter, positive = import / flips the sign |
| `invert_battery` | `true` if your battery sensors report charging as positive |
| `devices` | List of inverters with the options below, plus `name` |
| `modules` | List of `name`, `power`, `voltage`, `current` |
| `power` / `invert_power` | AC output, negative = the device draws power / flips the sign. Behind a metering plug, use the plug's value |
| `temperature` / `inverter_power` | Inverter temperature / the output the inverter reports itself, only shown for comparison |
| `battery_soc`, `battery_power`, `battery_capacity` | State of charge, power (positive = discharging) and size in kWh |
| `battery_temp_min` / `battery_temp_max`, `cell_min` / `cell_max`, `battery_health` | Coldest and warmest cell, lowest and highest cell voltage, health |
| `switch`, `plug_temperature`, `plug_name` | Metering plug: on/off (display only), temperature and name |
| `pv_energy`, `export_energy`, `import_energy` | Total counters in kWh with long-term statistics: panel yield, delivered to the home, drawn from the home. They feed the balance and the losses |
| `problems` / `extras` | Warning sensors, shown when `on` / more values: `entity`, `name` |

**How the loss is calculated:** Live it is panels + battery − AC output. Over a period it is panels + drawn power − delivered power − what stayed in the battery (from the state of charge and `battery_capacity`), so it includes the devices' own use. Sensors that update at different times make the live value jump a little while clouds pass.
If a large counter briefly reports 0, Home Assistant counts its whole reading again; the card detects such jumps for counters above 100 kWh.

---

## Deutsch

Eine Karte für die ganze PV-Anlage in Home Assistant: animierter Energiefluss, Kennzahlen, Erzeuger mit Modulen und Speicher,
24-Stunden-Verlauf, Tagesbilanz, Prognose und Ersparnis. Alles lässt sich im Karteneditor einrichten.

![Tag](images/day.webp)

| Nacht | Helles Design | Handy |
|---|---|---|
| ![Nacht](images/night.webp) | ![Helles Design](images/light.webp) | ![Handy](images/mobile.webp) |

Die Bilder zeigen erfundene Beispieldaten.

### Was die Karte zeigt

- **Energiefluss:** Die Sonne wandert mit der Tageszeit über den Himmel, nachts erscheinen Mond und nächster Sonnenaufgang. Jedes Modul oder jeder String auf dem Dach leuchtet je nach Leistung: zartes Orange bei wenig Leistung, sattes Gelb ab 60 % des Maximums. Die Punkte zeigen, wohin der Strom fließt, und je mehr Leistung, desto mehr Punkte: Netz, Speicher und die drei größten von bis zu zehn Verbrauchern, der Rest steht als „Übriges“ da.
- **Woher der Strom kommt:** Unter dem Haus haben die Punkte die Farben der Quellen, aufgeteilt nach Leistung: Lila aus dem Netz, Gelb von der Sonne, Grün aus dem Speicher. Alle Verbraucher zeigen dieselbe Mischung, weil sich der Strom im Haus mischt. Lädt der Speicher, stehen gelbe Punkte für Strom von der Sonne und rote für Strom aus dem Netz.
- **Wärmepumpe (optional):** Ein Außengerät mit eigener Linie unter dem Haus. Der Lüfter dreht sich, solange sie läuft, bei mehr Leistung schneller. Bei den Verbrauchern taucht sie dann nicht mehr auf.
- **Mehrere Speicher:** Zwei bis vier Speicher stehen untereinander, jeder mit eigener Linie, Ladestand, Leistung und Größe. Die Karte nimmt sie aus den Erzeugern, extra einstellen muss man nichts. Ein einzelner Speicher behält das große Symbol, mehr als vier werden zu einem zusammengefasst.
- **Kennzahlen:** Ertrag gegen Prognose, Autarkie, Eigenverbrauch und heute gespart.
- **Restzeit des Speichers:** Wie lange der Speicher noch hält oder lädt: erst bis zum Minimum, dann bis zur Wiederanlauf-Grenze, dann bis 100 %. Gerechnet wird mit der mittleren Leistung der letzten zehn Minuten, beim Laden der letzten dreißig, es ist also eine Schätzung. Solange die Sonne scheint, folgt die Ladeleistung dabei dem Sonnenstand bis zum Untergang. Reicht das nicht, zeigt die Karte, wie voll der Speicher heute noch wird („heute bis ca. 85 %“). Jeder Speicher braucht dafür seine `battery_capacity`.
- **Erzeuger:** Beliebig viele Wechselrichter mit Leistung, Modulen, Temperatur und Speicher. Auf Wunsch mit Schalter und Schieberegler für die Ausgangsgrenze.
- **Verlauf:** Sonne, Haus und Speicher der letzten 24 Stunden, mit Werten beim Zeigen auf die Kurve.
- **Tagesbilanz:** Eigener Strom und Netzstrom, Einspeisung, Speicher geladen und entladen, Ertrag im Monat und gesamt.
- **Prognose:** Bis zu sieben Tage. Der Balken für heute füllt sich mit dem bisherigen Ertrag.
- **Ersparnis:** Balken nach Tagen oder Monaten, dazu die Amortisation in Prozent, Resttagen und Datum.

Tippen auf einen Wert öffnet die Details. Der Schalter fragt nach: Der erste Tipp zeigt „Ausschalten?“, erst der zweite schaltet.

Eine Datei ohne externe Bibliotheken, dunkel oder passend zum Home-Assistant-Design, auf Deutsch und Englisch. `prefers-reduced-motion` wird beachtet.

<!-- ha-marketplace:exclude-start -->

### Installation

[![Im Marketplace deines Home Assistant öffnen](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=pumabaer&repository=ha-pv-flow-card&category=plugin)

Der Knopf öffnet dieses Repository im Marketplace (ab Home Assistant 2026.11) oder in HACS (ältere Versionen). Der Marketplace braucht eine Verbindung zu GitHub, solange das Repository nicht im Katalog steht.

**Marketplace / HACS:** `https://github.com/pumabaer/ha-pv-flow-card` als benutzerdefiniertes Repository (Typ *Dashboard*) hinzufügen und installieren.

**Manuell:** `dist/pv-flow-card.js` nach `/config/www/` kopieren und als Dashboard-Ressource (`/local/pv-flow-card.js`, *JavaScript-Modul*) eintragen.

Danach die Seite neu laden.

<!-- ha-marketplace:exclude-end -->

### Konfiguration

Karte *PV Flow Card* im Dashboard hinzufügen und die Entitäten im Editor auswählen. In einer Abschnitte-Ansicht wirkt sie am besten in voller Breite.

![Editor](images/editor.webp)

Jedes Feld ist optional, Bereiche ohne Entitäten bleiben weg. Dasselbe in YAML:

```yaml
type: custom:pv-flow-card
title: Photovoltaik
pv_power: sensor.pv_leistung
pv_max: 9500
home_power: sensor.hausverbrauch
grid_power: sensor.netzleistung            # positiv = Bezug
battery_power: sensor.batterieleistung     # positiv = entlädt
inverters:
  - name: Dach Süd
    power: sensor.wechselrichter_leistung
    strings:
      - sensor.string_1_leistung
      - sensor.string_2_leistung
    string_max: 3000
    temperature: sensor.wechselrichter_temperatur
    battery_soc: sensor.batterie_ladestand
    battery_power: sensor.batterieleistung
    battery_temperature: sensor.batterie_temperatur
    battery_capacity: 10
    limit: number.wechselrichter_ausgangsgrenze
  - name: Balkon
    power: sensor.balkon_leistung
    strings: [sensor.balkon_modul_leistung]
    switch: switch.balkon
heat_pump: sensor.warmepumpe_leistung
consumers:
  - entity: sensor.waschmaschine_leistung
    name: Waschmaschine
    icon: mdi:washing-machine
day_pv: sensor.pv_ertrag_heute
day_home: sensor.verbrauch_heute
day_import: sensor.netzbezug_heute
day_export: sensor.einspeisung_heute
forecast:
  - sensor.prognose_heute
  - sensor.prognose_morgen
savings_day: sensor.ersparnis_heute
savings_total: sensor.ersparnis_gesamt
extras:
  - entity: sensor.aussentemperatur
    name: Außen
    icon: mdi:thermometer
```

#### Allgemein und Live-Werte

| Option | Bedeutung |
|---|---|
| `title` | Überschrift (Standard: „Photovoltaik“) |
| `theme` | `dark` = immer dunkel (Standard), `auto` = wie Home Assistant |
| `pv_power` / `pv_max` | PV-Leistung gesamt / Maximum in W für die Skala (Standard: 3000). Ohne `pv_power` werden die Erzeuger addiert |
| `home_power` | Hausverbrauch (leer = berechnet) |
| `grid_power` / `invert_grid` | Netzleistung, positiv = Bezug / `true` dreht das Vorzeichen um |
| `battery_power` / `invert_battery` | Batterieleistung, positiv = entlädt / `true` dreht das Vorzeichen um, auch bei den Erzeugern |
| `battery_soc` | Ladestand gesamt (leer = aus den Erzeugern berechnet, gewichtet nach `battery_capacity`) |
| `battery_min` | Ladestand in %, bei dem der Speicher aufhört zu entladen (Standard 10), für die Restzeit |
| `battery_restart` | Ladestand in %, ab dem er nach „leer“ wieder entlädt, z. B. 15 (leer = wird nicht angezeigt) |
| `heat_pump` / `heat_pump_min` | Leistung der Wärmepumpe, gezeichnet als Außengerät unter dem Haus / Leistung in W, ab der sie als laufend gilt (Standard 100). Bis dahin ist es nur Standby: Sie bleibt grau, der Lüfter steht und auf der Linie laufen nur wenige, langsame Punkte |
| `heat_pump_heat` | Heizleistung der Wärmepumpe (kW oder W, kein Energiezähler in kWh). Färbt das laufende Gerät von Gelb über Orange nach Rot; ohne diese Angabe bleibt es blau |
| `heat_pump_heat_low` / `heat_pump_heat_mid` / `heat_pump_heat_high` | Schwellwerte in kW: gelb bis (Standard 2) / orange bei (Standard: genau dazwischen) / rot ab (Standard 10) |
| `autarky` / `self_consumption` | Autarkie in % / Eigenverbrauch als Leistung (leer = berechnet) |
| `extras` | Werte oben rechts: `entity`, `name`, `icon` |
| `show_kpis`, `show_inverters`, `show_history`, `show_balance`, `show_forecast`, `show_savings` | `false` blendet den Bereich aus |

#### Erzeuger (`inverters`) und Verbraucher (`consumers`)

| Option | Bedeutung |
|---|---|
| `name` / `power` | Name / Ausgangsleistung des Wechselrichters |
| `strings` / `string_max` | Liste der Modul- oder Stringleistungen / Maximum je Eintrag in W für den Balken (Standard: 500) |
| `temperature` | Temperatur des Wechselrichters |
| `battery_soc` / `battery_power` / `battery_temperature` | Ladestand, Leistung und Temperatur des Speichers an diesem Wechselrichter |
| `battery_capacity` | Speichergröße in kWh |
| `switch` / `limit` | Schalter / Ausgangsgrenze (`number` oder `input_number`) |
| `consumers` | `entity`, `name`, `icon` – bis zu zehn. Die Karte zeigt die drei mit der höchsten Leistung, den größten zuerst, und daneben „Übriges“: den Hausverbrauch ohne diese drei (und ohne `heat_pump`) |

#### Dachplan (`roof`, optional)

Ohne Dachplan verteilt die Karte die Module selbst. Mit Dachplan sitzt jedes Modul an seinem echten Platz, so sieht man den Schatten über das Dach wandern.
Das Dach ist ein Raster: Anzahl der Felder einstellen, im Editor ein Feld antippen und ein Modul zuweisen. Felder ohne Modul bleiben leer, so sehen Lücken aus wie auf dem echten Dach. „Module aus Erzeugern übernehmen“ gibt eine Vorlage, mit den Pfeilen rückt ein Modul ein Feld weiter.

```yaml
roof:
  - {entity: sensor.string_1_leistung, name: oben links, x: 0, y: 0}
  - {entity: sensor.string_2_leistung, name: unten links, x: 0, y: 1}
  - {entity: sensor.balkon_modul_leistung, name: rechts, x: 3, y: 0}
roof_columns: 4   # Feld 1 und 2 bleiben leer
roof_rows: 2
invert_sun: true
```

| Option | Bedeutung |
|---|---|
| `entity` | Leistung des Moduls oder Strings, normalerweise eine aus `strings`. Deren `string_max` gilt dann auch hier |
| `name` | Steht beim Erzeuger statt „Modul 1“ (optional) |
| `x` / `y` | Feld von links / Reihe von oben, ganze Zahlen ab 0 |
| `roof_columns` / `roof_rows` | Größe des Rasters (optional, sonst endet es am äußersten Modul). Steht neben `roof`, nicht darin |
| `invert_sun` | `true` = die Sonne läuft von rechts nach links. Passt zu einem Süddach vom Garten aus gesehen, dort ist links Westen. Steht neben `roof`, nicht darin |

Auf dem Dach erscheinen nur die Module aus dem Plan.

#### Tageswerte, Prognose und Ersparnis

| Option | Bedeutung |
|---|---|
| `day_pv`, `day_home`, `day_import`, `day_export`, `day_charge`, `day_discharge` | Energie heute: Ertrag, Verbrauch, Bezug, Einspeisung, Speicher geladen und entladen |
| `month_pv` / `total_pv` | Ertrag im Monat / gesamt |
| `forecast` | Liste der Tagesprognosen, heute zuerst (bis zu 7) |
| `savings_total` | Ersparnis gesamt. Die Balken nach Tagen und Monaten brauchen für diesen Sensor Langzeitstatistik |
| `savings_day` / `savings_month` / `savings_rate` / `savings_average` | Ersparnis heute / im Monat / pro Stunde / Schnitt pro Tag |
| `payback` / `payback_days` / `payback_date` | Amortisation in % / Resttage / Datum |

Leistungen dürfen in W, kW oder MW kommen, Energien in Wh, kWh oder MWh. Der 24-Stunden-Verlauf nutzt die Statistik; Sensoren ohne Statistik kommen aus dem normalen Verlauf.

### Zweite Karte: PV Detail Card

In derselben Datei steckt auch `pv-detail-card`. Sie zeigt die Technik dahinter: oben jedes Modul einzeln, darunter die Wechselrichter mit Wirkungsgrad und Verlust, dann Speicher oder Messdose und ganz unten das Haus. Die Pfeile zeigen die aktuelle Richtung und werden mit mehr Leistung dicker. Auf dem Handy bleibt alles kompakt nebeneinander; Speichertemperatur und der Abstand der Zellspannungen stehen dann in den Details.
Ein Tipp auf einen Wechselrichter öffnet Energiebilanz, Verlust je Monat, Temperaturen und weitere Werte.

![PV Detail Card](images/detail.webp)

<details><summary>Auf dem Handy</summary>

![PV Detail Card auf dem Handy](images/detail-mobile.webp)

</details>

```yaml
type: custom:pv-detail-card
title: PV Übersicht
grid_power: sensor.netzleistung
devices:
  - name: Dach
    modules:
      - {name: oben links, power: sensor.string_1_power, voltage: sensor.string_1_voltage, current: sensor.string_1_current}
      - {name: oben rechts, power: sensor.string_2_power}
    power: sensor.inverter_ac_power
    temperature: sensor.inverter_temperature
    battery_soc: sensor.battery_soc
    battery_power: sensor.battery_power
    battery_capacity: 5.12
    pv_energy: sensor.pv_energy_total
    export_energy: sensor.ac_export_total
    import_energy: sensor.ac_import_total
  - name: Balkon
    modules:
      - {name: rechts, power: sensor.balcony_panel_power}
    power: sensor.balcony_plug_power
    switch: switch.balcony_plug
    pv_energy: sensor.balcony_pv_total
    export_energy: sensor.balcony_plug_total
```

| Option | Bedeutung |
|---|---|
| `title`, `theme`, `show_kpis` | Überschrift / `dark` oder `auto` / `false` blendet die Kennzahlen aus |
| `grid_power` / `invert_grid` | Leistung am Hauszähler, positiv = Bezug / dreht das Vorzeichen um |
| `invert_battery` | `true`, wenn deine Batteriesensoren beim Laden positiv sind |
| `devices` | Liste der Wechselrichter mit den Optionen darunter, dazu `name` |
| `modules` | Liste aus `name`, `power`, `voltage`, `current` |
| `power` / `invert_power` | AC-Ausgang, negativ = das Gerät zieht Strom / dreht das Vorzeichen um. Hinter einer Messdose am besten deren Wert nehmen |
| `temperature` / `inverter_power` | Temperatur des Wechselrichters / sein selbst gemeldeter Ausgang, nur zum Vergleich |
| `battery_soc`, `battery_power`, `battery_capacity` | Ladestand, Leistung (positiv = entlädt) und Größe in kWh |
| `battery_temp_min` / `battery_temp_max`, `cell_min` / `cell_max`, `battery_health` | Kälteste und wärmste Zelle, kleinste und größte Zellspannung, Gesundheit |
| `switch`, `plug_temperature`, `plug_name` | Messdose: an/aus (nur Anzeige), Temperatur und Name |
| `pv_energy`, `export_energy`, `import_energy` | Gesamtzähler in kWh mit Langzeitstatistik: Ertrag der Module, ins Haus abgegeben, aus dem Haus bezogen. Daraus entstehen Bilanz und Verluste |
| `problems` / `extras` | Warnmelder, erscheinen bei `on` / weitere Werte: `entity`, `name` |

**So entsteht der Verlust:** Live ist er Module + Speicher − AC-Ausgang. Über einen Zeitraum ist er Module + bezogener Strom − abgegebener Strom − was im Speicher geblieben ist (aus Ladestand und `battery_capacity`), der Eigenverbrauch der Geräte steckt also mit drin. Weil Sensoren zu verschiedenen Zeiten melden, schwankt der Live-Wert bei ziehenden Wolken etwas.
Meldet ein großer Zähler kurz 0, zählt Home Assistant seinen ganzen Stand noch einmal; bei Zählern über 100 kWh erkennt die Karte solche Sprünge.
