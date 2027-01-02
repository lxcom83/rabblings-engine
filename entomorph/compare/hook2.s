.intel_syntax noprefix
.equ V,0x464e00
# hook2: once per waited tick. Table T (address in V+80): count, then rows of 5 dwords x,y,buttons,keys,typed; each row lasts 4 ticks
 pushad
 mov ebx,[V+0x70]
 dec ebx
 mov edi,[V+0x80]
 test edi,edi
 jz plain
 mov ecx,ebx
 shr ecx,2
 cmp ecx,[edi]
 jae after
 imul ecx,ecx,20
 lea esi,[edi+ecx+4]
 test ebx,3
 jnz hold
 mov eax,[esi]
 mov [V+0x6c],eax
 mov eax,[esi+4]
 mov [V+0x68],eax
 mov eax,[esi+12]
 mov [V+0x78],eax
 mov eax,[esi+8]
 mov edx,[V+0x7c]
 mov [V+0x7c],eax
 not edx
 and edx,eax
 test edx,1
 jz nocl
 mov eax,513
 call push
nocl: mov eax,[esi+16]
 test eax,eax
 jz hold
typ: mov ecx,[0x475f70]
 mov [0x475e90+ecx*2],ax
 inc ecx
 cmp ecx,20
 jne ty2
 xor ecx,ecx
ty2: mov [0x475f70],ecx
 jmp hold
after: test ebx,3
 jnz hold
 sub ecx,[edi]
 test ecx,31
 jnz hold
 mov dword ptr [V+0x7c],0
 mov dword ptr [V+0x78],0
 mov eax,27
 jmp typ
plain: mov eax,[V+0x70]
 mov edx,eax
 and edx,4
 shl edx,8
 mov [V+0x78],edx
 shr eax,2
 and eax,1
 mov [V+0x7c],eax
hold: mov eax,[V+0x70]
 cmp eax,[V+0x84]
 jne out
 mov eax,0x44fd5c
 xor eax,eax
 mov edx,0x44fd5c
 call edx
 jmp hold
out: popad
 ret
push: mov ecx,[0x4639dc]
 inc ecx
 cmp ecx,20
 jne p1
 xor ecx,ecx
p1: mov [0x4639dc],ecx
 inc word ptr [0x4639e4]
 mov [0x475eb8+ecx*8],ax
 mov ax,[0x4639e4]
 mov [0x475eba+ecx*8],ax
 mov ax,[V+0x6c]
 mov [0x475ebc+ecx*8],ax
 mov ax,[V+0x68]
 mov [0x475ebe+ecx*8],ax
 cmp dword ptr [0x4639e0],20
 jge p2
 inc dword ptr [0x4639e0]
p2: ret
