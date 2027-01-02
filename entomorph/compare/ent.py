import json,sys,os
print(' '.join(e for w,e in json.load(open('/tmp/sw/ent%s.json'%os.environ.get('V',''))) if w==int(sys.argv[1])))
