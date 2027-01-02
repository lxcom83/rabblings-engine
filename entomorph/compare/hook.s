.intel_syntax noprefix
.equ V,0x464e00
hook: pushad
 inc dword ptr [V+0x4c]
 cmp dword ptr [V+0x70],0
 je top
 mov dword ptr [V+0x70],0
 mov dword ptr [V+0x78],0
 mov dword ptr [V+0x7c],0
 mov dword ptr [V+0x60],0
 mov dword ptr [V+0x64],0
top: cmp dword ptr [V],0
 je nocall
 mov dword ptr [V+0x58],esp
 mov ecx,[V+0x1c]
 mov esi,0
pa: cmp esi,ecx
 jge pd
 push dword ptr [V+0x20+esi*4]
 inc esi
 jmp pa
pd: mov eax,[V+8]
 mov edx,[V+0xc]
 mov ebx,[V+0x10]
 mov ecx,[V+0x14]
 call dword ptr [V+4]
 mov esp,[V+0x58]
 mov [V+0x18],eax
 mov dword ptr [V],0
nocall: cmp dword ptr [V+0x50],0
 je done
 cmp dword ptr [V+0x44],0
 jne go
 pushad
 xor eax,eax
 mov edx,0x44fd5c
 call edx
 popad
 pause
 jmp top
go: dec dword ptr [V+0x44]
 inc dword ptr [V+0x40]
 mov dword ptr [V+0x48],0
done: popad
 push 0x43ece2
 ret
clk: cmp dword ptr [V+0x50],0
 jne lk
 push ebx
 push ecx
 push edx
 push esi
 push edi
 push 0x450321
 ret
lk: call spin
 mov eax,[V+0x40]
 ret
spin: inc dword ptr [V+0x48]
 push eax
 mov eax,[V+0x54]
 cmp [V+0x48],eax
 pop eax
 jb nb
 mov dword ptr [V+0x48],0
 inc dword ptr [V+0x40]
 inc dword ptr [V+0x70]
 cmp dword ptr [V+0x5c],0
 je nb
 call dword ptr [V+0x5c]
nb: ret
keys: cmp dword ptr [V+0x50],0
 jne kk
 push ebx
 push ecx
 push edx
 push esi
 push edi
 push 0x44240a
 ret
kk: call spin
 mov eax,[V+0x60]
 cmp dword ptr [V+0x70],0
 je kz9
 mov eax,[V+0x78]
kz9:
 mov [0x474f7c],eax
 ret
btn: cmp dword ptr [V+0x50],0
 jne bb
 push ebx
 push ecx
 push edx
 push esi
 push edi
 push 0x451d91
 ret
bb: call spin
pushad
 xor eax,eax
 mov edx,0x44fd5c
 call edx
 popad
 mov eax,[V+0x64]
 cmp dword ptr [V+0x70],0
 je bz9
 mov eax,[V+0x7c]
bz9: ret
mous: cmp dword ptr [V+0x50],0
 jne mm
 push ebx
 push ecx
 push esi
 push edi
 enter 8,0
 push 0x451c50
 ret
mm: push ecx
 mov ecx,[V+0x68]
 mov [eax],ecx
 mov ecx,[V+0x6c]
 mov [edx],ecx
 pop ecx
 ret
