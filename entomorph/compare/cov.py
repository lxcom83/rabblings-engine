import re,glob,collections
seen=set()
for f in glob.glob('/tmp/cov/*'): seen.update(l for l in open(f).read().split('\n') if l)
T=collections.Counter();H=collections.Counter();ops=collections.Counter();oph=collections.Counter()
for f in glob.glob('/root/ento/spec/gpl/GPL*.txt'):
    n=int(re.search(r'GPL(\d+)',f).group(1))
    for l in open(f):
        m=re.match(r'\s*L?([0-9a-f]{4})[: ]\s*(\S+)',l)
        if not m or l[0]==';':continue
        k=f'{n}:{int(m.group(1),16)}';T[n]+=1;ops[m.group(2)]+=1
        if k in seen:H[n]+=1;oph[m.group(2)]+=1
print('instructions run',sum(H.values()),'of',sum(T.values()));print('never run ops',[(o,c) for o,c in ops.items() if not oph[o]][:60]);print({n:f'{H[n]*100//T[n]}' for n in sorted(T)})
