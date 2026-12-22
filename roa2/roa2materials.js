// Realms of Arkania 2 (Star Trail) — what each model is made of, so the weathering overlays
// know whether to lay down stone pitting or wood grain. Reviewed model by model with Lucas
// (20 Dec); the full table with roles and notes lives in the project docs as
// star-trail-asset-types.yaml. Decisions recorded there: town buildings are plaster render
// over stone so they take LIGHT weathering, doors are timber, metal gets only slight rust,
// bridges are treated as wood for now.
// Anything organic, liquid, animated, a sprite, a backdrop, a window or the sky is skipped.
// RabWeather only draws stone and wood, so metal borrows the stone pass at a low intensity.
(function(root){
'use strict';
const S=t=>t.trim().split(/\s+/);
// town buildings: plaster render, so a lighter pass than bare stone
const LIGHT=S(`ARMORY B1HOUSE1 B1HOUSE2 B1HOUSE3 B1HOUSE4 B1HOUSE5 B1HOUSE6 B1HOUSE7 B1HOUSE8
  B1SHOPS1 BROTHEL HEALER HERBIST INN K2RELIEF K3ORNAME K6CHOIR1 K6CHOIR2 MILL NOBLE1 NOBLE2
  N_HOUSE PH_SANC1 SHOP SMITH TAVERN TEMPLE`);
const METAL=S(`K2FPAN K3BOLTRP K3LEVER K3MECHAN K4FORGE K4LEVER K4LORRY K4ORE K4TRACK K5WHEEL
  K6PLATE2 K7ANVIL K7COAL K7FPAN K7ORE K7PLATE PH_COAL`);
const WOOD=S(`BARRIER BARRIER2 BRIDGE BUOY1 BUOY2 F1CHEST F1DOOR F1LOCKER F2BED F2CHEST F2DOOR
  F2GATE F2SEC1 F2SEC2 F2SHELF1 F2SHELF2 F2TABLE F3DOOR1 F3DOOR2 F3SEC1 F3SEC2 F3SIGN F3TABLE
  FENCE FENCE2 K2CHEST K2DOOR K3BED K3CHEST K3DOOR K3LOCKER K4CHEST K4DOOR K5BRIDG2 K5BRIDGE
  K5DOOR K7BED K7CHEST K7DOOR1 K7DOOR2 K7DOOR3 N_CHEST PALISADE PH_CHST1 PH_DOOR1 PH_DOOR2
  PH_SEC1 PH_SEC2 PH_SUPLY WOODEN Z1BOX1 Z1BOX2 Z1BOX3 Z1CASK1 Z1CASK2 Z1CASK3
  Z1CHEST Z1DOOR Z1SEC Z1SHELF1 Z1SHELF2 Z1TABLE Z2CHEST1 Z2DOOR Z2SHELF1 Z2TABLE Z3DOOR Z3SEC`);
// plants, water, sprites, fire, openings, backdrops, windows, sky: left exactly as the game drew them
const SKIP=S(`BLUESKY BLUTANI BUSH CITYANI DMOUNT1 DMOUNT2 DWARF1 DWARF2 DWARF3 F1BUSH F1ICE01
  F1TREE F2SKELET F2STRAW F3DWARF F3HOLE F3TELE F3WINDOW GRASS GUARD GUARD2 K2DAYWOR K2SKELET
  K3RATHOLE K4BUFFER K4PIT K4SKELET K4SLIDE K5ABYSS K5BROOK1 K5BROOK2 K5DRAIN K5DRAIN2 K5FOUNT1
  K5FOUNT2 K5FOUNT3 K5FOUNT4 K5RATHOL K5SPONG1 K5SPONG2 K5SPONG3 K6WATER K7ABYSS K7CISTER K7EXIT
  K7FALLIN K7RATHOL MANURE N_CORPSE N_EXIT1 N_EXIT2 N_EXIT3 N_HEDGE N_REPT N_TREE N_WITCH PHEXANI
  PH_GHOST PH_SKEL1 TRAVEL TREE1 TREE2 TREE3 WATER Z1EXIT Z1FIRE1 Z1FIRE2 Z1FIRE3 Z1HEARTH
  Z1STRAW Z1TRAP Z2FIRE1 Z2STRAW Z2WEB1 Z2WEB2 Z2WEB3 Z3FIRE2 Z3FIRE3 Z3STRAW Z3STRAW2`);

const set=a=>{const m=Object.create(null);for(const k of a)m[k]=1;return m;};
const L=set(LIGHT),M=set(METAL),W=set(WOOD),K=set(SKIP);

// Returns {material:'stone'|'wood', intensity:0..1} or null when the model takes no weathering.
// Everything not named above is plain stone — walls, floors, stairs and carved decoration,
// which is the great bulk of the game's models.
const SKIP_RE=/BUSH|TREE|^F\d+TR\d|TRUNK|HEDGE|SKY|WASS|WATER|BROOK|FOUNT|FIRE|FACKEL|TORH|SMOKE|MANURE|CORPS|CROWN|KRONE|GOLD|COAL|SKEL|TELEP|PORTAL|EXIT|LOCH|BLACK|REPT|TENT|STRAW|WEB|GRASS|ABYSS|^ARM[A-Z]$|SPONG|SLIDE/;
const METAL_RE=/GITT|LOCK|MECHA|PLATE|AXE|FPAN|LEVER|TRACK|WHEEL|BOLT|ORE/;
const WOOD_RE=/HOLZ|WOOD|BETT|BED|TISCH|TABLE|TAFEL|REGAL|SHELF|SCHRS|CHEST|CHST|DOOR|FENCE|BARRIER|PALIS|POST|LORRY|BUCKET|CASK|BOX|ROOF|^F\d+D\d|GATE|ORDTOR/;
const HOUSE_RE=/HAUS|HOUSE|MAGIST|MILL|SCHMIED|^TAV|ZWERG|SCHAUH|HENSGER|WEISGR|TEMPLE|HEALER|SHOP|SMITH|TAVERN|CITY/;
function materialOf(name){
  if(!name)return null;
  const n=String(name).toUpperCase().replace(/\.(MOD|3D|RAW)$/,'');
  if(K[n])return null;
  if(W[n])return {material:'wood',intensity:0.6};
  if(M[n])return {material:'stone',intensity:0.2};   // slight rust; RabWeather has no metal pass
  if(L[n])return {material:'stone',intensity:0.3};   // plaster render
  // The texture names (RAW.DAT) are not the model names above, so the rest go by what their names say;
  // many are German (Holz wood, Tisch table, Bett bed, Regal shelf, Wasser water, Fackel torch, Haus house).
  // Anything living, wet, burning, glowing or in the sky is never weathered.
  if(SKIP_RE.test(n))return null;
  if(METAL_RE.test(n))return {material:'stone',intensity:0.2};
  if(WOOD_RE.test(n))return {material:'wood',intensity:0.6};
  if(HOUSE_RE.test(n))return {material:'stone',intensity:0.3};
  return {material:'stone',intensity:0.6};
}
const api={materialOf,LIGHT,METAL,WOOD,SKIP};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ROA2MATERIALS=api;
})(typeof window!=='undefined'?window:globalThis);
