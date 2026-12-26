/* Vein mockup extras: privacy banner, Cmd+K palette, Zen mode, footer links. Placeholders: replace LINKS with real URLs. */
(function(){
var LINKS={github:"https://github.com/vishnuchilamakuru/vein",coffee:"https://buymeacoffee.com/vishnuchi",contact:"https://x.com/vishnuchi"};
var PAGES=[["Open file","index.html"],["Open folder (scan, tick, enable)","folder.html"],["Query explorer","explorer.html"],["Field search (JSON)","search.html"],["Column profile","profile.html"],["Saved queries and notes","saved.html"],["Export results","export.html"],["Settings","settings.html"]];
var win=document.querySelector(".win"); if(!win) return;
/* prefs: light default, remembered in localStorage (optional) */
var PREF={theme:"light",density:"comfortable",size:"normal"};
try{var s=JSON.parse(localStorage.getItem("vein-prefs")||"{}");for(var q in s)PREF[q]=s[q];}catch(e){}
function applyPrefs(){document.documentElement.setAttribute("data-theme",PREF.theme);document.body.classList.toggle("dense",PREF.density==="compact");document.body.classList.toggle("big",PREF.size==="large");}
function setPref(k,v){PREF[k]=v;try{localStorage.setItem("vein-prefs",JSON.stringify(PREF));}catch(e){}applyPrefs();}
applyPrefs();
document.querySelectorAll(".seg").forEach(function(g){var k=g.getAttribute("data-key");function mark(){g.querySelectorAll("button").forEach(function(b){b.classList.toggle("on",b.getAttribute("data-v")===PREF[k]);});}mark();g.onclick=function(e){var b=e.target.closest("button");if(b){setPref(k,b.getAttribute("data-v"));mark();}};});
document.querySelectorAll(".toggle").forEach(function(t){t.onclick=function(){var on=t.classList.toggle("on");t.textContent=on?"On":"Off";};});

var tools=win.querySelector(".tools");
function el(t,c,h){var e=document.createElement(t); if(c)e.className=c; if(h!=null)e.innerHTML=h; return e;}
/* toolbar chips */
if(tools){
  var k=el("button","chip","<span class='k'>$</span> search&hellip; <kbd>&#8984;K</kbd>"); k.type="button"; k.onclick=openPal; k.setAttribute("aria-label","Open command palette");
  var z=el("button","chip","Zen"); z.type="button"; z.onclick=function(){zen(true)}; z.setAttribute("aria-label","Zen mode");
  var sp=tools.querySelector(".sp"); tools.insertBefore(z,sp&&sp.nextSibling); tools.insertBefore(k,z);
  var b=el("div","privacy","<b>100% local.</b> Your files are read on this machine. Nothing is uploaded, nothing is tracked."); tools.after(b);
}
/* footer */
var f=el("footer","foot","<span>Vein is open source.</span> <a href='"+LINKS.github+"' target='_blank' rel='noopener'>GitHub</a> <a href='"+LINKS.contact+"' target='_blank' rel='noopener'>@vishnuchi on X</a> <a href='"+LINKS.github+"/issues' target='_blank' rel='noopener'>Issues</a> <a class='coffee' href='"+LINKS.coffee+"' target='_blank' rel='noopener'>Buy me a coffee</a>");
win.after(f);
/* zen */
var ex=el("button","zenexit","Exit Zen (Esc)"); ex.type="button"; ex.onclick=function(){zen(false)}; document.body.appendChild(ex);
function zen(on){document.body.classList.toggle("is-zen",on);}
/* palette */
var scrim=el("div","pal-scrim"); scrim.hidden=true;
scrim.innerHTML="<div class='pal' role='dialog' aria-label='Command palette'><div class='pal-in'><span class='k'>$</span><input type='text' placeholder='Type a command or screen&hellip;' aria-label='Search commands'></div><ul></ul><div class='pal-ft'><kbd>&uarr;&darr;</kbd> move <kbd>&crarr;</kbd> run <kbd>Esc</kbd> close</div></div>";
document.body.appendChild(scrim);
var inp=scrim.querySelector("input"),ul=scrim.querySelector("ul"),sel=0,cur=[];
var CMDS=PAGES.map(function(p){return {t:"Go to: "+p[0],run:function(){location.href=p[1]}}}).concat([
 {t:"Toggle Zen mode",run:function(){zen(true)}},
 {t:"Toggle light/dark theme",run:function(){setPref("theme",PREF.theme==="dark"?"light":"dark")}},
 {t:"Open GitHub repo",run:function(){window.open(LINKS.github,"_blank")}},
 {t:"Buy me a coffee",run:function(){window.open(LINKS.coffee,"_blank")}}]);
function draw(){var q=inp.value.toLowerCase();cur=CMDS.filter(function(c){return c.t.toLowerCase().indexOf(q)>-1});if(sel>=cur.length)sel=0;ul.innerHTML="";cur.forEach(function(c,i){var li=el("li",i===sel?"on":"",c.t);li.onclick=function(){close();c.run()};ul.appendChild(li)});}
function openPal(){scrim.hidden=false;inp.value="";sel=0;draw();inp.focus();}
function close(){scrim.hidden=true;}
inp.oninput=function(){sel=0;draw()};
scrim.onclick=function(e){if(e.target===scrim)close()};
document.addEventListener("keydown",function(e){
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="k"){e.preventDefault();scrim.hidden?openPal():close();return;}
 if(e.key==="Escape"){if(!scrim.hidden)close();else zen(false);return;}
 if(scrim.hidden)return;
 if(e.key==="ArrowDown"){e.preventDefault();sel=Math.min(sel+1,cur.length-1);draw();}
 else if(e.key==="ArrowUp"){e.preventDefault();sel=Math.max(sel-1,0);draw();}
 else if(e.key==="Enter"&&cur[sel]){var c=cur[sel];close();c.run();}
});
})();
