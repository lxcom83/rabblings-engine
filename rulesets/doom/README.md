# Doom rulesets

- `rules.yaml`: the player's size and speeds, the menus (as the game's own picture names), the order of the maps (Doom II and Doom, with the secret maps) and where the status bar's numbers sit.
- `things.yaml`: every thing a map places, by its thing number: which sprite it uses, its size, its kind, and what a pickup gives.

A mod changes an entry by its id, for example:

```yaml
things:
  - {id: 2012, health: 50}     # medikits give 50
```
