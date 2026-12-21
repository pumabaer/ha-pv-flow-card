# PV Flow Card

Eine Karte für Home Assistant, die eine ganze PV-Anlage zeigt: Energiefluss, Kennzahlen, Erzeuger mit Modulen und Speicher, 24-Stunden-Verlauf, Tagesbilanz, Prognose und Ersparnis. Alles lässt sich im UI-Editor einstellen (Deutsch und Englisch).

## Installation

1. `dist/pv-flow-card.js` nach `/config/www/` kopieren.
2. Unter **Einstellungen → Dashboards → Ressourcen** `/local/pv-flow-card.js?v=2026.12.0` als JavaScript-Modul eintragen. Nach jedem Update die Zahl hinter `?v=` erhöhen.
3. Im Dashboard die Karte **PV Flow Card** hinzufügen und die Entitäten auswählen.

## Beispiel

Jedes Feld ist optional. Bereiche ohne Entitäten bleiben weg.

```yaml
type: custom:pv-flow-card
title: Photovoltaik
theme: dark            # dark = immer dunkel, auto = wie Home Assistant
pv_power: sensor.pv_power
pv_max: 3000
home_power: sensor.home_power
grid_power: sensor.grid_power        # positiv = Bezug, sonst invert_grid: true
battery_power: sensor.battery_power  # positiv = entlädt, sonst invert_battery: true
inverters:
  - name: Dach
    power: sensor.inverter_power
    strings: [sensor.string_1_power, sensor.string_2_power]
    string_max: 500
    temperature: sensor.inverter_temperature
    battery_soc: sensor.battery_soc
    battery_power: sensor.battery_power
    battery_temperature: sensor.battery_temperature
    battery_capacity: 5
    switch: switch.inverter
    limit: number.inverter_output_limit
consumers:
  - {entity: sensor.heat_pump_power, name: Wärmepumpe, icon: mdi:heat-pump}
day_pv: sensor.pv_energy_today
day_home: sensor.home_energy_today
day_import: sensor.grid_import_today
day_export: sensor.grid_export_today
forecast: [sensor.forecast_today, sensor.forecast_tomorrow]   # bis zu 7 Tage
savings_day: sensor.savings_today
savings_total: sensor.savings_total
payback: sensor.payback_percent
```

- Schalter fragen nach: Der erste Tipp zeigt „Ausschalten?“, erst der zweite schaltet.
- Autarkie, Eigenverbrauch und Gesamt-Ladestand werden berechnet, wenn keine Entität gewählt ist.
- Der Verlauf nutzt die Langzeitstatistik. Sensoren ohne Statistik kommen aus dem normalen Verlauf.
- Mit `show_kpis`, `show_inverters`, `show_history`, `show_balance`, `show_forecast` und `show_savings` (`false`) lassen sich Bereiche ausblenden.
