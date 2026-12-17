import zipfile,sys,os,re
import xml.etree.ElementTree as ET
W='{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'; M='{http://schemas.openxmlformats.org/officeDocument/2006/math}'
R='{http://schemas.openxmlformats.org/officeDocument/2006/relationships}'; A='{http://schemas.openxmlformats.org/drawingml/2006/main}'
def kids(e,tag): return [c for c in e if c.tag==tag]
def om(e):
    t=e.tag
    if t==M+'t': return e.text or ''
    if t==M+'f':
        n=e.find(M+'num'); d=e.find(M+'den'); return f'({om(n)})/({om(d)})'
    if t==M+'sSup': return f"{om(e.find(M+'e'))}^({om(e.find(M+'sup'))})"
    if t==M+'sSub': return f"{om(e.find(M+'e'))}_({om(e.find(M+'sub'))})"
    if t==M+'sSubSup': return f"{om(e.find(M+'e'))}_({om(e.find(M+'sub'))})^({om(e.find(M+'sup'))})"
    if t==M+'rad':
        dg=e.find(M+'deg'); g=om(dg) if dg is not None else ''
        return (f'raiz{g}' if g.strip() else 'raiz')+f"({om(e.find(M+'e'))})"
    if t==M+'d':
        pr=e.find(M+'dPr'); b,c='(',')'
        if pr is not None:
            x=pr.find(M+'begChr'); y=pr.find(M+'endChr')
            if x is not None: b=x.get(M+'val','')
            if y is not None: c=y.get(M+'val','')
        return b+','.join(om(x) for x in kids(e,M+'e'))+c
    if t==M+'bar': return f"barra({om(e.find(M+'e'))})"
    if t in (M+'rPr',M+'ctrlPr',M+'fPr',M+'sSupPr',M+'radPr',M+'dPr',M+'naryPr'): return ''
    return ''.join(om(c) for c in e)
def para(p,rels,media,out_imgs):
    s=''
    for e in p.iter():
        pass
    def walk(e):
        nonlocal s
        if e.tag in (M+'oMath',):
            s+=' '+om(e)+' '; return
        if e.tag==W+'t': s+=e.text or ''
        if e.tag==A+'blip':
            rid=e.get(R+'embed'); f=rels.get(rid)
            if f: out_imgs.append(f); s+=f' [IMG {len(out_imgs)}: {os.path.basename(f)}]'
        for c in e: walk(c)
    walk(p); return s
src,dst=sys.argv[1],sys.argv[2]
os.makedirs(dst,exist_ok=True)
z=zipfile.ZipFile(src)
rx=ET.fromstring(z.read('word/_rels/document.xml.rels'))
rels={r.get('Id'):'word/'+r.get('Target') for r in rx}
doc=ET.fromstring(z.read('word/document.xml'))
imgs=[];out=[]
for p in doc.iter(W+'p'):
    # skip paragraphs nested? top-level iteration may double count in tables; acceptable
    t=para(p,rels,None,imgs)
    t=re.sub(r'\s+',' ',t).strip()
    if t: out.append(t)
open(os.path.join(dst,'texto.txt'),'w',encoding='utf-8').write('\n'.join(out))
for i,f in enumerate(imgs,1):
    try: open(os.path.join(dst,f'img{i:02d}_'+os.path.basename(f)),'wb').write(z.read(f))
    except KeyError: pass
print(dst,len(out),'parrafos',len(imgs),'imagenes')
