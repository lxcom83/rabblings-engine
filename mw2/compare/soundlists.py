"""soundlists.py ORIG OURS [names to skip] : step by step, what sounded in each (made by sidebyside.py)"""
import json,sys
sk=set((sys.argv[3] if len(sys.argv)>3 else 'hum bend,LOOP,jettaxi,NONFOOT').split(','))
def rd(d,off):
    j=json.load(open(d+'/sounds.json'));m=j['marks'];r=[[] for _ in range(len(m)+1)]
    for e in j['ev']:
        t=e[0]-off;k=sum(1 for q in m if q[0]<=t)
        if e[1] not in sk:r[k].append('%s%s%s'%(e[1],'' if e[2] in (100,None) else '@%s'%e[2],'' if not isinstance(e[3],int) or e[3] in(63,64) else '<%d'%e[3]))
    return m,r
def sq(l):
    o=[]
    for x in l:
        if o and o[-1][0]==x:o[-1][1]+=1
        else:o.append([x,1])
    return ' '.join(x+('*%d'%n if n>1 else '') for x,n in o)
a,A=rd(sys.argv[1],.8);b,B=rd(sys.argv[2],0)
for i in range(max(len(A),len(B))):
    n='start' if not i else (a[i-1][1] if i<=len(a) else '?');x,y=sq(A[i]) if i<len(A) else '',sq(B[i]) if i<len(B) else ''
    print(('  ' if x==y else '* ')+'%-22s | %-70s | %s'%(n,x,y))
