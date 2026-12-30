(() => {
    const root = document.getElementById("wrist-calculator");
    if (!root) return;
    const parts = [
        {name:"J4 link", ref:0, m:110, x:35, y:0, z:0, k:[23,0,0]},
        {name:"J5 drive", ref:1, m:360, x:0, y:0, z:0, k:[28,0,0]},
        {name:"J5 link", ref:1, m:85, x:27.5, y:0, z:0, k:[21,21,0]},
        {name:"J6 drive", ref:2, m:320, x:0, y:0, z:0, k:[27,26,0]},
        {name:"J6 output", ref:2, m:55, x:10, y:0, z:0, k:[17,17,21]},
        {name:"Gripper", ref:2, m:180, x:48, y:0, z:0, k:[32,31,23]},
        {name:"Payload", ref:3, m:500, x:15, y:12, z:0, k:[25,25,22]}
    ];
    const number = (name, value, label, min = "", max = "") => `<input type="number" name="${name}" value="${value}" step="any" ${min !== "" ? `min="${min}"` : ""} ${max !== "" ? `max="${max}"` : ""} aria-label="${label}" required>`;
    const cell = (name, value, label, min = "", max = "") => `<td>${number(name,value,label,min,max)}</td>`;
    const field = (name, value, label, min = "", max = "") => `<label style="display:inline-flex;flex-direction:column;gap:4px;margin:6px">${label}${number(name,value,label,min,max)}</label>`;
    const partRows = parts.map((p,i) => `<tr><th scope="row">${p.name}<br><small>${["J4","J5","J6","TCP"][p.ref]}</small></th>${cell("m"+i,p.m,p.name+" mass",0)}${cell("x"+i,p.x,p.name+" COM X")}${cell("y"+i,p.y,p.name+" COM Y")}${cell("z"+i,p.z,p.name+" COM Z")}${cell("k4"+i,p.k[0],p.name+" k4",0)}${i>=2 ? cell("k5"+i,p.k[1],p.name+" k5",0) : "<td>—</td>"}${i>=4 ? cell("k6"+i,p.k[2],p.name+" k6",0) : "<td>—</td>"}</tr>`).join("");
    const axisRows = [450,600,900].map((rpm,i) => `<tr><th scope="row">J${i+4}</th>${cell("n"+i,30,"J"+(i+4)+" reduction",0.01)}${cell("eta"+i,75,"J"+(i+4)+" efficiency percent",0.01,100)}${cell("rpm"+i,rpm,"J"+(i+4)+" motor rpm",0)}${cell("a"+i,[180,240,360][i],"J"+(i+4)+" acceleration",0)}${cell("extra"+i,0,"J"+(i+4)+" extra resistance",0)}${cell("jm"+i,0.4,"J"+(i+4)+" motor inertia",0)}</tr>`).join("");
    const resultRows = [0,1,2].map(i => `<tr><th scope="row">J${i+4}</th><td id="wc-g${i}"></td><td id="wc-i${i}"></td><td id="wc-a${i}"></td><td id="wc-o${i}"></td><td id="wc-m${i}"></td><td id="wc-s${i}"></td></tr>`).join("");
    const markup = `<style>#wrist-calculator input{width:85px;padding:6px;border:1px solid #a9b4bc;border-radius:4px;font:inherit}#wrist-calculator input:invalid{border-color:#bc3d35}.wc-scroll{overflow-x:auto;margin:12px 0}.wc-scroll table{min-width:780px}.wc-scroll th,.wc-scroll td{padding:8px;text-align:left;white-space:nowrap}#wrist-calculator button{padding:8px 14px;cursor:pointer}</style>` +
    `<p class="eyebrow">Editable calculation</p><h2>J4–J6 wrist load estimate</h2><p>Change the numbers to compare a fixed-pose model. Defaults are illustrative, not measured dimensions or ratings. Results update as you type.</p>` +
    `<p>Pose: J4, J5, J6 and TCP lie along +X; axes are J4 +Y, J5 +Z, J6 +X. Gravity is −Z (9.81 m/s²). COM coordinates are relative to each row’s reference point, in this common frame. Radii k are about each body’s COM, parallel to the indicated joint axis.</p>` +
    `<form id="wc-form"><h3>Geometry</h3>${field("d45",70,"J4 to J5 · mm",0)}${field("d56",55,"J5 to J6 · mm",0)}${field("d6t",95,"J6 to TCP · mm",0)}` +
    `<h3>Moving bodies</h3><p>J4 includes all rows; J5 starts at J5 link; J6 starts at J6 output. Mass in g, COM and k in mm.</p><div class="wc-scroll"><table><thead><tr><th>Body / reference</th><th>Mass</th><th>COM X</th><th>COM Y</th><th>COM Z</th><th>k4</th><th>k5</th><th>k6</th></tr></thead><tbody>${partRows}</tbody></table></div>` +
    `<h3>Axis inputs</h3><div class="wc-scroll"><table><thead><tr><th>Axis</th><th>Ratio N:1</th><th>Efficiency %</th><th>Motor rpm</th><th>Joint α · °/s²</th><th>Extra · N·m</th><th>Motor J · kg·cm²</th></tr></thead><tbody>${axisRows}</tbody></table></div><button type="reset">Reset example</button></form>` +
    `<h3>Results</h3><p id="wc-status" role="status"></p><div class="wc-scroll"><table><thead><tr><th>Axis</th><th>Signed gravity · N·m</th><th>Inertia · kg·m²</th><th>Iα · N·m</th><th>Output · N·m</th><th>Motor · N·m</th><th>Output rpm</th></tr></thead><tbody>${resultRows}</tbody></table></div>` +
    `<p>Output = |Σ gravity torque| + Iα + extra resistance. Motor = output/(N × efficiency) + Jm × N × α; motor inertia is converted from kg·cm². Output rpm = motor rpm/N. This is a motoring estimate, not a holding or continuous rating. Motor inertia is not also added to output inertia.</p><p>It excludes changing poses, coupling, peak speed limits, friction beyond the entered extra, thermal duty and safety margin. Check CAD, actual masses, ratings and the full motion profile before selection.</p>`;
    root.innerHTML = markup;
    const form = root.querySelector("#wc-form");
    const val = name => form.elements[name].valueAsNumber;
    const calc = j => { const offsets = [0,val("d45"),val("d45")+val("d56"),val("d45")+val("d56")+val("d6t")]; let gravity = 0, inertia = 0; parts.forEach((p,i) => { if (i < [0,2,4][j]) return; const m = val("m"+i)/1000, x = (offsets[p.ref]-offsets[j]+val("x"+i))/1000, y = val("y"+i)/1000, z = val("z"+i)/1000, k = val("k"+(j+4)+i)/1000; inertia += m*((j===0 ? x*x+z*z : j===1 ? x*x+y*y : y*y+z*z)+k*k); gravity += m*9.81*(j===0 ? x : j===1 ? 0 : -y); }); const alpha = val("a"+j)*Math.PI/180, n = val("n"+j), eta = val("eta"+j)/100, acc = inertia*alpha, output = Math.abs(gravity)+acc+val("extra"+j), motor = output/(n*eta)+val("jm"+j)*0.0001*n*alpha; return [gravity,inertia,acc,output,motor,val("rpm"+j)/n]; };
    const update = () => { const ok = [...form.querySelectorAll("input")].every(el => el.validity.valid && Number.isFinite(el.valueAsNumber)); root.querySelector("#wc-status").textContent = ok ? "Single-axis motoring estimate at the fixed pose." : "Enter finite values within the indicated ranges."; [0,1,2].forEach(j => { const result = ok ? calc(j) : []; ["g","i","a","o","m","s"].forEach((key,k) => { const v = result[k]; root.querySelector("#wc-"+key+j).textContent = Number.isFinite(v) ? v.toFixed(k===1 ? 6 : k===5 ? 2 : 4) : "—"; }); }); };
    form.addEventListener("input",update);
    form.addEventListener("reset",() => setTimeout(update,0));
    update();
    
})();