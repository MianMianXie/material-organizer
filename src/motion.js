'use strict';
(function(root){
 if(typeof document!=='undefined'){
  const system=root.matchMedia('(prefers-reduced-motion: reduce)'),listeners=new Set();let mode='full';
  try{if(localStorage.getItem('material-organizer-motion')==='system')mode='system';}catch{}
  const preference={get matches(){return mode==='system'&&system.matches;},addEventListener(type,listener){if(type==='change')listeners.add(listener);},removeEventListener(type,listener){if(type==='change')listeners.delete(listener);}};
  function paintPreference(){document.documentElement.dataset.motion=mode;}
  function notify(){paintPreference();for(const listener of listeners)listener({matches:preference.matches});}
  root.appMotion={reduced:preference,get mode(){return mode;},setMode(next,persist=true){mode=next==='system'?'system':'full';if(persist)try{localStorage.setItem('material-organizer-motion',mode);}catch{}notify();}};
  system.addEventListener('change',notify);paintPreference();

 }
 class Motion {
  constructor(position,{duration=.5,bounce=.16,min=-Infinity,max=Infinity,positionEpsilon=.003,velocityEpsilon=.025}={}){
   if(!Number.isFinite(position)||!Number.isFinite(duration)||duration<=0||!Number.isFinite(bounce)||bounce<0||bounce>.9)throw Error('Invalid motion parameters');
   this.position=position;this.velocity=0;this.target=position;this.omega=2*Math.PI/duration;this.zeta=1-bounce;this.min=min;this.max=max;this.positionEpsilon=positionEpsilon;this.velocityEpsilon=velocityEpsilon;this.mode='spring';this.dragging=false;this.active=false;
  }
  targetTo(value){if(!Number.isFinite(value))return;this.target=Math.max(this.min,Math.min(this.max,value));this.mode='spring';this.dragging=false;this.active=Math.abs(this.position-this.target)>this.positionEpsilon||Math.abs(this.velocity)>this.velocityEpsilon;}
  beginDrag(){this.dragging=true;this.active=false;}
  dragTo(value,dt){if(!Number.isFinite(value)||!(dt>0))return;const next=Math.max(this.min,Math.min(this.max,value));const measured=(next-this.position)/dt;const weight=1-Math.exp(-dt/.035);this.velocity+=weight*(measured-this.velocity);this.position=next;this.target=next;}
  release(friction=12){this.dragging=false;this.mode='inertia';this.friction=friction;this.target=Math.max(this.min,Math.min(this.max,this.position+this.velocity/friction));this.active=Math.abs(this.velocity)>this.velocityEpsilon;}
  advance(dt){
   if(!this.active||this.dragging||!Number.isFinite(dt)||dt<=0)return this.active;
   if(this.mode==='inertia'){
    // Exact exponential friction: no restoring force and no overshoot on release.
    const previous=this.velocity;this.velocity*=Math.exp(-this.friction*dt);this.position+=(previous-this.velocity)/this.friction;
    if(this.position<=this.min||this.position>=this.max){this.position=Math.max(this.min,Math.min(this.max,this.position));this.target=this.position;this.velocity=0;}
   }else{
    // Semi-implicit Euler, in seconds. Substeps stay small even for fast springs.
    const steps=Math.ceil(dt/Math.min(1/240,.1/this.omega)),h=dt/steps;
    for(let n=0;n<steps;n++){const acceleration=-2*this.zeta*this.omega*this.velocity-this.omega*this.omega*(this.position-this.target);this.velocity+=acceleration*h;this.position+=this.velocity*h;}
   }
   if(Math.abs(this.position-this.target)<=this.positionEpsilon&&Math.abs(this.velocity)<=this.velocityEpsilon){this.position=this.target;this.velocity=0;this.active=false;}
   return this.active;
  }
  finish(){this.position=this.target;this.velocity=0;this.active=false;this.dragging=false;}
 }
 root.DampedMotion=Motion;if(typeof module!=='undefined'&&module.exports)module.exports=Motion;
})(globalThis);
