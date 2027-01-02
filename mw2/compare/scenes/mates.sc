until(12)
def seq(n,*k):
    for q in k:tap(q);time.sleep(.5)
    step(n,True)
seq('tgt','t')
seq('form','b','1');seq('wedge','6');seq('esc','2','0')
seq('p2att','2','1');time.sleep(2);seq('p3','3');seq('p3def','2');time.sleep(2)
seq('all','4');seq('allfree','4');time.sleep(2);seq('all2','4');seq('allshut','5');time.sleep(3)
seq('all3','4');seq('alljoin','3');time.sleep(3);step('late',True);seq('close','0')
