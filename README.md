# Tank level card

Carte Lovelace (sans dépendance) pour un capteur de niveau de cuve à fuel ou à mazout : réservoir animé, pourcentage, profondeur, alarmes niveau bas et haut, batterie. Les entités de l'appareil sont détectées automatiquement.

## Installation (HACS)

1. HACS, menu ⋮, **Custom repositories**.
2. Ajouter l'URL de ce dépôt, catégorie **Dashboard**.
3. Installer **Tank level card**, puis recharger le navigateur (vider le cache si besoin).
4. Sur un dashboard : **Add card**, choisir **Tank level card**. Aucun YAML nécessaire.

HACS copie le fichier, déclare la ressource JavaScript et gère les mises à jour.

## Configuration

Minimale, tout est détecté seul :

```yaml
type: custom:tank-level-card
```

Paramètres facultatifs : `name`, `layout` (`full` ou `compact`), et pour forcer une entité : `level`, `depth`, `low`, `high`, `battery`. `min` et `max` désignent des entités `number` (seuils) affichées comme repères sur le réservoir. Tout se règle aussi dans l'éditeur visuel.

## Détection automatique

La carte cherche un appareil dont le **modèle** est `TANK-LEVEL-C6` (ou dont le nom contient `tank-level-c6`), puis ses entités d'après la fin de leur nom :

| Entité | Nom se terminant par |
|---|---|
| Niveau en % | `Level` |
| Profondeur en mm | `Depth` |
| Alarme niveau bas | `Low level` |
| Alarme niveau haut | `High level` |
| Batterie en % | `Battery` ou `Batterie` |

## Appareil ESPHome fourni en exemple

`esphome/cuve-a-mazout.yaml` : ESP32-C6 (DFRobot Beetle) et module ultrason JSN-SR04T ou AJ-SR04M, Wi-Fi, veille profonde, mode maintenance. Il déclare le projet `bethebiz.TANK-LEVEL-C6` (le modèle vu par HA) et nomme ses entités comme ci-dessus, donc la carte le reconnaît sans réglage.

À préparer côté HA : un helper « Toggle » `input_boolean.cuve_maintenance`, et dans `secrets.yaml` : `wifi_ssid`, `wifi_password`, `cuve_api_key`.
