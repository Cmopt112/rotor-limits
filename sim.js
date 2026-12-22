(function(){
  var KEY = "rotorlimits_sim_v1";
  var DATA = window.SIM_DATA, S = DATA.scenarios[0];
  var root = document.getElementById("simPanel");
  var pohView = document.getElementById("pohView"), simView = document.getElementById("simView");
  var statusSub = document.getElementById("statusSub"), pohStatus = "";
  var mode = "learn", choice = 0, run = null, tick = null, armed = null;

  function el(tag, cls, text){ var e = document.createElement(tag); if(cls) e.className = cls; if(text != null) e.textContent = text; return e; }
  function button(cls, text, fn){ var b = el("button", cls, text); b.type = "button"; b.addEventListener("click", fn); return b; }
  function shuffle(a){ a = a.slice(); for(var i=a.length-1;i>0;i--){ var j=Math.floor(Math.random()*(i+1)), t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
  function fill(s, side){ side = side || run.eng; return s.replace(/\{A\}/g, side).replace(/\{N\}/g, 3 - side); }
  // first entry [condition, value] that fits
  function pick(list){ return (list || []).filter(function(x){ return holds(x[0]); })[0]; }
  function history(){ try{ return JSON.parse(localStorage.getItem(KEY)) || []; }catch(e){ return []; } }
  function secs(ms){ return (ms/1000).toFixed(1) + " s"; }
  function stop(){ clearInterval(tick); clearTimeout(armed); tick = armed = null; }

  // ---- tabs ----
  function show(sim){
    if(sim === !simView.hidden) return;
    pohView.hidden = sim; simView.hidden = !sim;
    ["tabPoh","tabSim"].forEach(function(id){
      var on = (id === "tabSim") === sim, t = document.getElementById(id);
      t.classList.toggle("active", on); t.setAttribute("aria-pressed", on);
    });
    if(sim){ pohStatus = statusSub.textContent; setup(); }
    else { stop(); run = null; statusSub.textContent = pohStatus; }
  }
  document.getElementById("tabPoh").addEventListener("click", function(){ show(false); });
  document.getElementById("tabSim").addEventListener("click", function(){ show(true); });

  // ---- setup ----
  function setup(){
    stop(); run = null; root.innerHTML = "";
    statusSub.textContent = DATA.aircraft;
    if(typeof choice === "number") S = DATA.scenarios[choice];
    var surprise = choice === "random", lights = choice === "lights";
    root.appendChild(el("h1", null, lights ? "Caution lights" : surprise ? "Surprise me" : S.title));
    root.appendChild(el("p", "lead", lights ? "A light comes on. Read the panel and the fuel quantities, then decide. The same light can need a different action." : surprise ? "Cruise flight. Any trained emergency can come up. You have to recognize it yourself." : S.brief));
    root.appendChild(el("span", "field-label", "Training"));
    var list = el("div", "softkeys"), group = "";
    [["random", "Surprise me", ""], ["lights", "Caution lights", ""]].concat(DATA.groups.reduce(function(all, g){
      return all.concat(DATA.scenarios.map(function(s, i){ return [i, s.title.replace(/^Bucket: (.)/, function(m, x){ return x.toUpperCase(); }), g[0], s.id]; }).filter(function(x){ return g[1].indexOf(x[3]) >= 0; }));
    }, [])).forEach(function(c){
      if(c[2] !== group){ group = c[2]; root.appendChild(list); root.appendChild(el("div", "sim-group", group)); list = el("div", "softkeys"); }
      var b = button("softkey" + (choice === c[0] ? " active" : ""), c[1], function(){
        choice = c[0]; setup();
        var row = root.querySelector(".btn-row"); if(row) row.scrollIntoView({block:"end"});
      });
      b.setAttribute("aria-pressed", choice === c[0]); list.appendChild(b);
    });
    root.appendChild(list);
    if(lights) return lightSetup();
    var label = el("span", "field-label", "Mode"); label.style.marginTop = "12px"; root.appendChild(label);
    var keys = el("div", "softkeys");
    [["learn","Learn","Feedback and hints"],["check","Checkride","Feedback only in debrief"]].forEach(function(m){
      var b = button("softkey" + (mode === m[0] ? " active" : ""), m[1], function(){ mode = m[0]; setup(); });
      b.setAttribute("aria-pressed", mode === m[0]);
      b.appendChild(el("small", null, m[2])); keys.appendChild(b);
    });
    root.appendChild(keys);
    if(!surprise){
      root.appendChild(el("p", "doc-note", "Source: " + S.doc));
      var h = history().filter(function(x){ return x.id === S.id; })[0];
      if(h) root.appendChild(el("p", "doc-note", "Last run: " + (h.fatal ? fatalHead().toLowerCase() : h.first + "/" + h.total + " first try, " + names()[2].toLowerCase() + " " + secs(h.mem))));
    }
    var row = el("div", "btn-row"); row.style.marginTop = "12px";
    if(!surprise && memItems().length) row.appendChild(button("btn btn-ghost", "Memory check (" + Math.min(streak(), GOAL) + "/" + GOAL + ")", study));
    row.appendChild(button("btn btn-primary", "Start flight", start));
    root.appendChild(row);
  }

  // ---- memory check ----
  var DRILL_KEY = "rotorlimits_memcheck_v1", GOAL = 3;
  function drills(){ try{ return JSON.parse(localStorage.getItem(DRILL_KEY)) || {}; }catch(e){ return {}; } }
  function streak(){ return drills()[S.id] || 0; }
  function memItems(){ return S.drill || S.steps.filter(function(s){ return s.mem || s.drillO; }).map(function(s){ return s.drillO ? {c:s.c, a:s.a, o:s.drillO} : s; }); }
  function neutral(t){ return t.replace(/(ENG|GEN|SYS|HP|INV) \{A\}/g, "AFFECTED $1").replace(/(ENG|GEN|SYS|HP|INV) \{N\}/g, "NORMAL $1"); }
  function names(){ return ["Flight control","Analyze", S.sop ? "Decisions" : "Memory items","Check-list"]; }
  function fatalHead(){ return S.fatalHead || "Good engine shut down"; }
  function study(){
    root.innerHTML = "";
    root.appendChild(el("h1", null, "Memory check"));
    root.appendChild(el("p", "lead", S.title + ". Learn the items, then recall them in order. Goal: " + GOAL + " clean runs in a row."));
    memItems().forEach(function(s, i){
      var r = el("div", "sim-row"), mid = el("div");
      r.appendChild(el("span", null, String(i+1)));
      mid.appendChild(el("b", null, s.c)); mid.appendChild(el("div", "ok", neutral(s.a)));
      r.appendChild(mid); root.appendChild(r);
    });
    if(S.drillNote) root.appendChild(el("p", "sim-msg", S.drillNote));
    root.appendChild(el("p", "doc-note", "Source: " + S.doc + ". Clean runs in a row: " + streak()));
    var row = el("div", "btn-row");
    row.appendChild(button("btn btn-primary", "Hide and recall", function(){ recall({i:0, errors:0, miss:0, pick:false, msg:"Which item comes first?", cls:""}); }));
    row.appendChild(button("btn btn-ghost", "Back to setup", setup));
    root.appendChild(row);
  }
  function recall(d){
    var items = memItems(), st = items[d.i];
    root.innerHTML = "";
    if(!st){
      var all = drills(); all[S.id] = d.errors ? 0 : streak() + 1;
      try{ localStorage.setItem(DRILL_KEY, JSON.stringify(all)); }catch(e){}
      var done = all[S.id] >= GOAL;
      root.appendChild(el("h1", null, d.errors ? "Not clean yet" : "Clean run"));
      root.appendChild(el("p", "lead", d.errors ? d.errors + (d.errors > 1 ? " errors." : " error.") + " The count of clean runs starts again." :
        done ? all[S.id] + " clean runs in a row. You are ready for the simulator." : all[S.id] + " of " + GOAL + " clean runs in a row."));
      var row = el("div", "btn-row");
      row.appendChild(button("btn " + (done ? "btn-ghost" : "btn-primary"), "Recall again", function(){ recall({i:0, errors:0, miss:0, pick:false, msg:"Which item comes first?", cls:""}); }));
      row.appendChild(button("btn btn-ghost", "Show items", study));
      row.appendChild(button("btn " + (done ? "btn-primary" : "btn-ghost"), "Go to simulator", setup));
      root.appendChild(row); return;
    }
    root.appendChild(el("div", "sim-group", "Memory check: item " + (d.i+1) + " of " + items.length));
    var msg = el("div", "sim-msg " + d.cls, d.msg); msg.setAttribute("role", "status"); root.appendChild(msg);
    function miss(text, hint){ d.errors++; d.miss++; d.cls = "no"; d.msg = text + (d.miss > 1 ? " Hint: " + hint + "." : ""); recall(d); }
    if(!d.pick){
      root.appendChild(el("p", "sim-prompt", "Select the next memory item."));
      var grid = el("div", "sim-board");
      controls().forEach(function(c){ grid.appendChild(button("softkey", c, function(){
        if(c !== st.c) return miss(c + " is not next.", st.c);
        d.pick = true; d.miss = 0; d.order = null; d.cls = "ok"; d.msg = c + " is correct."; recall(d);
      })); });
      root.appendChild(grid);
    } else {
      root.appendChild(el("p", "sim-prompt", st.c + ": what do you set?"));
      d.order = d.order || shuffle([[neutral(st.a), "ok"]].concat(st.o.map(function(o){ return [neutral(o[0]), o[1]]; })));
      root.appendChild(options(d.order, function(o){
        if(o[1] !== "ok") return miss("Not the checklist setting.", neutral(st.a));
        d.i++; d.pick = false; d.miss = 0; d.cls = "ok"; d.msg = st.c + ": " + neutral(st.a) + "."; recall(d);
      }));
    }
    var quit = el("div", "btn-row"); quit.style.marginTop = "12px";
    quit.appendChild(button("btn btn-ghost", "Quit", setup)); root.appendChild(quit);
  }

  // ---- flight ----
  function start(){
    if(choice === "random") S = DATA.scenarios[Math.floor(Math.random() * DATA.scenarios.length)];
    run = {eng: Math.random() < .5 ? 1 : 2, phase:-1, step:0, pick:null, log:[], misses:0, t0:0, mem:0, over:false,
      fx:{}, msg:"", cls:"", lost:false, fire:false, mainAt:0, outAt:0,
      vars:{stuck: Math.random() < .33, persist: Math.random() < .5, site: Math.random() < .5, over: Math.random() < .5},
      n1:[91,91], n2:[100,100], itt:[640,645], tq:[36,36], ias:115, nr:100};
    Object.keys(S.vars || {}).forEach(function(k){ var v = S.vars[k]; run.vars[k] = v[Math.floor(Math.random() * v.length)]; });
    var slow = pick(S.iasBy); run.base = run.ias = slow ? slow[1] : S.ias === undefined ? 115 : S.ias;
    if(run.base >= 100 && Math.random() < .6) run.card = flightCard();
    say("Both engines normal. Keep scanning the instruments.");
    run.steps = S.steps.filter(function(s){ return !s["if"] || holds(s["if"]); });
    layout(); buildLights(); gauges();
    tick = setInterval(physics, 200);
    armed = setTimeout(run.card ? caution : fail, 3000 + Math.random()*5000);
    main();
  }
  // conditions used by the scenario data
  function holds(c){
    if(c.indexOf("&") > 0) return c.split("&").every(holds);
    if(c.charAt(0) === "!") return !holds(c.slice(1));
    if(c === "yes") return true;
    if(c.slice(0,3) === "fx:") return !!run.fx[c.slice(3)];
    if(c.indexOf("=") > 0) return String(run.vars[c.split("=")[0]]) === c.split("=")[1];
    if(c === "eng1" || c === "eng2") return c === "eng" + run.eng;
    if(c === "out") return !run.fire;
    if(c === "lit10") return run.fire && run.mainAt > 0 && Date.now() - run.mainAt > 10000;
    return !!run.vars[c];
  }
  function fail(){
    var cue = pick(S.cue);
    run.phase = 0; run.t0 = Date.now(); run.fire = S.kind === "fire"; say(cue ? cue[1] : "Something changed. Act."); gauges(); main();
  }
  // a caution light on the way: solved first, then the flight goes on to the emergency
  function flightCard(){
    var busy = S.lights.concat((S.lamps || []).map(function(l){ return l[0].replace("{A}", ""); }));
    var c = shuffle(DATA.cards.filter(function(c){ return c.fly !== false && c.land !== "possible" && !(c.id === "boost" && S.pos) && !c.key.some(function(k){ return busy.indexOf(k.replace(/\{A\}|\d$/, "")) >= 0; }); }))[0];
    return {c:c, side:Math.random() < .5 ? 1 : 2, i:0};
  }
  function caution(){
    var k = run.card, q = quantities(k.c.fuel, k.side);
    k.on = true; k.qty = "Fuel 1: " + lbs(q[0]) + " | Fuel 2: " + lbs(q[1]) + " | Total: " + lbs(q[2]) + (k.c.sit ? ". " + fill(k.c.sit, k.side) : "");
    k.asks = [["Caution light: what do you do?", answers(k.c, k.side)]].concat(k.c.land ? [["Landing after this light?", landings(k.c)]] : []);
    say("A caution light is on. Read the panel."); gauges(); main();
  }
  function cautionStep(m){
    var k = run.card, q = k.asks[k.i], good = q[1].filter(function(x){ return x[1]; })[0][0];
    m.appendChild(el("p", "doc-note", k.qty));
    question(m, q[0], "Caution light", good, q[1], good + ".", "Not correct. " + fill(k.c.m, k.side), function(){
      if(k.asks[++k.i]) return;
      k.on = false; run.msg += " The light is cleared for this exercise. Keep scanning.";
      armed = setTimeout(fail, 3000 + Math.random()*5000);
    });
  }

  function layout(){
    root.innerHTML = '<div class="sim-top"><span id="simMode"></span><span id="simClock">Cruise</span></div>' +
      '<div class="sim-phases"></div><div class="sim-panel"><div class="sim-lights"></div>' +
      '<table class="sim-gauges"><thead><tr><th scope="col">ENG</th><th scope="col">N1 %</th><th scope="col">N2 %</th><th scope="col">ITT °C</th><th scope="col">TQ %</th></tr></thead><tbody></tbody></table>' +
      '<div class="sim-flight"></div><div class="sim-sys"></div></div><div class="sim-msg" role="status"></div><div id="simMain"></div>';
    document.getElementById("simMode").textContent = mode === "learn" ? "Learn" : "Checkride";
  }
  function toward(v, target, rate){ return v + (target - v) * rate; }
  function physics(){
    if(run.phase >= 0){
      var a = run.eng - 1, n = 1 - a, now = Date.now(), fx = run.fx, gov = S.kind === "high" || S.kind === "low";
      var dead = S.kind === "fail" || S.kind === "dual" || fx.cut || fx.shut || (fx.handle && !run.vars.stuck);
      if(run.fire && run.outAt && now > run.outAt) run.fire = false;
      (dead ? [a] : []).concat(run.lost || S.kind === "dual" || fx.cut ? [n] : []).forEach(function(i){
        run.n1[i] = toward(run.n1[i], 0, .06); run.n2[i] = toward(run.n2[i], 0, .05);
        run.itt[i] = toward(run.itt[i], 120, .05); run.tq[i] = toward(run.tq[i], 0, .25);
      });
      if(run.lost){
        if(gov) engine(a, [62, 70, 450, 0]);
        run.nr = toward(run.nr, fx.alloff ? 0 : 70, .08);
      } else if(S.kind === "dual" || S.kind === "tail" || S.kind === "shaft") rotor(a, n);
      else if(gov) governor(a, n);
      else if(S.kind === "stall"){
        engine(a, fx.heater ? [86, 100, 630, 28] : [78 + Math.random()*20, 90 + Math.random()*14, 790 + Math.random()*180, 5 + Math.random()*60]);
        engine(n, fx.glide ? [87, 100, 625, 28] : [92, 100, 655, 40]); run.nr = 100;
      }
      else if(dead){
        engine(n, fx.collective ? [95, fx.rpm ? 100 : 97, 720, 52] : [99, fx.rpm ? 100 : 97, 790, 70]);
        run.nr = run.n2[n];
      }
      run.nrMax = Math.max(run.nrMax || 100, run.nr);
      run.ias = toward(run.ias, run.landed ? 0 : fx.speed || fx.glide ? S.speed || 70 : run.base === 115 && (dead || S.kind === "low") ? 105 : run.base, run.landed ? .2 : .06);
      document.getElementById("simClock").textContent = secs(now - run.t0);
      var w = document.getElementById("simWait"); if(w) w.textContent = "Since MAIN: " + Math.floor((now - run.mainAt)/1000) + " s";
    }
    gauges();
  }
  // move one engine toward [N1, N2, ITT, torque]
  function engine(i, t){
    run.n1[i] = toward(run.n1[i], t[0], .15); run.n2[i] = toward(run.n2[i], t[1], .15);
    run.itt[i] = toward(run.itt[i], t[2], .15); run.tq[i] = toward(run.tq[i], t[3], .15);
  }
  // no engine power on the rotor: autorotation
  function rotor(a, n){
    var fx = run.fx, off = S.kind !== "tail" || fx.idle;
    if(S.kind === "shaft" && !fx.cut) [a, n].forEach(function(i){ engine(i, [80, 112, 480, 0]); });
    else if(off && !fx.cut && S.kind !== "dual") [a, n].forEach(function(i){ engine(i, [62, 70, 450, 0]); });
    run.nr = toward(run.nr, run.landed ? 40 : !off ? 100 : fx.collective || fx.glide ? 98 : run.base === 0 ? 85 : 72, .05);
  }
  function governor(a, n){
    var fx = run.fx, nr;
    if(fx.increase){ nr = 100; engine(a, [88, nr, 620, 32]); engine(n, [92, nr, 655, 40]); }
    else if(fx.idle){ nr = 98; engine(a, [62, 70, 450, 0]); engine(n, [97, nr, 750, 62]); }
    else if(S.kind === "high"){ nr = fx.collective ? 101 : run.vars.over ? 113 : 107; engine(a, [98, nr, 795, 74]); engine(n, [78, nr, 520, 10]); }
    else { nr = fx.collective ? 97 : 92; engine(a, [60, 87, 430, 3]); engine(n, [99, nr, 790, 72]); }
    run.nr = toward(run.nr, nr, .15);
  }
  // ---- warning lights: built once in cockpit position, then only switched on and off ----
  function buildLights(){
    var box = root.querySelector(".sim-lights"), lamp = {};
    function add(parent, text, cls, key){ var l = el("div", "lamp " + cls, text); if(key) lamp[key] = l; parent.appendChild(l); return l; }
    var glare = el("div", "lamp-glare");
    add(glare, "OVER TORQ", "fill amber", "torq"); add(glare, "MASTER CAUTION", "fill amber", "mc"); add(glare, "RPM", "amber", "rpm");
    add(glare, "", "round amber", "cyc").title = "CYC CTR"; glare.appendChild(el("span", "lamp-tag", "CYC CTR")); box.appendChild(glare);
    var fire = el("div", "lamp-fire");
    add(fire, "FIRE 1 PULL", "handle", "fire1"); add(fire, "FIRE 2 PULL", "handle", "fire2"); box.appendChild(fire);
    var red = el("div", "lamp-red");
    add(red, "BAGGAGE FIRE", "fill red", "bagfire"); add(red, "ENG 1 OUT", "fill red", "engout1"); add(red, "ENG 2 OUT", "fill red", "engout2"); box.appendChild(red);
    var grid = el("div", "lamp-grid"); grid.id = "simCaution";
    DATA.panel.forEach(function(p){
      if(p === null) grid.appendChild(el("div"));
      else if(p === "") add(grid, "", "blank");
      else add(grid, p[0], (p[1] === "r" ? "red" : "amber") + (p[3] ? " " + p[3] : ""), p[2]);
    });
    box.appendChild(grid);
    var t = button("softkey lamp-toggle", "", function(){ run.showPanel = !run.showPanel; panelView(); });
    t.setAttribute("aria-controls", "simCaution"); box.appendChild(t);
    box.setAttribute("role", "group"); run.lamp = lamp; panelView();
  }
  // full panel while scanning and analyzing, collapsible afterwards to leave room for the actions
  function panelView(){
    var t = root.querySelector(".lamp-toggle"), later = run.phase >= 2, open = !later || run.showPanel;
    root.querySelector(".lamp-grid").hidden = !open; t.hidden = !later;
    t.textContent = open ? "Hide caution panel" : "Show caution panel"; t.setAttribute("aria-expanded", open);
  }
  function updateLights(){
    var on = {};
    [1,2].forEach(function(n){ if(run.n1[n-1] < 53) S.lights.forEach(function(k){ on[k + n] = true; }); });
    if(run.phase >= 0) (S.lamps || []).forEach(function(l){ if(holds(l[1])) on[fill(l[0])] = true; });
    if(run.card && run.card.on) run.card.c.key.forEach(function(k){ on[fill(k, run.card.side)] = true; });
    if(run.fx.manual) on["gov" + run.eng] = true;
    if(Object.keys(on).length && (!run.fx.mc || run.lost)) on.mc = true;
    if(run.fire) on["fire" + run.eng] = true;
    if(!run.landed && (run.nr <= 95 || run.nr >= 103.5)) on.rpm = true;
    setLights(on);
  }
  function setLights(on){
    var names = [];
    Object.keys(run.lamp).forEach(function(k){
      run.lamp[k].classList.toggle("on", !!on[k]);
      if(on[k]) names.push(run.lamp[k].textContent ? run.lamp[k].textContent + (/[12]$/.test(k) && !/\d/.test(run.lamp[k].textContent) ? " engine " + k.slice(-1) : "") : run.lamp[k].title);
    });
    root.querySelector(".sim-lights").setAttribute("aria-label", "Warning lights on: " + (names.join(", ") || "none"));
  }

  function gauges(){
    updateLights();
    var body = root.querySelector(".sim-gauges tbody"); body.innerHTML = "";
    [0,1].forEach(function(i){
      var tr = el("tr"), th = el("th", null, String(i+1)); th.scope = "row"; tr.appendChild(th);
      [[run.n1[i],53],[run.n2[i],85],[run.itt[i],400],[run.tq[i],5]].forEach(function(g){
        tr.appendChild(el("td", g[0] < g[1] ? "low" : "", String(Math.round(g[0]))));
      });
      body.appendChild(tr);
    });
    var f = root.querySelector(".sim-flight"); f.innerHTML = "";
    f.appendChild(el("span", null, "NR " + Math.round(run.nr) + " %" + (S.kind === "high" && run.phase >= 0 ? " (max " + Math.round(run.nrMax) + ")" : "")));
    f.appendChild(el("span", null, run.landed ? "On ground" : (pick(S.pos) || [])[1] || (run.vars.site ? "Below: open field" : "Below: dense forest")));
    f.appendChild(el("span", null, "IAS " + Math.round(run.ias) + " kt"));
    // systems line: the same for every flight, so it gives nothing away before the failure
    var sys = {"HYD 1 | 2":"1000 | 1000 psi", "API roll 1 | 2":"centered | centered", "Pedals":"free"};
    if(S.sop || run.vars.lock === "bucket") sys.Cables = sys.Hook = "normal";
    if(run.phase >= 0) (S.readout || []).forEach(function(r){ if(holds(r[0])) sys[r[1]] = r[2]; });
    f = root.querySelector(".sim-sys"); f.innerHTML = "";
    Object.keys(sys).forEach(function(k){ var d = el("span", null, k + " "); d.appendChild(el("b", null, sys[k])); f.appendChild(d); });
  }

  function say(text, cls){ run.msg = text; run.cls = cls || ""; }
  function entry(label, answer, group){
    var last = run.log[run.log.length-1];
    if(!last || last.done){ last = {label:label, answer:answer, group:group, errors:[], done:false}; run.log.push(last); }
    return last;
  }
  function right(e, text){ e.done = true; run.misses = 0; say(mode === "learn" ? text : "Action recorded.", mode === "learn" ? "ok" : ""); }
  // returns true when the step has to be given away (checkride, third miss)
  function wrong(e, did, text, hint){
    e.errors.push(did); run.misses++;
    if(mode === "check"){
      if(run.misses >= 3){ e.done = true; e.given = true; run.misses = 0; say("Step missed. Continue with the next one."); return true; }
      say("Action recorded. The step is still open."); return false;
    }
    say(text + (run.misses >= 2 ? " Hint: " + hint : ""), "no"); return false;
  }
  function options(list, fn){
    var box = el("div", "options");
    list.forEach(function(o){ box.appendChild(button("option", o[0], function(){ fn(o); })); });
    return box;
  }
  function question(m, prompt, group, answer, list, okText, noText, next){
    m.appendChild(el("p", "sim-prompt", prompt));
    m.appendChild(options(run.order || (run.order = shuffle(list)), function(o){
      var e = entry(prompt, answer, group), go;
      if(o[1]){ right(e, okText); go = true; } else go = wrong(e, o[0], noText, answer + ".");
      if(go){ run.order = null; next(); } main();
    }));
  }

  function main(){
    if(!run || run.over) return;
    panelView();
    var label = names(), unit = S.unit || "Engine";
    var ph = root.querySelector(".sim-phases"); ph.innerHTML = "";
    label.forEach(function(n, i){ var p = Math.min(run.phase, 4); ph.appendChild(el("div", "sim-phase" + (i === Math.min(p,3) && p >= 0 && p < 4 ? " now" : i < p ? " done" : ""), n)); });
    var m = document.getElementById("simMain"); m.innerHTML = "";
    if(run.phase === -1 && run.card && run.card.on) cautionStep(m);
    if(run.phase === 0){
      question(m, "What comes first?", label[0], "Fly the aircraft",
        [["Fly the aircraft: keep control and a safe flight path",1]].concat(S.first.map(function(t){ return [t,0]; })),
        "Correct. Flight control comes first.", "Not first. Fly first, then analyze, memory items, check-list.", function(){ run.phase = 1; });
    } else if(run.phase === 1 && !run.named){
      question(m, "What do the instruments show?", label[1], S.analyze[0],
        S.analyze.map(function(a,i){ return [a, i === 0 ? 1 : 0]; }),
        "Correct. " + S.indications, S.look, function(){ run.named = true; if(S.late) run.phase = 2; });
    } else if(run.phase === 1){
      question(m, "Which " + unit.toLowerCase() + " is affected?", label[1], unit + " " + run.eng,
        [[unit + " 1", run.eng === 1 ? 1 : 0],[unit + " 2", run.eng === 2 ? 1 : 0]],
        "Correct. " + unit + " " + run.eng + " is affected.", S.unit ? "Check the caution panel again." : "Check the warning light and N1 again.", function(){ run.phase = 2; });
    } else if(run.phase === 2) board(m, label[2]);
    else if(run.phase === 3) checklist(m, label[3]);
    else if(run.phase === 4 && !S.land) return debrief();
    else if(run.phase === 4){
      question(m, "Checklist complete. Landing decision?", "Landing", S.land[0],
        S.land.map(function(a,i){ return [a, i === 0 ? 1 : 0]; }),
        "Correct.", "Look at the landing instruction for this failure.", function(){ debrief(); });
    }
    var b = root.querySelector(".sim-msg"); b.textContent = run.msg; b.className = "sim-msg " + run.cls;
  }

  function advance(){
    var st = run.steps[run.step], next;
    if(st.fx === "oei") run.fx.collective = run.fx.speed = true;
    else if(st.fx) run.fx[st.fx] = true;
    if(st.fx === "main"){ run.mainAt = Date.now(); if(!run.vars.persist) run.outAt = run.mainAt + 4000 + Math.random()*3000; }
    if(st.fx === "reserve" && run.fire && !run.outAt) run.outAt = Date.now() + 3000;
    if(st.fx === "alloff") run.lost = true;
    run.step++; run.pick = null; run.order = null; next = run.steps[run.step];
    if(!next){ if(run.phase === 2) run.mem = Date.now() - run.t0; run.phase = 4; }
    else if(run.phase === 2 && !next.mem && !next.ask){
      run.mem = Date.now() - run.t0; run.phase = 3;
      if(mode === "learn") say(label2() + " complete. Now work through the checklist.", "ok");
    }
    if(next && next.after && !run.landed){ run.landed = true; say("You are on the ground. Finish the checklist."); }
  }
  function label2(){ return names()[2]; }
  // decision inside a procedure; "wait" steps are judged at the moment of the click
  function decide(m, st, group){
    var q = fill(st.ask);
    m.appendChild(el("p", "sim-prompt", q));
    if(st.wait && mode === "learn"){ var w = el("p", "doc-note", "Since MAIN: " + Math.floor((Date.now() - run.mainAt)/1000) + " s"); w.id = "simWait"; m.appendChild(w); }
    m.appendChild(options(run.order || (run.order = shuffle(st.o)), function(o){
      var e = entry(q, "", group), good = st.o.filter(function(x){ return holds(x[1]); })[0], go;
      if(holds(o[1])){ e.answer = o[0]; right(e, "Correct."); go = true; }
      else go = wrong(e, o[0] + (st.wait ? " (after " + Math.floor((Date.now() - run.mainAt)/1000) + " s)" : ""), fill(st.no), good ? good[0] + "." : "keep watching until the light is out or 10 seconds have passed.");
      if(go){ if(!e.answer) e.answer = good ? good[0] : "Wait for the light or 10 seconds"; advance(); }
      main();
    }));
  }
  function settings(st, group){
    var answer = st.c + ": " + fill(st.a);
    run.order = run.order || shuffle([[fill(st.a), "ok"]].concat(st.o.map(function(o){ return [fill(o[0]), o[1]]; })));
    return options(run.order, function(o){
      var e = entry(answer, "", group);
      if(o[1] === "ok"){ right(e, answer + "."); advance(); }
      else if(o[1] === "fatal"){ e.errors.push(o[0]); run.lost = true; run.fatal = st.c + " " + o[0]; debrief(); return; }
      else if(wrong(e, o[0], o[1] === "wrongeng" ? "Wrong side. " + (S.unit || "Engine") + " " + run.eng + " is the affected one." : "Not the checklist setting.", fill(st.a) + ".")) advance();
      main();
    });
  }
  // memory items: nothing shown, control and setting from memory
  function board(m, group){
    var st = run.steps[run.step];
    if(st.ask) return decide(m, st, group);
    if(run.pick){
      m.appendChild(el("p", "sim-prompt", st.c + ": what do you set?"));
      m.appendChild(settings(st, group)); return;
    }
    m.appendChild(el("p", "sim-prompt", "Memory items: select the next control."));
    var grid = el("div", "sim-board");
    controls().forEach(function(c){ grid.appendChild(button("softkey", c, function(){
      if(c === st.c) run.pick = c;
      else if(wrong(entry(st.c + ": " + fill(st.a), "", group), c + " selected", c + " is not the next item.", "next is " + st.c + ".")) advance();
      main();
    })); });
    m.appendChild(grid);
  }
  function controls(){
    return S.steps.concat(run ? [] : S.drill || []).filter(function(s){ return s.c && !s.after && !(s.ask && run); }).map(function(s){ return s.c; }).concat(DATA.distractors)
      .filter(function(c, i, a){ return a.indexOf(c) === i; }).sort();
  }
  // check-list: text is visible, read each line and set it
  function checklist(m, group){
    if(run.steps[run.step].ask) return decide(m, run.steps[run.step], group);
    m.appendChild(el("p", "sim-prompt", "Check-list: read the line, then set it."));
    var list = el("ol", "sim-list"), current, after = false;
    run.steps.forEach(function(s, i){
      if(s.ask) return;
      if(s.after && !after){ after = true; list.appendChild(el("li", "sim-group", "After landing")); }
      var li = el("li", i < run.step ? "done" : i === run.step ? "now" : ""), line = el("div", "sim-line");
      line.appendChild(el("span", null, (i < run.step ? "✓ " : "") + s.c));
      line.appendChild(el("span", null, neutral(s.a)));
      li.appendChild(line);
      if(i === run.step){ li.setAttribute("aria-current", "step"); li.appendChild(settings(s, group)); current = li; }
      list.appendChild(li);
    });
    m.appendChild(list);
    current.scrollIntoView({block:"nearest"});
  }


  // ---- caution light trainer ----
  var CARD_KEY = "rotorlimits_lights_v1", SETS = [["fuel","Fuel system"],["eng","Engine, gearbox"],["elec","Electrical"],["sys","Other systems"],["all","All lights"]], lightSet = "fuel", ROUND = 10;
  function cardStats(){ try{ return JSON.parse(localStorage.getItem(CARD_KEY)) || {}; }catch(e){ return {}; } }
  function deck(){ return DATA.cards.filter(function(c){ return lightSet === "all" || c.set === lightSet; }); }
  function lightSetup(){
    root.appendChild(el("span", "field-label", "Lights"));
    var keys = el("div", "softkeys");
    SETS.forEach(function(s){
      var b = button("softkey" + (lightSet === s[0] ? " active" : ""), s[1], function(){ lightSet = s[0]; setup(); });
      b.setAttribute("aria-pressed", lightSet === s[0]); keys.appendChild(b);
    });
    root.appendChild(keys);
    var st = cardStats(), d = deck(), known = d.filter(function(c){ return st[c.id] === 1; }).length;
    root.appendChild(el("p", "doc-note", known + " of " + d.length + " cases answered correctly last time. Missed cases come up more often."));
    var row = el("div", "btn-row"); row.style.marginTop = "12px";
    row.appendChild(button("btn btn-primary", "Start " + Math.min(ROUND, d.length) + " lights", lightRound));
    root.appendChild(row);
  }
  function rnd(a, b){ return Math.round((a + Math.random()*(b - a))/10)*10; }
  // quantities [side 1, side 2, total shown] that fit the case
  function quantities(kind, side){
    var x, y;
    if(kind === "near"){ x = rnd(140, 190); y = Math.min(x + 90, rnd(200, 270)); }
    else if(kind === "both"){ x = rnd(120, 160); y = rnd(x, 190); }
    else if(kind === "split"){ x = rnd(100, 190); y = x + rnd(110, 260); }
    else if(kind === "zero"){ x = 0; y = rnd(400, 900); }
    else { x = kind === "low" ? rnd(270, 420) : rnd(500, 1000); y = x + rnd(0, 20); }
    return side === 1 ? [x, y, x + y] : [y, x, x + y];
  }
  function lightRound(){
    var st = cardStats();
    var cards = deck().map(function(c){ return [c, Math.random() * (st[c.id] === 1 ? 1 : st[c.id] === 0 ? 4 : 2)]; })
      .sort(function(a, b){ return b[1] - a[1]; }).slice(0, ROUND).map(function(x){ return x[0]; });
    run = {phase:0, eng:1, fx:{}, cards:shuffle(cards), i:0, res:[]};
    nextCard();
  }
  function lbs(v){ return v + " lb"; }
  // the correct action plus three wrong ones, similar actions are never offered against each other
  function answers(c, side){
    function f(t){ return fill(t, side); }
    var action = f(c.a), wrongs = (c.vs || []).map(f), fam = c.fam || c.id;
    var others = DATA.cards.filter(function(x){ return (x.fam || x.id) !== fam; });
    shuffle(others.filter(function(x){ return x.set === c.set; })).concat(shuffle(others.filter(function(x){ return x.set !== c.set; })))
      .forEach(function(x){ var t = f(x.a); if(wrongs.length < 3 && t !== action && wrongs.indexOf(t) < 0) wrongs.push(t); });
    return [[action,1]].concat(wrongs.slice(0,3).map(function(t){ return [t,0]; }));
  }
  function landings(c){ return [["LAND AS SOON AS POSSIBLE", c.land === "possible" ? 1 : 0],["LAND AS SOON AS PRACTICAL", c.land === "practical" ? 1 : 0]]; }
  function nextCard(){
    var c = run.cards[run.i]; if(!c) return lightResult();
    run.eng = Math.random() < .5 ? 1 : 2; run.bad = [];
    var q = quantities(c.fuel, run.eng), asks = [["What do you do?", answers(c, run.eng)]];
    if(c.usable) asks.push(["About how much fuel is usable?", [q[2] - c.usable, q[2], q[2] - (c.usable === 60 ? 25 : 60), q[2]/2].map(function(v, i){ return [lbs(v), i === 0 ? 1 : 0]; })]);
    if(c.land) asks.push(["Landing?", landings(c)]);
    root.innerHTML = '<div class="sim-top"><span></span><span></span></div><div class="sim-panel"><div class="sim-lights"></div><div class="sim-fuel"></div></div><div class="sim-msg" role="status"></div><div id="simMain"></div>';
    var top = root.querySelectorAll(".sim-top span"); top[0].textContent = "Caution lights"; top[1].textContent = (run.i + 1) + " / " + run.cards.length;
    buildLights();
    var on = {}; c.key.forEach(function(k){ on[fill(k)] = true; });
    if(c.mc !== false) on.mc = true;
    setLights(on);
    var f = root.querySelector(".sim-fuel");
    [["Fuel 1", lbs(q[0])],["Fuel 2", lbs(q[1])],["Total", lbs(q[2])]].forEach(function(p){ var d = el("div", null, p[0]); d.appendChild(el("b", null, p[1])); f.appendChild(d); });
    if(c.sit) f.appendChild(el("p", null, c.sit));
    root.scrollTop = 0; ask(c, asks, 0);
  }
  function ask(c, asks, i){
    var m = document.getElementById("simMain"), msg = root.querySelector(".sim-msg"), q = asks[i]; m.innerHTML = "";
    if(!i) msg.textContent = "Read the light, the quantities and any note.";
    if(!q){
      var ok = !run.bad.length, st = cardStats(); st[c.id] = ok ? 1 : 0;
      try{ localStorage.setItem(CARD_KEY, JSON.stringify(st)); }catch(e){}
      run.res.push([c, run.eng, run.bad]);
      msg.className = "sim-msg " + (ok ? "ok" : "no");
      msg.textContent = fill(c.m) + " Action: " + fill(c.a) + "." + (c.usable ? " Usable fuel is about " + c.usable + " lb less than shown." : "") +
        (c.land ? " Land as soon as " + c.land + "." : " No landing instruction for this light alone.") + (c.tip ? " " + c.tip : "");
      m.appendChild(button("btn btn-primary", run.i + 1 < run.cards.length ? "Next light" : "Result", function(){ run.i++; nextCard(); }));
      return;
    }
    m.appendChild(el("p", "sim-prompt", q[0]));
    m.appendChild(options(shuffle(q[1]), function(o){
      var good = q[1].filter(function(x){ return x[1]; })[0][0];
      if(!o[1]) run.bad.push(o[0] + " (correct: " + good + ")");
      msg.className = "sim-msg " + (o[1] ? "ok" : "no"); msg.textContent = o[1] ? "Correct." : "Not correct. " + good + ".";
      ask(c, asks, i + 1);
    }));
  }
  function lightResult(){
    var ok = run.res.filter(function(r){ return !r[2].length; }).length;
    root.innerHTML = "";
    root.appendChild(el("h1", null, ok + " of " + run.res.length + " lights fully correct"));
    run.res.forEach(function(r){
      run.eng = r[1]; var good = !r[2].length, row = el("div", "sim-row"), mid = el("div");
      row.appendChild(el("span", good ? "ok" : "no", good ? "✓" : "✗"));
      mid.appendChild(el("b", null, fill(r[0].m))); r[2].forEach(function(t){ mid.appendChild(el("div", "no", "You chose: " + t)); });
      row.appendChild(mid); root.appendChild(row);
    });
    var b = el("div", "btn-row"); b.style.marginTop = "12px";
    b.appendChild(button("btn btn-primary", "Next round", lightRound)); b.appendChild(button("btn btn-ghost", "Back to setup", setup));
    root.appendChild(b); root.scrollTop = 0;
  }

  // ---- debrief ----
  function tally(group){
    var g = run.log.filter(function(e){ return e.group === group; });
    return g.filter(function(e){ return !e.errors.length; }).length + " of " + g.length;
  }
  function debrief(){
    run.over = true; stop();
    var total = run.log.length, first = run.log.filter(function(e){ return e.done && !e.errors.length; }).length;
    var time = Date.now() - run.t0, h = history();
    h.unshift({id:S.id, at:Date.now(), mode:mode, first:first, total:total, mem:run.mem, time:time, fatal:!!run.fatal});
    try{ localStorage.setItem(KEY, JSON.stringify(h.slice(0,50))); }catch(e){}
    root.innerHTML = "";
    root.appendChild(el("h1", null, run.fatal ? fatalHead() : "Debrief"));
    root.appendChild(el("p", "lead", run.fatal ?
      "You selected " + run.fatal + ", but " + (S.unit || "Engine").toLowerCase() + " " + run.eng + " was the affected one. " + (S.fatalHead ? "" : "Both engines are now lost. ") + S.fatal :
      names()[2] + ": " + tally(names()[2]) + " correct on the first try, done after " + secs(run.mem) + (run.phase > 2 && run.log.some(function(e){ return e.group === "Check-list"; }) ? ". Check-list: " + tally("Check-list") + " correct on the first try" : "") + ". Total time " + secs(time) + "."));
    var group = "";
    run.log.forEach(function(e){
      if(e.group !== group){ group = e.group; root.appendChild(el("div", "sim-group", group)); }
      var ok = !e.errors.length, r = el("div", "sim-row"), mid = el("div");
      r.appendChild(el("span", ok ? "ok" : "no", ok ? "✓" : "✗"));
      mid.appendChild(el("b", null, e.answer ? e.label + " " + e.answer : e.label));
      if(!ok) mid.appendChild(el("div", "no", "You chose: " + e.errors.join("; ")));
      r.appendChild(mid); r.appendChild(el("span", ok ? "ok" : "no", ok ? "first try" : e.given ? "missed" : e.errors.length + (e.errors.length > 1 ? " errors" : " error")));
      root.appendChild(r);
    });
    if(!run.fatal && S.caution) root.appendChild(el("p", "sim-msg", "CAUTION: " + S.caution));
    root.appendChild(el("p", "doc-note", "Source: " + S.doc + ". Instrument values are illustrative. Your current approved checklist always takes precedence."));
    var row = el("div", "btn-row");
    row.appendChild(button("btn btn-primary", "Fly again", start));
    row.appendChild(button("btn btn-ghost", "Back to setup", setup));
    root.appendChild(row); root.scrollTop = 0;
  }
})();
