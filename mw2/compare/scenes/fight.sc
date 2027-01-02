import math
until(9)
e=[u for u in units() if u['star']!=0 and not u.get('dead')]
print([(u['i'],u['star'],int(u['x']),int(u['y']),int(u['z'])) for u in e])
u=sorted(e,key=lambda u:u['i'])[int(os.environ.get('N','0'))];a=math.radians(30);x=u['x']-math.sin(a)*15000;z=u['z']-math.cos(a)*15000
tele(x,z,30,u['y']+200);time.sleep(1);step('there',True)
for i in range(4):time.sleep(5);step('wait%d'%i,True)
tap('t')
for i in range(12):
    tap('space' if side=='orig' else 'Space');time.sleep(1.2)
    if i%4==3:step('fire%d'%i,True)
time.sleep(4);step('end')
