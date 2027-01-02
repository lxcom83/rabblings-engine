/* Rabblings engine: reads the list of tracks (.cue) that goes with a raw CD image (.bin). Our own code, shared.
     RabCue.read(text) -> [{n, file, kind, audio, size, start}]   file: the name after FILE, upper case; kind: the word after it (BINARY, MOTOROLA, WAVE, MP3); size: bytes of a sector
                                                            in the image; start: the byte where the track itself begins
     RabCue.audio(tracks, n, blob(name) -> Blob | null) -> Blob of audio track n (16-bit stereo 44.1 kHz), or null */
(function(root){
'use strict';
const SIZES={AUDIO:2352,'MODE1/2048':2048,'MODE1/2352':2352,'MODE2/2336':2336,'MODE2/2352':2352};
function read(text){const out=[];let file='',kind='',t=null,at=0,sector=0,size=0;
  for(const raw of String(text).split(/\r?\n/).slice(0,5000)){const l=raw.trim();let m;
    if((m=/^FILE\s+(?:"([^"]*)"|(\S+))/i.exec(l))){file=(m[1]||m[2]||'').split(/[\\/]/).pop().toUpperCase();kind=(/(\w+)\s*$/.exec(l.slice(m[0].length))||['',''])[1].toUpperCase();t=null;at=0;sector=0;size=0;}
    else if((m=/^TRACK\s+(\d+)\s+(\S+)/i.exec(l))){const s=SIZES[m[2].toUpperCase()]||2352;t={n:+m[1],file,kind,audio:/^AUDIO$/i.test(m[2]),size:s,start:-1,from:-1};out.push(t);}
    /* INDEX 00 is the silence before a track, INDEX 01 its beginning; times are minutes, seconds and 75ths */
    else if(t&&(m=/^INDEX\s+(\d+)\s+(\d+):(\d+):(\d+)/i.exec(l))){const s=(+m[2]*60+ +m[3])*75+ +m[4];if(size)at+=(s-sector)*size;else at=s*t.size;sector=s;size=t.size;if(t.from<0)t.from=at;if(+m[1]===1)t.start=at;}}
  return out.filter(x=>x.start>=0);}
function audio(tracks,n,blob){const i=tracks.findIndex(t=>t.n===n&&t.audio);if(i<0)return null;const t=tracks[i],b=blob(t.file),q=tracks[i+1];if(!b)return null;const end=q&&q.file===t.file?q.from:b.size;
  return t.start<end&&t.start<b.size?b.slice(t.start,Math.min(end,b.size)):null;}
const api={read,audio};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RabCue=api;
})(typeof self!=='undefined'?self:this);
