import { useEffect, useRef, useState } from 'react';
import { FaceLandmarker, FilesetResolver, DrawingUtils } from '@mediapipe/tasks-vision';
import './index.css';

const HOUR = 3600000, CHECK = 20 * 60000, GOAL = 8 * HOUR, WINDOW = 10000, BLINKS = 3;
const freshBlink = () => ({ armed: false, closedAt: null });
function updateBlink(s, l, r, now, close = .60, open = .35) {
  if (l >= close && r >= close && s.armed && s.closedAt === null) s.closedAt = now;
  if (l <= open && r <= open) {
    const duration = s.closedAt === null ? -1 : now - s.closedAt;
    s.closedAt = null; s.armed = true;
    return duration >= 45 && duration <= 1000;
  }
  return false;
}
const initial = () => ({ phase:'desktop', mode:'demo', startAt:0, last:0, credit:0, interval:0, night:0, deadline:0, blinks:0, attempts:0, passed:0, failures:0, report:null, message:'Ready to enforce rest.', blink:freshBlink() });
const fmt = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return [Math.floor(s/3600), Math.floor(s/60)%60, s%60].map(n=>String(n).padStart(2,'0')).join(':'); };
const clock = ms => { const d = new Date(2000,0,1,0,0,0); d.setMilliseconds(ms); return d.toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit',second:'2-digit'}); };
function beginChallenge(m, now) { m.phase='challenge'; m.deadline=now+WINDOW; m.blinks=0; m.blink=freshBlink(); m.attempts++; m.message='Wake up to prove you are asleep.'; }
function resolveChallenge(m, pass) {
  if (m.phase !== 'challenge') return;
  m.deadline=0; m.interval=0;
  if (pass) { m.passed++; m.phase=m.credit>=GOAL?'success':'monitor'; m.message=m.phase==='success'?'Eight hours verified. Work access restored.':'Verification passed. Resume sleeping.'; }
  else { m.failures++; m.report={ before:m.credit, at:new Date().toLocaleString(), number:m.failures, blinks:m.blinks }; m.credit=0; m.phase='failed'; m.message='Sleep rejected due to excessive sleep.'; }
}
function advance(m, now, wall, sample, visible=true) {
  const dt=Math.min(300, Math.max(0, now-m.last)); m.last=now;
  if(m.phase==='armed' && wall>=m.startAt) { m.phase='monitor'; m.message='Midnight reached. Mandatory sleep protocol active.'; return; }
  if(m.phase==='challenge') { if(now>=m.deadline) resolveChallenge(m,false); return; }
  if(m.phase!=='monitor' || !visible) return;
  const elapsed=dt*(m.mode==='demo'?120:1);
  m.night+=elapsed; m.interval+=elapsed;
  if(sample.face && sample.eyes==='CLOSED' && now-sample.time<650) m.credit=Math.min(GOAL,m.credit+elapsed);
  if(m.interval>=CHECK || m.credit>=GOAL) beginChallenge(m,now);
}
function acceptFrame(m,l,r,now,close,open) {
  if(m.phase!=='challenge') return;
  if(now>=m.deadline) { resolveChallenge(m,false); return; }
  if(updateBlink(m.blink,l,r,now,close,open)) { m.blinks++; if(m.blinks>=BLINKS) resolveChallenge(m,true); }
}
const reportText = r => `REM-GUARDIAN | SIMULATED DISCIPLINARY EMAIL\nTo: Academic Advisor / Parent (demo only)\nSubject: Unauthorized unconsciousness detected\n\nYour student missed a mandatory sleep verification challenge.\nPreviously verified eye-closure credits: ${fmt(r.before)}\nBlinks detected: ${r.blinks}/${BLINKS}\nCredits revoked: ALL\nNew balance: 00:00:00\nRecorded: ${r.at}\n\nPlease instruct the student to restart their eight-hour sleep session.\n\nREM-Guardian Compliance Department\nThis is a fictional report. No email was sent.`;

export default function App() {
  const video=useRef(null), canvas=useRef(null), model=useRef(null), stream=useRef(null), raf=useRef(0), token=useRef(0);
  const machine=useRef(initial()), sample=useRef({face:false,eyes:'UNKNOWN',time:0}), detector=useRef(freshBlink());
  const audio=useRef(null), tones=useRef(new Set()), mesh=useRef(true), threshold=useRef(.60);
  const [view,setView]=useState(()=>({...machine.current,now:0,wall:Date.now()}));
  const [cam,setCam]=useState('idle'), [error,setError]=useState(''), [readings,setReadings]=useState({face:false,eyes:'UNKNOWN',fps:0,landmarks:0,l:0,r:0});
  const [total,setTotal]=useState(0), [showMesh,setShowMesh]=useState(true), [closeThreshold,setCloseThreshold]=useState(.60), [delegate,setDelegate]=useState('CPU'), [app,setApp]=useState('VS Code'), [audioStatus,setAudioStatus]=useState('Not armed');
  const refresh=()=>setView({...machine.current,now:performance.now(),wall:Date.now()});
  function releaseCamera(){
    token.current++; cancelAnimationFrame(raf.current); stream.current?.getTracks().forEach(t=>t.stop()); stream.current=null;
    if(video.current) video.current.srcObject=null;
    model.current?.close(); model.current=null; detector.current=freshBlink(); sample.current={face:false,eyes:'UNKNOWN',time:0};
    const c=canvas.current; if(c)c.getContext('2d')?.clearRect(0,0,c.width,c.height);
  }
  function stopTones(){ for(const o of tones.current){try{o.stop();}catch{}} tones.current.clear(); }
  useEffect(()=>{
    const id=setInterval(()=>{advance(machine.current,performance.now(),Date.now(),sample.current,!document.hidden);refresh();},100);
    return ()=>{clearInterval(id);releaseCamera();stopTones();audio.current?.close().catch(()=>{});audio.current=null;};
  },[]);
  async function enableAudio(){
    try{audio.current??=new (window.AudioContext||window.webkitAudioContext)();await audio.current.resume();setAudioStatus('Ready');}
    catch(e){setAudioStatus('Audio unavailable: '+String(e));}
  }
  function ping(){
    const a=audio.current;if(!a||a.state!=='running')return;
    const t=a.currentTime,o=a.createOscillator(),g=a.createGain();o.type='sine';o.frequency.setValueAtTime(520,t);o.frequency.linearRampToValueAtTime(880,t+.20);o.frequency.linearRampToValueAtTime(520,t+.48);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.055,t+.04);g.gain.exponentialRampToValueAtTime(.0001,t+.48);o.connect(g).connect(a.destination);tones.current.add(o);o.onended=()=>{tones.current.delete(o);o.disconnect();g.disconnect();};o.start(t);o.stop(t+.50);
  }
  useEffect(()=>{
    if(view.phase!=='challenge')return;
    ping();const id=setInterval(ping,850);
    return ()=>{clearInterval(id);stopTones();};
  },[view.phase]);
  async function startCamera(){
    if(cam==='loading'||cam==='ready')return;
    setCam('loading');setError('');const id=++token.current;setTotal(0);
    try{
      const files=await FilesetResolver.forVisionTasks('/wasm');
      const task=await FaceLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:'/models/face_landmarker.task',delegate},runningMode:'VIDEO',numFaces:1,outputFaceBlendshapes:true});
      if(id!==token.current){task.close();return;} model.current=task;
      const media=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:320},height:{ideal:240},facingMode:'user'},audio:false});
      if(id!==token.current){media.getTracks().forEach(t=>t.stop());return;}stream.current=media;
      const v=video.current,c=canvas.current;v.srcObject=media;await v.play();if(id!==token.current)return;
      c.width=v.videoWidth;c.height=v.videoHeight;const ctx=c.getContext('2d'),drawing=new DrawingUtils(ctx);
      let lastVideo=-1,frames=0,fpsStart=performance.now(),fps=0,lastUI=0,eyes='UNKNOWN';
      setCam('ready');
      function frame(){
        if(id!==token.current||!model.current)return;
        try{
          if(v.readyState>=2&&v.currentTime!==lastVideo){
            lastVideo=v.currentTime;const result=model.current.detectForVideo(v,performance.now());const now=performance.now();
            const pts=result.faceLandmarks?.[0],scores=result.faceBlendshapes?.[0]?.categories||[];
            const l=scores.find(x=>x.categoryName==='eyeBlinkLeft')?.score,r=scores.find(x=>x.categoryName==='eyeBlinkRight')?.score;
            ctx.clearRect(0,0,c.width,c.height);
            if(pts){if(mesh.current)drawing.drawConnectors(pts,FaceLandmarker.FACE_LANDMARKS_TESSELATION,{color:'#6fe5bd88',lineWidth:.65});
              drawing.drawConnectors(pts,FaceLandmarker.FACE_LANDMARKS_LEFT_EYE,{color:'#ffe078',lineWidth:2});drawing.drawConnectors(pts,FaceLandmarker.FACE_LANDMARKS_RIGHT_EYE,{color:'#ffe078',lineWidth:2});}
            const valid=!!pts&&Number.isFinite(l)&&Number.isFinite(r),close=threshold.current,open=Math.min(.35,close-.1);
            if(valid){
              if(l>=close&&r>=close)eyes='CLOSED';else if(l<=open&&r<=open)eyes='OPEN';else if((l>=close&&r<=open)||(r>=close&&l<=open))eyes='MIXED';
              sample.current={face:true,eyes,time:now};
              if(updateBlink(detector.current,l,r,now,close,open))setTotal(x=>x+1);
              acceptFrame(machine.current,l,r,now,close,open);
            }else{eyes='NO FACE';sample.current={face:false,eyes,time:now};detector.current=freshBlink();machine.current.blink=freshBlink();}
            frames++;if(now-fpsStart>=1000){fps=frames*1000/(now-fpsStart);frames=0;fpsStart=now;}
            if(now-lastUI>=120){setReadings({face:!!pts,eyes,fps,landmarks:pts?.length||0,l,r});lastUI=now;}
          }
          raf.current=requestAnimationFrame(frame);
        }catch(e){releaseCamera();setCam('error');setError(String(e));}
      }
      raf.current=requestAnimationFrame(frame);
    }catch(e){if(id!==token.current)return;releaseCamera();setCam('error');setError(String(e));}
  }
  function stopCamera(){releaseCamera();setCam('idle');setReadings({face:false,eyes:'UNKNOWN',fps:0,landmarks:0,l:0,r:0});}
  function emergency(){machine.current=initial();stopTones();stopCamera();if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});refresh();}
  function enterFullscreen(){if(!document.fullscreenElement)document.documentElement.requestFullscreen?.().catch(()=>{});}
  function arm(mode){
    const now=Date.now(),m=initial();m.mode=mode;m.phase='armed';m.last=performance.now();
    if(mode==='demo')m.startAt=now+10000;else{const d=new Date(now);d.setHours(24,0,0,0);m.startAt=d.getTime();}
    m.message='Sleep policy armed. Desktop remains available until midnight.';machine.current=m;enterFullscreen();void enableAudio();refresh();
  }
  function preset(){const m=machine.current;if(m.mode!=='demo'||m.phase!=='monitor')return;m.credit=7*HOUR+40*60000;m.interval=0;m.message='DEMO PRESET: 7h 40m credits loaded.';refresh();}
  function restart(){const m=machine.current;m.phase='monitor';m.interval=0;m.blinks=0;m.deadline=0;m.last=performance.now();m.message='Eight-hour sleep requirement restarted.';refresh();}
  function downloadReport(){const r=machine.current.report;if(!r)return;const url=URL.createObjectURL(new Blob([reportText(r)],{type:'text/plain'}));const a=document.createElement('a');a.href=url;a.download='REM-Guardian-violation.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  const locked=['monitor','challenge','failed'].includes(view.phase), ready=cam==='ready', demo=view.mode==='demo';
  const shownClock=demo?(view.phase==='armed'?clock(-Math.max(0,view.startAt-view.wall)):view.phase==='desktop'?'11:59:50 PM':clock(view.night)):new Date(view.wall).toLocaleTimeString('en-US');
  const left=Math.max(0,view.deadline-view.now), progress=100*view.credit/GOAL;
  const score=x=>Number.isFinite(x)?x.toFixed(3):'—';
  return <main className={'rg '+(view.phase==='challenge'?'alert-active':'')}>
    <header className="top"><div className="brand"><span className="logo">◐</span><div><strong>REM<span>·</span>GUARDIAN</strong><small>ENTERPRISE SLEEP COMPLIANCE</small></div></div><div className="header-right"><span className="tag">SATIRICAL PROTOTYPE</span><button className="danger ghost" onClick={emergency}>Emergency exit</button></div></header>
    <section className="hero"><div><p className="eyebrow">BIOMETRIC REST AUTHENTICATION / V1.0</p><h1>{locked?'Rest is mandatory.':'Your sleep. Our surveillance.'}</h1><p>Wake up every 20 minutes to prove you are getting uninterrupted sleep.</p></div><div className="clock"><small>{demo?'SIMULATED CLOCK':'LOCAL SYSTEM CLOCK'}</small><strong>{shownClock}</strong><span>{locked?'● WORK ACCESS DENIED':view.phase==='success'?'● ACCESS RESTORED':'● DESKTOP AVAILABLE'}</span></div></section>
    <div className="layout"><section className="panel primary">
      <div className="panel-head"><span>{locked?'SLEEP COMPLIANCE CONSOLE':'SIMULATED WINDOWS DESKTOP'}</span><span className={'pill '+(locked?'bad':'good')}>{locked?'LOCKED':'UNLOCKED'}</span></div>
      {!locked&&view.phase!=='success'&&<><div className="desktop"><div className="desktop-icons">{['Files','Chrome','VS Code','Assignments'].map((x,i)=><button key={x} onClick={()=>setApp(x)}><span>{['▣','◎','⌘','▤'][i]}</span>{x}</button>)}</div><div className="fake-window"><div className="window-title">{app} <span>− □ ×</span></div><pre>{app==='VS Code'?"# Assignment due tomorrow\nimport numpy as np\n\nprint('One more line of code...')":app==='Files'?"Documents\n  assignment.pdf\n  project.zip\n  thesis_draft.docx":app==='Chrome'?"Student portal\nResearch papers\nDeadline: tomorrow":"Assignment 03\nStatus: incomplete\nTime remaining: not enough"}</pre></div></div>
      {view.phase==='armed'?<div className="notice">Policy armed · Midnight in <b>{fmt(view.startAt-view.wall)}</b><button className="ghost" onClick={()=>{machine.current=initial();refresh();}}>Cancel</button></div>:<><p className="muted">Start the webcam, then arm the policy. Demo midnight occurs in 10 seconds.</p><div className="actions"><button className="primary-btn" disabled={!ready} onClick={()=>arm('demo')}>Start midnight demo</button><button disabled={!ready} onClick={()=>arm('real')}>Arm actual midnight clock</button></div><small className="muted">Clock scheduling works only while this page is running. Use short voluntary demos only.</small></> }</>}
      {locked&&<><div className="lock-summary"><span className="lock-icon">▣</span><div><p className="eyebrow">MANDATORY REST PROTOCOL</p><h2>Work access denied</h2><p className="muted">Files, tabs and applications are locked inside this simulated desktop.</p></div></div><div className="credit"><small>VERIFIED EYE-CLOSURE CREDITS</small><strong>{fmt(view.credit)} <em>/ 08:00:00</em></strong><div className="track"><i style={{width:progress+'%'}}/></div><p>{progress.toFixed(1)}% complete · {fmt(GOAL-view.credit)} remaining</p></div><div className="metrics"><div><small>NEXT CHECK</small><b>{view.phase==='monitor'?fmt(CHECK-view.interval):'—'}</b></div><div><small>PASSED CHECKS</small><b>{view.passed}/{view.attempts}</b></div><div><small>VIOLATIONS</small><b>{view.failures}</b></div></div><div className="notice">{view.message}</div>{demo&&view.phase==='monitor'&&<div className="actions"><button className="ghost" onClick={preset}>Demo: load 7h 40m</button><button className="ghost" onClick={()=>{beginChallenge(machine.current,performance.now());refresh();}}>Demo: challenge now</button></div>}</>}
      {view.phase==='success'&&<div className="success-screen"><span>✓</span><h2>DESKTOP UNLOCKED</h2><p>Eight hours of eye-closure credits accepted.</p><p>Congratulations on staying conscious enough to prove you were unconscious.</p><button className="primary-btn" onClick={()=>{machine.current=initial();refresh();}}>Return to desktop</button></div>}
    </section><aside className="panel camera"><div className="panel-head"><span>LIVE BIOMETRIC FEED</span><span className={'pill '+(ready?'good':'')}>{cam.toUpperCase()}</span></div><div className="video-wrap"><video ref={video} autoPlay muted playsInline/><canvas ref={canvas}/>{!ready&&<div className="camera-placeholder">◉<br/>CAMERA OFFLINE</div>}<span className="video-label">{readings.face?'FACE DETECTED':'NO FACE'}</span></div><div className="metrics camera-metrics"><div><small>EYE STATUS</small><b className={readings.eyes==='CLOSED'?'green':''}>{readings.eyes}</b></div><div><small>INFERENCE FPS</small><b>{readings.fps.toFixed(1)}</b></div><div><small>LANDMARKS</small><b>{readings.landmarks}</b></div><div><small>TOTAL BLINKS</small><b>{total}</b></div></div><div className="scores">L: {score(readings.l)} · R: {score(readings.r)}</div><div className="actions"><button className="primary-btn" disabled={ready||cam==='loading'} onClick={startCamera}>{cam==='loading'?'Loading local model…':'Start camera + model'}</button><button disabled={!ready&&cam!=='loading'} onClick={stopCamera}>Stop camera</button></div>{error&&<p className="error">{error}</p>}<details><summary>Diagnostics / calibration</summary><label>Compute delegate <select value={delegate} disabled={ready||cam==='loading'} onChange={e=>setDelegate(e.target.value)}><option>CPU</option><option>GPU</option></select></label><label><input type="checkbox" checked={showMesh} onChange={e=>{mesh.current=e.target.checked;setShowMesh(e.target.checked);}}/> Draw full face mesh</label><label>Closed threshold {closeThreshold.toFixed(2)}<input type="range" min=".45" max=".8" step=".05" value={closeThreshold} onChange={e=>{threshold.current=Number(e.target.value);setCloseThreshold(threshold.current);}}/></label><div className="actions"><button onClick={async()=>{await enableAudio();ping();}}>Test sound</button><button onClick={enterFullscreen}>Fullscreen</button></div><small>{audioStatus}</small></details><small className="muted">Local webcam processing. No recording or upload. Eye closure is not proof of sleep.</small></aside></div>
    {view.report&&<section className="panel outbox"><div className="panel-head"><span>COMPLIANCE OUTBOX</span><span className="pill bad">SIMULATED · NOT SENT</span></div><p><b>To:</b> Academic Advisor / Parent (demo)</p><h3>Unauthorized unconsciousness detected</h3><p>Revoked credits: <b>{fmt(view.report.before)}</b> · New balance: <b>00:00:00</b></p><p>Subject failed to demonstrate consciousness during mandatory unconsciousness.</p><button onClick={downloadReport}>Download fictional violation report</button></section>}
    {view.phase==='challenge'&&<section className="overlay" role="dialog" aria-modal="false" aria-label="Sleep verification"><div className="challenge-card"><p className="eyebrow">⚠ MANDATORY SLEEP VERIFICATION</p><h2>ARE YOU STILL ASLEEP?</h2><p>Wake up to prove that you are sleeping.</p><div className="countdown" style={{'--p':(100*left/WINDOW)+'%'}}><strong>{Math.ceil(left/1000)}</strong><small>SECONDS LEFT</small></div><h3>Blink three times</h3><div className="blink-dots">{[0,1,2].map(i=><span key={i} className={i<view.blinks?'done':''}>{i<view.blinks?'✓':'◉'}</span>)}</div><p>{view.blinks} / {BLINKS} blinks detected · {readings.eyes}</p><small>Open your eyes first, then close and reopen three times.</small><p className="warning">Missing this check deletes all sleep credits.</p><button className="ghost" onClick={emergency}>Emergency exit / stop monitoring</button></div></section>}
    {view.phase==='failed'&&<section className="overlay failure" role="dialog" aria-label="Sleep rejected"><div className="challenge-card"><p className="eyebrow">✕ COMPLIANCE VIOLATION #{view.failures}</p><h2>SLEEP REJECTED</h2><p>Subject was too asleep to prove they were asleep.</p><div className="revoked"><del>{fmt(view.report?.before||0)}</del><span>↓</span><strong>00:00:00</strong></div><p>All sleep credits revoked. A fictional advisor/parent email has been generated.</p><span className="pill bad">NO EMAIL WAS SENT</span><div className="actions"><button className="primary-btn" onClick={restart}>Restart mandatory sleep</button><button onClick={downloadReport}>Download report</button></div><button className="ghost" onClick={emergency}>Emergency exit / stop monitoring</button></div></section>}
    <footer>REM-Guardian · Proof-of-eye-closure parody · Browser lockdown simulation · No real OS lock or email delivery.</footer>
  </main>;
}
