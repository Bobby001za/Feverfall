"""Paints every card and hero portrait. Usage: blender -b -P cards.py -- OUTDIR part/parts [names]"""
import bpy, sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import models, look; from kit import srgb, PAL; from look import N
from mathutils import Matrix
a = sys.argv[sys.argv.index('--') + 1:]; OUT = a[0]; part, parts = map(int, a[1].split('/')); only = a[2:]
# sky: (deep, mid, light) nebula colours
SKY = dict(violet=('04030f', '2a1a90', '8a6cff'), magenta=('07020f', '4a1078', 'e05ac8'), blue=('02040f', '123090', '6ab0ff'), teal=('02080f', '0c3a68', '5ad0e0'), red=('0a0208', '5a0a24', 'ff5a3a'), sunset=('0a0410', '5a1c38', 'ff9a4a'), green=('02080a', '123a4a', '7ae0a0'), gold=('08050f', '3a2050', 'ffc87a'))
# prop: (model, x, y, turn, scale, z=0, tilt=(x, y))
C = dict(
 inferno=dict(s='red', g='nightl', p=[('inferno', 0, 0, 12, 1.35), ('deadtree', -1.6, 2.5, 0, 1.1), ('deadtree', 1.7, 2.8, 60, 1.2), ('skeleton', 1.05, -.6, -70, .55), ('skeleton', -1.0, -.5, 60, .5)], l=[(0, 2.2, 2.4, 'g_flame')]),
 frostbell=dict(s='blue', g='white', p=[('frostbell', 0, 0, 10, 1.2), ('pine', -1.5, 1.8, 0, 1.0), ('pine', 1.5, 2.2, 0, 1.2), ('rocks', .95, -.4, 0, .8)], l=[(0, 1.6, 1.8, 'g_cyan')]),
 wall=dict(s='violet', g='teal', p=[('wall', 0, 0, 10, 1.55), ('keep_moon', .3, 5, 10, .8), ('pine', -1.8, 1.6, 0, 1)], m=(-.9, 2.4)),
 bramble=dict(s='magenta', g='tealD', p=[('bramble', .1, 0, 8, 1.45), ('bramble', -.1, .8, -14, 1.7), ('deadtree', 1.4, 2.4, 0, 1.3), ('goblin', -.95, -.5, 50, .55)], m=(-.6, 2.5)),
 watchtower=dict(s='teal', g='moss', p=[('watchtower', 0, .2, 14, .84), ('pine', -1.6, 1.8, 0, 1.1), ('roundtree', 1.6, 2.2, 0, 1.2), ('goblin', 1.05, -.6, -60, .5)], m=(-.9, 2.5, .6)),
 stronghold=dict(s='sunset', g='moss', p=[('stronghold', 0, .3, 16, .86), ('pine', -1.9, 2.2, 0, 1.2), ('guard', -1.1, -.7, 20, .6), ('guard', 1.15, -.6, -10, .6)], m=(1.0, 2.6, .5)),
 citadel=dict(s='magenta', g='nightl', p=[('citadel', 0, .5, 12, .68), ('deadtree', -1.6, 1.8, 0, 1.2), ('deadtree', 1.7, 2.2, 60, 1.3), ('skeleton', 1.0, -.7, -40, .55)], m=(-.95, 2.55, .6), l=[(0, 1.2, 1.8, 'g_violet')]),
 guard=dict(s='teal', g='moss', p=[('guard', 0, 0, 14, 1.75), ('keep_moon', -1.2, 6, 0, .8), ('pine', 1.6, 2, 0, 1.1)], m=(.9, 2.4)),
 gargoyle=dict(s='violet', g='stoned', p=[('gargoyle', 0, 0, 14, 1.5), ('keep_raven', 0, 6.5, 0, .85)], m=(0, 1.9, 1.05)),
 ward=dict(s='blue', g='tealD', p=[('farm', 0, .4, 12, 1.0), ('pine', -1.7, 2, 0, 1)], bub=(0, .75, 1.25), m=(.8, 2.6)),
 golem=dict(s='teal', g='moss', p=[('golem', 0, 0, 12, 1.4), ('pine', -1.6, 1.8, 0, 1.2), ('pine', 1.7, 2.3, 0, 1.3), ('shroom', 1.0, -.5, 0, .6)], m=(.7, 2.5)),
 mirror=dict(s='magenta', g='purpled', p=[('mirror', 0, .1, 6, 1.4), ('skeleton', -1.0, -.7, 110, .75), ('torch', 1.15, .1, 0, 1)], l=[(0, 1.3, 1.8, 'g_cyan')]),
 scarecrow=dict(s='sunset', g='hay', p=[('scarecrow', 0, 0, 10, 1.45), ('farm', -1.4, 3.4, 20, .9), ('raven', 1.05, .3, 40, .8, 1.7)], m=(.8, 2.5, .5)),
 sprites=dict(s='green', g='mossd', p=[('sprite', -.45, -.2, 16, 1.7, .35), ('sprite', .7, .3, -20, 1.2, 1.15), ('sprite', -.7, .8, 20, .9, 1.6), ('shroom', .7, -.4, 0, .9), ('roundtree', -1.6, 2.2, 0, 1.4)], l=[(-.4, 1.2, 1.4, 'g_green'), (.7, 1.8, .9, 'g_green')]),
 rebuild=dict(s='sunset', g='moss', p=[('farm', 0, .3, 14, 1.25), ('goblin', 1.0, -.7, -20, .7), ('roundtree', -1.6, 2, 0, 1.3)], m=(.8, 2.6, .5)),
 bats=dict(s='violet', g='night', p=[('bat', 0, -.4, 8, 1.55, .5), ('bat', -.75, .6, 20, .9, 1.7), ('bat', .85, .8, -14, .8, 1.9), ('bat', .9, .6, -10, .6, .5), ('deadtree', -1.4, 2.2, 0, 1.3)], m=(.1, 2.0, .95)),
 goblins=dict(s='green', g='mossd', p=[('goblin', -.15, -.3, 16, 1.75), ('goblin', .95, .9, -10, 1.3), ('goblin', -1.05, 1.1, 30, 1.2), ('roundtree', 1.7, 2.6, 0, 1.5)], m=(-.7, 2.5)),
 gloop=dict(s='teal', g='purpled', p=[('gloop', 0, -.2, 12, 1.9), ('gloop', 1.0, 1.0, -14, 1.2), ('gloop', -1.05, 1.1, 30, 1.1), ('shroom', -1.1, -.4, 0, .7)], m=(.7, 2.4)),
 skeletons=dict(s='violet', g='nightl', p=[('skeleton', 0, -.4, 12, 1.65), ('skeleton', -.85, .5, 24, 1.4), ('skeleton', .9, .5, -8, 1.4), ('skeleton', -.4, 1.6, 8, 1.35), ('skeleton', .5, 1.6, 8, 1.35), ('grave', 1.15, -.5, -10, .7)], m=(.1, 2.5, .75)),
 choir=dict(s='violet', g='stoned', p=[('choir', 0, -.3, 6, 1.55), ('choir', -.9, .5, 26, 1.35), ('choir', .95, .5, -26, 1.35), ('keep_ember', 0, 4.4, 0, .9)], l=[(0, 1.4, 1.7, 'g_violet')]),
 rider=dict(s='magenta', g='rock', p=[('rider', .05, 0, 42, 1.3), ('deadtree', -1.5, 2.2, 0, 1.4), ('pine', 1.7, 2.6, 0, 1.2)], m=(.5, 2.35, .9)),
 catapult=dict(s='sunset', g='moss', p=[('catapult', -.05, 0, 42, 1.45), ('keep_moon', 1.3, 7, 0, .8)], m=(-.8, 2.5, .45)),
 dread=dict(s='red', g='night', p=[('dread', -.1, -.2, 14, 1.55), ('dread', 1.0, 1.0, -10, 1.2), ('deadtree', -1.6, 2.4, 0, 1.4)], l=[(0, 1.3, 1.6, 'g_red')], m=(.6, 2.5, .6)),
 treant=dict(s='green', g='mossd', p=[('treant', 0, .2, 12, 1.08), ('pine', -1.7, 2.2, 0, 1.3), ('pine', 1.7, 2.6, 0, 1.4), ('skeleton', 1.0, -.8, 150, .5)], m=(-.9, 2.7, .5)),
 dragon=dict(s='red', g='nightl', p=[('dragon', 0, .1, 22, 1.18, .05), ('keep_moon', -1.6, 7, 0, .7)], l=[(-.2, 1.9, 2.0, 'g_flame')], m=(.9, 2.7, .5)),
 firebolt=dict(s='red', g='redd', p=[('fireball', .15, 0, 16, 1.5, .5, (0, 38)), ('fireball', -.9, 1.4, 16, .6, 1.8, (0, 38)), ('rocks', -1.0, -.2, 0, .9)], l=[(0, 1.2, 1.9, 'g_flame')]),
 spores=dict(s='green', g='purpled', p=[('shroom', 0, 0, 8, 2.3), ('shroom', 1.05, .9, -30, 1.4), ('shroom', -1.1, .8, 30, 1.2), ('deadtree', -1.5, 2.6, 0, 1.3)], l=[(0, 1.2, 1.9, 'g_green'), (-.8, 2.1, .6, 'g_green'), (.8, 2.3, .5, 'g_green')], dots='g_green'),
 ravens=dict(s='magenta', g='night', p=[('raven', 0, -.5, 14, 1.5, .6, (-55, 0)), ('raven', -.8, .5, 26, 1.0, 1.7, (-60, 10)), ('raven', .85, .5, -20, 1.0, 1.75, (-60, -12)), ('raven', .95, .2, -30, .8, .5, (-24, 0)), ('raven', -1.0, .4, 30, .75, .55, (-24, 0)), ('keep_raven', 0, 7, 0, .8)], m=(0, 2.1, .95)),
 rust=dict(s='gold', g='warmd', p=[('dread', 0, .2, 160, .0001), ('skysword', 0, .2, 10, .85, -.12, (0, 14)), ('guard', -.95, .8, 30, 1.0), ('rocks', .9, -.2, 0, 1.0), ('rubble', 0, .1, 0, .9)], dots='g_flame', l=[(0, 1.0, 1.4, 'g_flame')]),
 lightning=dict(s='blue', g='stoned', p=[('bolt', .1, -.2, 10, 1.0, .1), ('bolt', -1.0, 1.4, -10, .75, .8), ('bolt', 1.15, 1.6, 20, .7, 1.0), ('farm', 0, .5, 10, .7)], l=[(0, .6, 1.9, 'g_yellow'), (0, 2.2, 1.2, 'g_white')]),
 siphon=dict(s='magenta', g='night', p=[('hero_hollow', 0, .1, 16, 1.55), ('grave', 1.1, .4, -10, 1), ('grave', -1.1, .7, 14, .9)], l=[(-.4, 2.2, 1.5, 'g_red'), (.35, .85, .9, 'g_violet')], dots='g_red'),
 skysword=dict(s='gold', g='stoned', p=[('skysword', 0, 0, 10, .92, -.15, (0, -5)), ('rubble', 0, -.1, 0, .85), ('keep_ember', -1.7, 7, 0, .8)], l=[(0, 1.9, 2.0, 'g_yellow'), (0, .2, 1.4, 'g_white')]),
 meteor=dict(s='red', g='night', p=[('meteor', 0, 0, 10, 1.55, .3, (8, 14)), ('meteor', -1.0, 2.2, 10, .5, 2.1), ('fireball', .75, 1.0, 0, 1.4, 1.4, (0, 40)), ('pine', -1.6, 1.8, 0, .7), ('pine', 1.6, 1.8, 0, .7)], l=[(0, 1.4, 2.4, 'g_flame')]),
 skycrack=dict(s='violet', g='stoned', p=[('bolt', 0, -.3, 6, 1.7, .05), ('keep_moon', .9, 3.4, 10, 1.0), ('bolt', -1.1, 2.0, -14, 1.0, .9), ('bolt', 1.25, 2.6, 24, .8, 1.3), ('rubble', 0, -.2, 0, .9)], l=[(0, .5, 2.6, 'g_violet'), (0, 2.7, 1.8, 'g_white')]),
 wildfire=dict(s='red', g='barkd', p=[('flame', .1, -.3, 0, 1.25), ('flame', -1.05, .9, 60, 1.1), ('flame', 1.15, 1.2, 120, 1.25), ('deadtree', -1.1, .4, 0, 1.35), ('deadtree', 1.2, .6, 70, 1.3), ('hut', .1, 2.6, 14, 1.5)], l=[(0, .7, 2.6, 'g_flame'), (0, 2.6, 1.6, 'g_flame')], dots='g_flame'),
 longwinter=dict(s='teal', g='white', p=[('icespike', -.1, .1, 10, 1.45), ('icespike', 1.15, .9, 40, .95), ('icespike', -1.2, 1.1, 70, 1.05), ('skeleton', .75, -.6, -20, .7), ('pine', 1.6, 2.6, 0, 1.2)], l=[(0, 1.2, 2.0, 'g_cyan')], dots='g_white', m=(-.8, 2.6, .5)),
 quake=dict(s='gold', g='warmd', p=[('chasm', 0, -.2, 62, 1.25), ('farm', -1.15, 1.2, 14, 1.0, -.15, (0, -24)), ('keep_moon', 1.35, 2.6, -8, .9, -.3, (0, 17)), ('skeleton', .95, -.55, -40, .6)], l=[(0, .3, 2.0, 'g_flame'), (0, 1.5, 1.4, 'g_flame')], dots='g_yellow'),
 starflood=dict(s='blue', g='blued', p=[('wave', -.45, .5, -28, 1.55), ('hut', 1.0, -.2, -20, .75, -.1, (0, 14)), ('skeleton', .55, -.75, 40, .5)], l=[(.5, 1.6, 1.5, 'g_cyan')], dots='g_white', m=(.95, 2.6, .5)),
 moonfall=dict(s='magenta', g='night', p=[('moonface', 0, 1.0, 0, 1.25, 2.0, (14, 8)), ('keep_raven', -.75, .6, 14, .42), ('pine', .9, .2, 0, .5), ('pine', 1.3, .7, 0, .6), ('skeleton', .25, -.6, 160, .5)], l=[(0, 1.1, 2.6, 'g_violet')], dots='g_red'),
 tea=dict(s='blue', g='purpled', p=[('teapot', 0, 0, 14, 1.75), ('shroom', -1.1, .9, 0, .9)], m=(-.4, 2.3, .75), l=[(.9, 1.9, 1.0, 'g_cyan')]),
 page=dict(s='violet', g='barkd', p=[('tome', 0, 0, 18, 1.75, .35, (18, 0)), ('lamp', -1.2, 1.2, 0, 1.4), ('raven', .9, 1.0, -20, .7, 1.8)], l=[(0, 1.2, 1.9, 'g_violet')]),
 crow=dict(s='sunset', g='warmd', p=[('raven', 0, 0, 24, 1.7, .55, (-52, 8)), ('lamp', 1.25, 1.2, 0, 1.4), ('autumntree', -1.5, 2.6, 0, 1.4)], m=(-.7, 2.5, .5)),
 horn=dict(s='gold', g='moss', p=[('horn', -.15, 0, 0, 1.55, .45), ('skeleton', -1.0, 1.6, 20, .9), ('goblin', 1.1, 1.6, -20, .9)], l=[(.7, 1.9, 1.4, 'g_yellow')]),
 hiccup=dict(s='teal', g='purpled', p=[('hourglass', 0, 0, 12, 1.6, .1, (0, 12)), ('hourglass', -1.05, 1.8, 0, .7, 1.5, (0, -30)), ('hourglass', 1.1, 1.6, 0, .6, 1.8, (0, 50))], l=[(0, 1.1, 1.6, 'g_cyan')]),
 banish=dict(s='violet', g='nightl', p=[('door', 0, .5, 8, 1.25), ('skeleton', .75, -.5, 160, .9), ('shroom', -1.05, -.2, 0, .8)], l=[(0, 1.2, 1.9, 'g_violet')]),
 watch=dict(s='blue', g='stoned', p=[('guard', -.4, -.3, 14, 1.3), ('guard', .6, .4, -14, 1.2), ('lamp', 1.35, .9, 0, 1.4), ('keep_moon', -.5, 6, 0, .9)], l=[(1.3, 1.6, 1.2, 'g_yellow')], m=(.3, 2.65, .5)),
 balloon=dict(s='sunset', g='moss', p=[('balloon', .05, -.2, 10, 1.2, .35), ('balloon', -1.05, 2.2, 24, .75, 1.5), ('balloon', 1.15, 2.6, -14, .7, 1.7), ('farm', -.75, .9, 20, .5), ('hut', .95, .7, -14, .6)], l=[(-.7, .5, .9, 'g_flame'), (.9, .4, .8, 'g_flame')], dots='g_flame'),
 ghoststrike=dict(s='teal', g='nightl', p=[('spook', 0, -.3, 10, 1.7, .1), ('spook', -1.05, 1.3, 30, 1.0, .5), ('spook', 1.1, 1.5, -26, .95, .7), ('grave', -.95, -.4, 14, .9), ('grave', 1.0, -.3, -16, .85), ('deadtree', 1.7, 2.6, 0, 1.4)], l=[(0, 1.2, 2.0, 'g_cyan')], m=(-.7, 2.6, .5)),
 planes=dict(s='blue', g='teal', p=[('plane', .05, -.7, -28, 1.35, .55, (52, 8)), ('plane', -.8, .6, -20, .8, 1.6, (48, 14)), ('plane', .9, .9, -30, .75, 1.7, (46, -10)), ('keep_moon', 0, 6.5, 0, .8)], m=(.8, 2.6, .5), dots='g_white'),
 piano=dict(s='violet', g='stoned', p=[('piano', .05, -.1, 26, 1.3, .75, (6, 14)), ('goblin', -.85, -.7, 40, .6), ('goblin', .95, -.6, -40, .55), ('lamp', 1.5, 1.4, 0, 1.4)], l=[(0, .3, 1.6, 'g_yellow')], m=(-.8, 2.6, .5), dots='g_yellow'),
 snowball=dict(s='blue', g='white', p=[('snowball', 0, -.1, 12, 1.65, .05), ('pine', -1.6, 1.8, 0, 1.2), ('pine', 1.6, 2.2, 0, 1.3), ('skeleton', .95, -.8, -30, .5)], l=[(0, 1.1, 1.9, 'g_cyan')], dots='g_white'),
 train=dict(s='violet', g='night', p=[('train', .1, 0, 34, 1.5), ('spook', -1.15, .9, 30, .8, .5), ('deadtree', 1.6, 2.6, 0, 1.4), ('grave', -1.1, -.4, 10, .7)], l=[(-.3, .9, 1.8, 'g_cyan')], m=(-.7, 2.6, .55), dots='g_cyan'),
 parade=dict(s='magenta', g='night', p=[('spook', 0, -.5, 6, 1.35, .05), ('skeleton', -.75, .1, 20, 1.25), ('spook', .8, .3, -14, 1.15, .1), ('horn', -.25, .4, 0, .7, 1.75), ('choir', -.9, 1.5, 14, 1.2), ('choir', .9, 1.7, -14, 1.2), ('skeleton', .1, 1.4, 0, 1.3), ('lamp', 1.35, -.2, 0, 1.1), ('keep_ember', 0, 6, 0, .9)], l=[(0, 1.3, 2.2, 'g_violet'), (0, 2.5, 1.4, 'g_red')], dots='g_yellow'),
 mimic=dict(s='gold', g='stoned', p=[('mimic', 0, -.1, 14, 1.55), ('candles', -1.1, .6, 0, 1.0), ('skulls', 1.15, .4, 0, .9)], l=[(0, .9, 1.7, 'g_yellow')], dots='g_yellow'),
 moles=dict(s='green', g='warmd', p=[('mole', -.1, -.4, 14, 1.75), ('mole', .95, .7, -12, 1.25, -.25), ('mole', -1.0, .8, 28, 1.2, -.35), ('mound', .95, .75, 0, .7), ('mound', -1.0, .85, 0, .7), ('keep_moon', .2, 6.5, 0, .8)], m=(.7, 2.6, .5)),
 worm=dict(s='red', g='barkd', p=[('worm', -.05, 0, 16, 1.25), ('rocks', 1.15, -.4, 0, .8), ('deadtree', -1.6, 2.4, 0, 1.3), ('hut', 1.1, 1.9, -10, .7)], l=[(0, .9, 2.2, 'g_flame')], dots='g_flame'),
 duck=dict(s='sunset', g='teal', p=[('duck', 0, .2, 14, 1.5), ('hut', -1.05, -.6, 20, .42), ('skeleton', .95, -.8, -20, .42), ('skeleton', .65, -.9, 20, .4), ('pine', 1.45, .5, 0, .5), ('pine', -1.4, .6, 0, .55)], m=(.95, 2.6, .5)),
 kitetree=dict(s='blue', g='moss', p=[('kitetree', 0, 0, 10, 1.25), ('plane', 1.05, .4, 40, .5, 1.9, (40, 0)), ('roundtree', -1.7, 2.4, 0, 1.1)], m=(-.9, 2.65, .45)),
 harpoon=dict(s='teal', g='stoned', p=[('harpoon', -.05, -.2, 16, 1.65), ('balloon', 1.0, 2.6, 20, .7, 1.6), ('lamp', -1.3, 1.1, 0, 1.4)], m=(-.75, 2.6, .5)),
 lantern=dict(s='violet', g='mossd', p=[('lantern', .05, 0, 6, 1.6), ('spook', -1.1, 1.6, 40, .8, .5), ('grave', 1.2, .6, -10, .9)], l=[(0, 1.4, 1.8, 'g_window'), (0, 1.3, 1.0, 'g_yellow')], dots='g_yellow'),
 vacuum=dict(s='magenta', g='purpled', p=[('vacuum', .1, 0, 14, 1.7), ('spook', -1.05, 1.1, 40, .85, 1.0, (0, 24)), ('candles', 1.2, .8, 0, .9)], l=[(-.5, 1.1, 1.3, 'g_cyan')], dots='g_cyan', m=(.7, 2.6, .5)),
 frog=dict(s='green', g='mossd', p=[('frog', .1, 0, 10, 1.5), ('shroom', -1.2, .8, 0, 1.0), ('shroom', 1.3, 1.1, 0, .8)], l=[(-.5, 1.5, 1.2, 'g_flame')], m=(.8, 2.6, .5)),
 raincloud=dict(s='teal', g='teal', p=[('raincloud', .1, 0, 8, 1.4), ('flame', 1.2, 1.4, 0, .5), ('hut', -1.2, 1.8, 14, .8)], l=[(0, 1.6, 1.8, 'g_cyan')], dots='g_cyan'),
 banana=dict(s='gold', g='moss', p=[('banana', -.05, -.2, 8, 1.55), ('goblin', .85, 1.3, -60, 1.0, .35, (0, 70)), ('goblin', -1.1, 1.6, 40, .9)], m=(-.7, 2.6, .5)),
 mousetrap=dict(s='red', g='barkd', p=[('mousetrap', 0, 0, 22, 1.55), ('goblin', -1.2, 1.5, 50, .9), ('mole', 1.2, 1.6, -30, .9)], l=[(0, .7, 1.5, 'g_yellow')], m=(.8, 2.6, .45)),
 cat=dict(s='magenta', g='purpled', p=[('cat', -.05, -.2, 8, 1.55), ('bolt', 1.15, 1.6, 16, .7, 1.0), ('bolt', -1.15, 1.8, -12, .7, .9), ('tome', .95, -.2, -20, .55, .1)], l=[(0, 1.2, 1.9, 'g_violet')], m=(.1, 2.6, .8), dots='g_violet'),
 rod=dict(s='blue', g='stoned', p=[('rod', 0, -.1, 10, 1.3), ('bolt', .15, .5, 8, .75, 2.2), ('bolt', -1.1, 2.0, -12, .8, .9), ('rocks', 1.1, .2, 0, .8)], l=[(0, 2.5, 1.6, 'g_yellow'), (0, 1.0, 1.4, 'g_cyan')], dots='g_yellow'),
 hero_knight=dict(s='blue', g='teal', p=[('hero_knight', 0, -.3, 16, 1.62), ('keep_moon', 1.0, 6, 0, .95), ('pine', -1.5, 1.8, 0, 1.2)], m=(-.8, 2.5, .6)),
 hero_wizard=dict(s='green', g='mossd', p=[('hero_wizard', 0, -.3, 10, 1.45), ('keep_root', 1.2, 6, 0, .9), ('roundtree', -1.6, 2.2, 0, 1.4)], m=(-.7, 2.5, .6)),
 hero_scholar=dict(s='sunset', g='leafr', p=[('hero_scholar', 0, -.3, 12, 1.68), ('keep_raven', 1.1, 7, 0, .9), ('autumntree', -1.6, 2, 0, 1.3), ('lamp', 1.2, .8, 0, 1.2)]),
 hero_hollow=dict(s='violet', g='stoned', p=[('hero_hollow', 0, -.3, 14, 1.5), ('keep_ember', 0, 5.4, 0, 1.0), ('torch', 1.25, .5, 0, 1.3)], l=[(-.4, 2.2, 1.0, 'g_flame')]),
)
def emat(nodes):
    m = bpy.data.materials.new('x'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); o = N(t, 'ShaderNodeOutputMaterial'); nodes(t, o); return m
def plane(s, mat, loc, size, rot=(90, 0, 0)):
    bpy.ops.mesh.primitive_plane_add(size=1, location=loc, rotation=[math.radians(r) for r in rot]); o = bpy.context.object; o.scale = (size[0], size[1], 1); o.data.materials.append(mat); return o
def ramp(t, fac, stops, mode='EASE'):
    r = N(t, 'ShaderNodeValToRGB'); r.color_ramp.interpolation = mode; e = r.color_ramp.elements
    while len(e) < len(stops): e.new(.5)
    for x, (p, c) in zip(e, stops): x.position = p; x.color = c
    t.links.new(fac, r.inputs[0]); return r
def sky(cols, seed):
    def f(t, o):
        tc = N(t, 'ShaderNodeTexCoord'); mp = N(t, 'ShaderNodeMapping'); mp.inputs['Location'].default_value = (seed * 3.1, seed * 1.7, 0); mp.inputs['Rotation'].default_value = (0, 0, .5); mp.inputs['Scale'].default_value = (1.6, 3.4, 1); t.links.new(tc.outputs['Generated'], mp.inputs[0])
        n = N(t, 'ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.7; n.inputs['Detail'].default_value = 5; n.inputs['Distortion'].default_value = 1.1; t.links.new(mp.outputs[0], n.inputs[0])
        d, m, l = [srgb(c) for c in cols]; mix = lambda a, b, k: tuple(a[i] * (1 - k) + b[i] * k for i in range(4))
        # painted bands instead of a smooth blur
        r = ramp(t, n.outputs[0], [(.3, d), (.5, mix(d, m, .6)), (.6, m), (.78, mix(m, l, .7))]); r2 = ramp(t, n.outputs[0], [(.3, d), (.55, m), (.75, l)])
        mx = N(t, 'ShaderNodeMix', data_type='RGBA'); mx.inputs[0].default_value = .45; t.links.new(r.outputs[0], mx.inputs[6]); t.links.new(r2.outputs[0], mx.inputs[7])
        e = N(t, 'ShaderNodeEmission'); t.links.new(mx.outputs[2], e.inputs[0]); t.links.new(e.outputs[0], o.inputs[0])
    return emat(f)
def glow(c, k):
    def f(t, o):
        tc = N(t, 'ShaderNodeTexCoord'); g = N(t, 'ShaderNodeTexGradient', gradient_type='SPHERICAL'); mp = N(t, 'ShaderNodeMapping'); mp.inputs['Scale'].default_value = (2, 2, 2); t.links.new(tc.outputs['Object'], mp.inputs[0]); t.links.new(mp.outputs[0], g.inputs[0])
        p = N(t, 'ShaderNodeMath', operation='POWER'); p.inputs[1].default_value = 1.8; t.links.new(g.outputs[1], p.inputs[0]); q = N(t, 'ShaderNodeMath', operation='MULTIPLY'); q.inputs[1].default_value = k; t.links.new(p.outputs[0], q.inputs[0])
        e = N(t, 'ShaderNodeEmission'); e.inputs[0].default_value = srgb(PAL[c]); tr = N(t, 'ShaderNodeBsdfTransparent'); mx = N(t, 'ShaderNodeMixShader'); t.links.new(q.outputs[0], mx.inputs[0]); t.links.new(tr.outputs[0], mx.inputs[1]); t.links.new(e.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], o.inputs[0])
    m = emat(f); m.surface_render_method = 'BLENDED'; return m
def flat(c, k=1):
    def f(t, o): e = N(t, 'ShaderNodeEmission'); e.inputs[0].default_value = srgb(c); e.inputs[1].default_value = k; t.links.new(e.outputs[0], o.inputs[0])
    return emat(f)
def noshadow(o): o.visible_shadow = False; return o
for i, (name, c) in enumerate(C.items()):
    if (only and name not in only) or i % parts != part: continue
    s = look.setup(540, 630, 32); bpy.data.objects['key'].rotation_euler = (math.radians(58), 0, math.radians(-34)); bpy.data.lights['key'].energy = 5.2; rnd = random.Random(name); cols = SKY[c['s']]
    noshadow(plane(s, sky(cols, rnd.random() * 9), (0, 16, 3.2), (15, 16)))
    for _ in range(34): k = rnd.choice((.02, .03, .045)); bpy.ops.mesh.primitive_circle_add(vertices=6, radius=k, fill_type='NGON', location=(rnd.uniform(-4.5, 4.5), 15.5, rnd.uniform(1.2, 9)), rotation=(math.pi / 2, 0, 0)); bpy.context.object.data.materials.append(flat('fff6d8'))
    if 'm' in c:
        mx, mz = c['m'][:2]; r = c['m'][2] if len(c['m']) > 2 else .55; D = 2.1; X, Z = mx * D, 1.2 + (mz - 1.2) * D
        noshadow(plane(s, glow({'sunset': 'g_yellow', 'red': 'g_flame', 'blue': 'g_cyan', 'teal': 'g_cyan', 'green': 'g_green'}.get(c['s'], 'g_white'), .75), (X, 15, Z), (r * D * 4.4,) * 2))
        for rr, col, dx in ((r * D, 'fff6d8', 0),): bpy.ops.mesh.primitive_circle_add(vertices=48, radius=rr, fill_type='NGON', location=(X, 14.9, Z), rotation=(math.pi / 2, 0, 0)); bpy.data.objects.remove(bpy.context.object)
        f = models.R['moonface']().build(toon=look.mat); f.scale = (r * D * 1.05,) * 3; f.location = (X, 14, Z); f.rotation_euler = (0, math.radians(-8), math.radians(14))
        for o in f.children: noshadow(o)
    for y, z, col, sx in ((9, -1.0, cols[1], 7), (6.2, -.95, cols[0], 5.5)):  # far hills
        for k in range(4): bpy.ops.mesh.primitive_uv_sphere_add(radius=1, location=((k - 1.5) * 2.7 + rnd.uniform(-.6, .6), y, z), segments=32); o = bpy.context.object; o.scale = (2.4, .4, rnd.uniform(1.2, 2.1)); o.data.materials.append(flat(cols[1] if col == cols[1] else cols[0], .55 if col == cols[1] else 1)); noshadow(o)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, location=(0, .8, -3.0), segments=64, ring_count=32); o = bpy.context.object; o.scale = (7, 4.6, 3.0); bpy.ops.object.shade_smooth(); gcol = 'greyd' if c['g'] == 'rock' else c['g']; o.data.materials.append(look.mat(gcol))
    g = models.Model('tufts')
    for _ in range(46):
        x, y = rnd.uniform(-2.2, 2.2), rnd.uniform(-2.2, 1.6); z = -3 + 3 * math.sqrt(max(0, 1 - (x / 7) ** 2 - ((y - .8) / 4.6) ** 2))
        if gcol in ('teal', 'tealD', 'moss', 'mossd', 'hay', 'leafr'): [g.tube(gcol, [(x + d, y, z - .03), (x + d * 1.8, y, z + rnd.uniform(.1, .2))], [.022, .003], seg=5, n=2) for d in (-.03, 0, .03)]
        elif rnd.random() < .5: g.rock(gcol, (x, y, z), rnd.uniform(.03, .1))
    g.build(toon=look.mat)
    for p in c['p']:
        n, x, y, turn, k = p[:5]; z = p[5] if len(p) > 5 else 0; tilt = p[6] if len(p) > 6 else (0, 0); gz = -3 + 3 * math.sqrt(max(0, 1 - (x / 7) ** 2 - ((y - .8) / 4.6) ** 2)) if abs(y - .8) < 4.6 else -.5
        r = models.R[n]().build(toon=look.mat); r.scale = (k,) * 3; r.location = (x, y, max(gz, -.6) + z); r.rotation_euler = (math.radians(tilt[0]), math.radians(tilt[1]), math.radians(turn))
    for x, z, r, col in c.get('l', []): noshadow(plane(s, glow(col, .8), (x, 1.5, z), (r * 2, r * 2))); noshadow(plane(s, glow(col, .22), (x, -1.4, z), (r * 1.5, r * 1.5)))
    if 'bub' in c:
        x, z, r = c['bub']
        def f(t, o):
            lw = N(t, 'ShaderNodeLayerWeight'); lw.inputs[0].default_value = .35; q = ramp(t, lw.outputs[1], [(.0, (.05,) * 4), (.35, (.16,) * 4), (.62, (.55,) * 4), (.86, (1,) * 4)], 'CONSTANT'); e = N(t, 'ShaderNodeEmission'); e.inputs[0].default_value = srgb(PAL['g_cyan']); tr = N(t, 'ShaderNodeBsdfTransparent'); mx = N(t, 'ShaderNodeMixShader'); t.links.new(q.outputs[0], mx.inputs[0]); t.links.new(tr.outputs[0], mx.inputs[1]); t.links.new(e.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], o.inputs[0])
        m = emat(f); m.surface_render_method = 'BLENDED'; bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=(x, .3, z), segments=48, ring_count=24); bpy.ops.object.shade_smooth(); bpy.context.object.data.materials.append(m); noshadow(bpy.context.object)
    for _ in range(22 if 'dots' in c else 8): col = c.get('dots', 'g_white'); bpy.ops.mesh.primitive_uv_sphere_add(radius=rnd.uniform(.012, .045 if 'dots' in c else .02), location=(rnd.uniform(-1.5, 1.5), rnd.uniform(-1.2, .8), rnd.uniform(.3, 2.8)), segments=8, ring_count=6); bpy.context.object.data.materials.append(look.mat(col)); noshadow(bpy.context.object)
    look.camera(s, (0, -7.4, 1.45), (0, 0, 1.22), lens=78)
    s.render.image_settings.file_format = 'PNG'; s.render.filepath = os.path.join(OUT, name + '.png'); bpy.ops.render.render(write_still=True); print('CARD', name, flush=True)
