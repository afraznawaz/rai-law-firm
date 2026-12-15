/* eslint-disable @typescript-eslint/no-explicit-any -- the shared admin style map mixes objects and style functions */
import type React from 'react'

// Inline styles shared by every admin screen (kept from the original admin panel).
export const S: Record<string, any> = {
  root:      { display:'flex', minHeight:'100vh', fontFamily:'Lato,sans-serif', background:'#f5f5f0' },
  // Fixed to the viewport (position: sticky cannot work here because the site's
  // global CSS sets overflow-x: hidden on html/body/#root), so it always fills
  // the full height with no gap below it while the page scrolls.
  sidebar:   { width:220, background:'#0d3d1e', display:'flex', flexDirection:'column', position:'fixed', top:0, left:0, bottom:0, height:'100vh', zIndex:50, borderRight:'1px solid #c9a84c' },
  sLogo:     { display:'flex', alignItems:'center', gap:10, padding:'18px 16px 14px', borderBottom:'1px solid rgba(255,255,255,.1)' },
  sLogoImg:  { width:36, height:36, objectFit:'contain' },
  sLogoTxt:  { color:'#c9a84c', fontFamily:'Georgia,serif', fontWeight:700, fontSize:'0.95rem' },
  sNav:      { flex:1, padding:'8px 8px', display:'flex', flexDirection:'column', gap:2 },
  sLink:     { display:'flex', alignItems:'center', gap:10, padding:'7px 12px', borderRadius:6, color:'rgba(255,255,255,.75)', fontSize:'0.88rem', cursor:'pointer', border:'none', background:'none', fontFamily:'inherit', textAlign:'left', width:'100%', transition:'all .2s' },
  sLinkA:    { background:'rgba(201,168,76,.18)', color:'#c9a84c' },
  sUser:     { padding:'14px 16px', borderTop:'1px solid rgba(255,255,255,.1)' },
  sEmail:    { fontSize:'0.72rem', color:'rgba(255,255,255,.45)', marginBottom:6, wordBreak:'break-all' },
  sLogout:   { fontSize:'0.78rem', color:'rgba(255,255,255,.45)', cursor:'pointer', border:'none', background:'none', fontFamily:'inherit' },
  main:      { flex:1, padding:28, marginLeft:220, minHeight:'100vh' },
  hdr:       { display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:24 },
  hTitle:    { fontFamily:'Georgia,serif', fontSize:'1.7rem', fontWeight:900, color:'#0d3d1e' },
  hSub:      { fontSize:'0.82rem', color:'#888', marginTop:3 },
  card:      { background:'#fff', borderRadius:10, padding:'18px 22px', boxShadow:'0 2px 8px rgba(0,0,0,.06)', border:'1px solid #e8e8e0', marginBottom:14 },
  row:       { display:'flex', justifyContent:'space-between', alignItems:'flex-start', gap:16 },
  badge:     (c:string): React.CSSProperties => ({ display:'inline-block', padding:'2px 10px', borderRadius:10, fontSize:'0.72rem', fontWeight:700, background: c==='published'||c==='approved'?'#dcfce7': c==='pending'?'#fef9c3':'#fee2e2', color: c==='published'||c==='approved'?'#16a34a': c==='pending'?'#854d0e':'#dc2626' }),
  tag:       { display:'inline-block', padding:'2px 8px', borderRadius:8, fontSize:'0.72rem', fontWeight:700, background:'rgba(13,61,30,.08)', color:'#155a2e', marginRight:4 },
  btn:       (v:'gold'|'outline'|'danger'|'sm') => {
    const base = { padding: v==='sm'?'6px 12px':'9px 18px', borderRadius:6, fontWeight:700, fontSize: v==='sm'?'0.78rem':'0.85rem', cursor:'pointer', fontFamily:'inherit', border:'none', transition:'all .2s' }
    if (v==='gold') return { ...base, background:'linear-gradient(135deg,#e8c96a,#c9a84c)', color:'#0d3d1e' }
    if (v==='outline') return { ...base, background:'transparent', border:'1.5px solid #d4c08a', color:'#555' }
    if (v==='danger') return { ...base, background:'#fee2e2', color:'#dc2626', border:'1px solid #fecaca' }
    return base
  },
  inp:       { padding:'9px 12px', border:'1.5px solid #ddd', borderRadius:6, fontFamily:'inherit', fontSize:'0.9rem', width:'100%', boxSizing:'border-box' as const, outline:'none' },
  lbl:       { fontSize:'0.8rem', fontWeight:700, color:'#333', display:'block', marginBottom:4 },
  grp:       { marginBottom:14 },
  hint:      { fontSize:'0.72rem', color:'#999', marginTop:3 },
  panel:     { background:'#fff', borderRadius:10, padding:22, boxShadow:'0 2px 8px rgba(0,0,0,.06)', border:'1px solid #e8e8e0' },
  grid2:     { display:'grid', gridTemplateColumns:'1fr 300px', gap:20, alignItems:'start' },
  unread:    { width:8, height:8, borderRadius:'50%', background:'#ef4444', display:'inline-block', marginRight:6 },
  modal:     { position:'fixed' as const, inset:0, background:'rgba(0,0,0,.5)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:9999 },
  modalBox:  { background:'#fff', borderRadius:12, padding:32, maxWidth:480, width:'90%' },
  imgPrev:   { width:'100%', maxHeight:180, objectFit:'cover' as const, borderRadius:6, marginTop:8, border:'1px solid #eee' },
  videoWrap: { position:'relative' as const, paddingBottom:'56.25%', height:0, overflow:'hidden', borderRadius:8, marginTop:8 },
  videoFr:   { position:'absolute' as const, top:0, left:0, width:'100%', height:'100%', border:'none' },
}

