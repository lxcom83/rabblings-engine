// Realms of Arkania — sub-class auto-level driver + ruleset data (rabblings engine).
// Lets a player pick a specialised build per hero and have level-ups run automatically
// (attribute, negative traits, life/astral split, skill focus) with no Advanced-Mode point-spending.
// DATA mirrors claude/realms-of-arkania-subclasses.yaml (the canonical, modder-editable ruleset).
// Works in the browser (window.ROA2SUBCLASS) and in node.
(function(root){
'use strict';
const DATA={
 "version": "1.0",
 "ruleset_base": "dsa3_star_trail",
 "presets_per_archetype": 4,
 "auto_level": true,
 "archetypes": {
  "warrior": {
   "base_visual": "unit_warrior",
   "classic": {
    "name": "Classic Warrior",
    "tint": "#FFFFFF",
    "priority_attributes": [
     "KK",
     "MU",
     "GE"
    ],
    "level_up_focus": [
     "swords",
     "axes_maces",
     "polearms",
     "tactics",
     "treat_wounds"
    ]
   },
   "subclasses": {
    "phalanx_guardian": {
     "name": "Phalanx Guardian",
     "tint": "#4A6B82",
     "priority_attributes": [
      "KK",
      "FF",
      "MU"
     ],
     "negative_trait_caps": {
      "violent_temper": 3
     },
     "hp_ae_bias": "max_lp",
     "level_up_focus": [
      "polearms",
      "tactics",
      "treat_wounds",
      "self_control",
      "body_control"
     ]
    },
    "swordmaster": {
     "name": "Swordmaster",
     "tint": "#C0C0C0",
     "priority_attributes": [
      "GE",
      "MU",
      "IN"
     ],
     "hp_ae_bias": "balanced_lp",
     "level_up_focus": [
      "swords",
      "pointed_weapons",
      "acrobatics",
      "perception",
      "body_control"
     ]
    },
    "vanguard_halberdier": {
     "name": "Vanguard Halberdier",
     "tint": "#8B2635",
     "priority_attributes": [
      "KK",
      "MU",
      "GE"
     ],
     "negative_trait_caps": {
      "violent_temper": 7
     },
     "hp_ae_bias": "max_lp",
     "level_up_focus": [
      "two_handed",
      "axes_maces",
      "intimidate",
      "blacksmithing",
      "self_control"
     ]
    }
   }
  },
  "thorwalian": {
   "base_visual": "unit_thorwalian",
   "classic": {
    "name": "Classic Thorwalian",
    "tint": "#FFFFFF",
    "priority_attributes": [
     "KK",
     "MU",
     "GE"
    ],
    "level_up_focus": [
     "axes_maces",
     "cutting_weapons",
     "sail",
     "carouse",
     "swim"
    ]
   },
   "subclasses": {
    "sea_reaver": {
     "name": "Sea Reaver",
     "tint": "#2E6F7E",
     "priority_attributes": [
      "GE",
      "IN",
      "KK"
     ],
     "negative_trait_caps": {
      "avarice": 7,
      "curiosity": 6
     },
     "level_up_focus": [
      "cutting_weapons",
      "thrown_weapons",
      "swim",
      "orientation",
      "perception"
     ]
    },
    "ulfhednar": {
     "name": "Ulfhednar",
     "tint": "#5C3A21",
     "priority_attributes": [
      "MU",
      "KK",
      "GE"
     ],
     "negative_trait_caps": {
      "violent_temper": 7,
      "superstition": 7
     },
     "hp_ae_bias": "max_lp",
     "level_up_focus": [
      "two_handed",
      "unarmed",
      "intimidate",
      "survival",
      "self_control"
     ]
    },
    "swafnir_skald": {
     "name": "Swafnir Skald",
     "tint": "#3B5998",
     "priority_attributes": [
      "CH",
      "MU",
      "KL"
     ],
     "level_up_focus": [
      "axes_maces",
      "music",
      "legends_lore",
      "carouse",
      "human_nature"
     ]
    }
   }
  },
  "dwarf": {
   "base_visual": "unit_dwarf",
   "classic": {
    "name": "Classic Dwarf",
    "tint": "#FFFFFF",
    "priority_attributes": [
     "KK",
     "FF",
     "KL"
    ],
    "level_up_focus": [
     "axes_maces",
     "blacksmithing",
     "lockpicking",
     "disarm_traps",
     "orientation"
    ]
   },
   "subclasses": {
    "tunnel_warden": {
     "name": "Tunnel Warden",
     "tint": "#556B2F",
     "priority_attributes": [
      "FF",
      "IN",
      "MU"
     ],
     "negative_trait_caps": {
      "claustrophobia": 2
     },
     "level_up_focus": [
      "missile_weapons",
      "lockpicking",
      "disarm_traps",
      "orientation",
      "perception"
     ]
    },
    "runesmith": {
     "name": "Runesmith",
     "tint": "#B8860B",
     "priority_attributes": [
      "KL",
      "FF",
      "IN"
     ],
     "negative_trait_caps": {
      "curiosity": 7
     },
     "level_up_focus": [
      "alchemy",
      "blacksmithing",
      "arcane_lore",
      "ancient_tongues",
      "read_write"
     ]
    },
    "ironbreaker": {
     "name": "Ironbreaker",
     "tint": "#4A4A4A",
     "priority_attributes": [
      "KK",
      "MU",
      "FF"
     ],
     "hp_ae_bias": "max_lp",
     "level_up_focus": [
      "axes_maces",
      "tactics",
      "treat_wounds",
      "self_control",
      "blacksmithing"
     ]
    }
   }
  },
  "hunter": {
   "base_visual": "unit_hunter",
   "classic": {
    "name": "Classic Hunter",
    "tint": "#FFFFFF",
    "priority_attributes": [
     "IN",
     "GE",
     "FF"
    ],
    "level_up_focus": [
     "missile_weapons",
     "track",
     "animal_lore",
     "survival",
     "hide"
    ]
   },
   "subclasses": {
    "bounty_stalker": {
     "name": "Bounty Stalker",
     "tint": "#4B3621",
     "priority_attributes": [
      "MU",
      "IN",
      "FF"
     ],
     "level_up_focus": [
      "missile_weapons",
      "track",
      "streetwise",
      "perception",
      "haggle"
     ]
    },
    "herbalist_warden": {
     "name": "Herbalist Warden",
     "tint": "#3A5F0B",
     "priority_attributes": [
      "KL",
      "IN",
      "FF"
     ],
     "level_up_focus": [
      "herb_lore",
      "treat_poison",
      "treat_disease",
      "animal_lore",
      "survival"
     ]
    },
    "beastmaster_tracker": {
     "name": "Beastmaster Tracker",
     "tint": "#8B5A2B",
     "priority_attributes": [
      "GE",
      "IN",
      "KK"
     ],
     "level_up_focus": [
      "polearms",
      "missile_weapons",
      "animal_lore",
      "hide",
      "stealth"
     ]
    }
   }
  },
  "rogue": {
   "base_visual": "unit_rogue",
   "classic": {
    "name": "Classic Rogue",
    "tint": "#FFFFFF",
    "priority_attributes": [
     "GE",
     "FF",
     "CH"
    ],
    "level_up_focus": [
     "lockpicking",
     "pickpocket",
     "stealth",
     "hide",
     "pointed_weapons"
    ]
   },
   "subclasses": {
    "shadow_cutthroat": {
     "name": "Shadow Cutthroat",
     "tint": "#2B2B36",
     "priority_attributes": [
      "GE",
      "MU",
      "IN"
     ],
     "level_up_focus": [
      "pointed_weapons",
      "stealth",
      "hide",
      "acrobatics",
      "perception"
     ]
    },
    "guild_broker": {
     "name": "Guild Broker",
     "tint": "#6A325C",
     "priority_attributes": [
      "CH",
      "KL",
      "IN"
     ],
     "negative_trait_caps": {
      "avarice": 8,
      "curiosity": 7
     },
     "level_up_focus": [
      "haggle",
      "seduce",
      "fast_talk",
      "streetwise",
      "read_write"
     ]
    },
    "tomb_dungeoneer": {
     "name": "Tomb Dungeoneer",
     "tint": "#70543E",
     "priority_attributes": [
      "FF",
      "KL",
      "IN"
     ],
     "negative_trait_caps": {
      "curiosity": 8,
      "claustrophobia": 3
     },
     "level_up_focus": [
      "lockpicking",
      "disarm_traps",
      "climbing",
      "arcane_lore",
      "orientation"
     ]
    }
   }
  },
  "jester": {
   "base_visual": "unit_jester",
   "classic": {
    "name": "Classic Jester",
    "tint": "#FFFFFF",
    "priority_attributes": [
     "CH",
     "GE",
     "FF"
    ],
    "level_up_focus": [
     "acrobatics",
     "sleight_of_hand",
     "music",
     "dance",
     "fast_talk"
    ]
   },
   "subclasses": {
    "blade_dancer": {
     "name": "Blade Dancer",
     "tint": "#A83246",
     "priority_attributes": [
      "GE",
      "FF",
      "MU"
     ],
     "level_up_focus": [
      "swords",
      "thrown_weapons",
      "acrobatics",
      "sleight_of_hand",
      "body_control"
     ]
    },
    "hedge_minstrel": {
     "name": "Hedge Minstrel",
     "tint": "#2E7D5B",
     "priority_attributes": [
      "CH",
      "KL",
      "IN"
     ],
     "negative_trait_caps": {
      "superstition": 4
     },
     "level_up_focus": [
      "music",
      "dance",
      "legends_lore",
      "tongues",
      "human_nature"
     ]
    },
    "street_saboteur": {
     "name": "Street Saboteur",
     "tint": "#594A3C",
     "priority_attributes": [
      "FF",
      "IN",
      "GE"
     ],
     "level_up_focus": [
      "alchemy",
      "thrown_weapons",
      "stealth",
      "fast_talk",
      "pickpocket"
     ]
    }
   }
  },
  "magician": {
   "base_visual": "unit_magician",
   "classic": {
    "name": "Classic Magician",
    "tint": "#FFFFFF",
    "priority_attributes": [
     "KL",
     "MU",
     "IN"
    ],
    "hp_ae_bias": "max_ae",
    "level_up_focus": [
     "arcane_lore",
     "alchemy",
     "read_write",
     "spell_combat",
     "spell_clairvoyance"
    ]
   },
   "subclasses": {
    "battle_mage": {
     "name": "Battle Mage",
     "tint": "#9E2A2B",
     "priority_attributes": [
      "MU",
      "KL",
      "KK"
     ],
     "hp_ae_bias": "balanced_lp_ae",
     "level_up_focus": [
      "spell_combat",
      "spell_transformation",
      "polearms",
      "tactics",
      "treat_wounds"
     ]
    },
    "archivist": {
     "name": "Archivist",
     "tint": "#274C77",
     "priority_attributes": [
      "KL",
      "IN",
      "MU"
     ],
     "negative_trait_caps": {
      "curiosity": 8
     },
     "hp_ae_bias": "max_ae",
     "level_up_focus": [
      "arcane_lore",
      "legends_lore",
      "ancient_tongues",
      "read_write",
      "spell_clairvoyance"
     ]
    },
    "demonologist": {
     "name": "Demonologist",
     "tint": "#3B2A4A",
     "priority_attributes": [
      "KL",
      "MU",
      "CH"
     ],
     "negative_trait_caps": {
      "curiosity": 7,
      "superstition": 6,
      "necrophobia": 4
     },
     "hp_ae_bias": "max_ae",
     "level_up_focus": [
      "spell_summon",
      "spell_combat",
      "arcane_lore",
      "ancient_tongues",
      "self_control"
     ]
    }
   }
  },
  "druid": {
   "base_visual": "unit_druid",
   "classic": {
    "name": "Classic Druid",
    "tint": "#FFFFFF",
    "priority_attributes": [
     "KL",
     "MU",
     "IN"
    ],
    "hp_ae_bias": "balanced_lp_ae",
    "level_up_focus": [
     "spell_nature",
     "animal_lore",
     "herb_lore",
     "survival",
     "treat_wounds"
    ]
   },
   "subclasses": {
    "blight_hexer": {
     "name": "Blight Hexer",
     "tint": "#4B3B5A",
     "priority_attributes": [
      "KL",
      "CH",
      "MU"
     ],
     "negative_trait_caps": {
      "superstition": 6
     },
     "hp_ae_bias": "max_ae",
     "level_up_focus": [
      "spell_curse",
      "spell_clairvoyance",
      "human_nature",
      "intimidate",
      "self_control"
     ]
    },
    "grove_keeper": {
     "name": "Grove Keeper",
     "tint": "#3A6B4A",
     "priority_attributes": [
      "IN",
      "KL",
      "CH"
     ],
     "hp_ae_bias": "balanced_lp_ae",
     "level_up_focus": [
      "spell_healing",
      "herb_lore",
      "treat_wounds",
      "treat_poison",
      "animal_lore"
     ]
    },
    "elemental_earth_shaper": {
     "name": "Elemental Earth-Shaper",
     "tint": "#7A6A4A",
     "priority_attributes": [
      "MU",
      "KK",
      "KL"
     ],
     "hp_ae_bias": "balanced_lp_ae",
     "level_up_focus": [
      "spell_elemental",
      "spell_combat",
      "survival",
      "orientation",
      "body_control"
     ]
    }
   }
  },
  "warlock": {
   "base_visual": "unit_warlock",
   "classic": {
    "name": "Classic Warlock",
    "tint": "#FFFFFF",
    "priority_attributes": [
     "CH",
     "KL",
     "IN"
    ],
    "hp_ae_bias": "balanced_lp_ae",
    "level_up_focus": [
     "spell_curse",
     "human_nature",
     "fast_talk",
     "alchemy",
     "arcane_lore"
    ]
   },
   "subclasses": {
    "night_covenist": {
     "name": "Night Covenist",
     "tint": "#6A2E6A",
     "priority_attributes": [
      "CH",
      "IN",
      "KL"
     ],
     "negative_trait_caps": {
      "curiosity": 6
     },
     "hp_ae_bias": "max_ae",
     "level_up_focus": [
      "seduce",
      "fast_talk",
      "human_nature",
      "spell_clairvoyance",
      "dance"
     ]
    },
    "swamp_alchemist": {
     "name": "Swamp Alchemist",
     "tint": "#4A5A2E",
     "priority_attributes": [
      "KL",
      "FF",
      "IN"
     ],
     "hp_ae_bias": "balanced_lp_ae",
     "level_up_focus": [
      "alchemy",
      "treat_poison",
      "herb_lore",
      "spell_transformation",
      "read_write"
     ]
    },
    "raven_hex_slinger": {
     "name": "Raven Hex-Slinger",
     "tint": "#2E2E3A",
     "priority_attributes": [
      "GE",
      "CH",
      "MU"
     ],
     "hp_ae_bias": "balanced_lp_ae",
     "level_up_focus": [
      "spell_curse",
      "thrown_weapons",
      "acrobatics",
      "stealth",
      "perception"
     ]
    }
   }
  },
  "green_elf": {
   "base_visual": "unit_green_elf",
   "classic": {
    "name": "Classic Green Elf",
    "tint": "#FFFFFF",
    "priority_attributes": [
     "GE",
     "IN",
     "FF"
    ],
    "hp_ae_bias": "balanced_lp_ae",
    "level_up_focus": [
     "missile_weapons",
     "track",
     "animal_lore",
     "survival",
     "spell_nature"
    ]
   },
   "subclasses": {
    "canopy_sniper": {
     "name": "Canopy Sniper",
     "tint": "#3A5F2E",
     "priority_attributes": [
      "FF",
      "GE",
      "IN"
     ],
     "negative_trait_caps": {
      "acrophobia": 2
     },
     "level_up_focus": [
      "missile_weapons",
      "perception",
      "hide",
      "stealth",
      "body_control"
     ]
    },
    "sylvan_singer": {
     "name": "Sylvan Singer",
     "tint": "#5A8B6A",
     "priority_attributes": [
      "CH",
      "IN",
      "KL"
     ],
     "hp_ae_bias": "max_ae",
     "level_up_focus": [
      "spell_healing",
      "music",
      "animal_lore",
      "herb_lore",
      "human_nature"
     ]
    },
    "briar_warden": {
     "name": "Briar Warden",
     "tint": "#4A6B3A",
     "priority_attributes": [
      "GE",
      "MU",
      "KL"
     ],
     "hp_ae_bias": "balanced_lp_ae",
     "level_up_focus": [
      "pointed_weapons",
      "spell_nature",
      "spell_combat",
      "acrobatics",
      "survival"
     ]
    }
   }
  },
  "ice_elf": {
   "base_visual": "unit_ice_elf",
   "classic": {
    "name": "Classic Ice Elf",
    "tint": "#FFFFFF",
    "priority_attributes": [
     "GE",
     "IN",
     "KK"
    ],
    "hp_ae_bias": "balanced_lp_ae",
    "level_up_focus": [
     "missile_weapons",
     "survival",
     "swim",
     "orientation",
     "spell_elemental"
    ]
   },
   "subclasses": {
    "glacier_lancer": {
     "name": "Glacier Lancer",
     "tint": "#6A9BB8",
     "priority_attributes": [
      "GE",
      "KK",
      "MU"
     ],
     "level_up_focus": [
      "polearms",
      "thrown_weapons",
      "acrobatics",
      "body_control",
      "survival"
     ]
    },
    "frost_seer": {
     "name": "Frost Seer",
     "tint": "#9BC7E0",
     "priority_attributes": [
      "KL",
      "IN",
      "MU"
     ],
     "hp_ae_bias": "max_ae",
     "level_up_focus": [
      "spell_elemental",
      "spell_combat",
      "arcane_lore",
      "self_control",
      "perception"
     ]
    },
    "tundra_stalker": {
     "name": "Tundra Stalker",
     "tint": "#5A7A8B",
     "priority_attributes": [
      "IN",
      "GE",
      "FF"
     ],
     "level_up_focus": [
      "missile_weapons",
      "track",
      "hide",
      "survival",
      "animal_lore"
     ]
    }
   }
  },
  "silvan_elf": {
   "base_visual": "unit_silvan_elf",
   "classic": {
    "name": "Classic Silvan Elf",
    "tint": "#FFFFFF",
    "priority_attributes": [
     "GE",
     "CH",
     "IN"
    ],
    "hp_ae_bias": "balanced_lp_ae",
    "level_up_focus": [
     "pointed_weapons",
     "music",
     "spell_illusion",
     "dance",
     "perception"
    ]
   },
   "subclasses": {
    "bladedancer_warden": {
     "name": "Bladedancer Warden",
     "tint": "#8B6AA8",
     "priority_attributes": [
      "GE",
      "FF",
      "MU"
     ],
     "hp_ae_bias": "balanced_lp_ae",
     "level_up_focus": [
      "pointed_weapons",
      "acrobatics",
      "spell_combat",
      "body_control",
      "dance"
     ]
    },
    "pathfinder_scout": {
     "name": "Pathfinder Scout",
     "tint": "#6A8B5A",
     "priority_attributes": [
      "IN",
      "GE",
      "FF"
     ],
     "level_up_focus": [
      "track",
      "orientation",
      "perception",
      "hide",
      "survival"
     ]
    },
    "starlight_weaver": {
     "name": "Starlight Weaver",
     "tint": "#A89BD0",
     "priority_attributes": [
      "CH",
      "KL",
      "IN"
     ],
     "hp_ae_bias": "max_ae",
     "level_up_focus": [
      "spell_illusion",
      "spell_clairvoyance",
      "music",
      "human_nature",
      "legends_lore"
     ]
    }
   }
  }
 }
};

const ATTR_MAP={MU:'courage',KL:'wisdom',CH:'charisma',FF:'dexterity',GE:'agility',IN:'intuition',KK:'strength'};
const CLASS_NAMES=['Jester','Hunter','Warrior','Rogue','Thorwalian','Dwarf','Warlock','Druid','Magician','Green Elf','Ice Elf','Silvan Elf'];
const CLASS_TO_ARCH={'Jester':'jester','Hunter':'hunter','Warrior':'warrior','Rogue':'rogue','Thorwalian':'thorwalian','Dwarf':'dwarf','Warlock':'warlock','Druid':'druid','Magician':'magician','Green Elf':'green_elf','Ice Elf':'ice_elf','Silvan Elf':'silvan_elf'};
const AE_BIAS={max_lp:0,balanced_lp:2,balanced_lp_ae:4,max_ae:8};
// map our ruleset talent names to the game's own skill-table names (resolved to ids via the loaded tests)
const ALIAS={unarmed:'Unarmed',cutting_weapons:'Edged Weap.',pointed_weapons:'Point. Weap.',swords:'Swords',axes_maces:'Axes',polearms:'Polearms',two_handed:'2-Hnd. Weap.',missile_weapons:'Missile Weap.',thrown_weapons:'Thrown Weap.',acrobatics:'Acrobatics',climbing:'Climb',body_control:'Physical Control',stealth:'Stealth',swim:'Swim',self_control:'Self Control',dance:'Dance',hide:'Hide',carouse:'Carouse',seduce:'Seduce',haggle:'Haggle',streetwise:'Streetwise',fast_talk:'Lie',human_nature:'Human Nature',track:'Track',orientation:'Orientation',herb_lore:'Herb Lore',animal_lore:'Animal Lore',survival:'Survival',alchemy:'Alchemy',ancient_tongues:'Anc. Tongues',legends_lore:'History',tactics:'Tactics',read_write:'Read/Write',arcane_lore:'Arcane Lore',tongues:'Tongues',treat_poison:'Treat Poison',treat_disease:'Treat Disease',treat_wounds:'Treat Wounds',music:'Instrument',lockpicking:'Locks',pickpocket:'Pickpocket',perception:'Perception',sleight_of_hand:'Cheat'};
const norm=s=>String(s).toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');
const nowOf=v=>v&&typeof v==="object"?v.now:v;

function archOf(hero){return CLASS_TO_ARCH[CLASS_NAMES[(hero.class||0)-1]]||null;}
function presetsFor(hero){const a=archOf(hero);const node=a&&DATA.archetypes[a];if(!node)return [];
  const out=[{key:'classic',name:node.classic.name,def:node.classic}];
  for(const k in (node.subclasses||{}))out.push({key:k,name:node.subclasses[k].name,def:node.subclasses[k]});
  return out;}
function presetDef(hero,key){const a=archOf(hero);const node=a&&DATA.archetypes[a];if(!node)return null;
  if(!key||key==="classic")return node.classic;return (node.subclasses||{})[key]||node.classic;}

function focusIds(def,tests){if(!tests||!tests.length)return [];
  const byName=new Map();tests.forEach(t=>{if(t&&t.name){byName.set(t.name,t.id);byName.set(norm(t.name),t.id);}});
  const ids=[];
  for(const f of (def.level_up_focus||[])){if(/^spell_/.test(f))continue;
    let id=byName.get(ALIAS[f])||byName.get(norm(f));
    if(id==null)for(const[n,i]of byName){if(typeof n==="string"&&n.includes("_")&&(n.includes(norm(f))||norm(f).includes(n))){id=i;break;}}
    if(id!=null&&!ids.includes(id))ids.push(id);}
  return ids;}

// the automatic level-up choice for this hero under a preset key
function choiceFor(hero,key,ctx){const def=presetDef(hero,key)||{};const tests=(ctx&&ctx.tests)||[];
  const L=root.ROA2LEVELS||(typeof require!=="undefined"&&require("./roa2levels.js"));
  const POSITIVE=L.POSITIVE,NEGATIVE=L.NEGATIVE,MAX=(L.LEVEL_RULES&&L.LEVEL_RULES.max_value)||18;
  let attribute=null;
  for(const code of (def.priority_attributes||[])){const k=ATTR_MAP[code];
    if(k&&hero.attributes[k]!=null&&nowOf(hero.attributes[k])<MAX){attribute=k;break;}}
  if(!attribute){const pos=POSITIVE.filter(k=>hero.attributes[k]!=null).sort((x,y)=>nowOf(hero.attributes[y])-nowOf(hero.attributes[x]));attribute=pos[0];}
  const caps=def.negative_trait_caps||{};
  const cand=NEGATIVE.filter(k=>hero.attributes[k]!=null)
    .map(k=>({k,cur:nowOf(hero.attributes[k]),cap:Math.max(caps[k]!=null?caps[k]:0,2)}))
    .filter(o=>o.cur>o.cap).sort((a,b)=>(b.cur-b.cap)-(a.cur-a.cap)||b.cur-a.cur);
  const negatives=cand.slice(0,2).map(o=>o.k);
  const bias=def.hp_ae_bias;const astral=bias&&AE_BIAS[bias]!=null?AE_BIAS[bias]:4;
  return {attribute,negatives,astral,skillFocus:focusIds(def,tests)};}

const api={DATA,presetsFor,presetDef,choiceFor,archOf,focusIds,ATTR_MAP,CLASS_TO_ARCH,AE_BIAS,ALIAS};
if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ROA2SUBCLASS=api;
})(this);
