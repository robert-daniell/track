import { useState, useEffect, useRef } from "react";

const getMET = (speed, incline) => {
  const s = parseFloat(speed), g = parseFloat(incline);
  let base;
  if (s < 6) base = 2.5 + (s - 3) * 0.5;
  else if (s < 8) base = 4.0 + (s - 6) * 0.5;
  else base = 7.0 + (s - 8) * 0.5;
  return Math.max(1, base + g * 0.15);
};

const calcCal = (met, kg, secs) => met * kg * (secs / 3600);
const fmt = s => `${Math.floor(s/60).toString().padStart(2,"0")}:${(s%60).toString().padStart(2,"0")}`;
const fmtMins = s => { const m=Math.floor(s/60),sec=s%60; return m>0?`${m}m ${sec}s`:`${sec}s`; };
const S = { HOME:"home", CREATE:"create", PROFILE:"profile", EXERCISE:"exercise", SUMMARY:"summary" };

const ACCENT = "#E8FF00"; // electric yellow - sporty
const BG = "#111111";
const SURFACE = "#1A1A1A";
const BORDER = "#2A2A2A";
const TEXT = "#FFFFFF";
const MUTED = "#666666";

const loadProfiles = () => { try { const d = localStorage.getItem("tudosietrack"); return d ? JSON.parse(d) : []; } catch { return []; } };
const saveProfiles = p => { try { localStorage.setItem("tudosietrack", JSON.stringify(p)); } catch {} };

const avatarBgs = ["#E8FF00","#FF4D4D","#00D4FF","#FF8C00","#00FF88","#FF00AA"];
const avatarFgs = ["#111","#fff","#111","#111","#111","#fff"];
const getAvatar = name => { const i = (name.charCodeAt(0)||0) % avatarBgs.length; return { bg: avatarBgs[i], fg: avatarFgs[i] }; };

const css = `
  @import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@400;600;700;800;900&family=Barlow:wght@400;500;600&display=swap');
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #111; }
  input[type=range] { -webkit-appearance: none; width: 100%; height: 3px; border-radius: 0; background: #2A2A2A; outline: none; }
  input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 20px; height: 20px; border-radius: 0; background: #E8FF00; cursor: pointer; }
  input[type=text], input[type=number] {
    width: 100%; background: #1A1A1A; border: 1px solid #2A2A2A; border-radius: 0;
    padding: 14px 16px; color: white; font-size: 16px; font-family: 'Barlow', sans-serif;
    outline: none; transition: border 0.15s; letter-spacing: 0.02em;
  }
  input[type=text]:focus, input[type=number]:focus { border-color: #E8FF00; }
  input::placeholder { color: #444; }
`;

export default function App() {
  const [screen, setScreen] = useState(S.HOME);
  const [profiles, setProfiles] = useState(() => loadProfiles());
  const [active, setActive] = useState(null);
  const [form, setForm] = useState({name:"",age:"",height:"",weight:""});
  const [editMode, setEditMode] = useState(false);
  const [speed, setSpeed] = useState("4");
  const [incline, setIncline] = useState("0");
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [segments, setSegments] = useState([]);
  const [curSeg, setCurSeg] = useState(null);
  const [summary, setSummary] = useState(null);
  const timerRef = useRef(null);

  useEffect(() => { saveProfiles(profiles); }, [profiles]);

  useEffect(() => {
    if (running) { timerRef.current = setInterval(() => { setElapsed(e=>e+1); setCurSeg(cs=>cs?{...cs,seconds:cs.seconds+1}:cs); }, 1000); }
    else clearInterval(timerRef.current);
    return () => clearInterval(timerRef.current);
  }, [running]);

  const goHome = () => { setScreen(S.HOME); setActive(null); setEditMode(false); };
  const openProfile = p => { setActive(p); setScreen(S.PROFILE); };
  const startCreate = () => { setForm({name:"",age:"",height:"",weight:""}); setEditMode(false); setScreen(S.CREATE); };
  const startEdit = () => { setForm({name:active.name,age:active.age,height:active.height,weight:active.weight}); setEditMode(true); setScreen(S.CREATE); };

  const saveProfile = () => {
    if (!form.name.trim()||!form.age||!form.height||!form.weight) return;
    const p = {...form, id: editMode?active.id:Date.now().toString(), history: editMode?active.history:[]};
    if (editMode) { setProfiles(prev=>prev.map(x=>x.id===active.id?p:x)); setActive(p); setScreen(S.PROFILE); }
    else { setProfiles(prev=>[...prev,p]); setActive(p); setScreen(S.PROFILE); }
  };

  const deleteProfile = () => { setProfiles(prev=>prev.filter(x=>x.id!==active.id)); goHome(); };

  const goExercise = () => {
    setSpeed("4"); setIncline("0"); setElapsed(0); setSegments([]); setRunning(false);
    setCurSeg({speed:"4",incline:"0",seconds:0}); setScreen(S.EXERCISE);
  };

  const handleSlider = (newSpeed, newIncline) => {
    if (running && curSeg && curSeg.seconds>0) setSegments(prev=>[...prev,curSeg]);
    const s=newSpeed??speed, i=newIncline??incline;
    setSpeed(s); setIncline(i);
    if (running) setCurSeg({speed:s,incline:i,seconds:0});
  };

  const handleStart = () => { setCurSeg({speed,incline,seconds:0}); setRunning(true); };

  const handleStop = () => {
    setRunning(false);
    const allSegs = curSeg&&curSeg.seconds>0 ? [...segments,curSeg] : segments;
    setSegments(allSegs); setCurSeg(null);
    const totalCal = allSegs.reduce((acc,seg)=>acc+calcCal(getMET(seg.speed,seg.incline),parseFloat(active.weight),seg.seconds),0);
    const workout = {date:new Date().toLocaleDateString("ro-RO"),duration:elapsed,calories:totalCal,segments:allSegs};
    const up = {...active, history:[workout,...(active.history||[])].slice(0,50)};
    setActive(up); setProfiles(prev=>prev.map(x=>x.id===active.id?up:x));
    setSummary({segments:allSegs,totalCal,duration:elapsed}); setScreen(S.SUMMARY);
  };

  const totalCalNow = () => {
    const all = curSeg?[...segments,curSeg]:segments;
    return all.reduce((acc,seg)=>acc+calcCal(getMET(seg.speed,seg.incline),parseFloat(active.weight),seg.seconds),0);
  };

  const page = { minHeight:"100vh", background:BG, color:TEXT, padding:"24px 20px 40px", fontFamily:"'Barlow', sans-serif" };

  const PrimaryBtn = ({onClick, label}) => (
    <button onClick={onClick} style={{
      width:"100%", padding:"16px", background:ACCENT, color:"#111", border:"none",
      fontFamily:"'Barlow Condensed', sans-serif", fontWeight:900, fontSize:18,
      letterSpacing:"0.08em", textTransform:"uppercase", cursor:"pointer", marginBottom:10,
      transition:"opacity 0.15s"
    }}
    onMouseEnter={e=>e.currentTarget.style.opacity="0.85"}
    onMouseLeave={e=>e.currentTarget.style.opacity="1"}
    >{label}</button>
  );

  const SecondaryBtn = ({onClick, label, danger}) => (
    <button onClick={onClick} style={{
      width:"100%", padding:"14px", background:"transparent",
      color: danger ? "#FF4D4D" : TEXT,
      border: `1px solid ${danger ? "#FF4D4D33" : BORDER}`,
      fontFamily:"'Barlow Condensed', sans-serif", fontWeight:700, fontSize:16,
      letterSpacing:"0.06em", textTransform:"uppercase", cursor:"pointer", marginBottom:10,
      transition:"border-color 0.15s"
    }}
    onMouseEnter={e=>e.currentTarget.style.borderColor=danger?"#FF4D4D":"#555"}
    onMouseLeave={e=>e.currentTarget.style.borderColor=danger?"#FF4D4D33":BORDER}
    >{label}</button>
  );

  const Label = ({children}) => (
    <div style={{fontSize:11,fontWeight:600,color:MUTED,textTransform:"uppercase",letterSpacing:"0.12em",marginBottom:8}}>{children}</div>
  );

  const Field = ({label,value,onChange,type="number",placeholder}) => (
    <div style={{marginBottom:20}}>
      <Label>{label}</Label>
      <input type={type} value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder}/>
    </div>
  );

  const Back = ({to}) => (
    <button onClick={to} style={{background:"none",border:"none",color:MUTED,fontSize:13,fontWeight:600,cursor:"pointer",marginBottom:28,padding:0,fontFamily:"'Barlow Condensed',sans-serif",letterSpacing:"0.08em",textTransform:"uppercase",display:"flex",alignItems:"center",gap:6}}>
      <span style={{fontSize:16}}>←</span> ÎNAPOI
    </button>
  );

  const Divider = () => <div style={{height:1,background:BORDER,margin:"16px 0"}}/>;

  // ── HOME ──
  if (screen===S.HOME) return (
    <div style={page}>
      <style>{css}</style>
      <div style={{marginBottom:32,paddingTop:8}}>
        <div style={{fontFamily:"'Barlow Condensed',sans-serif",fontSize:11,fontWeight:700,color:ACCENT,letterSpacing:"0.2em",textTransform:"uppercase",marginBottom:6}}>TUDOSIE</div>
        <div style={{fontFamily:"'Barlow Condensed',sans-serif",fontSize:48,fontWeight:900,lineHeight:1,textTransform:"uppercase",letterSpacing:"-0.01em"}}>TRACK</div>
        <div style={{color:MUTED,fontSize:13,marginTop:6,fontWeight:500}}>Tracker calorii bandă de alergat</div>
      </div>

      {profiles.length>0 && (
        <div style={{marginBottom:24}}>
          <Label>Profiluri</Label>
          {profiles.map(p => {
            const av = getAvatar(p.name);
            return (
              <button key={p.id} onClick={()=>openProfile(p)} style={{
                width:"100%", background:SURFACE, border:`1px solid ${BORDER}`,
                padding:"14px 16px", display:"flex", alignItems:"center", gap:14,
                cursor:"pointer", marginBottom:8, transition:"border-color 0.15s"
              }}
              onMouseEnter={e=>e.currentTarget.style.borderColor="#444"}
              onMouseLeave={e=>e.currentTarget.style.borderColor=BORDER}
              >
                <div style={{width:44,height:44,background:av.bg,color:av.fg,display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"'Barlow Condensed',sans-serif",fontSize:20,fontWeight:900,flexShrink:0}}>
                  {p.name[0].toUpperCase()}
                </div>
                <div style={{textAlign:"left",flex:1}}>
                  <div style={{color:TEXT,fontFamily:"'Barlow Condensed',sans-serif",fontWeight:700,fontSize:18,letterSpacing:"0.02em",textTransform:"uppercase"}}>{p.name}</div>
                  <div style={{color:MUTED,fontSize:13,marginTop:1}}>{p.weight} kg &middot; {p.height} cm &middot; {p.age} ani</div>
                </div>
                <div style={{color:MUTED,fontSize:18}}>›</div>
              </button>
            );
          })}
        </div>
      )}

      {profiles.length===0 && (
        <div style={{border:`1px solid ${BORDER}`,padding:32,textAlign:"center",marginBottom:24}}>
          <div style={{color:MUTED,fontSize:15,fontWeight:500}}>Niciun profil creat încă.</div>
          <div style={{color:"#444",fontSize:13,marginTop:4}}>Apasă butonul de mai jos pentru a începe.</div>
        </div>
      )}

      <PrimaryBtn onClick={startCreate} label="+ Creează Profil Nou"/>
    </div>
  );

  // ── CREATE / EDIT ──
  if (screen===S.CREATE) return (
    <div style={page}>
      <style>{css}</style>
      <Back to={()=>setScreen(editMode?S.PROFILE:S.HOME)}/>
      <div style={{fontFamily:"'Barlow Condensed',sans-serif",fontSize:36,fontWeight:900,textTransform:"uppercase",letterSpacing:"-0.01em",marginBottom:28}}>
        {editMode?"Editează Profil":"Profil Nou"}
      </div>
      <Field label="Nume" value={form.name} onChange={v=>setForm(f=>({...f,name:v}))} type="text" placeholder="Numele tău"/>
      <Field label="Vârstă (ani)" value={form.age} onChange={v=>setForm(f=>({...f,age:v}))} placeholder="27"/>
      <Field label="Înălțime (cm)" value={form.height} onChange={v=>setForm(f=>({...f,height:v}))} placeholder="176"/>
      <Field label="Greutate (kg)" value={form.weight} onChange={v=>setForm(f=>({...f,weight:v}))} placeholder="77.9"/>
      <div style={{marginTop:8}}>
        <PrimaryBtn onClick={saveProfile} label={editMode?"Salvează Modificările":"Creează Profilul"}/>
      </div>
    </div>
  );

  // ── PROFILE ──
  if (screen===S.PROFILE&&active) {
    const av = getAvatar(active.name);
    return (
      <div style={page}>
        <style>{css}</style>
        <Back to={goHome}/>
        <div style={{display:"flex",alignItems:"center",gap:16,marginBottom:28}}>
          <div style={{width:60,height:60,background:av.bg,color:av.fg,display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"'Barlow Condensed',sans-serif",fontSize:26,fontWeight:900,flexShrink:0}}>
            {active.name[0].toUpperCase()}
          </div>
          <div>
            <div style={{fontFamily:"'Barlow Condensed',sans-serif",fontSize:30,fontWeight:900,textTransform:"uppercase",letterSpacing:"0.01em",lineHeight:1}}>{active.name}</div>
            <div style={{color:MUTED,fontSize:13,marginTop:4}}>{active.weight} kg &middot; {active.height} cm &middot; {active.age} ani</div>
          </div>
        </div>

        <PrimaryBtn onClick={goExercise} label="Incepe Antrenamentul"/>
        <SecondaryBtn onClick={startEdit} label="Editeaza Profilul"/>
        <SecondaryBtn onClick={deleteProfile} label="Sterge Profilul" danger/>

        {active.history&&active.history.length>0&&(
          <div style={{marginTop:16}}>
            <Label>Istoric Antrenamente</Label>
            {active.history.map((h,i)=>(
              <div key={i} style={{background:SURFACE,border:`1px solid ${BORDER}`,padding:"14px 16px",marginBottom:8}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                  <div>
                    <div style={{fontFamily:"'Barlow Condensed',sans-serif",fontWeight:700,fontSize:17,letterSpacing:"0.02em"}}>{h.date}</div>
                    <div style={{color:MUTED,fontSize:13,marginTop:2}}>{fmtMins(h.duration)}</div>
                  </div>
                  <div style={{fontFamily:"'Barlow Condensed',sans-serif",fontSize:24,fontWeight:900,color:ACCENT}}>{h.calories.toFixed(1)} <span style={{fontSize:13,color:MUTED,fontWeight:600}}>kcal</span></div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // ── EXERCISE ──
  if (screen===S.EXERCISE&&active) {
    const cal = totalCalNow();
    return (
      <div style={page}>
        <style>{css}</style>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:24}}>
          <button onClick={()=>{setRunning(false);setScreen(S.PROFILE);}} style={{background:"none",border:"none",color:MUTED,fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"'Barlow Condensed',sans-serif",letterSpacing:"0.08em",textTransform:"uppercase"}}>
            ANULEAZA
          </button>
          <div style={{fontFamily:"'Barlow Condensed',sans-serif",fontWeight:700,fontSize:16,textTransform:"uppercase",letterSpacing:"0.06em"}}>{active.name}</div>
          <div style={{color:MUTED,fontSize:13}}>{active.weight} kg</div>
        </div>

        <div style={{background:SURFACE,border:`1px solid ${BORDER}`,padding:"28px 24px",marginBottom:16,textAlign:"center"}}>
          <div style={{fontSize:11,fontWeight:600,color:MUTED,letterSpacing:"0.15em",textTransform:"uppercase",marginBottom:10}}>TIMP</div>
          <div style={{fontFamily:"'Barlow Condensed',sans-serif",fontSize:72,fontWeight:900,letterSpacing:"0.04em",lineHeight:1,fontVariantNumeric:"tabular-nums"}}>{fmt(elapsed)}</div>
          <Divider/>
          <div style={{fontSize:11,fontWeight:600,color:MUTED,letterSpacing:"0.15em",textTransform:"uppercase",marginBottom:10}}>CALORII ARSE</div>
          <div style={{fontFamily:"'Barlow Condensed',sans-serif",fontSize:60,fontWeight:900,color:ACCENT,lineHeight:1}}>{cal.toFixed(1)}</div>
          <div style={{color:MUTED,fontSize:13,marginTop:4,fontWeight:500}}>kcal</div>
        </div>

        <div style={{background:SURFACE,border:`1px solid ${BORDER}`,padding:"18px 20px",marginBottom:10}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-end",marginBottom:14}}>
            <Label>Viteză</Label>
            <div style={{fontFamily:"'Barlow Condensed',sans-serif",fontSize:32,fontWeight:900,lineHeight:1}}>{speed} <span style={{fontSize:14,color:MUTED,fontWeight:600}}>km/h</span></div>
          </div>
          <input type="range" min="1" max="20" step="0.5" value={speed} onChange={e=>handleSlider(e.target.value,null)}/>
          <div style={{display:"flex",justifyContent:"space-between",color:"#444",fontSize:11,marginTop:8,fontWeight:600}}><span>1 km/h</span><span>20 km/h</span></div>
        </div>

        <div style={{background:SURFACE,border:`1px solid ${BORDER}`,padding:"18px 20px",marginBottom:20}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-end",marginBottom:14}}>
            <Label>Inclinare</Label>
            <div style={{fontFamily:"'Barlow Condensed',sans-serif",fontSize:32,fontWeight:900,lineHeight:1}}>{incline}<span style={{fontSize:14,color:MUTED,fontWeight:600}}>%</span></div>
          </div>
          <input type="range" min="0" max="15" step="1" value={incline} onChange={e=>handleSlider(null,e.target.value)}/>
          <div style={{display:"flex",justifyContent:"space-between",color:"#444",fontSize:11,marginTop:8,fontWeight:600}}><span>0%</span><span>15%</span></div>
        </div>

        {!running
          ? <PrimaryBtn onClick={handleStart} label="START"/>
          : <button onClick={handleStop} style={{
              width:"100%",padding:"16px",background:"transparent",color:"#FF4D4D",
              border:"1px solid #FF4D4D",fontFamily:"'Barlow Condensed',sans-serif",
              fontWeight:900,fontSize:18,letterSpacing:"0.08em",textTransform:"uppercase",cursor:"pointer"
            }}>STOP — VEZI REZUMAT</button>
        }
      </div>
    );
  }

  // ── SUMMARY ──
  if (screen===S.SUMMARY&&summary) return (
    <div style={page}>
      <style>{css}</style>
      <div style={{marginBottom:28,paddingTop:8}}>
        <div style={{fontFamily:"'Barlow Condensed',sans-serif",fontSize:11,fontWeight:700,color:ACCENT,letterSpacing:"0.2em",textTransform:"uppercase",marginBottom:4}}>ANTRENAMENT</div>
        <div style={{fontFamily:"'Barlow Condensed',sans-serif",fontSize:42,fontWeight:900,textTransform:"uppercase",lineHeight:1}}>FINALIZAT</div>
        <div style={{color:MUTED,fontSize:14,marginTop:6}}>{active.name}</div>
      </div>

      <div style={{background:SURFACE,border:`1px solid ${BORDER}`,padding:"24px",marginBottom:20,display:"flex",gap:0}}>
        <div style={{flex:1,textAlign:"center"}}>
          <div style={{fontFamily:"'Barlow Condensed',sans-serif",fontSize:52,fontWeight:900,color:ACCENT,lineHeight:1}}>{summary.totalCal.toFixed(1)}</div>
          <div style={{color:MUTED,fontSize:11,marginTop:4,fontWeight:600,textTransform:"uppercase",letterSpacing:"0.1em"}}>kcal total</div>
        </div>
        <div style={{width:1,background:BORDER}}/>
        <div style={{flex:1,textAlign:"center"}}>
          <div style={{fontFamily:"'Barlow Condensed',sans-serif",fontSize:52,fontWeight:900,lineHeight:1}}>{fmtMins(summary.duration)}</div>
          <div style={{color:MUTED,fontSize:11,marginTop:4,fontWeight:600,textTransform:"uppercase",letterSpacing:"0.1em"}}>durata</div>
        </div>
      </div>

      <Label>Detalii pe Segmente</Label>
      {summary.segments.map((seg,i)=>{
        const c = calcCal(getMET(seg.speed,seg.incline),parseFloat(active.weight),seg.seconds);
        return (
          <div key={i} style={{background:SURFACE,border:`1px solid ${BORDER}`,padding:"14px 16px",marginBottom:8,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
            <div>
              <div style={{fontFamily:"'Barlow Condensed',sans-serif",fontWeight:700,fontSize:17,letterSpacing:"0.02em"}}>{seg.speed} km/h — {seg.incline}% inclinare</div>
              <div style={{color:MUTED,fontSize:13,marginTop:2}}>{fmtMins(seg.seconds)}</div>
            </div>
            <div style={{fontFamily:"'Barlow Condensed',sans-serif",fontSize:22,fontWeight:900,color:ACCENT}}>{c.toFixed(1)}<span style={{fontSize:12,color:MUTED,fontWeight:600}}> kcal</span></div>
          </div>
        );
      })}

      <div style={{marginTop:16}}>
        <PrimaryBtn onClick={goExercise} label="Antrenament Nou"/>
        <SecondaryBtn onClick={()=>setScreen(S.PROFILE)} label="Inapoi la Profil"/>
      </div>
    </div>
  );

  return null;
}