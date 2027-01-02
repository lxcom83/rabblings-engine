def combo(*k):
    for q in k:g.key(q,True);time.sleep(.08)
    time.sleep(.1)
    for q in k[::-1]:g.key(q,False)
until(9)
SEQ=['F1','F2','F3','F3','F4','F5','F5','F6','F6','F7','F7','F8','F8','F9','F9','c','c','m','t','r','e','f','q','i','n','x',('Shift_L','x'),('Control_L','t'),'a','a','v','v','l','l','w','w',('Control_L','e'),('Control_L','e'),'Return','backslash','backslash','apostrophe','semicolon','k','o','o','h','h','g','y','u','Escape','z','s',]
for k in SEQ:
    step(str(k),True)
    combo(*k) if isinstance(k,tuple) else tap(k)
    time.sleep(2.2)
time.sleep(3);step('end')
