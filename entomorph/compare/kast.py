# kast.py W ID LV : writes the made-up player that casts one spell: once at its own level, once wound up, at three places
import sys,json
W,I,L=sys.argv[1:4]
P=[[10,0,0,320,210],[6,0x800,0,470,60],[130,0,0,470,60],[70+32*2,0x800,0,470,350],[160,0,0,470,350],[8,0,0,100,50],[230,0x800,0,100,50],[120,0,0,100,50],[60,64,0,320,210],[6,0x800,0,320,60],[150,0,0,320,60]]
Q=[]
for n,*r in P:
    while n>20: Q.append([20]+r);n-=20
    Q.append([n]+r)
json.dump(Q,open(f'/tmp/pl/i{W}_k{-int(I)}.json','w'));json.dump([[int(I),1,1,int(L)]],open(f'/tmp/pl/b{W}_k{-int(I)}.json','w'))
