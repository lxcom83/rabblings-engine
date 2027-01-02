# points.py : entomorph/compare.yaml from the runs whose pictures exist in both, and the two picture folders for tools/compare/pairs.py
import glob,json,os,re,shutil,collections
names=[l.split()[0] for l in open('/root/ento/worlds.txt')]
D=collections.defaultdict(list)
for o in glob.glob('/tmp/pl/o*_*.png'):
    m=re.match(r'o(\d+)_([nz])(\d+)\.png',os.path.basename(o))
    if m and os.path.exists(o.replace('/o','/m') if 0 else '/tmp/pl/m'+os.path.basename(o)[1:]) and os.path.getmtime('/tmp/pl/m'+os.path.basename(o)[1:])>=os.path.getmtime(o): D[int(m[1])].append((m[2],int(m[3])))
A,B='/tmp/cmp/orig','/tmp/cmp/ours'
shutil.rmtree('/tmp/cmp',ignore_errors=True);os.makedirs(A);os.makedirs(B)
L=[]
for w in sorted(D):
    n=sorted(q for q in D[w] if q[0]=='n');z=sorted(q for q in D[w] if q[0]=='z')
    pick=lambda l,k:[l[i*len(l)//k] for i in range(k)] if len(l)>k else l
    for t,i in pick(n,4)+pick(z,2):
        x,y=json.load(open(f'/tmp/pl/w{w}_{t}{i}.json'));id=f'{names[w].lower()}_{t}{i}'
        what=f'{names[w]}, from x {x}, y {y}: '+('walks up to thing %d, uses it, pushes, pulls'%i if t=='n' else 'walks into region %d, and back'%i)
        L.append(f'  - {{id: {id}, what: "{what}", run: "{w} {t}{i}"}}')
        shutil.copy(f'/tmp/pl/o{w}_{t}{i}.png',f'{A}/{id}.png');shutil.copy(f'/tmp/pl/m{w}_{t}{i}.png',f'{B}/{id}.png')
open('/root/rabblings-engine/entomorph/compare.yaml','w').write('''# Entomorph: the fixed places to compare with the original, for tools/compare/pairs.py. Each is the last picture of a run of 239 or 248 steps
# of the clock with the keys that compare/near.py (n) or compare/zone.py (z) gives; compare/README.md says how to take them again.
game: entomorph
scale: 1
tolerance: 4
threshold: 0
shift: 0
regions:
  world: [60, 30, 520, 360]
  buttons: [30, 400, 580, 75]
# the bubbles in the two bars beside the window begin with the program, not with the game; the last line is not in the original's shots
ignore: [[10, 100, 50, 290], [580, 100, 50, 290], [0, 478, 640, 2]]
points:
'''+'\n'.join(L)+'\n')
print(len(L))
