/* TEMA NAVIDEÑO (temporada). Para quitarlo: borra en index.html las 2 líneas marcadas "NAVIDAD". */
(function () {
  var marca = document.querySelector(".marca");
  if (marca) {
    var g = document.createElement("div");
    g.className = "nav-guirnalda";
    g.setAttribute("aria-hidden", "true");
    var colores = ["r", "d", "v"];
    var n = Math.ceil(Math.max(window.innerWidth, 1200) / 30);
    for (var i = 0; i < n; i++) {
      var b = document.createElement("i");
      b.className = colores[i % 3];
      var x = i * 30 + 15;
      var t = (x % 60) / 60;              // posición dentro de la curva
      b.style.left = x + "px";
      b.style.top = (5 + 16 * (1 - Math.pow(2 * t - 1, 2)) * 0.5 + 3) + "px";
      b.style.animationDelay = (i % 5) * 0.45 + "s";
      g.appendChild(b);
    }
    marca.insertBefore(g, marca.firstChild);
    var pino = document.createElement("div");
    pino.className = "nav-pino"; pino.setAttribute("aria-hidden", "true");
    g.parentNode.insertBefore(pino, g.nextSibling);
    var pie = document.querySelector(".pie");
    if (pie) { var p2 = pino.cloneNode(); pie.insertBefore(p2, pie.firstChild); }
    [["roja", "6%", 70, 30, 0], ["oro", "16%", 120, 22, 1.2], ["verde", "84%", 100, 26, .6], ["roja", "93%", 160, 30, 1.8]].forEach(function (b) {
      var c = document.createElement("span");
      c.className = "nav-colgante " + b[0]; c.setAttribute("aria-hidden", "true");
      c.style.left = b[1]; c.style.height = b[2] + "px";
      c.style.setProperty("--t", b[3] + "px"); c.style.animationDelay = -b[4] + "s";
      marca.appendChild(c);
    });

    var lema = document.querySelector(".lema");
    if (lema) {
      var s = document.createElement("p");
      s.className = "nav-saludo";
      var estrella = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 L14.2 9.8 L22 12 L14.2 14.2 L12 22 L9.8 14.2 L2 12 L9.8 9.8 Z" fill="currentColor"/></svg>';
      s.innerHTML = estrella + '<span>Feliz Navidad <span class="sv" lang="sv">· God Jul</span></span>' + estrella;
      lema.parentNode.insertBefore(s, lema);
      var cinta = document.createElement("p");
      cinta.className = "nav-cinta";
      cinta.textContent = "Regala AUREV esta Navidad";
      lema.parentNode.insertBefore(cinta, lema);
    }
  }

  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var cv = document.createElement("canvas");
  cv.id = "nav-nieve";
  cv.setAttribute("aria-hidden", "true");
  var cielo = document.querySelector(".cielo");
  if (cielo && cielo.nextSibling) document.body.insertBefore(cv, cielo.nextSibling); else document.body.appendChild(cv);
  var ctx = cv.getContext("2d");
  var w, h, dpr, copos = [];
  function medir() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth; h = window.innerHeight;
    cv.width = w * dpr; cv.height = h * dpr;
    cv.style.width = w + "px"; cv.style.height = h + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var cuantos = Math.round(Math.min(150, w * h / 8000));
    copos = [];
    for (var i = 0; i < cuantos; i++) copos.push(nuevo(true));
  }
  function nuevo(cualquierY) {
    var r = Math.random() * 2.4 + 1;
    return { x: Math.random() * w, y: cualquierY ? Math.random() * h : -5, r: r,
             v: 12 + r * 14, f: Math.random() * Math.PI * 2, a: 0.35 + Math.random() * 0.5,
             oro: Math.random() < 0.3 };
  }
  var antes = 0;
  function cuadro(t) {
    var dt = Math.min((t - antes) / 1000 || 0, 0.05); antes = t;
    ctx.clearRect(0, 0, w, h);
    for (var i = 0; i < copos.length; i++) {
      var c = copos[i];
      c.y += c.v * dt; c.f += dt * 0.8; c.x += Math.sin(c.f) * 8 * dt;
      if (c.y > h + 5) copos[i] = c = nuevo(false);
      ctx.globalAlpha = c.a;
      ctx.fillStyle = c.oro ? "#f3dca4" : "#ffffff";
      ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill();
    }
    requestAnimationFrame(cuadro);
  }
  medir();
  window.addEventListener("resize", medir);
  requestAnimationFrame(cuadro);
})();
