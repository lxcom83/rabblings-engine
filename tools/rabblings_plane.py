"""Rabblings Engine: a plane builder for Blender (5.x). Our own code.

Builds a game-ready plane from a block of numbers (a SPEC), paints it, checks it and exports it for the Rabblings engine:
  <slug>.glb       15,000-40,000 triangles, the moving parts as separate named objects
  <slug>_lod1.glb  the same plane and part names at about 4,000 triangles, for far away
  <slug>.png       its 2048 x 2048 paint (also packed inside both .glb files)

Run it in Blender's Scripting tab (Run Script), or from a terminal:  blender -b -P rabblings_plane.py
The files go to the folder in RABBLINGS_EXPORT if set, else a "rabblings-models" folder beside the .blend (or in your home folder).
It only removes objects it made itself, so it is safe to run in a file with other work in it.

The engine's rules, all kept here:
  - metres; in Blender the nose points along +Y, the right wing along +X, the top along +Z
    (exported Y-up, so in the game the nose faces -Z and the top is +Y)
  - the root object sits at the centre of gravity (about a quarter of the way back along the wing's root chord)
  - each moving part is its own child object, its origin on its hinge, and it turns about its own X axis:
      prop      spins about X, which points forward
      aileron_l, aileron_r, flaps, elevator   hinge lines along X
      rudder    hinge line along X, which points up
      gear_l, gear_r   fold about X, which points forward
  - fixed parts (fuselage, wings, tail, radiators...) are joined into one object, "body", for fewer draw calls
  - one material with one 2048 picture for everything but the glass; nothing double-sided
  - no Draco compression (the engine's loader does not read it)
To make another plane, copy one of the SPECs below, change the numbers, and add it to PLANES at the bottom.
Twenty-five are here, from two wars:
  1915-18  ten more of Red Baron's fighters: FOKKER_E3 (a monoplane: 'wings' with one wing), NIEUPORT_11, NIEUPORT_17 (sesquiplanes,
           a Lewis over the top wing only), NIEUPORT_28 (ailerons on the lower wing, 'xs' for two guns off to one side, 'usas'
           roundels), SOPWITH_PUP, SOPWITH_TRIPLANE, SPAD_VII (the XIII shortened by _tail_scaled), ALBATROS_D2, HALBERSTADT_D2, PFALZ_D3
  1917-18  SOPWITH_CAMEL, SPAD_XIII (biplanes), FOKKER_DR1 (a triplane), FOKKER_D7 (a biplane with thick wings and N struts);
           ALBATROS_D5A and ALBATROS_D3 (sesquiplanes with V struts, a plywood body), SE5A, and three two-seaters with a
           gunner's ring: DFW_C5, RE8 and BRISTOL_F2B
  1943-44  SPITFIRE_IX, BF109G ('planform': 'taper', 'markings': 'luftwaffe'), P51D ('markings': 'usaaf', a bubble canopy,
           wheels folding inward) and FW190A8 (a radial engine's round cowl); LANCASTER (four engines, twin fins, three turrets)
What a SPEC may hold beyond the Spitfire's:
  'wings'     several wings, top to bottom, in place of 'wing': each a wing's numbers with its own 'span', its 'le_y' (so the
              stagger) and 'z' (so the gap), and its own 'ailerons' if it has them. The paint then gives each wing its own
              strip, top and bottom, so a roundel on the top wing is not also on the one below.
  'struts'    [{'a': point, 'b': point, 'w': chord, 't': thickness}]: interplane and cabane struts, each mirrored to the
              other side. A point is (x, y, z), or ('wing', which, span, chord 0..1): a place on that wing.
  'wires'     the same, thin: a few bracing wires as thin boxes
  'cowl'      an open ring round the nose (a rotary's or a radial's cowling), 'engine' a rotary's cylinders, which turn with
              the propeller; 'faces' flat dark discs or panels facing forward (a radiator, a cooling fan)
  'gear'      with 'fixed': True: V legs, an axle (a small wing on it if 'axle_wing') and wheels, all part of the body;
              with 'fold': 'in' the legs fold inward (the P-51, the Fw 190). 'tailskid' in place of 'tailwheel'.
  'canopy_round'  under 1 swells the canopy's section into a blown bubble
  'scoop', 'pipes', 'boxes', 'pilot'   a belly radiator, long exhaust pipes, plain blocks (an engine's top), a head in the seat
  a fuselage station may carry a fifth number, its own roundness (round behind a rotary's cowl, square further back)
  'ring'      a gunner's ring {y, z, r, gun: 'lewis' | 'parabellum', rest degrees, post}: two more moving parts, 'ring' (turns
              about its X axis, which points up; the gunner rides on it) and its child 'rear_gun' (tips about its X axis, across);
              at rest the gun points back, 15 degrees up
  'lewis_top' a Lewis over the top wing (the S.E.5a's Foster mount); 'sides' on nose guns: (1,) or (-1,) for one gun
  'size_tol'  how near the span and length must come, in metres (the six newest: 2 cm; else 8%)
  a heavy bomber (LANCASTER): 'engines' on the wings, each with its nacelle, radiator, exhaust stubs and propeller (parts prop,
              prop2, prop3, prop4, from the right wing's outer engine to the left's); 'fins' for twin fins ('x' where each stands,
              'planform': 'oval'; parts rudder, rudder2); 'turrets', each three parts: turret_<name> (turns about its X axis, which
              points up), and on it turret_<name>_glass and turret_<name>_guns (the guns tip about their X axis, across);
              'gear' with 'fold': 'back' (big wheels swinging back into the nacelles); 'blisters' (glass, part of the canopy),
              'canopy_frames'; a wing with 'taper_from' and 'dihedral_from' (a straight, flat middle part); 'cstep', 'pts' and a
              propeller's 'rings' for fewer pieces; 'markings': 'bomber' (RAF night bomber, paint_bomber); no 'cannons'
  scheme: 'patches' (big hard-edged patches of upper_cols), 'body': 'wood' (varnished plywood, wood_col), 'cockpit2'
From a terminal: python3 rabblings_plane.py -- camel dr1   (any of: camel spad dr1 d7 dfw re8 d5a se5a f2b d3 e3 n11 n17 n28 pup tripe spad7 d2 hal2 pfalz3 spitfire bf109g p51d fw190 lancaster;
none builds all; one plane a process gives the same bytes every time)
The sizes it is checked against are the published span and length.
"""
import bpy, bmesh, math, os, random
from mathutils import Vector, Matrix

# ------------------------------------------------------------------ the plane
SPITFIRE_IX = {
    'slug': 'supermarine-spitfire-ix', 'name': 'Supermarine Spitfire IX',
    'span': 11.23, 'length': 9.47, 'seed': 1944,
    # fuselage: (y, half width, top z, bottom z), nose to tail; y forward, z up
    'fuselage': [(2.88, .26, .22, -.30), (2.70, .33, .32, -.40), (2.30, .39, .41, -.50), (1.70, .42, .46, -.56),
                 (1.00, .44, .50, -.61), (.40, .45, .54, -.66), (-.20, .45, .58, -.67), (-.80, .44, .58, -.65),
                 (-1.60, .40, .53, -.60), (-2.60, .33, .47, -.50), (-3.60, .26, .42, -.39), (-4.50, .19, .38, -.29),
                 (-5.20, .13, .35, -.19), (-5.75, .07, .32, -.10), (-6.07, .02, .29, -.03)],
    'fuse_round': 2.3,          # 2 = an ellipse, more = boxier
    # wing: elliptical, chord line at chord_line of the chord straight; root at y=le_y (leading edge)
    'wing': {'root_chord': 2.55, 'le_y': .75, 'chord_line': .30, 'z': -.40, 'dihedral': 6.0, 'washout': -2.0,
             'thick_root': .13, 'thick_tip': .094, 'camber': .02, 'start': .30, 'tip_chord': .30},
    'ailerons': {'from': 2.95, 'to': 4.95, 'cut': .78},
    'flaps': {'from': .55, 'to': 2.35, 'cut': .80},
    'tailplane': {'half_span': 1.66, 'root_chord': 1.15, 'le_y': -4.82, 'chord_line': .25, 'z': .30, 'thick': .11,
                  'start': .05, 'tip_chord': .20},
    'elevator': {'from': .12, 'to': 1.58, 'cut': .66},
    'fin': {'height': 1.40, 'root_chord': 1.30, 'le_y': -4.72, 'chord_line': .42, 'z': .26, 'thick': .10, 'tip_chord': .22},
    'rudder': {'from': .04, 'to': 1.30, 'cut': .56},
    'prop': {'y': 2.95, 'radius': 1.635, 'blades': 4, 'chord': .29, 'pitch': 3.0, 'spinner_len': .45, 'spinner_r': .29},
    'canopy': [(.62, .02, .30), (.42, .24, .31), (.05, .36, .30), (-.40, .37, .29), (-.80, .26, .24), (-1.08, .05, .13)],
    'gear': {'track': 1.74, 'top_x': .62, 'top': (.30, -.47), 'wheel_y': .55, 'wheel_z': -1.65, 'wheel_r': .29, 'wheel_w': .14},
    'tailwheel': {'y': -5.55, 'z': -.45, 'r': .10},
    'radiators': {'x': 1.65, 'y': -.25, 'w': .48, 'h': .22, 'len': 1.05},
    'exhausts': {'x': .40, 'z': .17, 'from': 1.35, 'to': 2.55, 'count': 6},
    'cannons': {'x': 1.95, 'len': .55, 'r': .028},
    # paint, sRGB 0..255: RAF day fighter, 1944
    'paint': {'upper_a': (74, 84, 60), 'upper_b': (100, 104, 108), 'under': (142, 146, 148), 'band': (196, 206, 168),
              'spinner': (196, 206, 168), 'yellow': (226, 182, 40), 'red': (156, 36, 34), 'blue': (34, 44, 92),
              'white': (226, 226, 220), 'demarcation_z': -.18},
    'roundels': {'upper': (3.40, 1.30), 'lower': (3.40, .80), 'side': (-2.90, .02, .92), 'band_y': (-4.55, -4.15),
                 'fin_flash': (-4.88, -5.34, .36, .96), 'le_yellow': (2.10, 5.40)},
}

# A Messerschmitt Bf 109G (the G-6): span 9.92 m, length 9.02 m, a straight tapered wing with rounded tips, a narrow track,
# a three-bladed propeller with a big spinner, two machine guns over the engine. Our own shape from the published sizes.
BF109G = {
    'slug': 'messerschmitt-bf109g', 'name': 'Messerschmitt Bf 109G',
    'span': 9.92, 'length': 9.02, 'seed': 1943, 'markings': 'luftwaffe',
    'fuselage': [(2.70, .23, .18, -.24), (2.52, .32, .30, -.36), (2.10, .39, .39, -.48), (1.50, .42, .45, -.57),
                 (.90, .43, .48, -.61), (.30, .43, .52, -.63), (-.30, .41, .54, -.60), (-0.94, .37, .48, -.55),
                 (-1.78, .32, .42, -.47), (-2.71, .26, .37, -.39), (-3.65, .20, .33, -.31), (-4.49, .14, .31, -.22),
                 (-5.10, .09, .30, -.13), (-5.56, .04, .29, -.05), (-5.80, .015, .28, -.02)],
    'fuse_round': 2.7,
    'wing': {'root_chord': 2.05, 'le_y': .95, 'chord_line': .25, 'z': -.46, 'dihedral': 6.5, 'washout': -1.0,
             'thick_root': .14, 'thick_tip': .10, 'camber': .02, 'start': .30, 'tip_chord': 1.00, 'planform': 'taper', 'round': .13},
    'ailerons': {'from': 3.10, 'to': 4.60, 'cut': .76},
    'flaps': {'from': .55, 'to': 3.00, 'cut': .78},
    'tailplane': {'half_span': 1.50, 'root_chord': .98, 'le_y': -4.58, 'chord_line': .30, 'z': .30, 'thick': .10,
                  'start': .05, 'tip_chord': .45, 'planform': 'taper', 'round': .2},
    'elevator': {'from': .10, 'to': 1.40, 'cut': .64},
    'fin': {'height': 1.30, 'root_chord': 1.25, 'le_y': -4.47, 'chord_line': .45, 'z': .26, 'thick': .10, 'tip_chord': .50,
            'planform': 'taper', 'round': .25},
    'rudder': {'from': .04, 'to': 1.22, 'cut': .56},
    'prop': {'y': 2.72, 'radius': 1.50, 'blades': 3, 'chord': .30, 'pitch': 3.2, 'spinner_len': .50, 'spinner_r': .26},
    'canopy': [(.30, .02, .27), (.16, .21, .27), (-.20, .29, .26), (-.62, .29, .25), (-.98, .20, .19), (-1.25, .04, .08)],
    'gear': {'track': 2.06, 'top_x': .40, 'top': (.50, -.56), 'wheel_y': .72, 'wheel_z': -1.62, 'wheel_r': .33, 'wheel_w': .15},
    'tailwheel': {'y': -5.26, 'z': -.46, 'r': .11},
    'radiators': {'x': 1.75, 'y': -.10, 'w': .55, 'h': .20, 'len': .95},
    'exhausts': {'x': .40, 'z': .02, 'from': 1.20, 'to': 2.10, 'count': 6},
    'cannons': {'at': 'nose', 'x': .13, 'z': .40, 'from': 1.95, 'to': 2.58, 'r': .02},
    # paint, sRGB 0..255: RLM 74 Graugrün and 75 Grauviolett above, 76 Lichtblau below, RLM 04 yellow, a black-green spinner
    'paint': {'upper_a': (78, 84, 84), 'upper_b': (102, 100, 108), 'under': (164, 176, 180), 'yellow': (226, 180, 30),
              'white': (230, 230, 226), 'black': (20, 20, 20), 'spinner': (40, 44, 38), 'demarcation_z': -.05, 'spine_z': .44,
              'band': (226, 180, 30), 'red': (0, 0, 0), 'blue': (0, 0, 0)},
    # crosses: (span, size) on the wings, (y, z, size) on the sides; the yellow band and nose
    'roundels': {'upper': (3.55, 1.05), 'lower': (3.40, 1.05), 'side': (-2.57, .02, .80), 'band_y': (-3.88, -3.55), 'nose_y': 2.05},
}

# ---------------------------------------------------------------- 1917-18
# Shared by the four: fabric over wood or steel tube, two machine guns over the engine, wheels that stay down, a tail skid.
def _wing(span, chord, le_y, z, dihedral=0.0, thick=.075, camber=.04, ailerons=None, rnd=.07, start=0.0, washout=0.0, tip=None):
    return {'span': span, 'root_chord': chord, 'tip_chord': tip or chord, 'le_y': le_y, 'chord_line': .3, 'z': z, 'dihedral': dihedral,
            'washout': washout, 'thick_root': thick, 'thick_tip': thick*.85, 'camber': camber, 'start': start, 'planform': 'taper',
            'round': rnd, 'ailerons': ailerons, 'step': .26}
_RFC = {'blue': (36, 46, 96), 'white': (228, 226, 216), 'red': (160, 38, 36), 'black': (22, 22, 22)}

# A Sopwith Camel F.1: span 8.53 m, length 5.72 m. Two equal wings of 1.37 m chord, the upper flat and the lower with 5 degrees
# of dihedral, 46 cm of stagger, one bay of struts; a round cowl over the rotary, the guns under a hump (the camel's).
SOPWITH_CAMEL = {
    'slug': 'sopwith-camel-f1', 'name': 'Sopwith Camel F.1', 'span': 8.53, 'length': 5.72, 'seed': 1917, 'paint_y': (-4.55, 1.85),
    'fuselage': [(.86, .50, .50, -.50, 2.0), (.50, .43, .50, -.52, 2.6), (.05, .38, .52, -.52, 3.5), (-.45, .37, .47, -.50, 4.0),
                 (-1.05, .35, .40, -.46, 4.0), (-1.85, .29, .33, -.36, 4.0), (-2.65, .21, .27, -.24, 4.0), (-3.35, .12, .22, -.12, 4.0),
                 (-3.85, .03, .19, -.02, 4.0)],
    'fuse_round': 4.0,
    'wings': [_wing(8.53, 1.37, .60, 1.02, 0.0, ailerons={'from': 2.55, 'to': 4.10, 'cut': .72}),
              _wing(8.53, 1.37, .14, -.47, 5.0, ailerons={'from': 2.55, 'to': 4.10, 'cut': .72})],
    'struts': [{'a': ('wing', 1, 2.75, .13), 'b': ('wing', 0, 2.75, .13)}, {'a': ('wing', 1, 2.75, .68), 'b': ('wing', 0, 2.75, .68)},
               {'a': (.36, .40, .44), 'b': ('wing', 0, .44, .13), 'w': .06}, {'a': (.36, -.12, .44), 'b': ('wing', 0, .44, .68), 'w': .06}],
    'wires': [{'a': ('wing', 1, .42, .13), 'b': ('wing', 0, 2.75, .13)}, {'a': ('wing', 1, .42, .68), 'b': ('wing', 0, 2.75, .68)},
              {'a': ('wing', 0, .44, .13), 'b': ('wing', 1, 2.75, .13)}, {'a': ('wing', 0, .44, .68), 'b': ('wing', 1, 2.75, .68)},
              {'a': ('wing', 1, 2.75, .13), 'b': ('wing', 0, 2.75, .68)}, {'a': ('wing', 1, 2.75, .68), 'b': ('wing', 0, 2.75, .13)}],
    'tailplane': {'half_span': 1.25, 'root_chord': 1.00, 'le_y': -3.12, 'chord_line': .75, 'z': .21, 'thick': .05, 'start': .0,
                  'tip_chord': .72, 'planform': 'taper', 'round': .35},
    'elevator': {'from': .06, 'to': 1.20, 'cut': .52},
    'fin': {'height': .72, 'root_chord': .92, 'le_y': -3.30, 'chord_line': .72, 'z': .18, 'thick': .05, 'tip_chord': .50,
            'planform': 'taper', 'round': .5},
    'rudder': {'from': .0, 'to': .68, 'cut': .45},
    'prop': {'y': 1.40, 'radius': 1.295, 'blades': 2, 'chord': .24, 'pitch': 2.4, 'spinner_len': .10, 'spinner_r': .09},
    'cowl': {'back': .84, 'front': 1.33, 'r': .54, 'open': .40}, 'engine': {'y': 1.12, 'r': .47, 'cyl': 9},
    'canopy': [(-.14, .01, .10), (-.20, .17, .17), (-.25, .01, .16)],
    'pilot': {'y': -.62, 'z': .56},
    'gear': {'fixed': True, 'track': 1.40, 'axle_y': .50, 'axle_z': -1.25, 'wheel_r': .35, 'wheel_w': .10,
             'legs': [(.36, .82, -.48), (.36, .12, -.50)]},
    'tailskid': {'top': (0, -3.50, -.08), 'foot': (0, -3.92, -.50)},
    'cannons': {'at': 'nose', 'x': .12, 'z': .57, 'from': -.10, 'to': .62, 'r': .014, 'jacket': .034},
    # PC10 khaki above and on the sides, clear-doped linen below, a bare aluminium cowl, the roundels and rudder stripes of the RFC
    'scheme': dict(_RFC, upper='plain', upper_col=(88, 80, 50), under_col=(204, 192, 154), nose_y=.86, nose_col=(160, 162, 158),
                   cockpit=(-.60, .30, .23), seams=[.40, -.95, -1.9, -2.8],
                   marks=[('wing_top', 0, 3.15, 1.20, 'rfc'), ('wing_bottom', 1, 3.15, 1.20, 'rfc'), ('side', -1.62, -.03, .68, 'rfc')],
                   rudder={'y': -3.72, 'end': -4.24, 'z': .19, 'stripes': [(36, 46, 96), (228, 226, 216), (160, 38, 36)]},
                   swatches={'cowl': (160, 162, 158), 'cover': (88, 80, 50), 'strut': (150, 108, 64)}),
}

# A SPAD S.XIII: span 8.25 m, length 6.25 m. Thin wings close together with next to no stagger, what looks like two bays of
# struts (the inner pair only steady the wires), a round radiator in a deep round nose, long exhaust pipes down each side.
SPAD_XIII = {
    'slug': 'spad-s13', 'name': 'SPAD S.XIII', 'span': 8.25, 'length': 6.25, 'seed': 1918, 'paint_y': (-4.95, 2.00),
    'fuselage': [(1.52, .40, .40, -.44, 2.0), (1.32, .44, .46, -.49, 2.1), (.80, .44, .49, -.53, 2.4), (.20, .43, .50, -.55, 2.8),
                 (-.50, .42, .52, -.54, 3.0), (-1.10, .40, .58, -.50, 2.6), (-1.90, .33, .47, -.42, 3.0), (-2.80, .23, .36, -.28, 3.0),
                 (-3.60, .12, .27, -.14, 3.0), (-4.15, .03, .22, -.03, 3.0)],
    'fuse_round': 3.0,
    'wings': [_wing(8.25, 1.40, .42, .80, 0.0, thick=.06, ailerons={'from': 2.50, 'to': 3.95, 'cut': .74}, rnd=.05),
              _wing(7.82, 1.28, .37, -.42, 0.0, thick=.06, rnd=.05)],
    'struts': [{'a': ('wing', 1, 3.20, .15), 'b': ('wing', 0, 3.20, .15)}, {'a': ('wing', 1, 3.20, .70), 'b': ('wing', 0, 3.20, .70)},
               {'a': ('wing', 1, 1.75, .15), 'b': ('wing', 0, 1.75, .15), 'w': .05, 't': .022}, {'a': ('wing', 1, 1.75, .70), 'b': ('wing', 0, 1.75, .70), 'w': .05, 't': .022},
               {'a': (.41, .32, .46), 'b': ('wing', 0, .41, .15), 'w': .06}, {'a': (.41, -.26, .48), 'b': ('wing', 0, .41, .70), 'w': .06}],
    'wires': [{'a': ('wing', 1, .44, .15), 'b': ('wing', 0, 3.20, .15)}, {'a': ('wing', 1, .44, .70), 'b': ('wing', 0, 3.20, .70)},
              {'a': ('wing', 0, .41, .15), 'b': ('wing', 1, 3.20, .15)}, {'a': ('wing', 0, .41, .70), 'b': ('wing', 1, 3.20, .70)}],
    'tailplane': {'half_span': 1.50, 'root_chord': 1.25, 'le_y': -3.33, 'chord_line': .85, 'z': .24, 'thick': .05, 'start': .0,
                  'tip_chord': .70, 'planform': 'taper', 'round': .4},
    'elevator': {'from': .08, 'to': 1.44, 'cut': .55},
    'fin': {'height': .88, 'root_chord': 1.05, 'le_y': -3.55, 'chord_line': .80, 'z': .21, 'thick': .05, 'tip_chord': .45,
            'planform': 'taper', 'round': .5},
    'rudder': {'from': .0, 'to': .84, 'cut': .50},
    'prop': {'y': 1.56, 'radius': 1.25, 'blades': 2, 'chord': .24, 'pitch': 2.9, 'spinner_len': .09, 'spinner_r': .10},
    'faces': [{'y': 1.525, 'r': .36, 'z': -.02, 'colour': 'radiator'}],
    'pipes': [{'a': (.45, 1.05, .14), 'b': (.43, -1.20, .18), 'r': .04}],
    'canopy': [(-.16, .01, .10), (-.22, .17, .18), (-.27, .01, .17)],
    'pilot': {'y': -.62, 'z': .60},
    'gear': {'fixed': True, 'track': 1.50, 'axle_y': .50, 'axle_z': -1.22, 'wheel_r': .35, 'wheel_w': .10,
             'legs': [(.40, .86, -.50), (.40, .18, -.52)]},
    'tailskid': {'top': (0, -3.72, -.10), 'foot': (0, -4.10, -.48)},
    'cannons': {'at': 'nose', 'x': .13, 'z': .55, 'from': -.02, 'to': .78, 'r': .014, 'jacket': .034},
    # the French five-colour scheme above, ecru below, cockades on the wings (red outermost), the rudder blue, white and red
    'scheme': {'upper': 'french', 'upper_cols': [(122, 74, 46), (58, 82, 50), (128, 140, 80), (198, 178, 126), (44, 42, 40)],
               'under_col': (208, 198, 152), 'side_under_z': -.40, 'cockpit': (-.62, .30, .24), 'seams': [1.25, .55, -.2, -1.2],
               'blue': (52, 84, 150), 'white': (232, 230, 220), 'red': (176, 44, 40), 'black': (22, 22, 22),
               'marks': [('wing_top', 0, 3.30, 1.15, 'french'), ('wing_bottom', 1, 3.15, 1.05, 'french')],
               'rudder': {'y': -4.08, 'end': -4.62, 'z': .21, 'stripes': [(52, 84, 150), (232, 230, 220), (176, 44, 40)]},
               'swatches': {'cover': (198, 178, 126), 'strut': (156, 116, 70), 'radiator': (96, 80, 46), 'metal': (60, 54, 48)}},
}

# A Fokker Dr.I: span 7.19 m, length 5.77 m. Three short thick wings of a metre's chord, each shorter than the one above and
# set back from it, one plank of a strut a side and no wires to speak of; a small wing on the axle; a rudder with no fin.
FOKKER_DR1 = {
    'slug': 'fokker-dr1', 'name': 'Fokker Dr.I', 'span': 7.19, 'length': 5.77, 'seed': 1917, 'paint_y': (-4.65, 1.80),
    'fuselage': [(.82, .47, .47, -.49, 2.1), (.48, .39, .44, -.52, 3.2), (-.10, .36, .42, -.52, 4.0), (-.70, .35, .40, -.50, 4.0),
                 (-1.40, .31, .34, -.43, 4.0), (-2.20, .24, .27, -.31, 4.0), (-3.00, .15, .20, -.17, 4.0), (-3.75, .03, .14, -.03, 4.0)],
    'fuse_round': 4.0,
    'wings': [_wing(7.19, 1.00, .62, 1.24, 0.0, thick=.12, camber=.035, ailerons={'from': 2.30, 'to': 3.45, 'cut': .70}, rnd=.05),
              _wing(6.23, 1.00, .40, .37, 0.0, thick=.12, camber=.035, rnd=.05),
              _wing(5.73, 1.00, .18, -.50, 0.0, thick=.12, camber=.035, rnd=.05)],
    'struts': [{'a': ('wing', 2, 2.45, .38), 'b': ('wing', 0, 2.45, .38), 'w': .11, 't': .035},
               {'a': (.34, .52, .40), 'b': ('wing', 0, .52, .35), 'w': .06}, {'a': (.34, -.02, .40), 'b': ('wing', 0, .52, .35), 'w': .06}],
    'wires': [{'a': (.34, .25, .42), 'b': ('wing', 0, .52, .35), 'cross': True}],
    'tailplane': {'half_span': 1.31, 'root_chord': 1.10, 'le_y': -2.95, 'chord_line': 1.0, 'z': .15, 'thick': .05, 'start': .0,
                  'tip_chord': .42, 'planform': 'taper', 'round': .08},
    'elevator': {'from': .05, 'to': 1.27, 'cut': .64},
    'fin': {'height': .82, 'root_chord': .62, 'le_y': -3.70, 'chord_line': .5, 'z': -.06, 'thick': .05, 'tip_chord': .42,
            'planform': 'taper', 'round': .6},
    'rudder': {'from': .0, 'to': .80, 'cut': .0, 'hinge': .2},
    'prop': {'y': 1.36, 'radius': 1.31, 'blades': 2, 'chord': .24, 'pitch': 2.3, 'spinner_len': .09, 'spinner_r': .09},
    'cowl': {'back': .80, 'front': 1.28, 'r': .51, 'open': .36}, 'engine': {'y': 1.08, 'r': .44, 'cyl': 9},
    'pilot': {'y': -.62, 'z': .50},
    'gear': {'fixed': True, 'track': 1.64, 'axle_y': .50, 'axle_z': -1.28, 'wheel_r': .38, 'wheel_w': .10, 'axle_wing': (1.28, .46, .12),
             'legs': [(.34, .80, -.50), (.34, .16, -.50)], 'wires': [((.34, .80, -.50), (.70, .50, -1.26))]},
    'tailskid': {'top': (0, -3.42, -.10), 'foot': (0, -3.85, -.54)},
    'cannons': {'at': 'nose', 'x': .13, 'z': .50, 'from': -.12, 'to': .56, 'r': .014, 'jacket': .03},
    # olive brushed on in streaks over pale blue, pale blue underneath, the 1917 cross on white-edged, a white rudder
    'scheme': {'upper': 'streak', 'upper_col': (70, 82, 46), 'under_col': (150, 190, 196), 'streak_angle': 1.25, 'side_angle': 1.2,
               'side_under_z': -.44, 'nose_y': .83, 'nose_col': (62, 72, 44), 'cockpit': (-.62, .28, .22), 'rib': .28,
               'white': (232, 230, 222), 'black': (20, 20, 20),
               'marks': [('wing_top', 0, 2.72, .92, 'pattee'), ('wing_bottom', 2, 2.10, .86, 'pattee'), ('side', -1.85, -.06, .58, 'pattee')],
               'rudder': {'y': -3.66, 'z': -.08, 'cross': (-4.02, .34, .44, 'pattee')},
               'swatches': {'cowl': (62, 72, 44), 'cover': (70, 82, 46), 'strut': (70, 82, 46), 'metal': (58, 56, 52)}},
}

# A Fokker D.VII: span 8.90 m, length 6.95 m. Thick wings that need no wires, the lower much the smaller, N-shaped struts
# between them and a tripod under the upper; a car's radiator on a square nose, a small wing on the axle.
FOKKER_D7 = {
    'slug': 'fokker-d7', 'name': 'Fokker D.VII', 'span': 8.90, 'length': 6.95, 'seed': 1918, 'paint_y': (-5.45, 2.20),
    'fuselage': [(1.68, .29, .40, -.38, 5.0), (1.45, .36, .44, -.46, 5.0), (.90, .41, .46, -.52, 5.0), (.20, .43, .47, -.54, 4.5),
                 (-.55, .42, .47, -.54, 4.0), (-1.30, .38, .44, -.50, 4.0), (-2.20, .30, .38, -.40, 4.0), (-3.10, .21, .31, -.28, 4.0),
                 (-4.00, .11, .25, -.14, 4.0), (-4.60, .03, .21, -.03, 4.0)],
    'fuse_round': 4.0,
    'wings': [_wing(8.90, 1.60, .58, .93, 0.0, thick=.14, camber=.03, ailerons={'from': 2.75, 'to': 4.30, 'cut': .74}, rnd=.10, tip=1.42),
              _wing(6.95, 1.20, .10, -.47, 1.0, thick=.13, camber=.03, rnd=.10, tip=1.10)],
    'struts': [{'a': ('wing', 1, 2.80, .16), 'b': ('wing', 0, 3.00, .14), 'w': .06}, {'a': ('wing', 1, 2.80, .66), 'b': ('wing', 0, 3.00, .58), 'w': .06},
               {'a': ('wing', 1, 2.80, .66), 'b': ('wing', 0, 3.00, .14), 'w': .05, 't': .022},
               {'a': (.39, 1.05, .30), 'b': ('wing', 0, .62, .14), 'w': .05}, {'a': (.41, .52, .44), 'b': ('wing', 0, .62, .14), 'w': .05},
               {'a': (.42, -.05, .46), 'b': ('wing', 0, .62, .60), 'w': .05}],
    'tailplane': {'half_span': 1.25, 'root_chord': 1.20, 'le_y': -3.80, 'chord_line': 1.0, 'z': .22, 'thick': .06, 'start': .0,
                  'tip_chord': .52, 'planform': 'taper', 'round': .10},
    'elevator': {'from': .06, 'to': 1.20, 'cut': .62},
    'fin': {'height': .88, 'root_chord': 1.05, 'le_y': -4.05, 'chord_line': .85, 'z': .19, 'thick': .05, 'tip_chord': .50,
            'planform': 'taper', 'round': .35},
    'rudder': {'from': .0, 'to': .84, 'cut': .42},
    'prop': {'y': 1.76, 'radius': 1.375, 'blades': 2, 'chord': .25, 'pitch': 2.8, 'spinner_len': .09, 'spinner_r': .10},
    'faces': [{'y': 1.69, 'w': .50, 'h': .64, 'z': .02, 'colour': 'radiator'}],
    'boxes': [{'at': (0, 1.02, .50), 'size': (.20, .98, .20), 'colour': 'metal'}],
    'pipes': [{'a': (.14, 1.10, .50), 'b': (.50, .62, .42), 'r': .035, 'one': True}],
    'canopy': [(-.14, .01, .10), (-.20, .16, .18), (-.25, .01, .17)],
    'pilot': {'y': -.62, 'z': .55},
    'gear': {'fixed': True, 'track': 1.80, 'axle_y': .55, 'axle_z': -1.30, 'wheel_r': .38, 'wheel_w': .10, 'axle_wing': (1.44, .50, .12),
             'legs': [(.40, .92, -.50), (.41, .22, -.53)], 'wires': [((.40, .92, -.50), (.78, .55, -1.28))]},
    'tailskid': {'top': (0, -4.18, -.10), 'foot': (0, -4.62, -.50)},
    'cannons': {'at': 'nose', 'x': .14, 'z': .52, 'from': .0, 'to': .78, 'r': .014, 'jacket': .03},
    # printed lozenge fabric, dark above and pale below, a grey-green metal nose, the straight cross of 1918, a white fin and rudder
    'scheme': {'upper': 'lozenge', 'under': 'lozenge', 'cell': .21,
               'upper_cols': [(52, 76, 60), (40, 56, 94), (96, 72, 106), (150, 124, 70), (88, 102, 72)],
               'under_cols': [(196, 152, 162), (150, 182, 198), (212, 192, 132), (172, 152, 192), (162, 192, 152)],
               'side_under_z': -.46, 'nose_y': .62, 'nose_col': (94, 108, 96), 'cockpit': (-.62, .30, .24), 'rib': .30, 'rib_shade': .84,
               'white': (232, 230, 222), 'black': (20, 20, 20),
               'marks': [('wing_top', 0, 3.30, 1.30, 'balken'), ('wing_bottom', 1, 2.55, 1.00, 'balken'), ('side', -2.10, -.04, .62, 'balken')],
               'rudder': {'y': -4.08, 'z': .19, 'cross': (-4.80, .60, .42, 'balken')},
               'swatches': {'cowl': (94, 108, 96), 'cover': (88, 102, 72), 'strut': (94, 108, 96), 'radiator': (60, 52, 40), 'metal': (64, 62, 58)}},
}

# ---------------------------------------------------------------- 1917-18: the next six
# Shared by them: the 1917-18 pieces above, and two more (the markings are only crosses and roundels: no rudder stripes): 'ring' (a gunner's ring that turns, with his gun on it, for the
# two-seaters) and 'lewis_top' (a Lewis over the top wing). 'sides' on nose guns: only those sides, for a single gun.
_GER = {'white': (232, 230, 222), 'black': (20, 20, 20)}

# An Albatros D.Va: span 9.05 m, length 7.33 m. A round-bodied plywood shell, a big spinner, the six-cylinder's heads standing
# out of the nose; a broad upper wing and a narrow one-spar lower one with a V strut between them (the sesquiplane).
ALBATROS_D5A = {
    'slug': 'albatros-d5a', 'size_tol': .02, 'name': 'Albatros D.Va', 'span': 9.05, 'length': 7.33, 'seed': 1917, 'paint_y': (-5.55, 2.30),
    'fuselage': [(1.64, .22, .20, -.26, 2.0), (1.42, .33, .34, -.40, 2.0), (1.00, .38, .42, -.48, 2.1), (.40, .40, .46, -.52, 2.2), (-.30, .40, .48, -.52, 2.2),
                 (-1.00, .37, .44, -.48, 2.2), (-1.90, .30, .36, -.38, 2.2), (-2.90, .21, .27, -.27, 2.2), (-3.90, .12, .20, -.16, 2.2), (-4.70, .05, .16, -.06, 2.2),
                 (-5.05, .02, .14, -.02, 2.2)],
    'fuse_round': 2.2,
    'wings': [_wing(9.07, 1.55, .80, .80, 0.0, thick=.065, ailerons={'from': 3.05, 'to': 4.40, 'cut': .74}, rnd=.12, tip=1.20),
              _wing(8.63, 1.00, .42, -.44, 2.0, thick=.07, rnd=.12, tip=.66)],
    'struts': [{'a': ('wing', 1, 3.00, .40), 'b': ('wing', 0, 3.10, .14), 'w': .07}, {'a': ('wing', 1, 3.00, .40), 'b': ('wing', 0, 3.10, .70), 'w': .07},
               {'a': (.30, .58, .40), 'b': ('wing', 0, .42, .14), 'w': .05}, {'a': (.30, -.12, .44), 'b': ('wing', 0, .42, .70), 'w': .05}],
    'wires': [{'a': ('wing', 1, .45, .30), 'b': ('wing', 0, 3.05, .14)}, {'a': ('wing', 1, .45, .60), 'b': ('wing', 0, 3.05, .70)}],
    'tailplane': {'half_span': 1.50, 'root_chord': 1.05, 'le_y': -4.00, 'chord_line': .8, 'z': .12, 'thick': .05, 'start': .0,
                  'tip_chord': .55, 'planform': 'taper', 'round': .5},
    'elevator': {'from': .05, 'to': 1.45, 'cut': .55},
    'fin': {'height': .80, 'root_chord': .95, 'le_y': -4.32, 'chord_line': .8, 'z': .13, 'thick': .05, 'tip_chord': .50, 'planform': 'taper', 'round': .5},
    'rudder': {'from': .0, 'to': .76, 'cut': .42},
    'prop': {'y': 1.66, 'radius': 1.38, 'blades': 2, 'chord': .25, 'pitch': 2.7, 'spinner_len': .40, 'spinner_r': .23},
    'boxes': [{'at': (0, .98, .44), 'size': (.18, .92, .14), 'colour': 'metal'}, {'at': (.22, .30, .86), 'size': (.42, .38, .06), 'colour': 'radiator', 'taper': .95}],
    'pipes': [{'a': (.34, 1.30, .26), 'b': (.44, .40, .24), 'r': .04, 'one': True}],
    'canopy': [(-.12, .01, .10), (-.18, .15, .17), (-.23, .01, .16)],
    'pilot': {'y': -.48, 'z': .50},
    'gear': {'fixed': True, 'track': 1.76, 'axle_y': .55, 'axle_z': -1.26, 'wheel_r': .37, 'wheel_w': .10,
             'legs': [(.36, .98, -.44), (.36, .22, -.48)], 'wires': [((.36, .98, -.44), (.74, .55, -1.24))]},
    'tailskid': {'top': (0, -4.55, -.12), 'foot': (0, -4.95, -.46)},
    'cannons': {'at': 'nose', 'x': .12, 'z': .50, 'from': -.05, 'to': .70, 'r': .014, 'jacket': .03},
    # varnished plywood all over the body; mauve and green sprayed in big patches on the wings, pale blue underneath; the 1917
    # cross on the wings, the sides and a white rudder; a grey metal nose
    'scheme': dict(_GER, upper='patches', upper_cols=[(112, 80, 106), (66, 86, 52)], under_col=(150, 182, 200), patch=1.0, body='wood',
                   wood_col=(176, 122, 64), nose_y=1.05, nose_col=(118, 116, 104), cockpit=(-.50, .30, .24), rib=.28, side_under_z=None,
                   marks=[('wing_top', 0, 3.60, 1.05, 'pattee'), ('wing_bottom', 1, 3.30, .78, 'pattee'), ('side', -2.55, -.03, .52, 'pattee')],
                   rudder={'y': -4.62, 'z': .14, 'cross': (-4.92, .52, .40, 'pattee')},
                   swatches={'cowl': (118, 116, 104), 'cover': (96, 98, 90), 'strut': (150, 104, 58), 'radiator': (70, 60, 44), 'metal': (66, 64, 60), 'spinner': (66, 86, 52)}),
}

# An Albatros D.III: span 9.04 m, length 7.33 m. The same works and the same lower wing as the D.V, a flatter-sided body, the
# upper wing set higher over it, the radiator in the middle of the upper wing.
ALBATROS_D3 = dict(ALBATROS_D5A, slug='albatros-d3', name='Albatros D.III', span=9.04, seed=1916,
    fuselage=[(1.64, .22, .22, -.26, 2.0), (1.42, .34, .36, -.42, 2.4), (1.00, .39, .44, -.50, 3.0), (.40, .40, .47, -.54, 3.2), (-.30, .40, .48, -.54, 3.2),
              (-1.00, .37, .44, -.50, 3.2), (-1.90, .30, .36, -.40, 3.2), (-2.90, .21, .27, -.28, 3.2), (-3.90, .12, .20, -.16, 3.2), (-4.70, .05, .16, -.06, 3.2),
              (-5.05, .02, .14, -.02, 3.2)],
    fuse_round=3.2, fin=dict(ALBATROS_D5A['fin'], le_y=-4.36),
    wings=[_wing(9.06, 1.50, .80, .92, 0.0, thick=.065, ailerons={'from': 3.05, 'to': 4.40, 'cut': .74}, rnd=.10, tip=1.25),
           _wing(8.63, 1.00, .40, -.46, 2.0, thick=.07, rnd=.12, tip=.66)],
    struts=[{'a': ('wing', 1, 3.00, .40), 'b': ('wing', 0, 3.10, .14), 'w': .07}, {'a': ('wing', 1, 3.00, .40), 'b': ('wing', 0, 3.10, .70), 'w': .07},
            {'a': (.30, .58, .42), 'b': ('wing', 0, .42, .14), 'w': .05}, {'a': (.30, -.12, .46), 'b': ('wing', 0, .42, .70), 'w': .05}],
    boxes=[{'at': (0, .98, .46), 'size': (.18, .92, .14), 'colour': 'metal'}, {'at': (0, .30, .98), 'size': (.50, .36, .06), 'colour': 'radiator', 'taper': .95}],
    prop={'y': 1.66, 'radius': 1.38, 'blades': 2, 'chord': .25, 'pitch': 2.6, 'spinner_len': .36, 'spinner_r': .22},
    scheme=dict(ALBATROS_D5A['scheme'], upper_cols=[(124, 74, 52), (70, 88, 50)], wood_col=(184, 132, 72), nose_col=(126, 124, 110)))

# A DFW C.V: span 13.27 m, length 7.875 m. Two bays of struts, a deep body with the engine's heads out of the top of the nose,
# the exhaust carried up over the top wing, a radiator in the top wing; the pilot under the wing, the observer behind him
# with his Parabellum on a ring.
DFW_C5 = {
    'slug': 'dfw-c5', 'size_tol': .02, 'name': 'DFW C.V', 'span': 13.27, 'length': 7.875, 'seed': 1918, 'paint_y': (-5.70, 2.60),
    'fuselage': [(1.95, .26, .22, -.28, 2.2), (1.75, .38, .40, -.48, 3.0), (1.20, .44, .52, -.60, 4.0), (.50, .45, .55, -.62, 4.0), (-.30, .44, .54, -.60, 4.0),
                 (-1.20, .40, .50, -.52, 4.0), (-2.20, .32, .42, -.40, 4.0), (-3.20, .23, .34, -.28, 4.0), (-4.20, .13, .26, -.16, 4.0), (-4.95, .04, .21, -.04, 4.0)],
    'fuse_round': 4.0,
    'wings': [dict(_wing(13.29, 1.65, .78, 1.18, 1.0, thick=.07, ailerons={'from': 4.70, 'to': 6.40, 'cut': .74}, rnd=.08, tip=1.35), step=.36),
              dict(_wing(12.80, 1.52, .55, -.56, 2.0, thick=.07, rnd=.08, tip=1.25), step=.36)],
    'struts': [{'a': ('wing', 1, 2.70, .15), 'b': ('wing', 0, 2.70, .15)}, {'a': ('wing', 1, 2.70, .72), 'b': ('wing', 0, 2.70, .72)},
               {'a': ('wing', 1, 5.30, .15), 'b': ('wing', 0, 5.40, .15)}, {'a': ('wing', 1, 5.30, .72), 'b': ('wing', 0, 5.40, .72)},
               {'a': (.36, .62, .50), 'b': ('wing', 0, .46, .15), 'w': .06}, {'a': (.36, -.08, .53), 'b': ('wing', 0, .46, .72), 'w': .06}],
    'wires': [{'a': ('wing', 1, .50, .15), 'b': ('wing', 0, 2.70, .15)}, {'a': ('wing', 1, 2.70, .15), 'b': ('wing', 0, 5.40, .15)},
              {'a': ('wing', 0, .46, .15), 'b': ('wing', 1, 2.70, .15)}, {'a': ('wing', 0, 2.70, .15), 'b': ('wing', 1, 5.30, .15)},
              {'a': ('wing', 1, .50, .72), 'b': ('wing', 0, 2.70, .72)}, {'a': ('wing', 1, 2.70, .72), 'b': ('wing', 0, 5.40, .72)}],
    'tailplane': {'half_span': 1.80, 'root_chord': 1.20, 'le_y': -4.17, 'chord_line': .8, 'z': .20, 'thick': .05, 'start': .0,
                  'tip_chord': .80, 'planform': 'taper', 'round': .35},
    'elevator': {'from': .05, 'to': 1.75, 'cut': .58},
    'fin': {'height': .95, 'root_chord': 1.00, 'le_y': -4.475, 'chord_line': .8, 'z': .19, 'thick': .05, 'tip_chord': .50, 'planform': 'taper', 'round': .5},
    'rudder': {'from': .0, 'to': .90, 'cut': .45},
    'prop': {'y': 1.98, 'radius': 1.45, 'blades': 2, 'chord': .27, 'pitch': 2.5, 'spinner_len': .42, 'spinner_r': .25},
    'boxes': [{'at': (0, 1.28, .56), 'size': (.20, .80, .12), 'colour': 'metal'}, {'at': (0, .36, 1.24), 'size': (.70, .45, .06), 'colour': 'radiator', 'taper': .95}],
    'pipes': [{'a': (.30, 1.10, .58), 'b': (.34, .95, 1.66), 'r': .055, 'one': True}],
    'canopy': [(.18, .01, .10), (.12, .17, .17), (.07, .01, .16)],
    'pilot': {'y': -.12, 'z': .56},
    'ring': {'y': -1.10, 'z': .52, 'r': .40, 'gun': 'parabellum', 'rest': 15, 'post': .34},
    'gear': {'fixed': True, 'track': 1.95, 'axle_y': .65, 'axle_z': -1.52, 'wheel_r': .40, 'wheel_w': .11,
             'legs': [(.42, 1.15, -.58), (.42, .35, -.60)], 'wires': [((.42, 1.15, -.58), (.82, .65, -1.50))]},
    'tailskid': {'top': (0, -4.50, -.16), 'foot': (0, -4.95, -.55)},
    'cannons': {'at': 'nose', 'sides': (1,), 'x': .20, 'z': .56, 'from': .25, 'to': 1.00, 'r': .014, 'jacket': .032},
    # printed lozenge fabric, dark above and pale below, a grey-green metal nose, the straight cross of 1918, a white rudder
    'scheme': dict(_GER, upper='lozenge', under='lozenge', cell=.22,
                   upper_cols=[(56, 74, 60), (44, 58, 92), (96, 74, 104), (148, 124, 72), (86, 100, 70)],
                   under_cols=[(194, 154, 162), (152, 182, 196), (210, 192, 134), (170, 154, 190), (160, 190, 152)],
                   side_under_z=-.48, nose_y=.55, nose_col=(96, 108, 98), cockpit=(-.14, .34, .26), cockpit2=(-1.10, .40, .34), rib=.30, rib_shade=.84,
                   marks=[('wing_top', 0, 5.70, 1.30, 'balken'), ('wing_bottom', 1, 5.40, 1.20, 'balken'), ('side', -3.00, -.05, .62, 'balken')],
                   rudder={'y': -4.68, 'z': .19, 'cross': (-5.05, .62, .48, 'balken')},
                   swatches={'cowl': (96, 108, 98), 'cover': (96, 108, 98), 'strut': (96, 108, 98), 'radiator': (60, 52, 40), 'metal': (64, 62, 58), 'spinner': (96, 108, 98)}),
}

# A Royal Aircraft Factory R.E.8: span 12.98 m, length 8.50 m. A long upper wing far over the lower, its overhang braced by
# sloping struts; an air-cooled V-12 under a big scoop, two exhaust stacks standing up over the top wing, a four-bladed
# propeller, the observer's Lewis on a Scarff ring.
RE8 = {
    'slug': 'raf-re8', 'size_tol': .02, 'name': 'Royal Aircraft Factory R.E.8', 'span': 12.98, 'length': 8.50, 'seed': 1917, 'paint_y': (-6.40, 2.55),
    'fuselage': [(2.10, .30, .30, -.40, 2.5), (1.85, .42, .45, -.55, 3.0), (1.30, .45, .52, -.62, 3.5), (.50, .43, .50, -.60, 4.0), (-.40, .40, .46, -.55, 4.0),
                 (-1.40, .34, .40, -.46, 4.0), (-2.60, .25, .32, -.33, 4.0), (-3.80, .16, .25, -.20, 4.0), (-4.90, .08, .20, -.09, 4.0), (-5.65, .03, .17, -.03, 4.0)],
    'fuse_round': 4.0,
    'wings': [dict(_wing(13.00, 1.70, .85, 1.25, 3.5, thick=.065, ailerons={'from': 4.20, 'to': 6.30, 'cut': .74}, rnd=.06, tip=1.50), step=.36),
              dict(_wing(10.80, 1.70, .65, -.56, 3.5, thick=.065, ailerons={'from': 3.40, 'to': 5.20, 'cut': .74}, rnd=.06, tip=1.50), step=.36)],
    'struts': [{'a': ('wing', 1, 2.40, .15), 'b': ('wing', 0, 2.40, .15)}, {'a': ('wing', 1, 2.40, .72), 'b': ('wing', 0, 2.40, .72)},
               {'a': ('wing', 1, 4.60, .15), 'b': ('wing', 0, 4.60, .15)}, {'a': ('wing', 1, 4.60, .72), 'b': ('wing', 0, 4.60, .72)},
               {'a': ('wing', 1, 4.60, .15), 'b': ('wing', 0, 5.90, .20), 'w': .05}, {'a': ('wing', 1, 4.60, .72), 'b': ('wing', 0, 5.90, .70), 'w': .05},
               {'a': (.38, .62, .48), 'b': ('wing', 0, .45, .15), 'w': .06}, {'a': (.38, -.05, .46), 'b': ('wing', 0, .45, .72), 'w': .06}],
    'wires': [{'a': ('wing', 1, .50, .15), 'b': ('wing', 0, 2.40, .15)}, {'a': ('wing', 1, 2.40, .15), 'b': ('wing', 0, 4.60, .15)},
              {'a': ('wing', 0, .45, .15), 'b': ('wing', 1, 2.40, .15)}, {'a': ('wing', 0, 2.40, .15), 'b': ('wing', 1, 4.60, .15)},
              {'a': ('wing', 1, .50, .72), 'b': ('wing', 0, 2.40, .72)}, {'a': ('wing', 1, 2.40, .72), 'b': ('wing', 0, 4.60, .72)}],
    'tailplane': {'half_span': 1.75, 'root_chord': 1.10, 'le_y': -4.92, 'chord_line': .8, 'z': .15, 'thick': .05, 'start': .0,
                  'tip_chord': .70, 'planform': 'taper', 'round': .30},
    'elevator': {'from': .05, 'to': 1.70, 'cut': .55},
    'fin': {'height': .72, 'root_chord': .78, 'le_y': -5.42, 'chord_line': .8, 'z': .15, 'thick': .05, 'tip_chord': .45, 'planform': 'taper', 'round': .5},
    'rudder': {'from': .0, 'to': .70, 'cut': .36},
    'prop': {'y': 2.18, 'radius': 1.37, 'blades': 4, 'chord': .20, 'pitch': 2.3, 'spinner_len': .12, 'spinner_r': .11},
    'boxes': [{'at': (0, 1.45, .58), 'size': (.44, .70, .22), 'colour': 'cowl'}],
    'pipes': [{'a': (.18, 1.55, .58), 'b': (.18, 1.30, 2.00), 'r': .055}],
    'canopy': [(-.02, .01, .10), (-.08, .17, .17), (-.13, .01, .16)],
    'pilot': {'y': -.20, 'z': .52},
    'ring': {'y': -1.20, 'z': .46, 'r': .40, 'gun': 'lewis', 'rest': 15, 'post': .32},
    'gear': {'fixed': True, 'track': 2.00, 'axle_y': .85, 'axle_z': -1.50, 'wheel_r': .40, 'wheel_w': .11,
             'legs': [(.42, 1.30, -.58), (.42, .45, -.58)], 'wires': [((.42, 1.30, -.58), (.86, .85, -1.48))]},
    'tailskid': {'top': (0, -5.20, -.10), 'foot': (0, -5.62, -.50)},
    'cannons': {'at': 'nose', 'sides': (-1,), 'x': .46, 'z': .22, 'from': .40, 'to': 1.30, 'r': .014, 'jacket': .034},
    'scheme': dict(_RFC, upper='plain', upper_col=(88, 80, 50), under_col=(204, 192, 154), nose_y=.95, nose_col=(150, 152, 148),
                   cockpit=(-.22, .32, .25), cockpit2=(-1.20, .40, .34), seams=[.40, -1.4, -2.6, -3.8],
                   marks=[('wing_top', 0, 5.30, 1.40, 'rfc'), ('wing_bottom', 1, 4.20, 1.35, 'rfc'), ('side', -2.90, -.04, .62, 'rfc')],
                   swatches={'cowl': (150, 152, 148), 'cover': (88, 80, 50), 'strut': (150, 108, 64)}),
}

# A Royal Aircraft Factory S.E.5a: span 8.11 m, length 6.38 m. Square and solid: a flat radiator in a square nose, long
# exhaust pipes, equal wings with raked tips and two bays of struts, a Vickers down the left and a Lewis over the top wing.
SE5A = {
    'slug': 'raf-se5a', 'size_tol': .02, 'name': 'Royal Aircraft Factory S.E.5a', 'span': 8.11, 'length': 6.38, 'seed': 1918, 'paint_y': (-5.00, 2.10),
    'fuselage': [(1.58, .36, .40, -.40, 5.0), (1.35, .40, .45, -.50, 5.0), (.80, .42, .48, -.55, 5.0), (.10, .42, .50, -.56, 5.0), (-.60, .40, .55, -.53, 4.5),
                 (-1.40, .34, .46, -.45, 4.5), (-2.30, .26, .36, -.34, 4.5), (-3.20, .17, .27, -.21, 4.5), (-4.00, .07, .21, -.08, 4.5), (-4.45, .02, .19, -.02, 4.5)],
    'fuse_round': 5.0,
    'wings': [_wing(8.13, 1.52, .62, .92, 5.0, thick=.065, ailerons={'from': 2.40, 'to': 3.90, 'cut': .74}, rnd=.14, tip=1.30),
              _wing(8.13, 1.52, .22, -.50, 5.0, thick=.065, ailerons={'from': 2.40, 'to': 3.90, 'cut': .74}, rnd=.14, tip=1.30)],
    'struts': [{'a': ('wing', 1, 1.75, .15), 'b': ('wing', 0, 1.75, .15)}, {'a': ('wing', 1, 1.75, .72), 'b': ('wing', 0, 1.75, .72)},
               {'a': ('wing', 1, 3.35, .15), 'b': ('wing', 0, 3.35, .15)}, {'a': ('wing', 1, 3.35, .72), 'b': ('wing', 0, 3.35, .72)},
               {'a': (.38, .55, .46), 'b': ('wing', 0, .42, .15), 'w': .05}, {'a': (.38, -.15, .50), 'b': ('wing', 0, .42, .72), 'w': .05}],
    'wires': [{'a': ('wing', 1, .45, .15), 'b': ('wing', 0, 1.75, .15)}, {'a': ('wing', 1, 1.75, .15), 'b': ('wing', 0, 3.35, .15)},
              {'a': ('wing', 0, .42, .15), 'b': ('wing', 1, 1.75, .15)}, {'a': ('wing', 0, 1.75, .15), 'b': ('wing', 1, 3.35, .15)}],
    'tailplane': {'half_span': 1.40, 'root_chord': 1.00, 'le_y': -3.45, 'chord_line': .8, 'z': .18, 'thick': .05, 'start': .0,
                  'tip_chord': .70, 'planform': 'taper', 'round': .35},
    'elevator': {'from': .05, 'to': 1.36, 'cut': .55},
    'fin': {'height': .80, 'root_chord': .90, 'le_y': -3.74, 'chord_line': .8, 'z': .17, 'thick': .05, 'tip_chord': .50, 'planform': 'taper', 'round': .5},
    'rudder': {'from': .0, 'to': .76, 'cut': .42},
    'prop': {'y': 1.64, 'radius': 1.30, 'blades': 2, 'chord': .25, 'pitch': 2.8, 'spinner_len': .10, 'spinner_r': .10},
    'faces': [{'y': 1.585, 'w': .60, 'h': .74, 'z': .0, 'colour': 'radiator'}],
    'pipes': [{'a': (.44, 1.10, .06), 'b': (.40, -1.10, .02), 'r': .04}],
    'lewis_top': {'at': (0, .10, 1.04), 'len': 1.0},
    'canopy': [(-.12, .01, .10), (-.18, .17, .18), (-.23, .01, .17)],
    'pilot': {'y': -.66, 'z': .58},
    'gear': {'fixed': True, 'track': 1.60, 'axle_y': .55, 'axle_z': -1.27, 'wheel_r': .36, 'wheel_w': .10,
             'legs': [(.38, .90, -.52), (.38, .15, -.54)], 'wires': [((.38, .90, -.52), (.76, .55, -1.25))]},
    'tailskid': {'top': (0, -3.95, -.10), 'foot': (0, -4.32, -.48)},
    'cannons': {'at': 'nose', 'sides': (-1,), 'x': .14, 'z': .50, 'from': -.10, 'to': .80, 'r': .014, 'jacket': .034},
    'scheme': dict(_RFC, upper='plain', upper_col=(88, 80, 50), under_col=(204, 192, 154), nose_y=.40, nose_col=(116, 120, 118),
                   cockpit=(-.66, .30, .24), seams=[.40, -1.0, -2.0, -3.0],
                   marks=[('wing_top', 0, 3.00, 1.10, 'rfc'), ('wing_bottom', 1, 3.00, 1.10, 'rfc'), ('side', -2.10, -.03, .62, 'rfc')],
                   swatches={'cowl': (116, 120, 118), 'cover': (88, 80, 50), 'strut': (150, 108, 64), 'radiator': (86, 78, 60)}),
}

# A Bristol F.2b Fighter: span 11.96 m, length 7.87 m. The body hung between the wings, clear of the lower one on struts, its
# underside sweeping up to a tail as high as the top longeron; a Falcon behind a tall radiator; the gunner's Lewis on a ring.
BRISTOL_F2B = {
    'slug': 'bristol-f2b', 'size_tol': .02, 'name': 'Bristol F.2b Fighter', 'span': 11.96, 'length': 7.87, 'seed': 1918, 'paint_y': (-5.90, 2.40),
    'fuselage': [(2.10, .36, .38, -.42, 4.0), (1.90, .42, .44, -.50, 4.5), (1.30, .44, .50, -.55, 4.5), (.50, .44, .52, -.55, 4.5), (-.40, .42, .52, -.48, 4.5),
                 (-1.30, .36, .50, -.36, 4.5), (-2.30, .28, .48, -.20, 4.5), (-3.30, .19, .46, -.02, 4.5), (-4.30, .10, .44, .16, 4.5), (-5.00, .03, .42, .30, 4.5)],
    'fuse_round': 4.5,
    'wings': [dict(_wing(11.98, 1.68, .80, 1.05, 3.5, thick=.065, ailerons={'from': 4.00, 'to': 5.80, 'cut': .74}, rnd=.10, tip=1.45), step=.36),
              dict(_wing(11.40, 1.68, .55, -.98, 3.5, thick=.065, ailerons={'from': 3.80, 'to': 5.55, 'cut': .74}, rnd=.10, tip=1.45), step=.36)],
    'struts': [{'a': ('wing', 1, 2.60, .15), 'b': ('wing', 0, 2.60, .15)}, {'a': ('wing', 1, 2.60, .72), 'b': ('wing', 0, 2.60, .72)},
               {'a': ('wing', 1, 4.90, .15), 'b': ('wing', 0, 4.90, .15)}, {'a': ('wing', 1, 4.90, .72), 'b': ('wing', 0, 4.90, .72)},
               {'a': (.34, .70, -.53), 'b': ('wing', 1, .40, .15), 'w': .06}, {'a': (.32, -.10, -.46), 'b': ('wing', 1, .40, .72), 'w': .06},
               {'a': (.38, .62, .50), 'b': ('wing', 0, .45, .15), 'w': .06}, {'a': (.38, -.10, .50), 'b': ('wing', 0, .45, .72), 'w': .06}],
    'wires': [{'a': ('wing', 1, .45, .15), 'b': ('wing', 0, 2.60, .15)}, {'a': ('wing', 1, 2.60, .15), 'b': ('wing', 0, 4.90, .15)},
              {'a': ('wing', 0, .45, .15), 'b': ('wing', 1, 2.60, .15)}, {'a': ('wing', 0, 2.60, .15), 'b': ('wing', 1, 4.90, .15)},
              {'a': ('wing', 1, .45, .72), 'b': ('wing', 0, 2.60, .72)}, {'a': ('wing', 1, 2.60, .72), 'b': ('wing', 0, 4.90, .72)}],
    'tailplane': {'half_span': 1.75, 'root_chord': 1.10, 'le_y': -4.30, 'chord_line': .8, 'z': .42, 'thick': .05, 'start': .0,
                  'tip_chord': .70, 'planform': 'taper', 'round': .30},
    'elevator': {'from': .05, 'to': 1.70, 'cut': .55},
    'fin': {'height': .90, 'root_chord': .95, 'le_y': -4.68, 'chord_line': .8, 'z': .42, 'thick': .05, 'tip_chord': .50, 'planform': 'taper', 'round': .5},
    'rudder': {'from': .0, 'to': .86, 'cut': .42},
    'prop': {'y': 2.14, 'radius': 1.40, 'blades': 2, 'chord': .27, 'pitch': 2.9, 'spinner_len': .10, 'spinner_r': .12},
    'faces': [{'y': 2.095, 'w': .62, 'h': .74, 'z': -.02, 'colour': 'radiator'}],
    'pipes': [{'a': (.45, 1.40, .10), 'b': (.42, -.60, .05), 'r': .045}],
    'canopy': [(-.08, .01, .10), (-.14, .17, .18), (-.19, .01, .17)],
    'pilot': {'y': -.12, 'z': .62},
    'ring': {'y': -1.10, 'z': .55, 'r': .42, 'gun': 'lewis', 'rest': 15, 'post': .30},
    'gear': {'fixed': True, 'track': 1.85, 'axle_y': .72, 'axle_z': -1.72, 'wheel_r': .40, 'wheel_w': .11,
             'legs': [(.36, 1.20, -.56), (.36, .45, -.54)], 'wires': [((.36, 1.20, -.56), (.80, .72, -1.70))]},
    'tailskid': {'top': (0, -4.50, .14), 'foot': (0, -4.95, -.42)},
    'cannons': {'at': 'nose', 'sides': (1,), 'x': .0, 'z': .45, 'from': .40, 'to': 1.60, 'r': .014, 'jacket': .034},
    'scheme': dict(_RFC, upper='plain', upper_col=(88, 80, 50), under_col=(204, 192, 154), nose_y=1.15, nose_col=(120, 122, 118),
                   cockpit=(-.14, .32, .25), cockpit2=(-1.10, .42, .34), seams=[.45, -1.3, -2.4, -3.5], side_under_z=None,
                   marks=[('wing_top', 0, 4.70, 1.40, 'rfc'), ('wing_bottom', 1, 4.60, 1.35, 'rfc'), ('side', -2.70, .14, .60, 'rfc')],
                   swatches={'cowl': (120, 122, 118), 'cover': (88, 80, 50), 'strut': (150, 108, 64), 'radiator': (86, 78, 60)}),
}

# ---------------------------------------------------------------- ten more of Red Baron's fighters, 1915-18
# Sizes from the published figures (span, length); shapes from period photographs and the usual descriptions.
_FR = {'blue': (52, 84, 150), 'white': (232, 230, 220), 'red': (176, 44, 40), 'black': (22, 22, 22)}
_FR_RUDDER = [(52, 84, 150), (232, 230, 220), (176, 44, 40)]
_RFC_RUDDER = [(36, 46, 96), (228, 226, 216), (160, 38, 36)]
_NOFIN = {'cut': .0, 'hinge': .2}                                  # a rudder with no fin in front of it: all of it turns

def _tail_scaled(S, k):
    """the same plane with everything behind the wing's root brought forward by k (a shorter body, the same front)"""
    T = dict(S)
    T['fuselage'] = [(y*k if y < 0 else y,) + tuple(st[1:]) for st in [s for s in S['fuselage']] for y in [st[0]]]
    for key in ('tailplane', 'fin'):
        T[key] = dict(S[key], le_y=S[key]['le_y']*k)
    T['tailskid'] = {'top': (0, S['tailskid']['top'][1]*k, S['tailskid']['top'][2]), 'foot': (0, S['tailskid']['foot'][1]*k, S['tailskid']['foot'][2])}
    sc = dict(S['scheme']); ru = dict(sc['rudder']); ru['y'] *= k
    if 'end' in ru: ru['end'] *= k
    sc['rudder'] = ru; sc['marks'] = [m if m[0] != 'side' else (m[0], m[1]*k) + tuple(m[2:]) for m in sc['marks']]; T['scheme'] = sc
    T['paint_y'] = (S['paint_y'][0]*k, S['paint_y'][1])
    return T

# A Fokker E.III: span 9.52 m, length 7.20 m. A monoplane, the wing at the top of a slab-sided steel-tube body, braced by wires
# to a pyramid over the cockpit and to the undercarriage below; turned by warping the wing (here its outer trailing edge moves);
# a horseshoe cowl open at the bottom, one gun off to the right, an all-moving comma rudder and no fin.
FOKKER_E3 = {
    'slug': 'fokker-e3', 'size_tol': .02, 'name': 'Fokker E.III', 'span': 9.52, 'length': 7.20, 'seed': 1915, 'paint_y': (-5.92, 1.96),
    'fuselage': [(1.48, .42, .42, -.44, 2.0), (1.08, .40, .42, -.46, 2.6), (.50, .36, .40, -.44, 4.0), (-.30, .34, .37, -.40, 4.5),
                 (-1.20, .28, .31, -.33, 4.5), (-2.40, .20, .23, -.23, 4.5), (-3.60, .12, .16, -.13, 4.5), (-4.60, .05, .10, -.05, 4.5),
                 (-5.05, .02, .08, -.02, 4.5)],
    'fuse_round': 4.5,
    'wings': [dict(_wing(9.55, 1.80, .62, .36, 1.0, thick=.06, ailerons={'from': 3.30, 'to': 4.70, 'cut': .80}, rnd=.28, tip=1.55), step=.30)],
    'struts': [{'a': (.30, .52, .40), 'b': (0, .22, 1.10), 'w': .05}, {'a': (.30, -.22, .38), 'b': (0, .22, 1.10), 'w': .05}],
    'wires': [{'a': (0, .22, 1.10), 'b': ('wing', 0, 2.30, .12)}, {'a': (0, .22, 1.10), 'b': ('wing', 0, 4.00, .12)},
              {'a': (0, .22, 1.10), 'b': ('wing', 0, 2.30, .62)}, {'a': (0, .22, 1.10), 'b': ('wing', 0, 4.00, .62)},
              {'a': (.10, .50, -1.20), 'b': ('wing', 0, 2.30, .12)}, {'a': (.10, .50, -1.20), 'b': ('wing', 0, 4.00, .12)},
              {'a': (.10, .50, -1.20), 'b': ('wing', 0, 2.30, .62)}, {'a': (.10, .50, -1.20), 'b': ('wing', 0, 4.00, .62)}],
    'tailplane': {'half_span': 1.55, 'root_chord': 1.05, 'le_y': -4.20, 'chord_line': 1.0, 'z': .06, 'thick': .04, 'start': .0,
                  'tip_chord': .50, 'planform': 'taper', 'round': .55},
    'elevator': {'from': .04, 'to': 1.52, 'cut': .25},
    'fin': {'height': 1.00, 'root_chord': .80, 'le_y': -4.78, 'chord_line': .5, 'z': -.16, 'thick': .04, 'tip_chord': .58,
            'planform': 'taper', 'round': .7},
    'rudder': dict(_NOFIN, **{'from': .0, 'to': .98}),
    'prop': {'y': 1.55, 'radius': 1.30, 'blades': 2, 'chord': .22, 'pitch': 2.3, 'spinner_len': .07, 'spinner_r': .08},
    'cowl': {'back': 1.06, 'front': 1.50, 'r': .46, 'open': .34}, 'engine': {'y': 1.28, 'r': .40, 'cyl': 9},
    'pilot': {'y': -.52, 'z': .46},
    'gear': {'fixed': True, 'track': 1.80, 'axle_y': .50, 'axle_z': -1.20, 'wheel_r': .36, 'wheel_w': .09,
             'legs': [(.32, .95, -.44), (.32, .05, -.42)]},
    'tailskid': {'top': (0, -4.70, -.05), 'foot': (0, -5.05, -.45)},
    'cannons': {'at': 'nose', 'sides': (1,), 'x': .16, 'z': .47, 'from': .05, 'to': .85, 'r': .014, 'jacket': .03},
    # clear-doped linen over the whole airframe, a bare aluminium cowl and front panels, the 1915 cross on white squares
    'scheme': dict(_GER, upper='plain', upper_col=(200, 182, 138), under_col=(212, 196, 156), nose_y=.92, nose_col=(168, 168, 160),
                   cockpit=(-.50, .30, .22), rib=.30, seams=[.40, -.80, -2.0],
                   marks=[('wing_top', 0, 3.90, 1.20, 'pattee'), ('wing_bottom', 0, 3.90, 1.20, 'pattee'), ('side', -3.10, -.02, .40, 'pattee')],
                   rudder={'y': -4.78, 'z': -.16, 'cross': (-5.20, .34, .50, 'pattee')},
                   swatches={'cowl': (168, 168, 160), 'cover': (200, 182, 138), 'strut': (60, 58, 54), 'metal': (62, 60, 56)}),
}

# A Nieuport 11 "Bebe": upper span 7.52 m (chord 1.20), lower 7.40 m (chord 0.70), length 5.50 m. A sesquiplane: the narrow lower
# wing on one spar, V struts between them; a rotary in a horseshoe cowl, a Lewis on the top wing firing over the propeller,
# a balanced rudder with no fin.
NIEUPORT_11 = {
    'slug': 'nieuport-11', 'size_tol': .02, 'name': 'Nieuport 11', 'span': 7.52, 'length': 5.50, 'seed': 1916, 'paint_y': (-4.45, 1.72),
    'fuselage': [(.92, .44, .44, -.44, 2.0), (.60, .38, .41, -.46, 2.5), (.10, .34, .41, -.44, 3.4), (-.60, .32, .38, -.40, 4.0),
                 (-1.40, .26, .30, -.32, 4.0), (-2.30, .18, .22, -.22, 4.0), (-3.10, .10, .15, -.12, 4.0), (-3.60, .03, .11, -.03, 4.0)],
    'fuse_round': 4.0,
    'wings': [_wing(7.55, 1.20, .72, .95, 0.0, thick=.05, ailerons={'from': 2.30, 'to': 3.62, 'cut': .72}, rnd=.28, tip=.95),
              _wing(7.40, .70, .42, -.42, 1.5, thick=.05, rnd=.30, tip=.55)],
    'struts': [{'a': ('wing', 1, 2.95, .45), 'b': ('wing', 0, 3.00, .12), 'w': .06}, {'a': ('wing', 1, 2.95, .45), 'b': ('wing', 0, 3.00, .72), 'w': .06},
               {'a': (.28, .55, .42), 'b': ('wing', 0, .36, .12), 'w': .05}, {'a': (.28, .00, .44), 'b': ('wing', 0, .36, .72), 'w': .05}],
    'wires': [{'a': ('wing', 1, .40, .30), 'b': ('wing', 0, 2.95, .12)}, {'a': ('wing', 1, .40, .60), 'b': ('wing', 0, 2.95, .72)}],
    'tailplane': {'half_span': 1.20, 'root_chord': .82, 'le_y': -3.00, 'chord_line': .8, 'z': .10, 'thick': .04, 'start': .0,
                  'tip_chord': .52, 'planform': 'taper', 'round': .5},
    'elevator': {'from': .04, 'to': 1.16, 'cut': .50},
    'fin': {'height': .80, 'root_chord': .60, 'le_y': -3.52, 'chord_line': .5, 'z': -.02, 'thick': .04, 'tip_chord': .52,
            'planform': 'taper', 'round': .75},
    'rudder': dict(_NOFIN, **{'from': .0, 'to': .78}),
    'prop': {'y': 1.30, 'radius': 1.10, 'blades': 2, 'chord': .21, 'pitch': 2.1, 'spinner_len': .08, 'spinner_r': .08},
    'cowl': {'back': .86, 'front': 1.25, 'r': .45, 'open': .32}, 'engine': {'y': 1.06, 'r': .39, 'cyl': 9},
    'canopy': [(-.22, .01, .08), (-.26, .14, .14), (-.30, .01, .13)],
    'pilot': {'y': -.66, 'z': .50},
    'gear': {'fixed': True, 'track': 1.45, 'axle_y': .42, 'axle_z': -1.06, 'wheel_r': .30, 'wheel_w': .08,
             'legs': [(.30, .70, -.44), (.30, .10, -.44)]},
    'tailskid': {'top': (0, -3.30, -.06), 'foot': (0, -3.62, -.40)},
    'lewis_top': {'at': (0, .30, 1.06), 'len': 1.0},
    # aluminium-doped fabric, a bare cowl, French cockades on both wings and the body, the rudder blue, white and red
    'scheme': dict(_FR, upper='plain', upper_col=(172, 174, 170), under_col=(186, 186, 180), nose_y=.75, nose_col=(150, 150, 146),
                   cockpit=(-.66, .28, .22), seams=[.40, -.90, -1.9],
                   marks=[('wing_top', 0, 2.95, 1.00, 'french'), ('wing_bottom', 1, 2.95, .62, 'french'), ('side', -1.75, -.02, .52, 'french')],
                   rudder={'y': -3.52, 'end': -4.12, 'z': -.02, 'stripes': _FR_RUDDER},
                   swatches={'cowl': (150, 150, 146), 'cover': (172, 174, 170), 'strut': (150, 112, 70), 'metal': (62, 60, 56)}),
}

# A Nieuport 17: span 8.16 m, length 5.80 m. The Nieuport 11 grown: broader wings (upper chord 1.31, lower 0.705), a bigger
# Le Rhone; in the RFC's silver dope with its roundels, its Lewis on a Foster mount over the top wing.
NIEUPORT_17 = dict(NIEUPORT_11, slug='nieuport-17', name='Nieuport 17', span=8.16, length=5.80, seed=1917, paint_y=(-4.70, 1.80),
    fuselage=[(.96, .46, .46, -.46, 2.0), (.64, .40, .43, -.48, 2.5), (.12, .35, .43, -.46, 3.4), (-.60, .33, .40, -.42, 4.0),
              (-1.45, .27, .32, -.34, 4.0), (-2.40, .19, .23, -.23, 4.0), (-3.25, .10, .16, -.12, 4.0), (-3.82, .03, .12, -.03, 4.0)],
    wings=[_wing(8.19, 1.31, .78, 1.00, 0.0, thick=.05, ailerons={'from': 2.45, 'to': 3.94, 'cut': .72}, rnd=.28, tip=1.05),
           _wing(7.80, .705, .45, -.44, 1.5, thick=.05, rnd=.30, tip=.56)],
    struts=[{'a': ('wing', 1, 3.15, .45), 'b': ('wing', 0, 3.20, .12), 'w': .065}, {'a': ('wing', 1, 3.15, .45), 'b': ('wing', 0, 3.20, .72), 'w': .065},
            {'a': (.29, .60, .44), 'b': ('wing', 0, .38, .12), 'w': .05}, {'a': (.29, .00, .46), 'b': ('wing', 0, .38, .72), 'w': .05}],
    wires=[{'a': ('wing', 1, .42, .30), 'b': ('wing', 0, 3.15, .12)}, {'a': ('wing', 1, .42, .60), 'b': ('wing', 0, 3.15, .72)}],
    tailplane=dict(NIEUPORT_11['tailplane'], half_span=1.30, root_chord=.86, le_y=-3.20),
    fin=dict(NIEUPORT_11['fin'], le_y=-3.74, root_chord=.62, height=.84),
    rudder=dict(_NOFIN, **{'from': .0, 'to': .82}),
    prop={'y': 1.36, 'radius': 1.22, 'blades': 2, 'chord': .22, 'pitch': 2.3, 'spinner_len': .08, 'spinner_r': .08},
    cowl={'back': .90, 'front': 1.31, 'r': .47, 'open': .32}, engine={'y': 1.10, 'r': .41, 'cyl': 9},
    pilot={'y': -.68, 'z': .52},
    gear={'fixed': True, 'track': 1.55, 'axle_y': .44, 'axle_z': -1.14, 'wheel_r': .32, 'wheel_w': .08,
          'legs': [(.31, .74, -.46), (.31, .10, -.46)]},
    tailskid={'top': (0, -3.48, -.06), 'foot': (0, -3.84, -.42)},
    lewis_top={'at': (0, .34, 1.11), 'len': 1.0},
    scheme=dict(_RFC, upper='plain', upper_col=(170, 172, 168), under_col=(184, 184, 178), nose_y=.78, nose_col=(150, 150, 146),
                cockpit=(-.68, .28, .22), seams=[.40, -.95, -2.0],
                marks=[('wing_top', 0, 3.15, 1.05, 'rfc'), ('wing_bottom', 1, 3.15, .64, 'rfc'), ('side', -1.85, -.02, .54, 'rfc')],
                rudder={'y': -3.74, 'end': -4.36, 'z': -.02, 'stripes': _RFC_RUDDER},
                swatches={'cowl': (150, 150, 146), 'cover': (170, 172, 168), 'strut': (150, 112, 70), 'metal': (62, 60, 56)}))

# A Nieuport 28: span 8.00 m, length 6.20 m. A slim round body, two full wings of much the same size with rounded tips, one bay
# of parallel struts, ailerons on the lower wing only; a Gnome in a round cowl open at the bottom, two Vickers off to the left;
# a fin. In the Air Service's colours: the French camouflage above, red, blue and white roundels.
NIEUPORT_28 = {
    'slug': 'nieuport-28', 'size_tol': .02, 'name': 'Nieuport 28', 'span': 8.00, 'length': 6.20, 'seed': 1918, 'paint_y': (-4.95, 1.95),
    'fuselage': [(1.06, .44, .44, -.44, 2.0), (.70, .40, .43, -.46, 2.2), (.10, .36, .44, -.44, 2.4), (-.60, .34, .42, -.40, 2.5),
                 (-1.50, .28, .34, -.32, 2.5), (-2.50, .19, .25, -.22, 2.5), (-3.40, .10, .17, -.12, 2.5), (-4.00, .03, .13, -.03, 2.5)],
    'fuse_round': 2.5,
    'wings': [_wing(8.03, 1.30, .78, .92, 0.0, thick=.05, rnd=.40, tip=.82),
              _wing(7.70, 1.20, .44, -.44, 1.5, thick=.05, ailerons={'from': 2.30, 'to': 3.70, 'cut': .72}, rnd=.40, tip=.78)],
    'struts': [{'a': ('wing', 1, 2.95, .12), 'b': ('wing', 0, 3.00, .12), 'w': .06}, {'a': ('wing', 1, 2.95, .72), 'b': ('wing', 0, 3.00, .72), 'w': .06},
               {'a': (.30, .64, .42), 'b': ('wing', 0, .36, .12), 'w': .05}, {'a': (.30, .06, .44), 'b': ('wing', 0, .36, .72), 'w': .05}],
    'wires': [{'a': ('wing', 1, .40, .12), 'b': ('wing', 0, 2.95, .12)}, {'a': ('wing', 1, .40, .72), 'b': ('wing', 0, 2.95, .72)},
              {'a': ('wing', 0, .36, .12), 'b': ('wing', 1, 2.95, .12)}, {'a': ('wing', 0, .36, .72), 'b': ('wing', 1, 2.95, .72)}],
    'tailplane': {'half_span': 1.30, 'root_chord': .90, 'le_y': -3.55, 'chord_line': .8, 'z': .12, 'thick': .04, 'start': .0,
                  'tip_chord': .55, 'planform': 'taper', 'round': .55},
    'elevator': {'from': .04, 'to': 1.26, 'cut': .50},
    'fin': {'height': .80, 'root_chord': .70, 'le_y': -3.90, 'chord_line': .7, 'z': .13, 'thick': .04, 'tip_chord': .45,
            'planform': 'taper', 'round': .7},
    'rudder': {'from': .0, 'to': .78, 'cut': .40},
    'prop': {'y': 1.50, 'radius': 1.25, 'blades': 2, 'chord': .22, 'pitch': 2.5, 'spinner_len': .10, 'spinner_r': .09},
    'cowl': {'back': 1.00, 'front': 1.44, 'r': .46, 'open': .34}, 'engine': {'y': 1.22, 'r': .40, 'cyl': 9},
    'canopy': [(-.24, .01, .08), (-.28, .14, .14), (-.32, .01, .13)],
    'pilot': {'y': -.72, 'z': .52},
    'gear': {'fixed': True, 'track': 1.60, 'axle_y': .52, 'axle_z': -1.18, 'wheel_r': .32, 'wheel_w': .09,
             'legs': [(.30, .85, -.44), (.30, .15, -.44)]},
    'tailskid': {'top': (0, -3.70, -.06), 'foot': (0, -4.04, -.42)},
    'cannons': {'at': 'nose', 'xs': (-.12, -.26), 'z': .46, 'from': -.05, 'to': .78, 'r': .014, 'jacket': .03},
    'scheme': {'upper': 'french', 'upper_cols': [(122, 74, 46), (58, 82, 50), (128, 140, 80), (198, 178, 126), (44, 42, 40)],
               'under_col': (208, 198, 152), 'side_under_z': -.36, 'cockpit': (-.72, .28, .22), 'seams': [.50, -.40, -1.5],
               'blue': (40, 56, 120), 'white': (232, 230, 220), 'red': (176, 44, 40), 'black': (22, 22, 22),
               'marks': [('wing_top', 0, 3.05, 1.00, 'usas'), ('wing_bottom', 1, 2.95, .95, 'usas'), ('side', -1.95, -.02, .52, 'usas')],
               'rudder': {'y': -4.12, 'end': -4.60, 'z': .13, 'stripes': [(176, 44, 40), (232, 230, 220), (40, 56, 120)]},
               'swatches': {'cowl': (150, 150, 146), 'cover': (198, 178, 126), 'strut': (150, 112, 70), 'metal': (62, 60, 56)}},
}

# A Sopwith Pup: span 8.08 m, length 5.89 m. Two equal wings of about 1.5 m chord, one bay, ailerons on both; a small Le Rhone
# under a horseshoe cowl, one Vickers in the middle; RFC khaki above and clear linen below.
SOPWITH_PUP = {
    'slug': 'sopwith-pup', 'size_tol': .02, 'name': 'Sopwith Pup', 'span': 8.08, 'length': 5.89, 'seed': 1916, 'paint_y': (-4.70, 1.90),
    'fuselage': [(.98, .44, .44, -.46, 2.0), (.62, .38, .44, -.48, 2.6), (.10, .34, .45, -.48, 3.5), (-.50, .33, .42, -.46, 4.0),
                 (-1.20, .30, .36, -.40, 4.0), (-2.00, .24, .29, -.31, 4.0), (-2.85, .16, .22, -.20, 4.0), (-3.55, .07, .18, -.08, 4.0),
                 (-3.95, .02, .16, -.02, 4.0)],
    'fuse_round': 4.0,
    'wings': [_wing(8.11, 1.46, .66, 1.02, 0.0, ailerons={'from': 2.40, 'to': 3.90, 'cut': .74}, rnd=.12),
              _wing(8.08, 1.46, .22, -.48, 3.0, ailerons={'from': 2.40, 'to': 3.90, 'cut': .74}, rnd=.12)],
    'struts': [{'a': ('wing', 1, 2.70, .12), 'b': ('wing', 0, 2.70, .12)}, {'a': ('wing', 1, 2.70, .70), 'b': ('wing', 0, 2.70, .70)},
               {'a': (.34, .50, .44), 'b': ('wing', 0, .42, .12), 'w': .06}, {'a': (.34, -.18, .46), 'b': ('wing', 0, .42, .70), 'w': .06}],
    'wires': [{'a': ('wing', 1, .40, .12), 'b': ('wing', 0, 2.70, .12)}, {'a': ('wing', 1, .40, .70), 'b': ('wing', 0, 2.70, .70)},
              {'a': ('wing', 0, .42, .12), 'b': ('wing', 1, 2.70, .12)}, {'a': ('wing', 0, .42, .70), 'b': ('wing', 1, 2.70, .70)},
              {'a': ('wing', 1, 2.70, .12), 'b': ('wing', 0, 2.70, .70)}, {'a': ('wing', 1, 2.70, .70), 'b': ('wing', 0, 2.70, .12)}],
    'tailplane': {'half_span': 1.30, 'root_chord': .98, 'le_y': -3.25, 'chord_line': .75, 'z': .17, 'thick': .04, 'start': .0,
                  'tip_chord': .70, 'planform': 'taper', 'round': .45},
    'elevator': {'from': .05, 'to': 1.26, 'cut': .52},
    'fin': {'height': .80, 'root_chord': .74, 'le_y': -3.60, 'chord_line': .7, 'z': .16, 'thick': .04, 'tip_chord': .50,
            'planform': 'taper', 'round': .7},
    'rudder': {'from': .0, 'to': .78, 'cut': .42},
    'prop': {'y': 1.45, 'radius': 1.30, 'blades': 2, 'chord': .22, 'pitch': 2.3, 'spinner_len': .10, 'spinner_r': .08},
    'cowl': {'back': .95, 'front': 1.38, 'r': .48, 'open': .34}, 'engine': {'y': 1.16, 'r': .41, 'cyl': 9},
    'canopy': [(-.20, .01, .10), (-.25, .16, .16), (-.30, .01, .15)],
    'pilot': {'y': -.70, 'z': .54},
    'gear': {'fixed': True, 'track': 1.52, 'axle_y': .45, 'axle_z': -1.22, 'wheel_r': .33, 'wheel_w': .09,
             'legs': [(.33, .78, -.46), (.33, .10, -.48)]},
    'tailskid': {'top': (0, -3.60, -.08), 'foot': (0, -3.98, -.48)},
    'cannons': {'at': 'nose', 'sides': (1,), 'x': .0, 'z': .55, 'from': -.10, 'to': .72, 'r': .014, 'jacket': .034},
    'scheme': dict(_RFC, upper='plain', upper_col=(88, 80, 50), under_col=(204, 192, 154), nose_y=.98, nose_col=(160, 162, 158),
                   cockpit=(-.70, .30, .23), seams=[.40, -.95, -1.9, -2.8],
                   marks=[('wing_top', 0, 3.05, 1.15, 'rfc'), ('wing_bottom', 1, 3.05, 1.15, 'rfc'), ('side', -1.80, -.02, .62, 'rfc')],
                   rudder={'y': -3.98, 'end': -4.34, 'z': .16, 'stripes': _RFC_RUDDER},
                   swatches={'cowl': (160, 162, 158), 'cover': (88, 80, 50), 'strut': (150, 108, 64)}),
}

# A Sopwith Triplane: span 8.08 m, length 5.74 m, height 3.20 m. Three narrow wings of the Pup's span, each with ailerons, one
# broad strut a side running through all three; the Pup's tail made smaller; a Clerget; one Vickers. Painted as one of No. 10
# Naval's "Black Flight": khaki with a black cowl.
SOPWITH_TRIPLANE = {
    'slug': 'sopwith-triplane', 'size_tol': .02, 'name': 'Sopwith Triplane', 'span': 8.08, 'length': 5.74, 'seed': 1917, 'paint_y': (-4.58, 1.85),
    'fuselage': [(.96, .46, .46, -.48, 2.0), (.60, .39, .45, -.50, 2.6), (.08, .35, .46, -.50, 3.5), (-.50, .34, .43, -.47, 4.0),
                 (-1.20, .30, .37, -.40, 4.0), (-2.00, .24, .29, -.31, 4.0), (-2.80, .16, .22, -.20, 4.0), (-3.45, .07, .18, -.08, 4.0),
                 (-3.85, .02, .16, -.02, 4.0)],
    'fuse_round': 4.0,
    'wings': [dict(_wing(8.11, .89, .60, 1.60, 0.0, thick=.05, ailerons={'from': 2.40, 'to': 3.95, 'cut': .70}, rnd=.10), step=.40),
              dict(_wing(8.11, .89, .40, .56, 0.0, thick=.05, ailerons={'from': 2.40, 'to': 3.95, 'cut': .70}, rnd=.10), step=.40),
              dict(_wing(8.11, .89, .18, -.50, 0.0, thick=.05, ailerons={'from': 2.40, 'to': 3.95, 'cut': .70}, rnd=.10), step=.40)],
    'struts': [{'a': ('wing', 2, 2.70, .40), 'b': ('wing', 0, 2.70, .40), 'w': .16, 't': .03},
               {'a': (.34, .48, .44), 'b': ('wing', 0, .40, .12), 'w': .05}, {'a': (.34, -.06, .45), 'b': ('wing', 0, .40, .70), 'w': .05}],
    'wires': [{'a': ('wing', 2, .40, .20), 'b': ('wing', 0, 2.70, .20)}, {'a': ('wing', 0, .40, .20), 'b': ('wing', 2, 2.70, .20)},
              {'a': ('wing', 2, .40, .60), 'b': ('wing', 0, 2.70, .60)}],
    'tailplane': {'half_span': 1.22, 'root_chord': .92, 'le_y': -3.17, 'chord_line': .75, 'z': .17, 'thick': .04, 'start': .0,
                  'tip_chord': .65, 'planform': 'taper', 'round': .45},
    'elevator': {'from': .05, 'to': 1.18, 'cut': .52},
    'fin': {'height': .80, 'root_chord': .72, 'le_y': -3.52, 'chord_line': .7, 'z': .16, 'thick': .04, 'tip_chord': .50,
            'planform': 'taper', 'round': .7},
    'rudder': {'from': .0, 'to': .78, 'cut': .42},
    'prop': {'y': 1.40, 'radius': 1.31, 'blades': 2, 'chord': .23, 'pitch': 2.4, 'spinner_len': .10, 'spinner_r': .08},
    'cowl': {'back': .92, 'front': 1.34, 'r': .50, 'open': .36}, 'engine': {'y': 1.12, 'r': .43, 'cyl': 9},
    'canopy': [(-.22, .01, .10), (-.27, .16, .16), (-.32, .01, .15)],
    'pilot': {'y': -.70, 'z': .54},
    'gear': {'fixed': True, 'track': 1.52, 'axle_y': .44, 'axle_z': -1.25, 'wheel_r': .33, 'wheel_w': .09,
             'legs': [(.33, .76, -.48), (.33, .10, -.50)]},
    'tailskid': {'top': (0, -3.50, -.08), 'foot': (0, -3.88, -.48)},
    'cannons': {'at': 'nose', 'sides': (1,), 'x': .0, 'z': .55, 'from': -.12, 'to': .70, 'r': .014, 'jacket': .034},
    'scheme': dict(_RFC, upper='plain', upper_col=(88, 80, 50), under_col=(204, 192, 154), nose_y=.96, nose_col=(26, 26, 26),
                   cockpit=(-.70, .30, .23), seams=[.40, -.95, -1.9, -2.8],
                   marks=[('wing_top', 0, 3.10, .80, 'rfc'), ('wing_bottom', 2, 3.10, .80, 'rfc'), ('side', -1.80, -.02, .62, 'rfc')],
                   rudder={'y': -3.86, 'end': -4.24, 'z': .16, 'stripes': _RFC_RUDDER},
                   swatches={'cowl': (26, 26, 26), 'cover': (88, 80, 50), 'strut': (150, 108, 64)}),
}

# A SPAD VII: span 7.82 m, length 6.08 m. The XIII's smaller forerunner: the same round radiator nose and thin wings with the
# extra struts halfway out, a shorter body, one Vickers; clear-doped linen with French cockades.
SPAD_VII = dict(_tail_scaled(SPAD_XIII, .954), slug='spad-s7', size_tol=.02, name='SPAD S.VII', span=7.82, length=6.08, seed=1916,
    wings=[_wing(7.85, 1.30, .42, .78, 0.0, thick=.06, ailerons={'from': 2.35, 'to': 3.72, 'cut': .74}, rnd=.05),
           _wing(7.57, 1.20, .37, -.42, 0.0, thick=.06, rnd=.05)],
    struts=[{'a': ('wing', 1, 3.05, .15), 'b': ('wing', 0, 3.05, .15)}, {'a': ('wing', 1, 3.05, .70), 'b': ('wing', 0, 3.05, .70)},
            {'a': ('wing', 1, 1.65, .15), 'b': ('wing', 0, 1.65, .15), 'w': .05, 't': .022}, {'a': ('wing', 1, 1.65, .70), 'b': ('wing', 0, 1.65, .70), 'w': .05, 't': .022},
            {'a': (.41, .32, .46), 'b': ('wing', 0, .41, .15), 'w': .06}, {'a': (.41, -.24, .48), 'b': ('wing', 0, .41, .70), 'w': .06}],
    wires=[{'a': ('wing', 1, .44, .15), 'b': ('wing', 0, 3.05, .15)}, {'a': ('wing', 1, .44, .70), 'b': ('wing', 0, 3.05, .70)},
           {'a': ('wing', 0, .41, .15), 'b': ('wing', 1, 3.05, .15)}, {'a': ('wing', 0, .41, .70), 'b': ('wing', 1, 3.05, .70)}],
    cannons={'at': 'nose', 'sides': (1,), 'x': .0, 'z': .55, 'from': -.02, 'to': .78, 'r': .014, 'jacket': .034})
SPAD_VII['scheme'] = dict(SPAD_VII['scheme'], upper='plain', upper_col=(198, 180, 132), under_col=(210, 198, 158),
                          marks=[('wing_top', 0, 3.10, 1.10, 'french'), ('wing_bottom', 1, 3.00, 1.00, 'french'), ('side', -1.90, -.02, .56, 'french')],
                          swatches=dict(SPAD_XIII['scheme']['swatches'], cover=(198, 180, 132)))

# An Albatros D.II: upper span 8.50 m, lower 8.00 m, length 7.35 m. Two full wings, the upper brought down close over the
# plywood body, parallel struts; an early one, with the flat Windhoff radiators on each side of the body; twin Spandaus.
ALBATROS_D2 = dict(ALBATROS_D3, slug='albatros-d2', name='Albatros D.II', span=8.50, length=7.35, seed=1916,
    wings=[_wing(8.53, 1.55, .78, .78, 0.0, thick=.065, ailerons={'from': 2.90, 'to': 4.15, 'cut': .74}, rnd=.12, tip=1.20),
           _wing(8.00, 1.40, .38, -.46, 2.0, thick=.065, rnd=.12, tip=1.10)],
    struts=[{'a': ('wing', 1, 2.85, .12), 'b': ('wing', 0, 2.95, .12), 'w': .06}, {'a': ('wing', 1, 2.85, .72), 'b': ('wing', 0, 2.95, .72), 'w': .06},
            {'a': (.30, .58, .40), 'b': ('wing', 0, .40, .14), 'w': .05}, {'a': (.30, -.12, .44), 'b': ('wing', 0, .40, .70), 'w': .05}],
    wires=[{'a': ('wing', 1, .45, .14), 'b': ('wing', 0, 2.90, .14)}, {'a': ('wing', 1, .45, .70), 'b': ('wing', 0, 2.90, .70)},
           {'a': ('wing', 0, .40, .14), 'b': ('wing', 1, 2.85, .14)}, {'a': ('wing', 0, .40, .70), 'b': ('wing', 1, 2.85, .70)}],
    boxes=[{'at': (0, .98, .46), 'size': (.18, .92, .14), 'colour': 'metal'},
           {'at': (.43, .45, .02), 'size': (.05, .50, .42), 'colour': 'radiator'}, {'at': (-.43, .45, .02), 'size': (.05, .50, .42), 'colour': 'radiator'}],
    prop={'y': 1.64, 'radius': 1.38, 'blades': 2, 'chord': .25, 'pitch': 2.6, 'spinner_len': .40, 'spinner_r': .22},
    scheme=dict(ALBATROS_D3['scheme'], upper_cols=[(118, 100, 58), (70, 88, 50)], under_col=(196, 198, 176),
                marks=[('wing_top', 0, 3.40, 1.05, 'pattee'), ('wing_bottom', 1, 3.20, 1.00, 'pattee'), ('side', -2.55, -.03, .52, 'pattee')]))

# A Halberstadt D.II: span 8.80 m, length 7.30 m. A slim, square-sided body, two bays of struts, the radiator in the top wing,
# ailerons on the top wing only, no fixed fin in front of the rudder; a Mercedes with its cylinders out of the top, one Spandau.
HALBERSTADT_D2 = {
    'slug': 'halberstadt-d2', 'size_tol': .02, 'name': 'Halberstadt D.II', 'span': 8.80, 'length': 7.30, 'seed': 1916, 'paint_y': (-5.70, 2.25),
    'fuselage': [(1.60, .24, .24, -.28, 2.0), (1.38, .34, .38, -.42, 3.0), (.90, .37, .42, -.48, 4.0), (.20, .37, .43, -.50, 4.5),
                 (-.60, .35, .41, -.46, 4.5), (-1.50, .29, .34, -.38, 4.5), (-2.50, .21, .26, -.27, 4.5), (-3.50, .13, .19, -.16, 4.5),
                 (-4.40, .05, .13, -.06, 4.5), (-4.75, .02, .11, -.02, 4.5)],
    'fuse_round': 4.5,
    'wings': [_wing(8.83, 1.40, .72, .96, 0.0, thick=.06, ailerons={'from': 3.05, 'to': 4.30, 'cut': .74}, rnd=.10, tip=1.30),
              _wing(8.40, 1.35, .40, -.46, 2.0, thick=.06, rnd=.10, tip=1.25)],
    'struts': [{'a': ('wing', 1, 1.90, .12), 'b': ('wing', 0, 1.95, .12)}, {'a': ('wing', 1, 1.90, .72), 'b': ('wing', 0, 1.95, .72)},
               {'a': ('wing', 1, 3.70, .12), 'b': ('wing', 0, 3.80, .12)}, {'a': ('wing', 1, 3.70, .72), 'b': ('wing', 0, 3.80, .72)},
               {'a': (.30, .58, .42), 'b': ('wing', 0, .38, .12), 'w': .05}, {'a': (.30, -.04, .44), 'b': ('wing', 0, .38, .72), 'w': .05}],
    'wires': [{'a': ('wing', 1, .42, .12), 'b': ('wing', 0, 1.95, .12)}, {'a': ('wing', 1, 1.90, .12), 'b': ('wing', 0, 3.80, .12)},
              {'a': ('wing', 0, .38, .12), 'b': ('wing', 1, 1.90, .12)}, {'a': ('wing', 0, 1.95, .12), 'b': ('wing', 1, 3.70, .12)},
              {'a': ('wing', 1, .42, .72), 'b': ('wing', 0, 1.95, .72)}, {'a': ('wing', 1, 1.90, .72), 'b': ('wing', 0, 3.80, .72)}],
    'tailplane': {'half_span': 1.50, 'root_chord': 1.00, 'le_y': -4.20, 'chord_line': .8, 'z': .10, 'thick': .04, 'start': .0,
                  'tip_chord': .60, 'planform': 'taper', 'round': .45},
    'elevator': {'from': .05, 'to': 1.46, 'cut': .52},
    'fin': {'height': .92, 'root_chord': .70, 'le_y': -4.68, 'chord_line': .5, 'z': -.06, 'thick': .04, 'tip_chord': .56,
            'planform': 'taper', 'round': .7},
    'rudder': dict(_NOFIN, **{'from': .0, 'to': .90}),
    'prop': {'y': 1.62, 'radius': 1.36, 'blades': 2, 'chord': .24, 'pitch': 2.5, 'spinner_len': .30, 'spinner_r': .18},
    'boxes': [{'at': (0, 1.00, .46), 'size': (.18, .85, .16), 'colour': 'metal'}, {'at': (0, .30, 1.00), 'size': (.44, .36, .06), 'colour': 'radiator', 'taper': .95}],
    'pipes': [{'a': (.30, 1.30, .30), 'b': (.36, .55, .22), 'r': .04, 'one': True}],
    'canopy': [(-.10, .01, .10), (-.15, .15, .16), (-.20, .01, .15)],
    'pilot': {'y': -.45, 'z': .52},
    'gear': {'fixed': True, 'track': 1.70, 'axle_y': .58, 'axle_z': -1.28, 'wheel_r': .36, 'wheel_w': .10,
             'legs': [(.34, .98, -.46), (.34, .22, -.48)], 'wires': [((.34, .98, -.46), (.70, .58, -1.26))]},
    'tailskid': {'top': (0, -4.40, -.08), 'foot': (0, -4.80, -.46)},
    'cannons': {'at': 'nose', 'sides': (1,), 'x': .10, 'z': .52, 'from': -.02, 'to': .70, 'r': .014, 'jacket': .03},
    # mottled greens and browns above, pale blue below, the 1916 cross, a white rudder with a cross
    'scheme': dict(_GER, upper='patches', upper_cols=[(84, 96, 58), (110, 88, 60), (128, 122, 84)], under_col=(150, 182, 200), patch=.8,
                   nose_y=1.10, nose_col=(120, 118, 106), cockpit=(-.48, .28, .22), rib=.28, side_under_z=None,
                   marks=[('wing_top', 0, 3.50, 1.05, 'pattee'), ('wing_bottom', 1, 3.30, 1.00, 'pattee'), ('side', -2.60, -.02, .48, 'pattee')],
                   rudder={'y': -4.68, 'z': -.06, 'cross': (-5.05, .38, .46, 'pattee')},
                   swatches={'cowl': (120, 118, 106), 'cover': (84, 96, 58), 'strut': (70, 72, 60), 'radiator': (70, 60, 44), 'metal': (66, 64, 60), 'spinner': (120, 118, 106)}),
}

# A Pfalz D.III: span 9.40 m, length 6.95 m. A round plywood monocoque body, the upper wing much the larger with the radiator
# set to the right in it, one bay of struts to a narrower two-spar lower wing; the guns buried in the body, only their
# muzzles showing; a small fin. Pfalz's silver-grey finish all over.
PFALZ_D3 = {
    'slug': 'pfalz-d3', 'size_tol': .02, 'name': 'Pfalz D.III', 'span': 9.40, 'length': 6.95, 'seed': 1917, 'paint_y': (-5.35, 2.25),
    'fuselage': [(1.58, .22, .22, -.26, 2.0), (1.36, .34, .36, -.42, 2.0), (.90, .39, .44, -.50, 2.0), (.20, .40, .47, -.53, 2.0),
                 (-.60, .39, .46, -.51, 2.0), (-1.50, .33, .39, -.43, 2.0), (-2.50, .23, .29, -.30, 2.0), (-3.50, .13, .20, -.17, 2.0),
                 (-4.30, .05, .14, -.06, 2.0), (-4.65, .02, .12, -.02, 2.0)],
    'fuse_round': 2.0,
    'wings': [_wing(9.43, 1.40, .80, .84, 0.0, thick=.06, ailerons={'from': 3.25, 'to': 4.60, 'cut': .74}, rnd=.12, tip=1.15),
              _wing(8.60, 1.05, .45, -.46, 2.0, thick=.06, rnd=.15, tip=.80)],
    'struts': [{'a': ('wing', 1, 3.15, .14), 'b': ('wing', 0, 3.25, .12), 'w': .065}, {'a': ('wing', 1, 3.15, .70), 'b': ('wing', 0, 3.25, .70), 'w': .065},
               {'a': (.30, .60, .42), 'b': ('wing', 0, .40, .12), 'w': .05}, {'a': (.30, -.02, .45), 'b': ('wing', 0, .40, .70), 'w': .05}],
    'wires': [{'a': ('wing', 1, .45, .20), 'b': ('wing', 0, 3.15, .12)}, {'a': ('wing', 1, .45, .70), 'b': ('wing', 0, 3.15, .70)},
              {'a': ('wing', 0, .40, .12), 'b': ('wing', 1, 3.15, .14)}],
    'tailplane': {'half_span': 1.40, 'root_chord': 1.00, 'le_y': -3.95, 'chord_line': .8, 'z': .10, 'thick': .04, 'start': .0,
                  'tip_chord': .55, 'planform': 'taper', 'round': .5},
    'elevator': {'from': .05, 'to': 1.36, 'cut': .52},
    'fin': {'height': .82, 'root_chord': .78, 'le_y': -4.25, 'chord_line': .8, 'z': .10, 'thick': .04, 'tip_chord': .46, 'planform': 'taper', 'round': .6},
    'rudder': {'from': .0, 'to': .80, 'cut': .40},
    'prop': {'y': 1.60, 'radius': 1.38, 'blades': 2, 'chord': .25, 'pitch': 2.6, 'spinner_len': .32, 'spinner_r': .21},
    'boxes': [{'at': (.30, .28, .90), 'size': (.40, .34, .06), 'colour': 'radiator', 'taper': .95}],
    'pipes': [{'a': (.36, 1.25, .26), 'b': (.44, .50, .22), 'r': .04, 'one': True}],
    'canopy': [(-.10, .01, .10), (-.15, .15, .17), (-.20, .01, .16)],
    'pilot': {'y': -.45, 'z': .52},
    'gear': {'fixed': True, 'track': 1.76, 'axle_y': .55, 'axle_z': -1.28, 'wheel_r': .37, 'wheel_w': .10,
             'legs': [(.36, .96, -.48), (.36, .22, -.50)], 'wires': [((.36, .96, -.48), (.74, .55, -1.26))]},
    'tailskid': {'top': (0, -4.20, -.10), 'foot': (0, -4.62, -.46)},
    'cannons': {'at': 'nose', 'x': .12, 'z': .40, 'from': .70, 'to': 1.10, 'r': .014},
    'scheme': dict(_GER, upper='plain', upper_col=(164, 168, 166), under_col=(176, 180, 178), nose_y=1.10, nose_col=(132, 134, 130),
                   cockpit=(-.48, .28, .22), rib=.30, side_under_z=None, seams=[.60, -.80, -2.2],
                   marks=[('wing_top', 0, 3.80, 1.05, 'pattee'), ('wing_bottom', 1, 3.40, .84, 'pattee'), ('side', -2.50, -.03, .50, 'pattee')],
                   rudder={'y': -4.40, 'z': .10, 'cross': (-4.70, .48, .42, 'pattee')},
                   swatches={'cowl': (132, 134, 130), 'cover': (164, 168, 166), 'strut': (120, 122, 118), 'radiator': (70, 60, 44), 'metal': (66, 64, 60), 'spinner': (132, 134, 130)}),
}

# ---------------------------------------------------------------- 1943-44
# A North American P-51D: span 11.28 m, length 9.83 m. A straight tapered wing with square tips, a bubble canopy, the radiator's
# scoop under the belly, a four-bladed propeller, wide wheels folding inward, three guns in each wing.
P51D = {
    'slug': 'north-american-p51d', 'name': 'North American P-51D Mustang', 'span': 11.28, 'length': 9.83, 'seed': 1944,
    'markings': 'usaaf', 'paint_y': (-6.80, 3.75), 'roughness': .42,
    'fuselage': [(2.72, .33, .35, -.37), (2.40, .39, .43, -.50), (1.80, .43, .50, -.62), (1.00, .44, .54, -.70), (.30, .44, .57, -.74),
                 (-.40, .44, .57, -.76), (-1.20, .43, .54, -.74), (-2.00, .39, .50, -.66), (-2.90, .33, .46, -.52), (-3.80, .26, .43, -.38),
                 (-4.70, .18, .41, -.24), (-5.50, .10, .39, -.12), (-6.05, .04, .37, -.03)],
    'fuse_round': 2.5,
    'wing': {'root_chord': 2.64, 'le_y': .75, 'chord_line': .32, 'z': -.52, 'dihedral': 5.0, 'washout': -1.5,
             'thick_root': .15, 'thick_tip': .11, 'camber': .015, 'start': .35, 'tip_chord': 1.27, 'planform': 'taper', 'round': .06},
    'ailerons': {'from': 3.45, 'to': 5.35, 'cut': .78},
    'flaps': {'from': .50, 'to': 3.40, 'cut': .78},
    'tailplane': {'half_span': 2.00, 'root_chord': 1.25, 'le_y': -5.05, 'chord_line': .35, 'z': .40, 'thick': .10,
                  'start': .05, 'tip_chord': .62, 'planform': 'taper', 'round': .10},
    'elevator': {'from': .10, 'to': 1.90, 'cut': .62},
    'fin': {'height': 1.55, 'root_chord': 1.46, 'le_y': -4.95, 'chord_line': .55, 'z': .34, 'thick': .10, 'tip_chord': .62,
            'planform': 'taper', 'round': .16},
    'rudder': {'from': .05, 'to': 1.48, 'cut': .58},
    'prop': {'y': 2.75, 'radius': 1.70, 'blades': 4, 'chord': .30, 'pitch': 3.4, 'spinner_len': .67, 'spinner_r': .35},
    'canopy': [(.64, .02, .24), (.42, .25, .31), (.10, .40, .35), (-.35, .47, .37), (-.85, .45, .36), (-1.30, .33, .30), (-1.62, .15, .18), (-1.80, .02, .05)],
    'canopy_round': .82,
    'gear': {'track': 3.60, 'top_x': 1.80, 'top': (.50, -.40), 'wheel_y': .62, 'wheel_z': -1.72, 'wheel_r': .34, 'wheel_w': .18, 'fold': 'in'},
    'tailwheel': {'y': -5.15, 'z': -.74, 'r': .16},
    'scoop': {'at': (0, -1.50, -.90), 'size': (.54, 2.30, .40), 'taper': .68},
    'exhausts': {'x': .40, 'z': .12, 'from': 1.25, 'to': 2.35, 'count': 6},
    'cannons': {'xs': [2.35, 2.55, 2.75], 'len': [.10, .08, .06], 'r': .022},
    # bare metal, an olive strip before the windscreen, invasion stripes, the star and bar, a red nose
    'paint': {'metal': (172, 176, 180), 'olive': (66, 70, 46), 'white': (234, 234, 230), 'black': (22, 22, 24), 'blue': (30, 44, 84),
              'nose': (172, 40, 36), 'spinner': (172, 40, 36), 'yellow': (226, 182, 40)},
    'roundels': {'upper': (4.20, .48), 'lower': (4.20, .48), 'side': (-2.72, -.06, .40), 'wing_stripes': 1.60, 'fuse_stripes': -2.40,
                 'antiglare': (.62, 2.40, .30, .40), 'nose_y': 2.40, 'fin_z': .52},
}

# A Focke-Wulf Fw 190A-8: span 10.51 m, length 9.00 m. A big round cowl with a cooling fan behind the spinner, a short tapered
# wing, a low blown canopy, a tall fin, long wheels folding inward, two cannon in each wing.
FW190A8 = {
    'slug': 'focke-wulf-fw190a8', 'name': 'Focke-Wulf Fw 190A-8', 'span': 10.51, 'length': 9.00, 'seed': 1944,
    'markings': 'luftwaffe', 'paint_y': (-6.55, 3.15),
    'fuselage': [(2.38, .56, .56, -.58), (2.22, .65, .65, -.67), (1.60, .66, .66, -.68), (1.05, .64, .66, -.70), (.50, .55, .63, -.70),
                 (-.10, .47, .59, -.68), (-.80, .44, .57, -.62), (-1.60, .39, .53, -.54), (-2.50, .32, .48, -.44), (-3.40, .25, .44, -.33),
                 (-4.30, .18, .41, -.22), (-5.10, .11, .39, -.12), (-5.70, .04, .37, -.03)],
    'fuse_round': 2.2,
    'wing': {'root_chord': 2.29, 'le_y': .68, 'chord_line': .28, 'z': -.52, 'dihedral': 5.5, 'washout': -2.0,
             'thick_root': .15, 'thick_tip': .09, 'camber': .015, 'start': .40, 'tip_chord': 1.20, 'planform': 'taper', 'round': .10},
    'ailerons': {'from': 3.10, 'to': 5.00, 'cut': .78},
    'flaps': {'from': .55, 'to': 3.05, 'cut': .80},
    'tailplane': {'half_span': 1.825, 'root_chord': 1.20, 'le_y': -4.72, 'chord_line': .30, 'z': .43, 'thick': .10,
                  'start': .05, 'tip_chord': .60, 'planform': 'taper', 'round': .12},
    'elevator': {'from': .10, 'to': 1.72, 'cut': .62},
    'fin': {'height': 1.50, 'root_chord': 1.40, 'le_y': -4.80, 'chord_line': .60, 'z': .34, 'thick': .10, 'tip_chord': .68,
            'planform': 'taper', 'round': .15},
    'rudder': {'from': .05, 'to': 1.42, 'cut': .58},
    'prop': {'y': 2.40, 'radius': 1.65, 'blades': 3, 'chord': .36, 'pitch': 3.3, 'spinner_len': .40, 'spinner_r': .29},
    'cowl': {'back': 2.05, 'front': 2.42, 'r': .665, 'open': .52, 'z': -.01, 'paint': 'auto'},
    'faces': [{'y': 2.30, 'r': .53, 'z': -.01, 'colour': 'black'}],
    'canopy': [(.42, .02, .24), (.16, .25, .31), (-.30, .35, .33), (-.85, .33, .31), (-1.35, .23, .25), (-1.80, .09, .13), (-2.05, .01, .04)],
    'canopy_round': .88,
    'gear': {'track': 3.50, 'top_x': 1.75, 'top': (.52, -.40), 'wheel_y': .80, 'wheel_z': -1.84, 'wheel_r': .35, 'wheel_w': .17, 'fold': 'in'},
    'tailwheel': {'y': -4.95, 'z': -.80, 'r': .18},
    'stain': {'from': 1.00, 'z': -.08},
    'cannons': {'xs': [.85, 2.40], 'len': [.48, .22], 'r': .026},
    # RLM 74 and 75 greys above, 76 pale blue below and mottled up the sides, yellow under the cowl, a black-green spinner
    'paint': {'upper_a': (78, 84, 84), 'upper_b': (102, 100, 108), 'under': (164, 176, 180), 'yellow': (226, 180, 30),
              'white': (230, 230, 226), 'black': (20, 20, 20), 'spinner': (34, 38, 34), 'demarcation_z': -.02, 'spine_z': .50},
    'roundels': {'upper': (3.75, 1.00), 'lower': (3.65, 1.00), 'side': (-2.45, -.02, .80), 'band_y': None, 'nose_y': 1.05,
                 'nose_under': True, 'nose_z': -.30, 'nose_w': .70, 'tips': False},
}

# ---------------------------------------------------------------- a heavy bomber
# An Avro Lancaster B.I: span 31.09 m (102 ft), length 21.18 m (69 ft 6 in), four Merlins on a mid-set wing whose middle part
# is straight and flat and whose outer parts taper and rise 7 degrees, twin oval fins on the tailplane's tips, big wheels
# folding back into the inner nacelles, and three power-worked turrets: nose (two guns), mid-upper (two) and tail (four).
# Our own shape from the published sizes. RAF Bomber Command's night scheme; the code letters are made up, and there is no
# serial and no nose art. The letters are XI-T on the left side and T-IX on the right (the two sides share one picture, so
# the pair reads the other way round there). They were XX until 27 December 2026: XX was a real unit's code (No. 631
# Squadron), and so is every doubled letter that reads the same in a mirror. Neither XI nor IX is in the published list
# of the RAF's unit codes (en.wikipedia.org/wiki/List_of_RAF_squadron_codes, read 27 December 2026).
# (The two model files in flight/models/ had the picture inside them repainted by hand that day, with no Blender to hand:
# the second X painted out and the I drawn. A fresh build from this file gives the same letters.)
LANCASTER = {
    'slug': 'avro-lancaster-b1', 'name': 'Avro Lancaster B.I', 'span': 31.09, 'length': 21.18, 'seed': 1943, 'size_tol': .12,
    'markings': 'bomber', 'paint_y': (-14.3, 7.8), 'paint_z': (-1.5, 3.1),
    'fuselage': [(7.00, .22, .20, -.60, 2.1), (6.88, .42, .50, -.90, 2.2), (6.55, .62, .72, -1.10, 2.5), (6.00, .74, .82, -1.20, 3.0), (5.30, .82, .94, -1.25),
                 (4.60, .86, 1.12, -1.25), (3.60, .88, 1.22, -1.25), (2.00, .88, 1.25, -1.25), (0, .88, 1.25, -1.25), (-2.60, .87, 1.23, -1.23),
                 (-4.80, .85, 1.18, -1.14), (-6.80, .80, 1.08, -.94), (-8.80, .72, .98, -.70), (-10.60, .62, .90, -.46),
                 (-11.90, .53, .84, -.28), (-12.50, .48, .80, -.20), (-12.74, .46, .78, -.18)],
    'fuse_round': 3.6,
    'wing': {'root_chord': 4.88, 'le_y': 1.22, 'chord_line': .68, 'z': -.30, 'dihedral': 7.0, 'dihedral_from': 4.30, 'washout': -2.0,
             'thick_root': .18, 'thick_tip': .12, 'camber': .02, 'start': .80, 'tip_chord': 2.20, 'planform': 'taper', 'taper_from': 4.30,
             'round': .07, 'step': .62, 'cstep': .62, 'pts': 13},
    'ailerons': {'from': 9.70, 'to': 14.90, 'cut': .78},
    'flaps': {'from': 1.00, 'to': 9.50, 'cut': .82},
    'tailplane': {'half_span': 5.03, 'root_chord': 2.35, 'le_y': -10.15, 'chord_line': .45, 'z': .45, 'thick': .10,
                  'start': .40, 'tip_chord': 1.80, 'planform': 'taper', 'round': .02, 'cstep': .50, 'pts': 10},
    'elevator': {'from': .55, 'to': 4.86, 'cut': .60},
    'fins': [{'x': 5.03, 'height': 3.72, 'root_chord': 2.30, 'le_y': -10.22, 'chord_line': .46, 'z': -.86, 'thick': .09, 'tip_chord': .30, 'planform': 'oval', 'cstep': .30, 'pts': 10},
             {'x': -5.03, 'height': 3.72, 'root_chord': 2.30, 'le_y': -10.22, 'chord_line': .46, 'z': -.86, 'thick': .09, 'tip_chord': .30, 'planform': 'oval', 'cstep': .30, 'pts': 10}],
    'rudder': {'from': .30, 'to': 3.42, 'cut': .56},
    # the engines, from the right wing's outer one to the left's: where each sits, its cowling, its propeller's place
    'engines': [{'x': 7.85, 'z': -.02, 'front': 3.72, 'back': -1.70, 'r': .60, 'prop_y': 3.74, 'radiator': True, 'stubs': 6},
                {'x': 3.62, 'z': -.46, 'front': 4.28, 'back': -4.05, 'r': .64, 'prop_y': 4.30, 'radiator': True, 'stubs': 6},
                {'x': -3.62, 'z': -.46, 'front': 4.28, 'back': -4.05, 'r': .64, 'prop_y': 4.30, 'radiator': True, 'stubs': 6},
                {'x': -7.85, 'z': -.02, 'front': 3.72, 'back': -1.70, 'r': .60, 'prop_y': 3.74, 'radiator': True, 'stubs': 6}],
    'prop': {'y': 4.30, 'radius': 1.98, 'blades': 3, 'chord': .34, 'pitch': 4.2, 'spinner_len': .62, 'spinner_r': .36, 'rings': 8, 'pts': 6, 'spinner_seg': 16},
    # the greenhouse over the cockpit, its frames; the bomb aimer's blister under the nose turret, the astrodome
    'canopy': [(5.28, .02, .40), (5.02, .40, .56), (4.50, .56, .62), (3.50, .56, .62), (2.70, .44, .56), (2.20, .04, .34)],
    'canopy_round': .62, 'canopy_frames': {'hoops': [5.02, 4.60, 4.10, 3.55, 3.00, 2.62], 'rails': [2, 5, 7.5, 10, 13]},
    'blisters': [{'at': (0, 6.72, -.38), 'r': (.50, .44, .52)}, {'at': (0, 2.05, 1.30), 'r': (.24, .24, .20), 'seg': 10}],
    'turrets': [{'name': 'nose', 'at': (0, 6.42, .80), 'r': .44, 'cut': .40, 'guns': 2, 'spread': .26, 'gz': -.04, 'len': .50, 'bars': 3},
                {'name': 'dorsal', 'at': (0, -5.20, 1.24), 'r': .46, 'cut': .30, 'guns': 2, 'spread': .26, 'gz': .06, 'len': .62, 'aft': True},
                {'name': 'tail', 'at': (0, -12.85, .30), 'r': .50, 'cut': .72, 'guns': 4, 'spread': .15, 'gz': 0, 'len': .47, 'aft': True, 'bars': 3}],
    'gear': {'fold': 'back', 'track': 7.24, 'top': (.92, -.80), 'wheel_y': .86, 'wheel_z': -2.46, 'wheel_r': .84, 'wheel_w': .50},
    'tailwheel': {'y': -11.60, 'z': -.95, 'r': .38, 'w': .12, 'top': -.30},
    # RAF Bomber Command, 1942-45: dark green and dark earth above, night black below and up the sides
    'paint': {'upper_a': (68, 76, 54), 'upper_b': (116, 98, 70), 'black': (26, 26, 28), 'code': (140, 50, 44), 'spinner': (26, 26, 28),
              'yellow': (214, 176, 56), 'red': (146, 42, 38), 'blue': (36, 44, 86), 'white': (224, 224, 216), 'demarcation_z': .74},
    # the wings' roundels (span, diameter), the side's (y, z, diameter), the code letters each side of it, the fins' flash
    'roundels': {'upper': (11.20, 2.20), 'side': (-6.85, -.02, 1.30), 'codes': [(-4.55, 'X'), (-5.40, 'I'), (-8.25, 'T')], 'code_h': 1.02, 'code_z': -.04,
                 'fin_y': -9.90, 'fin_z': .82, 'fin_flash': (-10.95, -11.85, 1.42, 2.02), 'bomb_doors': (4.30, -5.75, .80), 'patch': 3.4},
}

# ------------------------------------------------------------------ shapes
def naca(x, t, m=0.0, p=0.4):
    """a NACA 4-digit section at chord position x (0..1): (upper z, lower z)"""
    yt = 5*t*(.2969*math.sqrt(max(x, 0)) - .1260*x - .3516*x*x + .2843*x**3 - .1036*x**4)
    yc = (m/p/p*(2*p*x - x*x)) if x < p else (m/(1-p)/(1-p)*((1-2*p) + 2*p*x - x*x)) if m else 0
    return yc + yt, yc - yt

def section(t, m, a, b, n):
    """an airfoil's outline from chord a to chord b (0..1), as [(x, z)], round the top then the bottom"""
    xs = [a + (b-a)*(1-math.cos(math.pi*i/(n-1)))/2 for i in range(n)]
    up = [(x, naca(x, t, m)[0]) for x in reversed(xs)]
    lo = [(x, naca(x, t, m)[1]) for x in (xs[1:] if a == 0 else xs)]
    return up + lo

def loft(name, loops, caps=True):
    """a closed solid through rings of points, all rings the same length"""
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    rings = [[bm.verts.new(Vector(p)) for p in loop] for loop in loops]
    n = len(rings[0])
    for i in range(len(rings)-1):
        for j in range(n):
            q = (rings[i][j], rings[i][(j+1) % n], rings[i+1][(j+1) % n], rings[i+1][j])
            if len({v.co.to_tuple(5) for v in q}) >= 3:
                try: bm.faces.new(q)
                except ValueError: pass
    if caps:
        for r in (rings[0], rings[-1]):
            try: bm.faces.new(r)
            except ValueError: pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); COL.objects.link(ob); return ob

def cylinder(name, p0, p1, r, seg=16, r1=None):
    p0, p1 = Vector(p0), Vector(p1); ax = (p1-p0).normalized()
    u = ax.cross(Vector((0, 0, 1)) if abs(ax.z) < .9 else Vector((1, 0, 0))).normalized(); v = ax.cross(u)
    rr = r1 if r1 is not None else r
    loops = [[p0 + (u*math.cos(a) + v*math.sin(a))*r for a in (2*math.pi*k/seg for k in range(seg))],
             [p1 + (u*math.cos(a) + v*math.sin(a))*rr for a in (2*math.pi*k/seg for k in range(seg))]]
    return loft(name, loops)

def box(name, c, size, taper=1.0):
    (x, y, z), (w, l, h) = c, size
    ring = lambda yy, k: [(x-w/2*k, yy, z-h/2*k), (x+w/2*k, yy, z-h/2*k), (x+w/2*k, yy, z+h/2*k), (x-w/2*k, yy, z+h/2*k)]
    return loft(name, [ring(y+l/2, taper), ring(y+l*.3, 1), ring(y-l*.3, 1), ring(y-l/2, taper)])

def ellipse_chord(root, s, half, tip):
    return max(tip, root*math.sqrt(max(0.0, 1-(s/half)**2)))

def chord_of(W, s, half):
    """the chord at span s: an ellipse (the Spitfire's wing), or a straight taper whose tip is rounded off ('taper', the 109's)"""
    if W.get('planform') == 'oval':                                  # an oval (the Lancaster's fins): widest half way up
        k = (s - half/2)/(half/2); return max(W.get('tip_chord', .04), W['root_chord']*math.sqrt(max(0.0, 1-k*k)))
    if W.get('planform') == 'taper':
        if 'taper_from' in W: c = W['root_chord'] + (W['tip_chord']-W['root_chord'])*min(1.0, max(0.0, s-W['taper_from'])/(half-W['taper_from']))   # a straight middle part first (the Lancaster's)
        else: c = W['root_chord'] + (W['tip_chord']-W['root_chord'])*min(1.0, s/half)
        r0 = half*(1-W.get('round', .12))
        if s > r0: k = (s-r0)/(half-r0); c *= math.sqrt(max(0.0, 1-k*k))
        return max(c, .04)
    return ellipse_chord(W['root_chord'], s, half, W['tip_chord'])

def tiers_of(S):
    """the wings, top to bottom, each with its own span, ailerons and flaps (a monoplane has the one)"""
    if 'wings' in S: return S['wings']
    W = dict(S['wing']); W.setdefault('span', S['span']); W['ailerons'] = S.get('ailerons'); W['flaps'] = S.get('flaps'); return [W]

def surface(S, kind, side, a, b, s0, s1, steps, W=None):
    """rings for a lifting surface between span s0 and s1, chord a..b. kind: 'wing', 'tail' or 'fin'. W: which wing, of several"""
    if W is None: W = S['wing'] if kind == 'wing' else S['tailplane'] if kind == 'tail' else S['fin']
    half = W.get('span', S['span'])/2 if kind == 'wing' else W['half_span'] if kind == 'tail' else W['height']
    loops = []
    for i in range(steps):
        s = s0 + (s1-s0)*i/(steps-1)
        c = chord_of(W, s, half)
        line_y = W['le_y'] - W['chord_line']*W['root_chord']           # the straight chord line
        le = line_y + W['chord_line']*c
        if kind == 'wing':
            t = W['thick_root'] + (W['thick_tip']-W['thick_root'])*s/half; m = W['camber']
            z0 = W['z'] + s*math.tan(math.radians(W['dihedral'])); tw = math.radians(W['washout']*s/half)
            if 'dihedral_from' in W: z0 = W['z'] + max(0.0, s-W['dihedral_from'])*math.tan(math.radians(W['dihedral']))   # a flat middle part, the outer wings raised
        else:
            t = W['thick']; m = 0.0; z0 = W['z']; tw = 0.0
        pts = []
        for x, z in section(t, m, a, b, W.get('pts', 22 if kind == 'wing' else 16)):
            yy, zz = le - x*c, z*c
            py = le - W['chord_line']*c                                   # twist about the chord line
            dy, dz = yy-py, zz
            yy, zz = py + dy*math.cos(tw) - dz*math.sin(tw), dy*math.sin(tw) + dz*math.cos(tw)
            if kind == 'fin': pts.append((W.get('x', 0) + zz, yy, W['z'] + s))
            else: pts.append((side*s, yy, z0 + zz))
        loops.append(pts)
    return loops

def hinge(S, kind, side, cut, s0, s1, W=None):
    """the hinge line of a control surface: two points at chord 'cut' on the mean line"""
    def at(s):
        r = surface(S, kind, side, cut, cut+.001, s, s+.001, 2, W)[0]
        p = Vector(r[0]); q = Vector(r[len(r)//2]); return (p+q)/2
    return at(s0), at(s1)

def pivot(ob, origin, xaxis, zhint=(0, 0, 1)):
    """put the object's origin on its hinge, its X axis along the hinge (the engine turns a part about its X axis)"""
    X = Vector(xaxis).normalized(); Z = Vector(zhint); Z = (Z - X*Z.dot(X)).normalized(); Y = Z.cross(X)
    M = Matrix(((X.x, Y.x, Z.x, origin[0]), (X.y, Y.y, Z.y, origin[1]), (X.z, Y.z, Z.z, origin[2]), (0, 0, 0, 1)))
    ob.data.transform(M.inverted() @ ob.matrix_world); ob.matrix_world = M

def wing_point(S, P, side=1):
    """a strut's end: (x, y, z) as it is (x to the side asked), or ('wing', which, span, chord 0..1), a place on that wing's mean line"""
    if P[0] != 'wing': return Vector((side*P[0], P[1], P[2]))
    W = tiers_of(S)[P[1]]; r = surface(S, 'wing', side, P[3], P[3]+.001, P[2], P[2]+.001, 2, W)[0]
    return (Vector(r[0]) + Vector(r[len(r)//2]))/2

def strut(name, p0, p1, w, t, n=8):
    """a strut or a wire from p0 to p1: a lens-shaped section, w along the flight and t across"""
    p0, p1 = Vector(p0), Vector(p1); ax = (p1-p0).normalized()
    fore = Vector((0, 1, 0)); fore = fore - ax*fore.dot(ax)
    fore = fore.normalized() if fore.length > 1e-4 else Vector((0, 0, 1)); side = ax.cross(fore)
    ring = lambda p: [p + fore*(w/2*math.cos(2*math.pi*k/n)) + side*(t/2*math.sin(2*math.pi*k/n)) for k in range(n)]
    return loft(name, [ring(p0), ring(p1)])

def revolve(name, prof, zc=0.0, seg=28, caps=False):
    """a shape turned about the thrust line: prof is [(y, radius)]"""
    return loft(name, [[(r*math.cos(2*math.pi*k/seg), y, zc + r*math.sin(2*math.pi*k/seg)) for k in range(seg)] for y, r in prof], caps)

def torus(name, c, R, r, seg=28, sides=8):
    """a ring lying flat (about the vertical): a gunner's Scarff ring"""
    c = Vector(c); loops = []
    for k in range(seg+1):
        a = 2*math.pi*k/seg; out = Vector((math.cos(a), math.sin(a), 0)); ctr = c + out*R
        loops.append([ctr + out*(r*math.cos(2*math.pi*j/sides)) + Vector((0, 0, r*math.sin(2*math.pi*j/sides))) for j in range(sides)])
    return loft(name, loops, caps=False)

def machine_gun(name, at, d, kind, plain, length=None):
    """a hand-worked machine gun from its breech at 'at' along the unit direction d: 'lewis' (a fat cooling jacket and a
    flat drum on top) or 'parabellum' (a slim jacket, a belt drum under it); with a grip and a ring sight"""
    at = Vector(at); d = Vector(d).normalized(); up = Vector((0, 0, 1)); up = (up - d*up.dot(d)).normalized(); bits = []
    L = length or (1.05 if kind == 'lewis' else 1.10); jr = .048 if kind == 'lewis' else .034
    bits.append(plain(cylinder(name, at, at + d*.30, .045, 10), 'black'))                              # the receiver
    bits.append(plain(cylinder(name, at + d*.30, at + d*L*.88, jr, 12), 'black'))                      # the jacket
    bits.append(plain(cylinder(name, at + d*L*.88, at + d*L, .012, 8), 'metal'))                       # the muzzle
    bits.append(plain(cylinder(name, at - d*.26, at, .035, 8, .045), 'wood'))                          # the butt
    if kind == 'lewis': bits.append(plain(cylinder(name, at + d*.14 + up*.05, at + d*.14 + up*.11, .135, 18), 'black'))   # the pan
    else: bits.append(plain(cylinder(name, at + d*.12 - up*.05, at + d*.12 - up*.16, .07, 12), 'black'))               # the belt drum
    bits.append(plain(torus(name, at + d*.55 + up*.09, .035, .005, 12, 4), 'metal'))
    return bits

def join(name, obs):
    obs = [o for o in obs if o]
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join(); obs[0].name = name; obs[0].data.name = name
    return obs[0]

# ------------------------------------------------------------------ the paint
SZ = 2048
def regions(S):
    """how the paint is laid out. One wing: the plan from above and from below, half the width each, and the side under them.
    Several wings: the body's plan above and below in a narrow column each, and to their right a strip for each wing's top and
    another for its underside, so every wing has paint of its own."""
    span, L = S['span'], S['length']
    y0, y1 = S.get('paint_y', (-6.4, 3.7))
    z0, z1 = S.get('paint_z', (-1.2, 1.8)); R = {'y0': y0, 'y1': y1, 'z0': z0, 'z1': z1}
    if 'wings' in S:
        T = S['wings']; R['kp'] = .5/(y1-y0); R['kw'] = .5/(max(W['span'] for W in T)+.3); R['sh'] = .5/(2*len(T))
        R['mid'] = [W['le_y'] - .5*W['root_chord'] for W in T]
    else: R['k'] = .5/max(span+.6, y1-y0)
    return R

def uv_of(S, R, p, n, mode):
    """where a point falls in the paint: 'top' / 'bottom' seen from above / below, 'side' from the side, or a swatch"""
    if isinstance(mode, tuple): return mode
    if mode.startswith('tier:'):                                    # one wing of several: its own strip, top or underside
        i = int(mode[5:]); j = 2*i + (0 if n.z >= 0 else 1)
        return (.75 + p.x*R['kw'], .5 + (j+.5)*R['sh'] + (p.y-R['mid'][i])*R['kw'])
    if mode == 'wing': mode = 'top' if n.z >= 0 else 'bottom'
    if mode == 'auto': mode = 'top' if n.z > .55 else 'bottom' if n.z < -.55 else 'side'
    if mode in ('top', 'bottom') and 'kp' in R:
        return ((.125 if mode == 'top' else .375) + max(-.12, min(.12, p.x*R['kp'])), .5 + (p.y-R['y0'])*R['kp'])
    if mode in ('top', 'bottom'):
        u = .25 + p.x*R['k']; v = .5 + (p.y-R['y0'])*R['k']
        return (u + (.5 if mode == 'bottom' else 0), v)
    u = (R['y1']-p.y)/(R['y1']-R['y0']); v = .2 + (p.z-R['z0'])/(R['z1']-R['z0'])*.3
    return (u, v)

SWATCH = {'glass': (.05, .1), 'black': (.15, .1), 'tyre': (.25, .1), 'metal': (.35, .1), 'spinner': (.45, .1), 'inside': (.55, .1)}
# a plane of several wings has more plain colours: two rows of them
SWATCH2 = {k: (.05 + .1*(i % 10), .15 if i < 10 else .05) for i, k in enumerate(
    ['glass', 'black', 'tyre', 'metal', 'spinner', 'inside', 'wood', 'wire', 'cowl', 'cover', 'leather', 'radiator', 'strut', 'skin'])}
def swatches(S): return SWATCH2 if 'wings' in S else SWATCH

def unwrap(S, R, ob, mode):
    me = ob.data
    uvl = me.uv_layers.new(name='UVMap') if not me.uv_layers else me.uv_layers[0]
    mw = ob.matrix_world; nm = mw.to_3x3().inverted().transposed()
    for f in me.polygons:
        n = (nm @ f.normal).normalized()
        for li in f.loop_indices:
            p = mw @ me.vertices[me.loops[li].vertex_index].co
            if mode == 'prop':
                r = Vector((p.x, 0, p.z)).length
                uvl.data[li].uv = (.6 + .39*min(1, r/S['prop']['radius']), .05) if r > S['prop']['spinner_r']*1.05 else swatches(S)['spinner']
            else:
                uvl.data[li].uv = uv_of(S, R, p, n, mode)

def paint(S, R):
    import numpy as np
    if 'wings' in S: return paint_tiers(S, R)
    if S.get('markings') == 'bomber': return paint_bomber(S, R)
    if S.get('markings') == 'usaaf': return paint_us(S, R)
    rnd = np.random.default_rng(S['seed']); P = S['paint']; RO = S['roundels']
    img = np.zeros((SZ, SZ, 3), np.float32)
    c = lambda k: np.array(P[k], np.float32)/255
    def smooth_noise(h, w, cells, seed):
        g = np.random.default_rng(seed).standard_normal((cells, cells)).astype(np.float32)
        ys = np.linspace(0, cells-1.001, h); xs = np.linspace(0, cells-1.001, w)
        y0 = ys.astype(int); x0 = xs.astype(int); fy = (ys-y0)[:, None]; fx = (xs-x0)[None, :]
        fy = fy*fy*(3-2*fy); fx = fx*fx*(3-2*fx)
        a = g[y0][:, x0]; b = g[y0][:, x0+1]; cc = g[y0+1][:, x0]; d = g[y0+1][:, x0+1]
        return (a*(1-fx)+b*fx)*(1-fy) + (cc*(1-fx)+d*fx)*fy
    # pixel <-> world for each region (rows from the bottom: v up)
    H = SZ
    def plan_xy(u0):
        us = (np.arange(SZ//2)+.5)/SZ + u0; vs = .5 + (np.arange(SZ//2)+.5)/SZ
        X = (us - u0 - .25)/R['k']; Y = (vs - .5)/R['k'] + R['y0']; return np.meshgrid(X, Y)
    def side_yz():
        us = (np.arange(SZ)+.5)/SZ; vs = .2 + (np.arange(int(SZ*.3))+.5)/SZ
        Y = R['y1'] - us*(R['y1']-R['y0']); Z = R['z0'] + (vs-.2)/.3*(R['z1']-R['z0']); return np.meshgrid(Y, Z)
    def put(u0, v0, block):                    # block rows run from v0 upward
        r0 = int(v0*SZ); c0 = int(u0*SZ); img[r0:r0+block.shape[0], c0:c0+block.shape[1]] = block
    def camo(shape, seed, cells):
        nz = smooth_noise(shape[0], shape[1], cells, seed)
        m = (nz > 0)[..., None]; return np.where(m, c('upper_a'), c('upper_b'))
    def disc(X, Y, cx, cy, rings):
        out = None; d = np.hypot(X-cx, Y-cy)
        for r, col in rings:
            mk = d <= r
            out = (mk, col) if out is None else out
            yield mk, col
    def balkenkreuz(blk, X, Y, cx, cy, size, white_only=False):
        """the straight-armed cross: black arms a fifth of its size wide, edged in white"""
        dx, dy = abs(X-cx), abs(Y-cy); h = size/2; a = size*.1; e = size*.06
        outer = ((dx <= h) & (dy <= a+e)) | ((dy <= h) & (dx <= a+e))
        inner = ((dx <= h-e) & (dy <= a)) | ((dy <= h-e) & (dx <= a))
        blk[outer] = c('white'); blk[inner] = c('black') if 'black' in P else np.array((18, 18, 18), np.float32)/255
    if S.get('markings') == 'luftwaffe': return paint_lw(S, R, img, c, smooth_noise, plan_xy, side_yz, put, camo, balkenkreuz, rnd)
    roundel = lambda D, kind: {'B': [(D/2, c('blue')), (D/2*.4, c('red'))],
                               'C': [(D/2, c('blue')), (D/2*.66, c('white')), (D/2*.38, c('red'))],
                               'C1': [(D/2, c('yellow')), (D/2*.89, c('blue')), (D/2*.6, c('white')), (D/2*.33, c('red'))]}[kind]
    W = S['wing']; half = S['span']/2
    le_y = lambda s: (W['le_y'] - W['chord_line']*W['root_chord']) + W['chord_line']*chord_of(W, s, half)
    # top
    X, Y = plan_xy(0); blk = camo(X.shape, S['seed'], 6)
    band = (Y < RO['band_y'][1]) & (Y > RO['band_y'][0]) & (abs(X) < .5); blk[band] = c('band')
    for sgn in (-1, 1):
        for r, col in roundel(RO['upper'][1], 'B'):
            s = RO['upper'][0]; cy = le_y(s) - .5*chord_of(W, s, half)
            blk[np.hypot(X-sgn*s, Y-cy) <= r] = col
    le = np.vectorize(le_y)(np.clip(abs(X), 0, half)); a0, a1 = RO['le_yellow']
    blk[(abs(X) > a0) & (abs(X) < a1) & (Y > le-.10) & (Y < le+.05)] = c('yellow')
    put(0, .5, blk)
    # bottom
    X, Y = plan_xy(.5); blk = np.broadcast_to(c('under'), X.shape+(3,)).copy()
    for sgn in (-1, 1):
        for r, col in roundel(RO['lower'][1], 'C'):
            s = RO['lower'][0]; cy = le_y(s) - .5*chord_of(W, s, half)
            blk[np.hypot(X-sgn*s, Y-cy) <= r] = col
    blk[(abs(X) > a0) & (abs(X) < a1) & (Y > le-.06) & (Y < le+.05)] = c('yellow')
    put(.5, .5, blk)
    # side
    Y, Z = side_yz(); blk = camo(Y.shape, S['seed']+1, 5)
    wav = .035*smooth_noise(1, Y.shape[1], 12, S['seed']+2)[0][None, :]
    blk[Z < P['demarcation_z'] + wav] = c('under')
    blk[(Y < RO['band_y'][1]) & (Y > RO['band_y'][0])] = c('band')
    for r, col in roundel(RO['side'][2], 'C1'): blk[np.hypot(Y-RO['side'][0], Z-RO['side'][1]) <= r] = col
    f0, f1, z0, z1 = RO['fin_flash']; fz = (Z > z0) & (Z < z1); w = f0-f1
    blk[fz & (Y < f0) & (Y > f0-w*11/24)] = c('red'); blk[fz & (Y <= f0-w*11/24) & (Y > f0-w*13/24)] = c('white'); blk[fz & (Y <= f0-w*13/24) & (Y > f1)] = c('blue')
    ex = S['exhausts']; stain = (Y < ex['from']) & (Y > ex['from']-1.6) & (abs(Z-ex['z']) < .14)
    blk[stain] *= (.55 + .45*np.clip((ex['from']-Y[stain])/1.6, 0, 1))[:, None]
    for py in np.arange(-5.0, 2.6, .55): blk[abs(Y-py) < .006] *= .8                      # panel lines
    put(0, .2, blk)
    # swatches
    sw = {'glass': (150, 175, 190), 'black': (24, 24, 24), 'tyre': (30, 30, 30), 'metal': (70, 62, 56),
          'spinner': P['spinner'], 'inside': (88, 98, 84)}
    for k, (u, v) in SWATCH.items(): img[0:int(.2*SZ), int((u-.05)*SZ):int((u+.05)*SZ)] = np.array(sw[k], np.float32)/255
    strip = np.zeros((int(.1*SZ), int(.4*SZ), 3), np.float32); strip[:] = np.array(sw['black'], np.float32)/255
    strip[:, int(strip.shape[1]*.89):] = c('yellow'); put(.6, 0, strip)
    # weathering: a little unevenness everywhere, a little wear at the top of the paint
    img *= (1 + .05*smooth_noise(SZ, SZ, 64, S['seed']+3))[..., None]
    img *= (1 + .03*rnd.standard_normal((SZ, SZ)).astype(np.float32))[..., None]
    img = np.clip(img, 0, 1)
    rgba = np.concatenate([img, np.ones((SZ, SZ, 1), np.float32)], axis=2)       # an 8-bit picture: its pixels are sRGB as they are
    im = bpy.data.images.get(S['slug']+'-paint') or bpy.data.images.new(S['slug']+'-paint', SZ, SZ)
    im.pixels.foreach_set(rgba.ravel()); im.update(); return im, img

def paint_lw(S, R, img, c, smooth_noise, plan_xy, side_yz, put, camo, cross, rnd):
    """a German day fighter of 1943-44: RLM 74 and 75 greys above, RLM 76 pale blue below and up the sides with a mottle of the
    greys over it, a yellow nose and a yellow band, the crosses on the wings and the fuselage"""
    import numpy as np
    P = S['paint']; RO = S['roundels']; W = S['wing']; half = S['span']/2
    le_y = lambda s: (W['le_y'] - W['chord_line']*W['root_chord']) + W['chord_line']*chord_of(W, s, half)
    mid = lambda s: le_y(s) - .5*chord_of(W, s, half)
    # top: the two greys in a hard-edged pattern
    X, Y = plan_xy(0); nz = smooth_noise(X.shape[0], X.shape[1], 9, S['seed'])
    blk = np.where((nz > .05)[..., None], c('upper_a'), c('upper_b'))
    band = RO.get('band_y'); under_only = RO.get('nose_under'); nw = RO.get('nose_w', .5)
    if band: blk[(Y < band[1]) & (Y > band[0]) & (abs(X) < .45)] = c('yellow')
    if not under_only: blk[(Y > RO['nose_y']) & (abs(X) < nw)] = c('yellow')
    for sgn in (-1, 1): s = RO['upper'][0]; cross(blk, X, Y, sgn*s, mid(s), RO['upper'][1])
    put(0, .5, blk)
    # underneath: pale blue, the crosses, yellow under the nose and the wing tips
    X, Y = plan_xy(.5); blk = np.broadcast_to(c('under'), X.shape+(3,)).copy()
    if RO.get('tips', True): blk[(abs(X) > half-.55)] = c('yellow')
    blk[(Y > RO['nose_y']) & (abs(X) < nw)] = c('yellow')
    if band: blk[(Y < band[1]) & (Y > band[0]) & (abs(X) < .45)] = c('yellow')
    for sgn in (-1, 1): s = RO['lower'][0]; cross(blk, X, Y, sgn*s, mid(s), RO['lower'][1])
    put(.5, .5, blk)
    # the sides: pale blue, a soft mottle of the greys growing towards the spine, grey on top
    Y, Z = side_yz(); blk = np.broadcast_to(c('under'), Y.shape+(3,)).copy()
    m1 = smooth_noise(Y.shape[0], Y.shape[1], 34, S['seed']+5); m2 = smooth_noise(Y.shape[0], Y.shape[1], 26, S['seed']+6)
    up = np.clip((Z - P['demarcation_z'])/.5, 0, 1)
    blk[(m1 > 1.1 - up*1.4)] = c('upper_a'); blk[(m2 > 1.3 - up*1.4) & (m1 <= 1.1 - up*1.4)] = c('upper_b')
    blk[Z > P['spine_z']] = c('upper_a')
    if band: blk[(Y < band[1]) & (Y > band[0])] = c('yellow')
    blk[(Y > RO['nose_y']) & ((Z < RO.get('nose_z', 0)) if under_only else True)] = c('yellow')
    cross(blk, Y, Z, RO['side'][0], RO['side'][1], RO['side'][2])
    ex = S.get('exhausts') or S.get('stain')                           # the exhaust's soot, back along the side
    if ex:
        stain = (Y < ex['from']) & (Y > ex['from']-1.4) & (abs(Z-ex['z']) < .12)
        blk[stain] *= (.55 + .45*np.clip((ex['from']-Y[stain])/1.4, 0, 1))[:, None]
    for py in np.arange(-5.0, 2.4, .5): blk[abs(Y-py) < .006] *= .8                       # panel lines
    put(0, .2, blk)
    sw = {'glass': (150, 175, 190), 'black': (22, 22, 22), 'tyre': (30, 30, 30), 'metal': (66, 62, 58),
          'spinner': P['spinner'], 'inside': (70, 74, 76)}
    for k, (u, v) in SWATCH.items(): img[0:int(.2*SZ), int((u-.05)*SZ):int((u+.05)*SZ)] = np.array(sw[k], np.float32)/255
    strip = np.zeros((int(.1*SZ), int(.4*SZ), 3), np.float32); strip[:] = np.array((34, 34, 30), np.float32)/255; put(.6, 0, strip)   # black-green blades (RLM 70)
    img *= (1 + .05*smooth_noise(SZ, SZ, 64, S['seed']+3))[..., None]
    img *= (1 + .03*rnd.standard_normal((SZ, SZ)).astype(np.float32))[..., None]
    img = np.clip(img, 0, 1)
    rgba = np.concatenate([img, np.ones((SZ, SZ, 1), np.float32)], axis=2)
    im = bpy.data.images.get(S['slug']+'-paint') or bpy.data.images.new(S['slug']+'-paint', SZ, SZ)
    im.pixels.foreach_set(rgba.ravel()); im.update(); return im, img

# ---------- paint for the newer planes: helpers that work in metres, whatever the layout ----------
def _noise(h, w, cells, seed):
    import numpy as np
    g = np.random.default_rng(seed).standard_normal((cells+1, cells+1)).astype(np.float32)
    ys = np.linspace(0, cells-.001, h); xs = np.linspace(0, cells-.001, w)
    y0 = ys.astype(int); x0 = xs.astype(int); fy = (ys-y0)[:, None]; fx = (xs-x0)[None, :]
    fy = fy*fy*(3-2*fy); fx = fx*fx*(3-2*fx)
    return (g[y0][:, x0]*(1-fx) + g[y0][:, x0+1]*fx)*(1-fy) + (g[y0+1][:, x0]*(1-fx) + g[y0+1][:, x0+1]*fx)*fy

def _col(c):
    import numpy as np
    return np.array(c, np.float32)/255

def _rings(blk, U, V, cu, cv, D, cols):
    """a roundel: rings from the outside in, cols = [(share of the diameter, colour)]"""
    import numpy as np
    d = np.hypot(U-cu, V-cv)
    for k, col in cols: blk[d <= D/2*k] = _col(col)

def _pattee(blk, U, V, cu, cv, size, black, white):
    """the 1917 cross: four arms widening in a curve to their ends, with a narrow white border"""
    import numpy as np
    du, dv = abs(U-cu), abs(V-cv)
    def shape(h, a0, a1):
        wv = a0 + (a1-a0)*np.clip(dv/h, 0, 1)**2; wu = a0 + (a1-a0)*np.clip(du/h, 0, 1)**2
        return ((dv <= h) & (du <= wv)) | ((du <= h) & (dv <= wu))
    e = size*.045
    blk[shape(size/2+e, size*.07+e, size*.30+e)] = _col(white); blk[shape(size/2, size*.07, size*.30)] = _col(black)

def _balken(blk, U, V, cu, cv, size, black, white, arm=.075):
    """the 1918 cross: straight narrow arms edged in white"""
    du, dv = abs(U-cu), abs(V-cv); h = size/2; a = size*arm; e = size*.04
    blk[((du <= h) & (dv <= a+e)) | ((dv <= h) & (du <= a+e))] = _col(white)
    blk[((du <= h) & (dv <= a)) | ((dv <= h) & (du <= a))] = _col(black)

def _star(blk, U, V, cu, cv, r, blue, white):
    """the American star of 1943-45: a white star on a blue disc, a white bar each side, a blue edge round it all; V is up"""
    import numpy as np
    du, dv = U-cu, V-cv; d = np.hypot(du, dv); e = r*.125
    bar = (abs(du) <= 2*r) & (dv <= r*.25) & (dv >= -r*.25)
    blk[(d <= r+e) | ((abs(du) <= 2*r+e) & (dv <= r*.25+e) & (dv >= -r*.25-e))] = _col(blue)
    blk[bar] = _col(white); blk[d <= r] = _col(blue)
    th = np.abs(np.mod(np.arctan2(du, dv), 2*math.pi/5)); th = np.minimum(th, 2*math.pi/5-th); ri = r*.382; a = math.pi/5
    blk[d <= r*ri*math.sin(a)/(r*np.sin(th) + ri*np.sin(a-th) + 1e-9)] = _col(white)

def _lozenge(X, Y, cols, cell, seed):
    """printed lozenge fabric: many-sided patches a hand across, in a few colours, no two alike side by side"""
    import numpy as np
    gx, gy = X/cell, Y/(cell*.8); i0 = np.floor(gx); j0 = np.floor(gy); best = np.full(X.shape, 1e9, np.float32); idx = np.zeros(X.shape, np.int32)
    h = lambda i, j, k: np.mod(np.sin(i*127.1 + j*311.7 + k*74.7 + seed)*43758.5453, 1.0)
    for di in (-1, 0, 1):
        for dj in (-1, 0, 1):
            i, j = i0+di, j0+dj; px = i + .5 + .5*(h(i, j, 1)-.5) + .5*np.mod(j, 2); py = j + .5 + .5*(h(i, j, 2)-.5)
            d = (gx-px)**2 + (gy-py)**2; m = d < best; best[m] = d[m]; idx[m] = np.mod(i + 2*j, len(cols)).astype(np.int32)[m]
    return np.stack([_col(c) for c in cols])[idx]

def _streaks(X, Y, ang, over, under, seed, cover=.84):
    """paint brushed on in streaks over a paler ground, as Fokker's shop did: the ground shows through between the strokes"""
    import numpy as np
    t = X*math.cos(ang) + Y*math.sin(ang); u = -X*math.sin(ang) + Y*math.cos(ang)
    g = np.random.default_rng(seed).standard_normal(4096).astype(np.float32); g = np.convolve(g, np.ones(3)/3, 'same')
    i = np.mod(np.floor(t/.022), 4096).astype(np.int32); g2 = np.random.default_rng(seed+1).standard_normal(4096).astype(np.float32)
    j = np.mod(np.floor(t/.11) + np.floor(u/1.7)*37, 4096).astype(np.int32)
    k = np.clip(cover + .36*g[i] + .16*g2[j], 0, 1)[..., None]
    return _col(under)*(1-k) + _col(over)*k

def _patches(X, Y, cols, seed, size=1.1):
    """two (or more) colours sprayed in big hard-edged patches, as the Albatros and DFW works did: by place, in metres"""
    import numpy as np
    h = lambda a, b: np.sin(a*1.7 + seed*.37)*np.cos(b*1.3 - seed*.11) + .6*np.sin(a*.9 - b*1.1 + seed) + .35*np.sin(a*3.1 + b*2.3)
    v = h(X/size, Y/size); idx = np.clip(((v > 0).astype(np.int32) + (v > 1.1).astype(np.int32)*(len(cols) > 2)), 0, len(cols)-1)
    return np.stack([_col(c) for c in cols])[idx]

def _wood(U, V, col, seed, along='u'):
    """varnished plywood: long grain along the body, a few tones, the joints of the sheets"""
    import numpy as np
    a, b = (U, V) if along == 'u' else (V, U)
    g = np.sin(b*95 + 2.4*np.sin(a*1.9 + b*6 + seed) + 1.3*np.sin(a*.7 + seed*2))
    tone = .9 + .07*g + .05*np.sin(b*23 + a*.5 + seed)
    blk = _col(col)[None, None, :]*tone[..., None]
    blk[np.abs(np.mod(a + .3, 1.15) - .575) > .57] *= .7
    return blk.astype(np.float32)

def _blotches(shape, cols, seed, cells=7):
    """the French five-colour scheme: big soft-edged patches"""
    import numpy as np
    a = _noise(shape[0], shape[1], cells, seed); b = _noise(shape[0], shape[1], cells+2, seed+11)
    idx = np.where(a > .45, 0, np.where(a < -.5, 1, np.where(b > .25, 2, np.where(b < -.75, 4, 3))))
    return np.stack([_col(c) for c in cols])[idx]

def _finish(S, img):
    import numpy as np
    rnd = np.random.default_rng(S['seed'])
    img *= (1 + .05*_noise(SZ, SZ, 64, S['seed']+3))[..., None]
    img *= (1 + .03*rnd.standard_normal((SZ, SZ)).astype(np.float32))[..., None]
    img = np.clip(img, 0, 1)
    rgba = np.concatenate([img, np.ones((SZ, SZ, 1), np.float32)], axis=2)       # an 8-bit picture: its pixels are sRGB as they are
    im = bpy.data.images.get(S['slug']+'-paint') or bpy.data.images.new(S['slug']+'-paint', SZ, SZ)
    im.pixels.foreach_set(rgba.ravel()); im.update(); return im, img

def paint_tiers(S, R):
    """the paint of a plane of several wings, from its 'scheme': fabric in one of four finishes ('plain' doped khaki, 'french'
    patches, 'streak' brushed olive, 'lozenge' printed fabric), a paler underside, rib tapes, a metal nose, a dark cockpit,
    and its markings: 'rfc' or 'french' roundels, 'pattee' or 'balken' crosses, rudder stripes or a white rudder with a cross"""
    import numpy as np
    C = S['scheme']; T = S['wings']; img = np.zeros((SZ, SZ, 3), np.float32); seed = S['seed']
    def cloth(X, Y, face, salt, ang=None):
        k = C['upper'] if face == 'top' else C.get('under', 'plain')
        if k == 'french' and face == 'top': return _blotches(X.shape, C['upper_cols'], seed+salt)
        if k == 'streak' and face == 'top': return _streaks(X, Y, C.get('streak_angle', 1.2) if ang is None else ang, C['upper_col'], C['under_col'], seed+salt)
        if k == 'patches' and face == 'top': return _patches(X, Y, C['upper_cols'], seed+salt, C.get('patch', 1.1))
        if k == 'lozenge': return _lozenge(X, Y, C['upper_cols'] if face == 'top' else C['under_cols'], C.get('cell', .2), seed)
        return np.broadcast_to(_col(C['upper_col'] if face == 'top' else C['under_col']), X.shape+(3,)).copy()
    def mark(blk, U, V, cu, cv, size, kind):
        if kind == 'rfc': _rings(blk, U, V, cu, cv, size, [(1, C['blue']), (.66, C['white']), (.33, C['red'])])
        elif kind == 'french': _rings(blk, U, V, cu, cv, size, [(1, C['red']), (.66, C['white']), (.33, C['blue'])])
        elif kind == 'usas': _rings(blk, U, V, cu, cv, size, [(1, C['red']), (.66, C['blue']), (.33, C['white'])])   # the American star-less roundel of 1918
        elif kind == 'pattee': _pattee(blk, U, V, cu, cv, size, C['black'], C['white'])
        elif kind == 'balken': _balken(blk, U, V, cu, cv, size, C['black'], C['white'])
    def put(u0, v0, blk): r0 = int(round(v0*SZ)); c0 = int(round(u0*SZ)); img[r0:r0+blk.shape[0], c0:c0+blk.shape[1]] = blk
    # each wing's two strips
    sh = R['sh']; rows = int(round(sh*SZ)); us = .5 + (np.arange(SZ//2)+.5)/SZ
    for i, W in enumerate(T):
        half = W['span']/2; ly = lambda s: (W['le_y'] - W['chord_line']*W['root_chord']) + W['chord_line']*chord_of(W, s, half)
        for f, face in enumerate(('top', 'bottom')):
            j = 2*i+f; vs = .5 + j*sh + (np.arange(rows)+.5)/SZ
            X, Y = np.meshgrid((us-.75)/R['kw'], (vs - (.5 + (j+.5)*sh))/R['kw'] + R['mid'][i])
            blk = cloth(X, Y, face, 20+j)
            rib = np.abs(np.mod(X/C.get('rib', .30) + .5, 1) - .5) < .035; blk[rib] *= C.get('rib_shade', .9)       # rib tapes
            for m in C['marks']:
                if m[0] == ('wing_top' if face == 'top' else 'wing_bottom') and m[1] == i:
                    for sgn in (-1, 1): mark(blk, X, Y, sgn*m[2], ly(m[2]) - .5*chord_of(W, m[2], half), m[3], m[4])
            put(.5, .5 + j*sh, blk)
    # the body from above and below
    vs = .5 + (np.arange(SZ//2)+.5)/SZ
    for f, face in enumerate(('top', 'bottom')):
        u0 = .25*f; us2 = u0 + (np.arange(SZ//4)+.5)/SZ
        X, Y = np.meshgrid((us2-u0-.125)/R['kp'], (vs-.5)/R['kp'] + R['y0']); blk = cloth(X, Y, face, 3+f)
        if C.get('body') == 'wood': blk = _wood(Y, X, C['wood_col'], seed+f); blk[Y < C.get('wood_to', -99)] = cloth(X, Y, face, 3+f)[Y < C.get('wood_to', -99)]
        if 'nose_y' in C: blk[Y > C['nose_y']] = _col(C['nose_col'])
        ck = C.get('cockpit')
        for ck in ([ck] if ck else []) + ([C['cockpit2']] if C.get('cockpit2') else []):
            if face == 'top': blk[((Y-ck[0])/ck[1])**2 + (X/ck[2])**2 < 1] = _col((26, 22, 18))
        put(u0, .5, blk)
    # the sides
    us = (np.arange(SZ)+.5)/SZ; vs = .2 + (np.arange(int(SZ*.3))+.5)/SZ
    Y, Z = np.meshgrid(R['y1'] - us*(R['y1']-R['y0']), R['z0'] + (vs-.2)/.3*(R['z1']-R['z0']))
    blk = cloth(Y, Z, 'top', 7, C.get('side_angle', 1.45))
    if C.get('side_under_z') is not None:
        wav = .03*_noise(1, Y.shape[1], 14, seed+2)[0][None, :]; lo = Z < C['side_under_z'] + wav
        blk[lo] = cloth(Y, Z, 'bottom', 8)[lo]
    if C.get('body') == 'wood':
        wd = _wood(Y, Z, C['wood_col'], seed+5); on = Y >= C.get('wood_to', -99); blk[on] = wd[on]
    if 'nose_y' in C: blk[Y > C['nose_y']] = _col(C['nose_col'])
    for py in C.get('seams', []): blk[abs(Y-py) < .007] *= .82
    for m in C['marks']:
        if m[0] == 'side': mark(blk, Y, Z, m[1], m[2], m[3], m[4])
    ru = C.get('rudder')
    if ru:                                                             # the rudder (and the fin, if asked): stripes, or white with a cross
        on = (Y < ru['y']) & (Z > ru['z'])
        if 'stripes' in ru:
            w = (ru['y'] - ru['end'])/3
            for k, col in enumerate(ru['stripes']): blk[on & (Y <= ru['y']-k*w) & (Y > ru['y']-(k+1)*w)] = _col(col)
        else:
            blk[on] = _col(C['white'])
            if 'cross' in ru: mark(blk, Y, Z, ru['cross'][0], ru['cross'][1], ru['cross'][2], ru['cross'][3])
    put(0, .2, blk)
    # plain colours, and the propeller's wood: laminations along the blade
    sw = {'glass': (150, 175, 190), 'black': (24, 24, 24), 'tyre': (38, 36, 34), 'metal': (72, 70, 66), 'spinner': (60, 58, 54),
          'inside': (88, 78, 60), 'wood': (150, 108, 64), 'wire': (46, 46, 48), 'cowl': (120, 120, 116), 'cover': (120, 110, 80),
          'leather': (74, 50, 34), 'radiator': (86, 74, 50), 'strut': (150, 108, 64), 'skin': (196, 150, 120)}
    sw.update(C.get('swatches', {}))
    for k, (u, v) in SWATCH2.items(): img[int((v-.05)*SZ):int((v+.05)*SZ), int((u-.05)*SZ):int((u+.05)*SZ)] = _col(sw[k])
    strip = np.zeros((int(.1*SZ), int(.4*SZ), 3), np.float32); strip[:] = _col(C.get('prop_col', (112, 74, 44)))
    strip *= (1 + .12*np.sin(np.arange(strip.shape[0])[:, None]*1.9))[..., None]; put(.6, 0, strip)
    return _finish(S, img)

def paint_us(S, R):
    """an American fighter of 1944 in bare metal: polished panels, an olive anti-glare strip before the windscreen, the black
    and white stripes of the invasion round each wing and the rear fuselage, the star and bar above the left wing, below the
    right and on each side, a coloured nose"""
    import numpy as np
    P = S['paint']; RO = S['roundels']; W = S['wing']; half = S['span']/2; img = np.zeros((SZ, SZ, 3), np.float32); c = lambda k: _col(P[k])
    le_y = lambda s: (W['le_y'] - W['chord_line']*W['root_chord']) + W['chord_line']*chord_of(W, s, half)
    mid = lambda s: le_y(s) - .5*chord_of(W, s, half)
    def metal(U, V, seed, pu, pv):
        blk = np.broadcast_to(c('metal'), U.shape+(3,)).copy()
        i = np.floor(U/pu); j = np.floor(V/pv); tone = np.mod(np.sin(i*91.7 + j*47.3 + seed)*43758.5453, 1.0)
        blk *= (.93 + .12*tone)[..., None]                               # each panel its own shade of aluminium
        blk[(np.abs(np.mod(U/pu, 1)-.5) > .49) | (np.abs(np.mod(V/pv, 1)-.5) > .492)] *= .78; return blk
    def stripes(blk, T, t0, w, on):                                     # five bands, white first, along T from t0
        for k in range(5): blk[on & (T >= t0+k*w) & (T < t0+(k+1)*w)] = c('white') if k % 2 == 0 else c('black')
    def plan(u0):
        us = (np.arange(SZ//2)+.5)/SZ + u0; vs = .5 + (np.arange(SZ//2)+.5)/SZ
        return np.meshgrid((us-u0-.25)/R['k'], (vs-.5)/R['k'] + R['y0'])
    def put(u0, v0, blk): r0 = int(v0*SZ); c0 = int(u0*SZ); img[r0:r0+blk.shape[0], c0:c0+blk.shape[1]] = blk
    ws0, fs0, sw_ = RO['wing_stripes'], RO['fuse_stripes'], RO.get('stripe_w', .457)
    for f, u0 in enumerate((0, .5)):
        X, Y = plan(u0); blk = metal(X, Y, S['seed']+f, .62, .9)
        stripes(blk, abs(X), ws0, sw_, (Y > -2.2))                       # round each wing, inboard of the guns
        stripes(blk, -Y, -fs0, sw_, (abs(X) < .5))                      # round the rear fuselage
        if f == 0:
            ag = RO['antiglare']; blk[(abs(X) < ag[2]) & (Y < ag[1]) & (Y > ag[0])] = c('olive')
        blk[(Y > RO['nose_y']) & (abs(X) < .6)] = c('nose')
        s, r = RO['upper'] if f == 0 else RO['lower']; _star(blk, X, Y, (-s if f == 0 else s), mid(s), r, P['blue'], P['white'])
        put(u0, .5, blk)
    us = (np.arange(SZ)+.5)/SZ; vs = .2 + (np.arange(int(SZ*.3))+.5)/SZ
    Y, Z = np.meshgrid(R['y1'] - us*(R['y1']-R['y0']), R['z0'] + (vs-.2)/.3*(R['z1']-R['z0']))
    blk = metal(Y, Z, S['seed']+5, .75, .42)
    stripes(blk, -Y, -fs0, sw_, Z < RO.get('fin_z', .5))
    ag = RO['antiglare']; blk[(Y < ag[1]) & (Y > ag[0]) & (Z > ag[3])] = c('olive')
    blk[Y > RO['nose_y']] = c('nose')
    _star(blk, Y, Z, RO['side'][0], RO['side'][1], RO['side'][2], P['blue'], P['white'])
    if 'fin_band' in RO: z0, z1 = RO['fin_band']; blk[(Z > z0) & (Z < z1) & (Y < RO['fin_y'])] = c('nose')      # the rudder's trim tab stripe: plain, no unit's
    ex = S['exhausts']; stain = (Y < ex['from']) & (Y > ex['from']-1.8) & (abs(Z-ex['z']) < .13)
    blk[stain] *= (.5 + .5*np.clip((ex['from']-Y[stain])/1.8, 0, 1))[:, None]
    put(0, .2, blk)
    sw = {'glass': (150, 175, 190), 'black': (24, 24, 24), 'tyre': (30, 30, 30), 'metal': (84, 84, 86), 'spinner': P['spinner'], 'inside': (96, 108, 70)}
    for k, (u, v) in SWATCH.items(): img[0:int(.2*SZ), int((u-.05)*SZ):int((u+.05)*SZ)] = _col(sw[k])
    strip = np.zeros((int(.1*SZ), int(.4*SZ), 3), np.float32); strip[:] = _col(sw['black']); strip[:, int(strip.shape[1]*.89):] = c('yellow'); put(.6, 0, strip)
    return _finish(S, img)

def paint_bomber(S, R):
    """an RAF night bomber of 1942-45: dark green and dark earth in big patches above, night black below and up the sides to a
    straight line high on the body, black fins with a red, white and blue flash; a red and blue roundel on each wing's top, a
    yellow-ringed one on each side between dull red code letters (a made-up code, no squadron's: see LANCASTER); soot back over the wing
    from each engine's exhausts. No serial, no nose art."""
    import numpy as np
    P = S['paint']; RO = S['roundels']; W = S['wing']; half = S['span']/2; img = np.zeros((SZ, SZ, 3), np.float32); c = lambda k: _col(P[k])
    le_y = lambda s: (W['le_y'] - W['chord_line']*W['root_chord']) + W['chord_line']*chord_of(W, s, half)
    mid = lambda s: le_y(s) - .5*chord_of(W, s, half)
    def plan(u0):
        us = (np.arange(SZ//2)+.5)/SZ + u0; vs = .5 + (np.arange(SZ//2)+.5)/SZ
        return np.meshgrid((us-u0-.25)/R['k'], (vs-.5)/R['k'] + R['y0'])
    def put(u0, v0, blk): r0 = int(v0*SZ); c0 = int(u0*SZ); img[r0:r0+blk.shape[0], c0:c0+blk.shape[1]] = blk
    def lines(blk, U, V, pu, pv, k=.84, t=.022):                    # panel lines, t metres wide
        blk[(np.abs(np.mod(U/pu, 1)-.5)*pu > pu/2-t) | (np.abs(np.mod(V/pv, 1)-.5)*pv > pv/2-t)] *= k
    def black(shape, seed): return np.broadcast_to(c('black'), shape+(3,)).copy()*(1 + .10*_noise(shape[0], shape[1], 24, seed))[..., None]
    # above: the two colours, the roundels, the engines' soot
    X, Y = plan(0); blk = _patches(X, Y, [P['upper_a'], P['upper_b']], S['seed'], RO.get('patch', 3.0)).astype(np.float32)
    lines(blk, X, Y, 1.45, 1.22, .88, .03)
    for sgn in (-1, 1): s, D = RO['upper']; _rings(blk, X, Y, sgn*s, mid(s), D, [(1, P['blue']), (.4, P['red'])])
    for Ng in S.get('engines') or []:
        d = np.abs(np.abs(X - Ng['x']) - Ng['r']*.95); back = np.clip((le_y(abs(Ng['x'])) + .3 - Y)/3.2, 0, 1)
        soot = np.exp(-(d/.2)**2)*np.where(Y < le_y(abs(Ng['x'])) + .3, (1-back)**.6, 0)*(.75 + .25*_noise(X.shape[0], X.shape[1], 40, S['seed']+7))
        blk = blk*(1 - .55*soot)[..., None] + (_col((52, 48, 44))*.55)[None, None, :]*soot[..., None]
    put(0, .5, blk)
    # below: night black, the bomb doors' lines
    X, Y = plan(.5); blk = black(X.shape, S['seed']+2); lines(blk, X, Y, 1.45, 1.22, 1.35, .03)
    bd = RO.get('bomb_doors')
    if bd: blk[(Y < bd[0]) & (Y > bd[1]) & ((np.abs(X) < .03) | (np.abs(np.abs(X) - bd[2]) < .03))] = _col((58, 58, 60))
    put(.5, .5, blk)
    # the sides: black to a line high up, the two colours above it; the fins black, with their flash
    us = (np.arange(SZ)+.5)/SZ; vs = .2 + (np.arange(int(SZ*.3))+.5)/SZ
    Y, Z = np.meshgrid(R['y1'] - us*(R['y1']-R['y0']), R['z0'] + (vs-.2)/.3*(R['z1']-R['z0']))
    blk = _patches(Y, Z*2.2, [P['upper_a'], P['upper_b']], S['seed']+1, RO.get('patch', 3.0)).astype(np.float32); low = Z < P['demarcation_z']
    fin = (Y < RO['fin_y']) & (Z > RO['fin_z']); nb = black(Y.shape, S['seed']+4); blk[low | fin] = nb[low | fin]
    pl = np.abs(np.mod(Y/1.1, 1)-.5)*1.1 > .55-.012; blk[pl] *= np.where(low | fin, 1.3, .86)[pl][:, None]      # the skin's joints
    f0, f1, z0, z1 = RO['fin_flash']; fz = (Z > z0) & (Z < z1); w = f0-f1
    blk[fz & (Y < f0) & (Y > f0-w*11/24)] = c('red'); blk[fz & (Y <= f0-w*11/24) & (Y > f0-w*13/24)] = c('white'); blk[fz & (Y <= f0-w*13/24) & (Y > f1)] = c('blue')
    sy, sz, D = RO['side']; _rings(blk, Y, Z, sy, sz, D, [(1, P['yellow']), (.89, P['blue']), (.6, P['white']), (.33, P['red'])])
    GLYPH = {'X': [((0, 0), (2, 3)), ((0, 3), (2, 0))], 'I': [((1, 0), (1, 3))], 'T': [((0, 3), (2, 3)), ((1, 3), (1, 0))], 'H': [((0, 0), (0, 3)), ((2, 0), (2, 3)), ((0, 1.5), (2, 1.5))],
             'V': [((0, 3), (1, 0)), ((1, 0), (2, 3))], 'A': [((0, 0), (1, 3)), ((1, 3), (2, 0)), ((.4, 1.1), (1.6, 1.1))], 'M': [((0, 0), (0, 3)), ((0, 3), (1, 1.2)), ((1, 1.2), (2, 3)), ((2, 3), (2, 0))]}
    h = RO['code_h']; k = h/3                                       # letters that read the same in a mirror, so both sides are right
    for cy, ch in RO['codes']:
        m = np.zeros(Y.shape, bool)
        for a, b in GLYPH[ch]:
            ay, az = cy + (a[0]-1)*k*.9, RO['code_z'] + (a[1]-1.5)*k; by, bz = cy + (b[0]-1)*k*.9, RO['code_z'] + (b[1]-1.5)*k
            dy, dz = by-ay, bz-az; t = np.clip(((Y-ay)*dy + (Z-az)*dz)/(dy*dy + dz*dz), 0, 1); m |= np.hypot(Y - (ay + t*dy), Z - (az + t*dz)) < h*.075
        blk[m] = c('code')
    put(0, .2, blk)
    sw = {'glass': (150, 175, 190), 'black': (22, 22, 24), 'tyre': (30, 30, 30), 'metal': (62, 60, 58), 'spinner': P['spinner'], 'inside': (88, 98, 84)}
    for k_, (u, v) in SWATCH.items(): img[0:int(.2*SZ), int((u-.05)*SZ):int((u+.05)*SZ)] = _col(sw[k_])
    strip = np.zeros((int(.1*SZ), int(.4*SZ), 3), np.float32); strip[:] = _col(sw['black']); strip[:, int(strip.shape[1]*.89):] = c('yellow'); put(.6, 0, strip)
    return _finish(S, img)

def materials(S, im):
    m = bpy.data.materials.get(S['slug']+'-paint') or bpy.data.materials.new(S['slug']+'-paint')
    nt = m.node_tree; bs = nt.nodes.get('Principled BSDF')
    tx = nt.nodes.get('paint') or nt.nodes.new('ShaderNodeTexImage'); tx.name = 'paint'; tx.image = im
    nt.links.new(tx.outputs['Color'], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = S.get('roughness', .62); bs.inputs['Metallic'].default_value = 0
    m.use_backface_culling = True
    g = bpy.data.materials.get(S['slug']+'-glass') or bpy.data.materials.new(S['slug']+'-glass')
    gb = g.node_tree.nodes.get('Principled BSDF')
    gb.inputs['Base Color'].default_value = (.55, .65, .72, 1); gb.inputs['Alpha'].default_value = .32; gb.inputs['Roughness'].default_value = .05
    g.use_backface_culling = True
    try: g.surface_render_method = 'BLENDED'
    except Exception: pass
    return m, g

# ------------------------------------------------------------------ the build
COL = None
def build(S):
    global COL
    random.seed(S['seed'])
    # only our own objects from an earlier run go
    for o in [o for o in bpy.data.objects if o.get('rabblings_slug') == S['slug']]: bpy.data.objects.remove(o, do_unlink=True)
    COL = bpy.data.collections.get(S['slug']) or bpy.data.collections.new(S['slug'])
    if COL.name not in bpy.context.scene.collection.children: bpy.context.scene.collection.children.link(COL)
    R = regions(S); parts = {}; SW = swatches(S); tiers = tiers_of(S); many = 'wings' in S
    def plain(ob, colour): unwrap(S, R, ob, SW[colour]); return ob
    # fuselage
    N = 28
    def ring(y, hw, zt, zb, rnd=None):
        e = 2/(rnd or S['fuse_round']); zc = (zt+zb)/2; hh = (zt-zb)/2; pts = []
        for k in range(N):
            a = 2*math.pi*k/N; ca, sa = math.cos(a), math.sin(a)
            pts.append((hw*math.copysign(abs(ca)**e, ca), y, zc + hh*math.copysign(abs(sa)**e, sa)))
        return pts
    st = [tuple(q) + ((S['fuse_round'],) if len(q) < 5 else ()) for q in S['fuselage']]; fine = []
    for i in range(len(st)-1):                                   # three rings between each pair of stations
        a, b = st[i], st[i+1]
        for k in range(3): t = k/3; fine.append(tuple(a[j]+(b[j]-a[j])*t for j in range(5)))
    fine.append(st[-1])
    fus = loft('fuselage', [ring(*q) for q in fine]); unwrap(S, R, fus, 'auto'); parts['fuselage'] = fus
    body_bits = [fus]
    def control(name, kind, pieces, cut, s0, s1, zhint, W=None, mode=None, at=None):
        obs = []
        cs = (W if W is not None else S['tailplane'] if kind == 'tail' else S.get('fin') or {}).get('cstep', .16)   # a big plane's surfaces in fewer pieces
        for side in pieces:
            ob = loft(name, surface(S, kind, side, cut, 1.0, s0, s1, max(3, int((s1-s0)/cs)+2), W))
            unwrap(S, R, ob, mode or ('wing' if kind != 'fin' else 'side')); obs.append(ob)
        ob = join(name, obs) if len(obs) > 1 else obs[0]
        p0, p1 = hinge(S, kind, pieces[0], cut if at is None else at, s0, s1, W)
        if kind != 'fin' and len(pieces) > 1: p0 = Vector((-p1.x, p1.y, p1.z))      # both halves: one hinge line across
        ax = (p1-p0) if kind == 'fin' or pieces[0] > 0 else (p0-p1)
        pivot(ob, (p0+p1)/2 if len(pieces) > 1 else p0, ax, zhint); return ob
    # wings, each cut where its ailerons and flaps are; the first wing with ailerons has aileron_l and aileron_r, the next aileron_l2 and aileron_r2
    nth = 0
    for ti, W in enumerate(tiers):
        half = W['span']/2; A = W.get('ailerons'); F = W.get('flaps'); mode = 'tier:%d' % ti if many else 'wing'
        cuts = sorted({W['start'], half-.10} | ({F['from'], F['to']} if F else set()) | ({A['from'], A['to']} if A else set()))   # the rounded tip makes up the last 10 cm
        for side in (1, -1):
            for s0, s1 in zip(cuts, cuts[1:]):
                inA = bool(A) and A['from'] <= s0 < A['to']; inF = bool(F) and F['from'] <= s0 < F['to']
                b = A['cut'] if inA else F['cut'] if inF else 1.0
                steps = max(3, int((s1-s0)/W.get('step', .16))+2)
                ob = loft('wing', surface(S, 'wing', side, 0, b, s0, s1, steps, W)); unwrap(S, R, ob, mode); body_bits.append(ob)
            # the rounded tip
            tip = surface(S, 'wing', side, 0, 1, half-.10, half-.10, 2, W)[0]; cx = sum((Vector(p) for p in tip), Vector())/len(tip)
            ob = loft('tip', [tip, [cx + (Vector(p)-cx)*.55 + Vector((side*.06, 0, 0)) for p in tip], [cx + (Vector(p)-cx)*.15 + Vector((side*.09, 0, 0)) for p in tip]])
            unwrap(S, R, ob, mode); body_bits.append(ob)
        if A:
            sfx = '' if nth == 0 else str(nth+1); nth += 1
            parts['aileron_r'+sfx] = control('aileron_r'+sfx, 'wing', [1], A['cut'], A['from'], A['to'], (0, 0, 1), W, mode)
            parts['aileron_l'+sfx] = control('aileron_l'+sfx, 'wing', [-1], A['cut'], A['from'], A['to'], (0, 0, 1), W, mode)
        if F: parts['flaps'] = control('flaps', 'wing', [1, -1], F['cut'], F['from'], F['to'], (0, 0, 1), W, mode)
    # tailplane, elevator, fin, rudder
    T = S['tailplane']; E = S['elevator']
    tc = sorted({T['start'], E['from'], E['to'], T['half_span']-.02})
    for side in (1, -1):
        for s0, s1 in zip(tc, tc[1:]):
            b = E['cut'] if E['from'] <= s0 < E['to'] else 1.0
            ob = loft('tail', surface(S, 'tail', side, 0, b, s0, s1, max(3, int((s1-s0)/T.get('cstep', .14))+2))); unwrap(S, R, ob, 'wing'); body_bits.append(ob)
    parts['elevator'] = control('elevator', 'tail', [1, -1], E['cut'], E['from'], E['to'], (0, 0, 1))
    Ru = S['rudder']
    for fi, Fi in enumerate(S.get('fins') or [S['fin']]):        # one fin, or 'fins' (twin fins at the tailplane's tips: rudder, rudder2)
        fc = sorted({0.0, Ru['from'], Ru['to'], Fi['height']-.02})
        for s0, s1 in zip(fc, fc[1:]):
            b = Ru['cut'] if Ru['from'] <= s0 < Ru['to'] else 1.0
            if b < .03: continue                                      # no fin before the rudder here: the rudder is all there is (the Dr.I's)
            ob = loft('fin', surface(S, 'fin', 1, 0, b, s0, s1, max(3, int((s1-s0)/Fi.get('cstep', .14))+2), Fi)); unwrap(S, R, ob, 'side'); body_bits.append(ob)
        nm = 'rudder' + ('' if fi == 0 else str(fi+1))
        parts[nm] = control(nm, 'fin', [1], Ru['cut'], Ru['from'], Ru['to'], (0, -1, 0), W=Fi, at=Ru.get('hinge'))
    # radiators, exhausts, tailwheel
    W = tiers[-1]; half = W['span']/2
    Ra = S.get('radiators'); Ex = S.get('exhausts')
    for side in (1, -1):
        if Ra:
            sp = Ra['x']; zl = W['z'] + sp*math.tan(math.radians(W['dihedral'])) - W['thick_root']*chord_of(W, sp, half)*.45
            ob = box('radiator', (side*sp, Ra['y'], zl - Ra['h']/2), (Ra['w'], Ra['len'], Ra['h']), .82); unwrap(S, R, ob, 'auto'); body_bits.append(ob)
        for k in range(Ex['count'] if Ex else 0):
            y = Ex['from'] + (Ex['to']-Ex['from'])*k/(Ex['count']-1)
            hw = next((a[1] + (b[1]-a[1])*(y-a[0])/(b[0]-a[0]) for a, b in zip(S['fuselage'], S['fuselage'][1:]) if b[0] <= y <= a[0]), Ex['x'])
            ob = box('exhaust', (side*(hw+.025), y, Ex['z']), (.06, .10, .07), .75); unwrap(S, R, ob, SW['metal']); body_bits.append(ob)   # stubs standing out from the cowling
    Tw = S.get('tailwheel')
    if Tw:
        ob = cylinder('tailwheel', (-Tw.get('w', .04), Tw['y'], Tw['z']), (Tw.get('w', .04), Tw['y'], Tw['z']), Tw['r'], 14); unwrap(S, R, ob, SW['tyre']); body_bits.append(ob)
        ob = cylinder('tailleg', (0, Tw['y']+.12, Tw.get('top', -.18)), (0, Tw['y'], Tw['z']), .025, 8); unwrap(S, R, ob, SW['metal']); body_bits.append(ob)
    Ts = S.get('tailskid')                                          # a wooden skid under the tail
    if Ts: body_bits.append(plain(strut('tailskid', Ts['top'], Ts['foot'], .05, .035, 6), 'wood'))
    # the cowling: an open ring, its lip turned in, a dark wall behind it
    Cw = S.get('cowl')
    if Cw:
        r, y0, y1, op, zc = Cw['r'], Cw['back'], Cw['front'], Cw['open'], Cw.get('z', 0); L = y1-y0
        prof = [(y0, Cw.get('r_back', r)), (y0+L*.55, r), (y1-L*.22, r*.985), (y1-L*.07, r*.93), (y1, (r+op)/2+.01), (y1-L*.05, op), (y1-L*.3, op*.985)]
        ob = revolve('cowl', prof, zc); unwrap(S, R, ob, Cw.get('paint') or SW.get('cowl', SW['metal'])); body_bits.append(ob)
        ob = revolve('cowl-back', [(y1-L*.5, op*1.04), (y1-L*.5-.01, .01)], zc); body_bits.append(plain(ob, 'black'))
    for Fc in S.get('faces', []):                                   # a radiator's face, a cooling fan: flat, dark, facing forward
        y, zc = Fc['y'], Fc.get('z', 0)
        if 'r' in Fc: ob = revolve('face', [(y, Fc['r']), (y+.004, .005)], zc, 24)
        else: ob = box('face', (0, y, zc), (Fc['w'], .02, Fc['h']))
        body_bits.append(plain(ob, Fc.get('colour', 'black')))
    for Bx in S.get('boxes', []): body_bits.append(plain(box('block', Bx['at'], Bx['size'], Bx.get('taper', .85)), Bx.get('colour', 'metal')))
    Sc = S.get('scoop')                                             # a radiator's duct under the belly
    if Sc: ob = box('scoop', Sc['at'], Sc['size'], Sc.get('taper', .7)); unwrap(S, R, ob, 'auto'); body_bits.append(ob)
    for Pp_ in S.get('pipes', []):
        for side in ((1,) if Pp_.get('one') else (1, -1)): body_bits.append(plain(cylinder('pipe', (side*Pp_['a'][0], Pp_['a'][1], Pp_['a'][2]), (side*Pp_['b'][0], Pp_['b'][1], Pp_['b'][2]), Pp_['r'], 8), 'metal'))
    # struts and wires, each mirrored
    for kind, w0, t0, n, colour in (('struts', .075, .028, 8, 'strut'), ('wires', .012, .012, 4, 'wire')):
        for Q in S.get(kind, []):
            for side in ((1, -1) if Q.get('mirror', True) else (1,)):
                a = wing_point(S, Q['a'], side); b = wing_point(S, Q['b'], side * (-1 if Q.get('cross') else 1))
                body_bits.append(plain(strut(kind, a, b, Q.get('w', w0), Q.get('t', t0), n), Q.get('colour', colour)))
    # wheels that stay down: V legs to the axle's ends, the axle (with a small wing on it, on a Fokker), covered wheels
    G = S.get('gear')
    if G and G.get('fixed'):
        ay, az, tr = G['axle_y'], G['axle_z'], G['track']
        for side in (1, -1):
            end = Vector((side*(tr/2-.10), ay, az))
            for leg in G['legs']: body_bits.append(plain(strut('leg', (side*leg[0], leg[1], leg[2]), end, .08, .035, 8), G.get('leg_colour', 'strut')))
            wc = Vector((side*tr/2, ay, az)); w2 = G['wheel_w']/2; r = G['wheel_r']
            body_bits.append(plain(cylinder('tyre', wc - Vector((w2, 0, 0)), wc + Vector((w2, 0, 0)), r, 20), 'tyre'))
            for sgn in (1, -1):                                   # the fabric cover: a shallow cone on each face
                body_bits.append(plain(cylinder('cover', wc + Vector((sgn*w2*.7, 0, 0)), wc + Vector((sgn*(w2+.05), 0, 0)), r*.86, 20, .05), 'cover'))
        body_bits.append(plain(cylinder('axle', (-(tr/2), ay, az), (tr/2, ay, az), .025, 8), 'metal'))
        if G.get('axle_wing'):
            aw = G['axle_wing']; ob = box('axle-wing', (0, ay-aw[1]*.12, az), (aw[0], aw[1], aw[2]), .25); body_bits.append(plain(ob, 'cover'))
        for wq in G.get('wires', []):                              # cross wires between the legs
            for side in (1, -1): body_bits.append(plain(strut('wire', (side*wq[0][0], wq[0][1], wq[0][2]), (-side*wq[1][0], wq[1][1], wq[1][2]), .012, .012, 4), 'wire'))
    Pi = S.get('pilot')                                             # a head in the seat, in a leather helmet
    if Pi:
        y, z, r = Pi['y'], Pi['z'], Pi.get('r', .12)
        ob = loft('pilot', [[(r*math.sin(a)*math.cos(2*math.pi*k/12), y + r*math.sin(a)*math.sin(2*math.pi*k/12), z + r*1.15*math.cos(a)) for k in range(12)] for a in (.25, .7, 1.2, 1.7, 2.2, 2.7)])
        body_bits.append(plain(ob, 'leather'))
        ob = box('shoulders', (0, y-.02, z-r*1.6), (.40, .22, .22), .7); body_bits.append(plain(ob, 'leather'))
    for Ng in S.get('engines') or []:                                            # the nacelles: an engine's cowling turned about its own axis, a radiator under it
        x, z = Ng['x'], Ng['z']; L = Ng['front'] - Ng['back']; r = Ng['r']
        prof = [(Ng['front'], r*.55), (Ng['front'] - L*.04, r*.86), (Ng['front'] - L*.12, r), (Ng['front'] - L*.45, r*.98), (Ng['front'] - L*.75, r*.70), (Ng['back'], .06)]
        ob = revolve('nacelle', prof, 0, 20, caps=True); ob.data.transform(Matrix.Translation((x, 0, z))); unwrap(S, R, ob, 'auto'); body_bits.append(ob)
        rd = Ng.get('radiator')
        if rd: ob = box('radiator', (x, Ng['front'] - L*.16, z - r*.88), (r*1.05, L*.22, r*.55), .7); body_bits.append(plain(ob, 'black'))
        for k in range(Ng.get('stubs', 0)):                         # the exhaust stubs along each side of the cowling
            for sg in (1, -1):
                ob = box('exhaust', (x + sg*r*.9, Ng['front'] - L*.14 - k*.17, z + r*.15), (.08, .11, .08), .75); body_bits.append(plain(ob, 'metal'))
    Cf = S.get('canopy_frames')                                     # a greenhouse's frames: hoops over the glass, rails along it
    if Cf and S.get('canopy'):
        Cs = S['canopy']; ce = S.get('canopy_round', 1.0)
        ftop = lambda y: next((a[2] + (b[2]-a[2])*(y-a[0])/(b[0]-a[0]) for a, b in zip(st, st[1:]) if b[0] <= y <= a[0]), st[0][2])
        def can_pt(y, k, out=.012):
            a, b = next(((a, b) for a, b in zip(Cs, Cs[1:]) if b[0] <= y <= a[0]), (Cs[0], Cs[1])); t = (y-a[0])/(b[0]-a[0])
            h = a[1] + (b[1]-a[1])*t; w = a[2] + (b[2]-a[2])*t; ck, sk = math.cos(math.pi*k/15), math.sin(math.pi*k/15)
            return Vector(((w+out)*math.copysign(abs(ck)**ce, ck), y, ftop(y) - .03 + (h+.03+out)*sk**ce))
        for y in Cf.get('hoops', []):
            pts = [can_pt(y, k) for k in range(16)]
            for p0, p1 in zip(pts, pts[1:]): body_bits.append(plain(cylinder('frame', p0, p1, Cf.get('r', .022), 4), 'black'))
        for k in Cf.get('rails', []):
            pts = [can_pt(Cs[1][0] + (Cs[-2][0]-Cs[1][0])*i/8, k) for i in range(9)]
            for p0, p1 in zip(pts, pts[1:]): body_bits.append(plain(cylinder('frame', p0, p1, Cf.get('r', .022)*.9, 4), 'black'))
    parts['body'] = join('body', body_bits)
    # guns: in the wings (one or several a side), or over the engine firing through the propeller
    C = S.get('cannons') or {'at': 'nose', 'sides': ()}; cb = []      # a bomber has none fixed: its guns are in its turrets
    if C.get('at') == 'nose':
        for gx in (C['xs'] if 'xs' in C else [side*C['x'] for side in C.get('sides', (1, -1))]):     # 'xs': each gun's own x (two guns off to one side)
            ob = cylinder('cannons', (gx, C['from'], C['z']), (gx, C['to'], C['z']), C['r'], 10); unwrap(S, R, ob, SW['metal']); cb.append(ob)
            if C.get('jacket'):                                   # the water or air jacket of a 1917 machine gun, and its breech
                cb.append(plain(cylinder('cannons', (gx, C['from'], C['z']), (gx, C['from'] + (C['to']-C['from'])*.72, C['z']), C['jacket'], 10), 'metal'))
                cb.append(plain(box('cannons', (gx, C['from']-.12, C['z']-.01), (.07, .30, .11), .9), 'metal'))
    Wl = tiers[-1]; halfl = Wl['span']/2
    for side in ((1, -1) if C.get('at') != 'nose' else ()):
        for k, sp in enumerate(C['xs'] if 'xs' in C else [C['x']]):
            ln = C['len'][k] if isinstance(C['len'], (list, tuple)) else C['len']
            le = (Wl['le_y'] - Wl['chord_line']*Wl['root_chord']) + Wl['chord_line']*chord_of(Wl, sp, halfl)
            z = Wl['z'] + sp*math.tan(math.radians(Wl['dihedral']))
            ob = cylinder('cannons', (side*sp, le-.10, z), (side*sp, le+ln, z), C['r'], 10); unwrap(S, R, ob, SW['metal']); cb.append(ob)
            ob = cylinder('cannons', (side*sp, le-.15, z), (side*sp, le+min(.12, ln*.6), z), C['r']*2.4, 12, C['r']*1.4); unwrap(S, R, ob, 'wing'); cb.append(ob)
    Lt = S.get('lewis_top')                                         # a Lewis on a Foster mount over the top wing, firing over the propeller
    if Lt: cb += machine_gun('cannons', Lt['at'], (0, 1, Lt.get('rise', 0)), 'lewis', plain, Lt.get('len', 1.0)); cb.append(plain(strut('cannons', (Lt['at'][0], Lt['at'][1]+.25, Lt['at'][2]-.04), (Lt['at'][0], Lt['at'][1]+.30, Lt['at'][2]-.20), .03, .02, 6), 'metal'))
    if cb: parts['cannons'] = join('cannons', cb)
    # a gunner's ring behind the pilot: 'ring' turns about the vertical (its X axis up), carrying the gunner and the gun's
    # post; 'rear_gun', its child, tips up and down about its own X axis (across). At rest the gun points back, a little up.
    Rg = S.get('ring')
    if Rg:
        y, z, r = Rg['y'], Rg['z'], Rg['r']; e0 = math.radians(Rg.get('rest', 15)); post = Rg.get('post', .30)
        rb = [plain(torus('ring', (0, y, z), r, .03, 28, 6), 'metal'), plain(strut('ring', (0, y - r*.85, z), (0, y - r*.85, z + post), .05, .05, 6), 'metal')]
        hz = z + Rg.get('head', .30)                                   # the gunner, standing in his cockpit, in a leather helmet
        rb.append(plain(loft('ring', [[(.12*math.sin(a)*math.cos(2*math.pi*k/12), y + .12*math.sin(a)*math.sin(2*math.pi*k/12), hz + .14*math.cos(a)) for k in range(12)] for a in (.25, .7, 1.2, 1.7, 2.2, 2.7)]), 'leather'))
        rb.append(plain(box('ring', (0, y + .02, hz - .22), (.42, .24, .24), .7), 'leather'))
        ring = join('ring', rb); pivot(ring, (0, y, z), (0, 0, 1), (0, -1, 0)); parts['ring'] = ring
        mount = Vector((0, y - r*.85, z + post)); d = Vector((0, -math.cos(e0), math.sin(e0)))
        g = join('rear_gun', machine_gun('rear_gun', mount - d*.20, d, Rg.get('gun', 'lewis'), plain)); pivot(g, mount, (1, 0, 0), (0, 0, 1)); parts['rear_gun'] = g
    # power-worked turrets (a bomber's): each 'turret_<name>' turns about its X axis, which points up (at rest its guns point
    # ahead, or astern with 'aft'), carrying its glazing ('turret_<name>_glass') and its guns ('turret_<name>_guns', tipping
    # about their X axis, across); 'cut' how far below its middle the glazing goes, 'guns' how many, 'spread' their spacing
    for Tu in S.get('turrets', []):
        nm = 'turret_' + Tu['name']; c = Vector(Tu['at']); r = Tu['r']; d = Vector((0, -1 if Tu.get('aft') else 1, 0)); cut = Tu.get('cut', .15)
        zc = c.z - r*cut; rr = r*math.sqrt(max(0, 1-cut*cut)); sz = Tu.get('tall', 1.0)
        fr = [plain(torus(nm, (c.x, c.y, zc), rr*1.03, .05, 24, 6), 'black'), plain(cylinder(nm, (c.x, c.y, zc - .16), (c.x, c.y, zc + .01), rr*1.06, 24), 'black')]
        for k in range(Tu.get('bars', 4)):                          # the glazing's frames, over the top
            a = math.pi*k/Tu.get('bars', 4); u = Vector((math.cos(a), math.sin(a), 0))
            pts = [c + u*(r*1.01*math.cos(t)) + Vector((0, 0, r*1.01*sz*math.sin(t))) for t in [(-math.asin(cut) + (math.pi + 2*math.asin(cut))*i/8) for i in range(9)]]
            for p0, p1 in zip(pts, pts[1:]): fr.append(plain(cylinder(nm, p0, p1, .018, 4), 'black'))
        tu = join(nm, fr); pivot(tu, (c.x, c.y, zc), (0, 0, 1), d); parts[nm] = tu
        loops = []
        for i in range(9):
            t = -math.asin(cut) + (math.pi/2 + math.asin(cut))*i/8; ring_r = r*math.cos(t); zz = c.z + r*sz*math.sin(t)
            loops.append([(c.x + max(ring_r, .002)*math.cos(2*math.pi*k/20), c.y + max(ring_r, .002)*math.sin(2*math.pi*k/20), zz) for k in range(20)])
        gl = loft(nm + '_glass', loops); unwrap(S, R, gl, SW['glass']); pivot(gl, (c.x, c.y, zc), (0, 0, 1), d); parts[nm + '_glass'] = gl
        gb = []; n = Tu.get('guns', 2); sp = Tu.get('spread', .30); gz = c.z + Tu.get('gz', 0)
        for k in range(n):
            x = c.x + sp*(k - (n-1)/2); m0 = Vector((x, c.y, gz)) + d*r*.25
            gb.append(plain(cylinder(nm, m0, m0 + d*(r*.75 + Tu.get('len', .85)), .018, 6), 'black'))
            gb.append(plain(cylinder(nm, m0 + d*r*.5, m0 + d*(r*.75 + Tu.get('len', .85)*.55), .034, 8), 'black'))
        gb.append(plain(box(nm, (c.x, c.y, gz), (sp*n + .12, .30, .14)), 'black'))
        g = join(nm + '_guns', gb); pivot(g, (c.x, c.y, gz), (1, 0, 0), (0, 0, 1)); parts[nm + '_guns'] = g
    # canopy: a glass bubble on the fuselage's spine (canopy_round under 1 blows it out fuller)
    if S.get('canopy'):
        top = lambda y: next((a[2] + (b[2]-a[2])*(y-a[0])/(b[0]-a[0]) for a, b in zip(st, st[1:]) if b[0] <= y <= a[0]), st[0][2])
        loops = []; ce = S.get('canopy_round', 1.0)
        for y, h, w in S['canopy']:
            zb = top(y) - .03; loops.append([(w*math.copysign(abs(math.cos(math.pi*k/15))**ce, math.cos(math.pi*k/15)), y, zb + (h+.03)*math.sin(math.pi*k/15)**ce) for k in range(16)])
        can = loft('canopy', loops); unwrap(S, R, can, SW['glass']); parts['canopy'] = can
        bl = []                                                     # glass blisters (a bomb aimer's nose, an astrodome): part of the canopy
        for Bl in S.get('blisters', []):
            c = Vector(Bl['at']); rx, ry, rz = Bl['r']; n = Bl.get('seg', 16)
            ob = loft('canopy', [[(c.x + rx*math.sin(a)*math.cos(2*math.pi*k/n), c.y + ry*math.cos(a), c.z + rz*math.sin(a)*math.sin(2*math.pi*k/n)) for k in range(n)] for a in [math.pi*(i+.5)/8 for i in range(8)]])
            unwrap(S, R, ob, SW['glass']); bl.append(ob)
        if bl: parts['canopy'] = join('canopy', [can] + bl)
    # propeller and spinner, one part spinning about X (forward); a rotary engine's cylinders turn with it. Several engines
    # ('engines', on the wings): the propellers prop, prop2, prop3 ... from the right wing's outer one to the left's
    def make_prop(at=(0, 0), Pp_over=None):
        En = S.get('engine') if at == (0, 0) else None
        Pp = dict(S['prop'], **(Pp_over or {})); bits = []; ns = Pp.get('spinner_seg', 24); nr = Pp.get('rings', 13)      # fewer pieces for four of them
        prof = [(Pp['y']+Pp['spinner_len']*f, Pp['spinner_r']*math.sqrt(max(0, 1-f*f))*1.0 + .004) for f in [i/10 for i in range(11)]]
        sp = loft('prop', [[(r*math.cos(2*math.pi*k/ns), y, r*math.sin(2*math.pi*k/ns)) for k in range(ns)] for y, r in prof]); bits.append(sp)
        for bl in range(Pp['blades']):
            ang = 2*math.pi*bl/Pp['blades']; radial = Vector((math.sin(ang), 0, math.cos(ang))); tang = Vector((math.cos(ang), 0, -math.sin(ang))); axial = Vector((0, 1, 0))
            loops = []
            for i in range(nr):
                f = i/(nr-1); r = Pp['spinner_r']*.8 + (Pp['radius']-Pp['spinner_r']*.8)*f
                c = Pp['chord']*(.55 + .45*math.sin(math.pi*min(1, f*1.25)))*(1 - .7*max(0, f-.85)/.15)
                phi = math.atan(Pp['pitch']/(2*math.pi*r))
                cv = tang*math.cos(phi) + axial*math.sin(phi); nv = -tang*math.sin(phi) + axial*math.cos(phi)
                hub = Vector((0, Pp['y']-.02, 0))
                loops.append([hub + radial*r + cv*((x-.35)*c) + nv*(z*c) for x, z in section(.10 - .05*f, .0, 0, 1, Pp.get('pts', 10))])
            bits.append(loft('prop', loops))
        prop = join('prop', bits); unwrap(S, R, prop, 'prop')
        if En:
            eb = [plain(cylinder('engine', (0, En['y']-.16, 0), (0, En['y']+.16, 0), En['r']*.34, 14), 'metal')]
            for k in range(En['cyl']):
                a = 2*math.pi*(k+.5)/En['cyl']; d = Vector((math.sin(a), 0, math.cos(a)))
                eb.append(plain(cylinder('engine', Vector((0, En['y'], 0)) + d*En['r']*.3, Vector((0, En['y'], 0)) + d*En['r'], En['r']*.14, 8), 'metal'))
            prop = join('prop', [prop] + eb)
        if at != (0, 0): prop.data.transform(Matrix.Translation((at[0], 0, at[1])))
        pivot(prop, (at[0], Pp['y'], at[1]), (0, 1, 0), (0, 0, 1)); return prop
    Ens = S.get('engines')
    if not Ens: parts['prop'] = make_prop()
    else:
        for i, Ng in enumerate(Ens):
            nm = 'prop' + ('' if i == 0 else str(i+1)); parts[nm] = make_prop((Ng['x'], Ng['z']), {'y': Ng['prop_y']}); parts[nm].name = nm; parts[nm].data.name = nm
    # main gear, each leg folding about X (forward): outward into the wing, or inward ('fold': 'in') towards the belly
    for name, side in ((('gear_r', 1), ('gear_l', -1)) if G and G.get('fold') == 'back' else ()):
        # wheels folding back into the nacelles (the Lancaster's): two legs to the axle, a big wheel; X across for both
        topp = Vector((side*G['track']/2, G['top'][0], G['top'][1])); wc = Vector((side*G['track']/2, G['wheel_y'], G['wheel_z'])); bits = []
        for e in (1, -1):
            o = Vector((e*(G['wheel_w']/2 + .10), 0, 0)); bits.append(cylinder(name, topp + o, wc + o, .07, 10))
            bits.append(cylinder(name, topp + o*1.0 + Vector((0, -.6, .1)), wc + o + Vector((0, .2, .15)), .04, 8))
        bits.append(cylinder(name, wc - Vector((G['wheel_w']/2 + .12, 0, 0)), wc + Vector((G['wheel_w']/2 + .12, 0, 0)), .06, 8))
        for o in bits: unwrap(S, R, o, SW['metal'])
        wh = cylinder(name, wc - Vector((G['wheel_w']/2, 0, 0)), wc + Vector((G['wheel_w']/2, 0, 0)), G['wheel_r'], 24); unwrap(S, R, wh, SW['tyre'])
        hb = cylinder(name, wc - Vector((G['wheel_w']/2 + .01, 0, 0)), wc + Vector((G['wheel_w']/2 + .01, 0, 0)), G['wheel_r']*.55, 16); unwrap(S, R, hb, SW['metal'])
        g = join(name, bits + [wh, hb]); pivot(g, topp, (1, 0, 0), (0, 0, 1)); parts[name] = g
    for name, side in ((('gear_r', 1), ('gear_l', -1)) if G and not G.get('fixed') and G.get('fold') != 'back' else ()):
        topp = Vector((side*G['top_x'], G['top'][0], G['top'][1])); wc = Vector((side*G['track']/2, G['wheel_y'], G['wheel_z']))
        inward = G.get('fold') == 'in'
        leg = cylinder(name, topp, wc + Vector((side*(.06 if inward else -.06), 0, 0)), .045, 10); unwrap(S, R, leg, SW['metal'])
        wh = cylinder(name, wc - Vector((G['wheel_w']/2, 0, 0)), wc + Vector((G['wheel_w']/2, 0, 0)), G['wheel_r'], 20); unwrap(S, R, wh, SW['tyre'])
        door = box(name, (side*(G['top_x'] + (G['track']/2 - G['top_x'])*.5) + side*(.13 if inward else .08), G['wheel_y']-.05, (G['top'][1]+G['wheel_z'])/2 + .1), (.03, .42, abs(G['wheel_z']-G['top'][1])*.75), .95)
        unwrap(S, R, door, 'side')
        g = join(name, [leg, wh, door]); pivot(g, topp, (0, -side if inward else side, 0), (0, 0, 1)); parts[name] = g
    # smooth shading, one material, no double sides
    im, rgb = paint(S, R); mat, glass = materials(S, im)
    for k, o in parts.items():
        o['rabblings_slug'] = S['slug']; o.data.materials.clear(); o.data.materials.append(glass if k == 'canopy' or k.endswith('_glass') else mat)
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        try: bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38))
        except Exception: bpy.ops.object.shade_smooth()
    root = bpy.data.objects.new(S['slug'], None); COL.objects.link(root); root['rabblings_slug'] = S['slug']; root.empty_display_size = 1
    for o in parts.values(): o.parent = root
    for k in [k for k in parts if k.startswith('turret_') and (k.endswith('_guns') or k.endswith('_glass'))]:   # a turret's guns and glazing turn with it
        o = parts[k]; mw = o.matrix_world.copy(); o.parent = parts[k.rsplit('_', 1)[0]]; o.matrix_world = mw
    if 'rear_gun' in parts:                                         # the gun rides on the ring
        g = parts['rear_gun']; mw = g.matrix_world.copy(); g.parent = parts['ring']; g.matrix_world = mw
    return root, parts, rgb

# ------------------------------------------------------------------ checks and export
def tris(o):
    dg = bpy.context.evaluated_depsgraph_get(); me = o.evaluated_get(dg).to_mesh()
    n = sum(len(p.vertices)-2 for p in me.polygons); o.evaluated_get(dg).to_mesh_clear(); return n

def check(S, root, parts):
    G = S.get('gear') or {}
    want = ['body', 'prop', 'aileron_l', 'aileron_r', 'elevator', 'rudder'] + ([] if S.get('turrets') else ['cannons']) + ([] if G.get('fixed') else ['gear_l', 'gear_r']) \
        + ['prop%d' % (i+1) for i in range(1, len(S.get('engines') or []))] + ['rudder%d' % (i+1) for i in range(1, len(S.get('fins') or []))] \
        + [n for Tu in S.get('turrets', []) for n in ('turret_' + Tu['name'], 'turret_' + Tu['name'] + '_guns', 'turret_' + Tu['name'] + '_glass')] \
        + (['flaps'] if any(W.get('flaps') for W in tiers_of(S)) else []) + (['canopy'] if S.get('canopy') else []) + (['ring', 'rear_gun'] if S.get('ring') else [])
    missing = [w for w in want if w not in parts]
    pts = [o.matrix_world @ v.co for o in parts.values() for v in o.data.vertices]      # every point, not the parts' boxes (a part turned on its hinge has a slanted box)
    xs = [p.x for p in pts]; ys = [p.y for p in pts]; zs = [p.z for p in pts]
    span = max(xs)-min(xs); length = max(ys)-min(ys)
    nose = parts['prop'].matrix_world.translation.y > parts['rudder'].matrix_world.translation.y
    n = sum(tris(o) for o in parts.values())
    tol = S.get('size_tol')                                         # metres; else 8% (the first eight planes)
    ok = not missing and abs(span-S['span']) < (tol or .08*S['span']) and abs(length-S['length']) < (tol or .08*S['length']) and nose and 12000 <= n <= 40000
    if os.environ.get('RABBLINGS_DEBUG'):
        for k, o in parts.items():
            q = [(o.matrix_world @ v.co) for v in o.data.vertices]; print('   ', k, 'y %.3f..%.3f' % (min(p.y for p in q), max(p.y for p in q)), 'x %.3f..%.3f' % (min(p.x for p in q), max(p.x for p in q)), 'tris', tris(o))
    print(f"  span {span:.2f} m (wanted {S['span']}), length {length:.2f} m (wanted {S['length']}), height {max(zs)-min(zs):.2f} m, nose along +Y: {nose}, "
          f"triangles {n}, parts missing: {missing or 'none'}  ->  {'OK' if ok else 'NOT OK'}")
    return ok, n

def export(S, root, parts, folder):
    os.makedirs(folder, exist_ok=True)
    def go(path):
        bpy.ops.object.select_all(action='DESELECT'); root.select_set(True)
        for o in parts.values(): o.select_set(True)
        bpy.context.view_layer.objects.active = root
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=True,
                                  export_materials='EXPORT', export_cameras=False, export_lights=False, export_animations=False,
                                  export_image_format='JPEG', export_jpeg_quality=88)   # the paint as a JPEG inside: a much smaller file
    go(os.path.join(folder, S['slug']+'.glb'))
    total = sum(tris(o) for o in parts.values())                    # the far copy: the same parts, fewer triangles
    mods = [(o, o.modifiers.new('lod1', 'DECIMATE')) for o in parts.values()]
    r = 5000/total                                                  # Blender's count runs about a fifth over what the file holds
    for _ in range(6):                                              # small parts keep more than asked: aim again until near 4,000
        for o, m in mods: m.ratio = max(.05, min(1, r))
        got = sum(tris(o) for o in parts.values())
        if 4300 <= got <= 5600: break
        r *= 5000/max(got, 1)
    print('  lod1 triangles', sum(tris(o) for o in parts.values()))
    go(os.path.join(folder, S['slug']+'_lod1.glb'))
    for o, m in mods: o.modifiers.remove(m)

def folder_out():
    f = os.environ.get('RABBLINGS_EXPORT')
    if f: return f
    if bpy.data.filepath: return os.path.join(os.path.dirname(bpy.data.filepath), 'rabblings-models')
    return os.path.join(os.path.expanduser('~'), 'rabblings-models')

def run(S):
    print('Building', S['name'])
    root, parts, rgb = build(S)
    ok, n = check(S, root, parts)
    out = folder_out()
    if not ok: print('  Not exported: fix the numbers above first.'); return root, parts
    export(S, root, parts, out)
    im = bpy.data.images[S['slug']+'-paint']; im.filepath_raw = os.path.join(out, S['slug']+'.png'); im.file_format = 'PNG'; im.save()
    print('  Written to', out); return root, parts

PLANES = {'camel': 'SOPWITH_CAMEL', 'spad': 'SPAD_XIII', 'dr1': 'FOKKER_DR1', 'd7': 'FOKKER_D7',
          'dfw': 'DFW_C5', 're8': 'RE8', 'd5a': 'ALBATROS_D5A', 'se5a': 'SE5A', 'f2b': 'BRISTOL_F2B', 'd3': 'ALBATROS_D3',
          'e3': 'FOKKER_E3', 'n11': 'NIEUPORT_11', 'n17': 'NIEUPORT_17', 'n28': 'NIEUPORT_28', 'pup': 'SOPWITH_PUP',
          'tripe': 'SOPWITH_TRIPLANE', 'spad7': 'SPAD_VII', 'd2': 'ALBATROS_D2', 'hal2': 'HALBERSTADT_D2', 'pfalz3': 'PFALZ_D3',
          'spitfire': 'SPITFIRE_IX', 'bf109g': 'BF109G', 'p51d': 'P51D', 'fw190': 'FW190A8', 'lancaster': 'LANCASTER'}
if __name__ == '__main__':
    import sys
    want = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    for w in (want or list(PLANES)): run(globals()[PLANES[w]])
