// Чертёж и 3D-модель бани для калькулятора (Надя 22.11.2026: «чертёж под выбранный размер и 3D-модель»).
// Один файл для страницы (window.FitaparBathDrawing) и для сборки (require в Node).
// Это типовая схема для разговора, не рабочий проект: стены, проёмы и полок показаны условно.
(function (global) {
  'use strict';
  var WALL = 0.2;          // толщина наружной стены, м
  var BENCH = 1.0;         // полезная ширина полка в схеме, м (подбираем 900–1200 мм)
  var WALL_H = 2.4;        // высота стен для 3D-вида, м
  var ROOF_RISE = 1.3;     // подъём конька, м

  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); }
  function fmt(n) { return (Math.round(n * 10) / 10).toString().replace('.', ','); }
  function tone(name) { return /Парная/.test(name) ? 'steam' : /Моечная|душ|Санузел/.test(name) ? 'wash' : /отдыха|Предбанник|Тамбур/.test(name) ? 'rest' : 'store'; }


  // Единая размерная основа модуля: наружный габарит включает стены.
  function modulePlanSvg(size,opts) {
    function area(n){return (Math.round(n*100)/100).toString().replace('.',',');}
    var L=size.l,D=size.w,lay=size.layout,t=lay.wall||.2,T=opts.terrace?(opts.terraceM2||6)/D:0,parts=[];
    function rect(cls,x,y,w,h){return '<rect class="'+cls+'" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'"/>';}
    size.plan.forEach(function(r){parts.push(rect('dr-room dr-'+tone(r[0]),r[1],r[2],r[3],r[4]));var sx=r[1]+r[3]/2,sy=r[2]+r[4]/2;if(/Парная/.test(r[0])){sx=1.4;sy=3.05;}parts.push('<text class="dr-name" x="'+sx+'" y="'+sy+'">'+esc(r[0])+'</text><text class="dr-area" x="'+sx+'" y="'+(sy+.32)+'">'+area(r[3]*r[4])+' м²</text>');});
    parts.push(rect('dr-wall',0,0,L,t),rect('dr-wall',0,D-t,L,t),rect('dr-wall',0,0,t,D),rect('dr-wall',L-t,0,t,D));
    (lay.partitions||[]).forEach(function(r){parts.push(rect('dr-wall',r[0],r[1],r[2],r[3]));});
    (lay.windows||[]).forEach(function(w){parts.push(w[0]===w[2]?rect('dr-window',w[0]===0?0:L-t,w[1],t,w[3]-w[1]):rect('dr-window',w[0],w[1]===0?0:D-t,w[2]-w[0],t));});
    (lay.doors||[]).forEach(function(d){var len=d.to-d.from;if(d.x!==undefined){var x=d.x===0?t:d.x;parts.push(rect('dr-gap',d.x===0?0:d.x-.06,d.from,d.x===0?t:.12,len));parts.push('<path class="dr-door" d="M'+x+' '+d.from+'H'+(x+len)+'A'+len+' '+len+' 0 0 1 '+x+' '+d.to+'"/>');}else{parts.push(rect('dr-gap',d.from,d.y-.06,len,.12));parts.push('<path class="dr-door" d="M'+d.from+' '+d.y+'V'+(d.y+len)+'A'+len+' '+len+' 0 0 0 '+d.to+' '+d.y+'"/>');}});
    var b=lay.bench;parts.push(rect('dr-bench',b[0],b[1],b[2],b[3]));parts.push('<text class="dr-note" x="'+(b[0]+b[2]/2)+'" y="'+(b[1]+b[3]/2)+'">полезная ширина 1000 мм</text>');
    var s=lay.stove;parts.push(rect('dr-stove',s[0],s[1],s[2],s[3]));parts.push('<text class="dr-note" x="'+(s[0]+s[2]/2)+'" y="'+(s[1]+s[3]/2+.08)+'">Э</text>');
    if(T)parts.push('<g class="dr-terrace">'+rect('',-T,0,T,D)+'<text class="dr-area" x="'+(-T/2)+'" y="'+D/2+'" transform="rotate(-90 '+(-T/2)+' '+D/2+')">Терраса '+fmt(T*D)+' м²</text></g>');
    parts.push('<g class="dr-dims"><line x1="0" y1="-.55" x2="'+L+'" y2="-.55"/><text x="'+L/2+'" y="-.7">'+L+' м</text><line x1="'+(L+.55)+'" y1="0" x2="'+(L+.55)+'" y2="'+D+'"/><text x="'+(L+.7)+'" y="'+D/2+'" transform="rotate(90 '+(L+.7)+' '+D/2+')">'+D+' м</text></g>');
    var usable=size.plan.reduce(function(v,r){return v+r[3]*r[4]},0);
    parts.push('<text class="dr-note" x="'+L/2+'" y="'+(D+.55)+'">Наружная площадь 40 м² · помещения '+area(usable)+' м²</text><text class="dr-note" x="'+L/2+'" y="'+(D+.9)+'">Э — место электрокаменки; модель и защита по проекту</text>');
    return '<svg class="bc-drawing" data-geometry="'+esc(lay.geometryId)+'" viewBox="'+(-T-.7)+' -1.1 '+(L+T+2)+' '+(D+2.5)+'" role="img" aria-label="Размерный эскиз 5 × 8 м с толщиной стен и перегородок. Полезная площадь помещений '+area(usable)+' м². Не рабочий проект.">'+parts.join('')+'</svg>';
  }
  function moduleModelSvg(size,opts) {
    var L=size.l,D=size.w,lay=size.layout,H=lay.wallHeight||2.4,R=lay.roofRise||.45,T=opts.terrace?(opts.terraceM2||6)/D:0,parts=[];
    function p(x,y,z){return[x*.78+y*.84,-x*.35+y*.38-z];}
    function poly(cls,ps,extra){return '<polygon class="'+cls+'" '+(extra||'')+' points="'+ps.map(function(q){return p(q[0],q[1],q[2]).map(function(n){return n.toFixed(3)}).join(',')}).join(' ')+'"/>';}
    if(T)parts.push(poly('md-terrace',[[-T,0,0],[-T,D,0],[0,D,0],[0,0,0]]));
    parts.push(poly('md-wall md-side',[[0,D,0],[L,D,0],[L,D,H],[0,D,H]]));
    parts.push(poly('md-wall md-front',[[0,0,0],[0,D,0],[0,D,H],[0,D/2,H+R],[0,0,H]]));
    lay.facadeOpenings.filter(function(o){return o.wall==='front'||o.wall==='right'}).forEach(function(o){var x=o.wall==='front'?0:null,ps=x===0?[[0,o.from,o.bottom],[0,o.to,o.bottom],[0,o.to,o.top],[0,o.from,o.top]]:[[o.from,D,o.bottom],[o.to,D,o.bottom],[o.to,D,o.top],[o.from,D,o.top]];parts.push(poly(o.kind==='door'?'md-door':'md-window',ps));});
    // Низкая двускатная кровля совпадает с фасадом, труба не добавляется к электрокаменке.
    parts.push(poly('md-roof',[[0,D,H],[L,D,H],[L,D/2,H+R],[0,D/2,H+R]],'fill-opacity=".85"'));
    parts.push(poly('md-roof md-roof-far',[[0,D/2,H+R],[L,D/2,H+R],[L,0,H],[0,0,H]],'fill-opacity=".75"'));
    var a=p(0,D+.7,0),b=p(L,D+.7,0);parts.push('<g class="md-dims"><line x1="'+a[0]+'" y1="'+a[1]+'" x2="'+b[0]+'" y2="'+b[1]+'"/><text x="'+((a[0]+b[0])/2)+'" y="'+((a[1]+b[1])/2+.5)+'">8 м · корпус; терраса отдельно</text></g>');
    return '<svg class="bc-model" data-geometry="'+esc(lay.geometryId)+'" viewBox="-2 -6.4 14 10" role="img" aria-label="Объёмная схема той же бани 5 × 8 м: единственный вход справа в левом застеклённом проёме, неподвижное стекло парной, окно вдоль полка, низкая двускатная крыша.">'+parts.join('')+'</svg>';
  }

  /** Эскиз по визуализации (size.layout): проёмы и оборудование уточняются при проектировании. */
  function layoutSvg(size, opts) {
    var L = size.l, D = size.w, lay = size.layout, pad = 0.9;
    var porch = opts.terrace && lay.porch ? (opts.terraceM2 || 6) / D : 0;
    var parts = [];
    size.plan.forEach(function (room) {
      var name = room[0], x = room[1], y = room[2], rw = room[3], rh = room[4], steam = /Парная/.test(name);
      parts.push('<rect class="dr-room dr-' + tone(name) + '" x="' + x + '" y="' + y + '" width="' + rw + '" height="' + rh + '"/>');
      var cx = x + rw / 2 - (steam ? 0.5 : 0);
      var cy = steam && lay.bench && lay.bench[2] > lay.bench[3] ? lay.bench[1] - 0.42 : y + rh / 2;
      parts.push('<text class="dr-name' + (rw < 1.7 ? ' dr-sm' : '') + '" x="' + cx + '" y="' + cy + '">' + esc(name) + '</text>');
      parts.push('<text class="dr-area" x="' + cx + '" y="' + (cy + 0.37) + '">' + fmt(rw * rh) + ' м²</text>');
    });
    if (lay.bench) {
      var b = lay.bench;
      parts.push('<rect class="dr-bench" x="' + b[0] + '" y="' + b[1] + '" width="' + b[2] + '" height="' + b[3] + '"/>');
      var bx = b[0] + b[2] / 2, by = b[1] + b[3] / 2;
      var rotation = b[3] > b[2] ? ' transform="rotate(-90 ' + bx + ' ' + by + ')"' : '';
      parts.push('<text class="dr-note" x="' + bx + '" y="' + by + '"' + rotation + '>полок ' + Math.round(Math.min(b[2], b[3]) * 1000) + ' мм</text>');
    }
    if (lay.stove) parts.push('<rect class="dr-stove" x="' + lay.stove[0] + '" y="' + lay.stove[1] + '" width="' + lay.stove[2] + '" height="' + lay.stove[3] + '" rx="0.06"/>');
    parts.push('<path class="dr-wall" fill-rule="evenodd" d="M' + (-WALL) + ' ' + (-WALL) + 'H' + (L + WALL) + 'V' + (D + WALL) + 'H' + (-WALL) + 'Z M0 0V' + D + 'H' + L + 'V0Z"/>');
    (lay.windows || []).forEach(function (w) {
      if (w[0] === w[2]) { var wx = w[0] === 0 ? -WALL : w[0]; parts.push('<rect class="dr-window" x="' + wx + '" y="' + w[1] + '" width="' + WALL + '" height="' + (w[3] - w[1]) + '"/>'); }
      else { var wy = w[1] === 0 ? -WALL : w[1]; parts.push('<rect class="dr-window" x="' + w[0] + '" y="' + wy + '" width="' + (w[2] - w[0]) + '" height="' + WALL + '"/>'); }
    });
    (lay.doors || []).forEach(function (d) {
      var len = d.to - d.from, outer = (d.x === 0 || d.y === 0);
      if (d.x !== undefined) {
        var gx = outer ? -WALL : d.x - 0.06;
        parts.push('<rect class="dr-gap" x="' + gx + '" y="' + d.from + '" width="' + (outer ? WALL + 0.02 : 0.12) + '" height="' + len + '"/>');
        parts.push(d.sliding ? '<path class="dr-door" d="M' + (d.x + 0.06) + ' ' + d.from + 'V' + (d.to + len * 0.4) + '"/>' : '<path class="dr-door" d="M' + d.x + ' ' + d.from + 'H' + (d.x + len) + 'A' + len + ' ' + len + ' 0 0 1 ' + d.x + ' ' + d.to + '"/>');
      } else {
        parts.push('<rect class="dr-gap" x="' + d.from + '" y="' + (d.y - 0.06) + '" width="' + len + '" height="0.12"/>');
        parts.push('<path class="dr-door" d="M' + d.from + ' ' + d.y + 'V' + (d.y + len) + 'A' + len + ' ' + len + ' 0 0 0 ' + d.to + ' ' + d.y + '"/>');
      }
    });
    if (porch) parts.push('<g class="dr-terrace"><rect x="' + (-WALL - porch) + '" y="0" width="' + porch + '" height="' + D + '"/><text class="dr-area" x="' + (-WALL - porch / 2) + '" y="' + (D / 2) + '" transform="rotate(-90 ' + (-WALL - porch / 2) + ' ' + (D / 2) + ')">' + esc((lay.porch.label || 'Терраса') + ' ' + fmt(porch * D) + ' м²') + '</text></g>');
    parts.push('<g class="dr-dims"><line x1="' + (-WALL) + '" y1="' + (-WALL - 0.45) + '" x2="' + (L + WALL) + '" y2="' + (-WALL - 0.45) + '"/><text x="' + (L / 2) + '" y="' + (-WALL - 0.58) + '">' + L + ' м</text><line x1="' + (L + WALL + 0.45) + '" y1="' + (-WALL) + '" x2="' + (L + WALL + 0.45) + '" y2="' + (D + WALL) + '"/><text x="' + (L + WALL + 0.6) + '" y="' + (D / 2) + '" transform="rotate(90 ' + (L + WALL + 0.6) + ' ' + (D / 2) + ')">' + D + ' м</text></g>');
    var label = 'План бани ' + D + ' × ' + L + ' м: ' + size.rooms.join(', ') + '. Полок вдоль боковой стены парной, печь у внутренней перегородки.' + (porch ? ' Терраса у фасада.' : '');
    var left = -WALL - porch - pad;
    return '<svg class="bc-drawing" viewBox="' + left + ' ' + (-WALL - pad) + ' ' + (L + WALL + pad + 0.8 - left) + ' ' + (D + WALL * 2 + pad * 2) + '" role="img" aria-label="' + esc(label) + '">' + parts.join('') + '</svg>';
  }

  /** Чертёж в плане: стены с толщиной, перегородки, дверь, окна, полок, печь и размеры. */
  function drawingSvg(size, opts) {
    opts = opts || {};
    if (size.layout && size.layout.grossDimensions) return modulePlanSvg(size, opts);
    if (size.layout) return layoutSvg(size, opts);
    var depth = size.w, length = size.l, pad = 0.9;
    var terraceDepth = opts.terrace ? Math.min(2.5, (opts.terraceM2 || 6) / length) : 0;
    var parts = [];
    size.plan.forEach(function (room) {
      var name = room[0], x = room[1], y = room[2], rw = room[3], rh = room[4];
      parts.push('<rect class="dr-room dr-' + tone(name) + '" x="' + x + '" y="' + y + '" width="' + rw + '" height="' + rh + '"/>');
      if (/Парная/.test(name)) {
        var bw = Math.min(BENCH, rh - 0.6);
        parts.push('<rect class="dr-bench" x="' + (x + 0.08) + '" y="' + (y + 0.08) + '" width="' + (rw - 0.16) + '" height="' + bw + '"/>');
        parts.push('<text class="dr-note" x="' + (x + rw / 2) + '" y="' + (y + 0.08 + bw / 2 + 0.1) + '">полок ' + Math.round(bw * 1000) + ' мм</text>');
        parts.push('<rect class="dr-stove" x="' + (x + rw - 0.72) + '" y="' + (y + rh - 0.72) + '" width="0.6" height="0.6" rx="0.06"/>');
      }
      parts.push('<text class="dr-name' + (rw < 1.7 ? ' dr-sm' : '') + '" x="' + (x + rw / 2) + '" y="' + (y + rh / 2 + (/Парная/.test(name) ? 0.45 : 0)) + '">' + esc(name) + '</text>');
      parts.push('<text class="dr-area" x="' + (x + rw / 2) + '" y="' + (y + rh / 2 + (/Парная/.test(name) ? 0.82 : 0.37)) + '">' + fmt(rw * rh) + ' м²</text>');
    });
    // Наружные стены с толщиной, проём двери в первой комнате и окна.
    var first = size.plan[0];
    var doorX = first[1] + first[3] / 2 - 0.4;
    parts.push('<path class="dr-wall" fill-rule="evenodd" d="M' + (-WALL) + ' ' + (-WALL) + 'H' + (length + WALL) + 'V' + (depth + WALL) + 'H' + (-WALL) + 'Z M0 0V' + depth + 'H' + length + 'V0Z"/>');
    parts.push('<rect class="dr-gap" x="' + doorX + '" y="' + (depth - 0.01) + '" width="0.8" height="' + (WALL + 0.02) + '"/>');
    parts.push('<path class="dr-door" d="M' + doorX + ' ' + depth + 'A0.8 0.8 0 0 1 ' + (doorX + 0.8) + ' ' + (depth - 0.8) + 'M' + doorX + ' ' + depth + 'V' + (depth - 0.8) + '"/>');
    parts.push('<rect class="dr-window" x="' + (first[1] + 0.4) + '" y="' + (-WALL) + '" width="1.2" height="' + WALL + '"/>');
    if (length > 5) parts.push('<rect class="dr-window" x="' + (length - 1.8) + '" y="' + (-WALL) + '" width="0.9" height="' + WALL + '"/>');
    if (terraceDepth) parts.push('<g class="dr-terrace"><rect x="0" y="' + (depth + WALL) + '" width="' + length + '" height="' + terraceDepth + '"/><text class="dr-area" x="' + (length / 2) + '" y="' + (depth + WALL + terraceDepth / 2 + 0.12) + '">Терраса ' + fmt(opts.terraceM2 || 6) + ' м²</text></g>');
    var bottom = depth + WALL + terraceDepth;
    parts.push('<g class="dr-dims"><line x1="' + (-WALL) + '" y1="' + (-WALL - 0.45) + '" x2="' + (length + WALL) + '" y2="' + (-WALL - 0.45) + '"/><text x="' + (length / 2) + '" y="' + (-WALL - 0.58) + '">' + length + ' м</text><line x1="' + (-WALL - 0.45) + '" y1="' + (-WALL) + '" x2="' + (-WALL - 0.45) + '" y2="' + (depth + WALL) + '"/><text x="' + (-WALL - 0.6) + '" y="' + (depth / 2) + '" transform="rotate(-90 ' + (-WALL - 0.6) + ' ' + (depth / 2) + ')">' + depth + ' м</text></g>');
    var label = 'Чертёж бани ' + depth + ' × ' + length + ' м в плане: ' + size.rooms.join(', ') + '. Полок ' + Math.round(BENCH * 1000) + ' мм, печь, дверь и окна.';
    return '<svg class="bc-drawing" viewBox="' + (-WALL - pad) + ' ' + (-WALL - pad) + ' ' + (length + WALL * 2 + pad * 2) + ' ' + (bottom + WALL + pad * 2) + '" role="img" aria-label="' + esc(label) + '">' + parts.join('') + '</svg>';
  }

  /** Изометрический 3D-вид той же бани: стены, двускатная крыша, дверь, окна, терраса. */
  function modelSvg(size, opts) {
    if(size.layout && size.layout.grossDimensions) return moduleModelSvg(size,opts||{});
    opts = opts || {};
    var D = size.w, L = size.l, H = WALL_H, R = ROOF_RISE, T = opts.terrace ? Math.min(2.5, (opts.terraceM2 || 6) / L) : 0;
    var c = Math.cos(Math.PI / 6), s = Math.sin(Math.PI / 6);
    function p(x, y, z) { return [(x - y) * c, (x + y) * s - z]; }
    function poly(cls, pts) { return '<polygon class="' + cls + '" points="' + pts.map(function (q) { var v = p(q[0], q[1], q[2]); return v[0].toFixed(3) + ',' + v[1].toFixed(3); }).join(' ') + '"/>'; }
    var logs = /brus|brevno|klee/.test(opts.material || 'brus');
    var parts = [];
    // Терраса перед фасадом (сторона y = D).
    if (T) parts.push(poly('md-terrace', [[0, D, 0.15], [L, D, 0.15], [L, D + T, 0.15], [0, D + T, 0.15]]));
    // Фасад (y = D) и торец (x = L) с фронтоном.
    parts.push(poly('md-wall md-front', [[0, D, 0], [L, D, 0], [L, D, H], [0, D, H]]));
    parts.push(poly('md-wall md-side', [[L, 0, 0], [L, D, 0], [L, D, H], [L, D / 2, H + R], [L, 0, H]]));
    if (logs) for (var z = 0.3; z < H; z += 0.3) {
      var a = p(0, D, z), b = p(L, D, z), e = p(L, 0, z);
      parts.push('<path class="md-log" d="M' + a[0].toFixed(3) + ' ' + a[1].toFixed(3) + 'L' + b[0].toFixed(3) + ' ' + b[1].toFixed(3) + 'L' + e[0].toFixed(3) + ' ' + e[1].toFixed(3) + '"/>');
    }
    // Дверь и окна на фасаде, окно на торце.
    var first = size.plan[0], dx = first[1] + first[3] / 2 - 0.4;
    parts.push(poly('md-door', [[dx, D, 0], [dx + 0.8, D, 0], [dx + 0.8, D, 2.0], [dx, D, 2.0]]));
    parts.push(poly('md-window', [[Math.min(L - 1.6, dx + 1.4), D, 1.0], [Math.min(L - 0.4, dx + 2.6), D, 1.0], [Math.min(L - 0.4, dx + 2.6), D, 1.8], [Math.min(L - 1.6, dx + 1.4), D, 1.8]]));
    parts.push(poly('md-window', [[L, D * 0.3, 1.1], [L, D * 0.3 + 0.9, 1.1], [L, D * 0.3 + 0.9, 1.7], [L, D * 0.3, 1.7]]));
    // Крыша: ближний скат над фасадом, свес 0.3 м.
    var o = 0.3;
    parts.push(poly('md-roof', [[-o, D + o, H - 0.15], [L + o, D + o, H - 0.15], [L + o, D / 2, H + R], [-o, D / 2, H + R]]));
    parts.push(poly('md-roof md-roof-far', [[L + o, D / 2, H + R], [L + o, -o, H - 0.15], [L + o, D + o, H - 0.15]]));
    // Труба печи над парной.
    var steam = size.plan.filter(function (r) { return /Парная/.test(r[0]); })[0];
    if (steam) { var sx = steam[1] + steam[3] - 0.5, sy = Math.max(0.6, D / 2 - 0.6); parts.push(poly('md-chimney', [[sx, sy, H + R * 0.55], [sx + 0.3, sy, H + R * 0.55], [sx + 0.3, sy, H + R + 0.6], [sx, sy, H + R + 0.6]])); }
    // Подписи размеров.
    var f1 = p(0, D + T + 0.6, 0), f2 = p(L, D + T + 0.6, 0), s1 = p(L + 0.6, 0, 0), s2 = p(L + 0.6, D, 0);
    parts.push('<g class="md-dims"><line x1="' + f1[0].toFixed(3) + '" y1="' + f1[1].toFixed(3) + '" x2="' + f2[0].toFixed(3) + '" y2="' + f2[1].toFixed(3) + '"/><text x="' + ((f1[0] + f2[0]) / 2).toFixed(3) + '" y="' + ((f1[1] + f2[1]) / 2 + 0.55).toFixed(3) + '">' + L + ' м</text><line x1="' + s1[0].toFixed(3) + '" y1="' + s1[1].toFixed(3) + '" x2="' + s2[0].toFixed(3) + '" y2="' + s2[1].toFixed(3) + '"/><text x="' + ((s1[0] + s2[0]) / 2 + 0.5).toFixed(3) + '" y="' + ((s1[1] + s2[1]) / 2 + 0.3).toFixed(3) + '">' + D + ' м</text></g>');
    var minX = p(0, D + T + 1, 0)[0] - 1.2, maxX = p(L + 1.4, 0, 0)[0] + 1.2, minY = p(0, 0, H + R + 0.8)[1] - 0.4, maxY = p(L, D + T + 1.2, 0)[1] + 0.9;
    return '<svg class="bc-model" viewBox="' + minX.toFixed(2) + ' ' + minY.toFixed(2) + ' ' + (maxX - minX).toFixed(2) + ' ' + (maxY - minY).toFixed(2) + '" role="img" aria-label="' + esc('3D-вид бани ' + D + ' × ' + L + ' м: двускатная крыша, дверь, окна' + (T ? ', терраса' : '')) + '">' + parts.join('') + '</svg>';
  }

  var api = {drawingSvg: drawingSvg, modelSvg: modelSvg, BENCH: BENCH, WALL_H: WALL_H};
  if (typeof module === 'object' && module.exports) module.exports = api;
  else global.FitaparBathDrawing = api;
})(typeof window !== 'undefined' ? window : globalThis);
