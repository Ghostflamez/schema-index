def L(h):
    h=h.lstrip('#');c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    c=[x/12.92 if x<=0.03928 else ((x+0.055)/1.055)**2.4 for x in c]
    return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2]
def cr(a,b):
    a,b=L(a),L(b);return (max(a,b)+0.05)/(min(a,b)+0.05)
pairs=[(f,b) for b in ['#000000','#0d0d0d','#1c1c1c','#262626'] for f in ['#ffffff','#e6e6e6','#a3a3a3','#8f8f8f','#717171','#555555','#c0fe04','#f30041','#ff3366','#f24723','#ff6a4d','#ffd60a','#a8aca9','#3ddc84','#4aa8ff','#b88cff','#ffc23d']]
pairs+=[('#000000',x) for x in ['#c0fe04','#f30041','#f24723','#ffd60a','#ffc23d']]+[('#ffffff',x) for x in ['#f30041','#f24723','#c40035']]
pairs+=[(f,b) for b in ['#f2f2ed','#ffffff','#e4e4de'] for f in ['#0a0a0a','#5c5c5c','#6b6b6b','#4a6b00','#3f5c00','#c40035','#b8301a','#8a6a00','#666b68','#1f8a4c','#1f6fd1','#7a45d6','#9a6b00']]
for f,b in pairs: print(f"{f} on {b}: {cr(f,b):.2f}")
