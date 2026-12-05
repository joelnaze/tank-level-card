# Tank level card

Carte Lovelace (sans dépendance) pour un capteur de niveau de cuve à fuel ou à mazout : réservoir animé (rectangulaire, cylindrique vertical ou couché), pourcentage, profondeur, alarmes niveau bas et haut, défaut capteur, ancienneté de la mesure, batterie et interrupteur de maintenance discret. Les entités de l'appareil sont détectées automatiquement.

## Installation

Marketplace de Home Assistant (ou HACS) : ajouter ce dépôt par son lien GitHub (le dépôt doit être public), type **Dashboard**. Puis sur un dashboard : **Add card**, **Tank level card**. Aucun YAML nécessaire.

## Configuration

Minimale, tout est détecté seul :

```yaml
type: custom:tank-level-card
```

Paramètres facultatifs, tous réglables dans l'éditeur visuel :

| Paramètre | Rôle |
|---|---|
| `name` | Titre de la carte |
| `layout` | `full` ou `compact` (réservoir et batterie seulement ; un clic sur la carte la déplie en version complète, un second clic la replie) |
| `shape` | `rectangle`, `cylinder_vertical` ou `cylinder_horizontal` (cuve couchée). Si absent, lu sur l'entité « Shape » de l'appareil |
| `stale_hours` | Au-delà, la mesure est jugée ancienne (13 h par défaut, pour un réveil toutes les 6 h) |
| `maintenance` | `input_boolean` ou `switch` du mode maintenance (`input_boolean.cuve_maintenance` par défaut). Affiche une petite icône clé à molette discrète dans le coin de la carte (orange quand la maintenance est activée) |
| `level`, `depth`, `low`, `high`, `fault`, `battery` | Forcer une entité |
| `min`, `max` | Entités `number` des seuils, affichées comme repères sur le réservoir |

## Niveau en volume et forme de la cuve

Le niveau (`level`) est un niveau en **volume**. Pour une cuve rectangulaire ou un cylindre vertical, il est proportionnel à la hauteur de liquide. Pour un **cylindre couché**, il ne l'est pas (25 % du volume correspond à environ 30 % de la hauteur) : le firmware convertit la hauteur mesurée en volume, et la carte redessine la hauteur de liquide à partir du volume, avec des graduations placées au bon endroit.

## États affichés

| Situation | Affichage |
|---|---|
| Valeur et alarmes normales | Normal |
| Alarme bas ou haut | Niveau bas, Niveau haut (le réservoir clignote) |
| `Sensor fault` actif | Capteur en défaut, dernier niveau valide atténué |
| Dernière mesure plus vieille que `stale_hours` | Mesure ancienne (durée), niveau atténué |
| Aucune valeur disponible | Pas de mesure |

## Détection automatique

La carte cherche un appareil dont le **modèle** est `TANK-LEVEL-C6` (ou dont le nom contient `tank-level-c6`), puis ses entités d'après la fin de leur nom :

| Entité | Nom se terminant par |
|---|---|
| Niveau en % (volume) | `Level` |
| Profondeur en mm | `Depth` |
| Alarme niveau bas | `Low level` |
| Alarme niveau haut | `High level` |
| Défaut capteur | `Sensor fault` ou `Défaut` |
| Forme de la cuve | `Shape` ou `Forme` |
| Batterie en % | `Battery` ou `Batterie` |

## Appareil ESPHome fourni en exemple

`esphome/cuve-a-mazout.yaml` : ESP32-C6 (DFRobot Beetle) et module ultrason JSN-SR04T ou AJ-SR04M, Wi-Fi, veille profonde, mode maintenance. Il déclare le projet `bethebiz.TANK-LEVEL-C6` (le modèle vu par HA) et nomme ses entités comme ci-dessus, donc la carte le reconnaît sans réglage.

À régler dans les `substitutions` : `forme_cuve`, `distance_vide_cm`, `distance_pleine_cm` (pour un cylindre, leur différence est le diamètre intérieur), `distance_min_cm`, `distance_max_cm`, `capacite_litres`.

### Erreurs de mesure

- Médiane de 9 mesures, qui élimine les valeurs isolées.
- Mesures hors plage écartées : zone aveugle du module, 0 (pas d'écho), échos au-delà du fond de la cuve.
- Sans mesure valide dans les 15 s (capteur absent, débranché, aberrant), l'entité `Sensor fault` passe à ON, les dernières valeurs valides restent dans HA, et l'ESP se rendort normalement.
- Pull-down sur la broche d'écho : sans capteur branché, la mesure expire proprement au lieu de produire des échos fantômes.

### Tester sans capteur

Activer le helper de maintenance (l'ESP reste éveillé), puis l'interrupteur **Simulation** et régler **Distance simulée** : les valeurs sont injectées comme une vraie mesure, ce qui permet de voir réagir la carte, les alarmes et la forme choisie. La simulation est volontairement éteinte à chaque redémarrage, donc elle ne peut pas fausser les mesures réelles une fois la maintenance terminée.

À préparer côté HA : un helper « Toggle » `input_boolean.cuve_maintenance`, et dans `secrets.yaml` : `wifi_ssid`, `wifi_password`, `cuve_api_key`.
