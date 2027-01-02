"""shlog.py OUT [OFFSET] : sound events between the steps; a clip is told by the checksum of what follows its address"""
import sys,re,json
out=sys.argv[1];off=float(sys.argv[2]) if len(sys.argv)>2 else 0
if len(sys.argv)<3:off=1.1
ev=[]
for l in open(out+'/ail.log',encoding='latin1'):
    m=re.match(r'\[(\d+):(\d+):([\d.]+)\] AIL_(\w+)\((.*)\)',l)
    if not m or m[4] in('sample_buffer_ready','init_sample','init_sequence','set_sample_type','set_sample_playback_rate','minimum_sample_buffer_size','allocate_sample_handle','allocate_sequence_handle','release_sample_handle','set_sample_user_data','sequence_status','set_sequence_loop_count','sample_status','lock','unlock'):continue
    ev.append([int(m[1])*3600+int(m[2])*60+float(m[3]),m[4],m[5]])
for n,t,l in json.load(open(out+'/marks.json')):ev.append([t-off,'>>',l])
drop=0
ev.sort(key=lambda e:e[0]);p=None;c=0
for e in ev:
    if e[1]=='stop_sample' and p and p[0]=='stop_sample' and p[1]==e[2]:continue
    k=(e[1],e[2].split(',')[0]) if e[1] in('set_sample_volume','load_sample_buffer','stop_sample') else None
    if k and k==p:c+=1;last=e;continue
    if c:print('      ... x%d to %.2f %s'%(c,last[0],last[2]))
    c=0;p=k;print('%7.2f %s(%s)'%(e[0],e[1],e[2]) if e[1]!='>>' else '%7.2f ---- %s'%(e[0],e[2]))
