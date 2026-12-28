/* AUREV · Catálogo — lee productos.csv y arma la página.
   No hace falta tocar este archivo para cambiar productos, fotos o precios. */
(function () {
  "use strict";

  var A = window.AJUSTES || {};
  var WA = String(A.whatsapp || "").replace(/\D/g, "");
  var $ = function (id) { return document.getElementById(id); };
  var ICONO_WA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19.5 L5.3 15.6 A8.2 8.2 0 1 1 8.6 18.6 Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9 10.2c.4 1.9 2.2 3.8 4.6 4.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  var ICONO_IZQ = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5 L8 12 L15 19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var ICONO_DER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5 L16 12 L9 19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var SIN_FOTO = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="#0e0c12"/>' +
    '<circle cx="200" cy="185" r="62" fill="none" stroke="#8c6a30" stroke-width="4"/>' +
    '<text x="200" y="300" text-anchor="middle" font-family="Helvetica,Arial,sans-serif" font-size="18" letter-spacing="4" fill="#8a8478">FOTO PENDIENTE</text></svg>');

  var precioCOP = (function () {
    try {
      var f = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", minimumFractionDigits: 0, maximumFractionDigits: 0 });
      return function (n) { return f.format(n); };
    } catch (e) {
      return function (n) { return "$ " + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "."); };
    }
  })();

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function sinTildes(s) {
    return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  }
  function slug(s) {
    return sinTildes(s).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }

  /* ---------- CSV ---------- */
  function leerCSV(texto) {
    texto = texto.replace(/^﻿/, "");
    var primera = texto.split(/\r?\n/).find(function (l) { return l.trim() && l.trim()[0] !== "#"; }) || "";
    var sep = primera.split(";").length > primera.split(",").length ? ";" : ",";
    var filas = [], fila = [], campo = "", comillas = false;
    for (var i = 0; i < texto.length; i++) {
      var c = texto[i];
      if (comillas) {
        if (c === '"') {
          if (texto[i + 1] === '"') { campo += '"'; i++; } else { comillas = false; }
        } else { campo += c; }
      } else if (c === '"') {
        comillas = true;
      } else if (c === sep) {
        fila.push(campo); campo = "";
      } else if (c === "\n" || c === "\r") {
        if (c === "\r" && texto[i + 1] === "\n") i++;
        fila.push(campo); filas.push(fila); fila = []; campo = "";
      } else { campo += c; }
    }
    if (campo !== "" || fila.length) { fila.push(campo); filas.push(fila); }
    return filas.filter(function (f) {
      return f.some(function (v) { return v.trim(); }) && String(f[0]).trim()[0] !== "#";
    });
  }

  var ALIAS = {
    codigo: ["codigo", "cod", "ref", "referencia"],
    nombre: ["nombre", "producto", "pieza"],
    categoria: ["categoria", "tipo"],
    precio: ["precio", "valor"],
    descripcion: ["descripcion", "detalle", "detalles"],
    fotos: ["fotos", "foto", "imagen", "imagenes"],
    estado: ["estado"],
    promo: ["promo", "promocion", "precio promo", "oferta"]
  };

  function aProductos(filas) {
    if (!filas.length) return [];
    var cab = filas[0].map(sinTildes);
    var idx = {};
    Object.keys(ALIAS).forEach(function (k) {
      idx[k] = cab.findIndex(function (h) { return ALIAS[k].indexOf(h) !== -1; });
    });
    if (idx.nombre === -1) throw new Error("A productos.csv le falta la columna «nombre» en la primera fila.");
    var usados = {};
    return filas.slice(1).map(function (f, n) {
      var v = function (k) { return idx[k] === -1 ? "" : String(f[idx[k]] || "").trim(); };
      var digitos = v("precio").replace(/[^\d]/g, "");
      var codigo = v("codigo") || "P" + (n + 1);
      var id = slug(codigo) || "p" + (n + 1);
      while (usados[id]) id += "-b";
      usados[id] = 1;
      return {
        id: id,
        codigo: codigo,
        nombre: v("nombre"),
        categoria: v("categoria") || "Otros",
        precio: digitos ? parseInt(digitos, 10) : null,
        promo: (function () {
          var d = v("promo").replace(/[^\d]/g, "");
          var n = d ? parseInt(d, 10) : null;
          return n && digitos && n < parseInt(digitos, 10) ? n : null;
        })(),
        descripcion: v("descripcion"),
        fotos: v("fotos").split(/[|,]/).map(function (s) { return s.trim(); }).filter(Boolean),
        estado: sinTildes(v("estado")) || "disponible"
      };
    }).filter(function (p) { return p.nombre && p.estado !== "oculto"; });
  }

  /* ---------- Fotos (tolera mayúsculas y extensiones distintas) ---------- */
  function candidatos(nombre) {
    if (/^https?:\/\//i.test(nombre)) return [nombre];
    var base = "fotos/" + nombre.replace(/^\.?\/?(fotos\/)?/i, "");
    var lista = [base];
    var minus = base.replace(/[^/]+$/, function (n) { return n.toLowerCase(); });
    if (lista.indexOf(minus) === -1) lista.push(minus);
    var m = base.match(/^(.*)\.([a-z0-9]{2,5})$/i);
    var raiz = m ? m[1] : base;
    ["jpg", "jpeg", "png", "webp", "JPG", "JPEG", "PNG"].forEach(function (e) {
      var u = raiz + "." + e;
      if (lista.indexOf(u) === -1) lista.push(u);
    });
    return lista.map(encodeURI);
  }
  function imgHTML(nombre, alt, extra) {
    if (!nombre) return '<img src="' + SIN_FOTO + '" alt="' + esc(alt) + '"' + (extra || "") + ">";
    var c = candidatos(nombre);
    return '<img src="' + esc(c[0]) + '" data-c="' + esc(JSON.stringify(c)) + '" data-i="0" alt="' + esc(alt) + '"' + (extra || "") + ">";
  }
  document.addEventListener("error", function (e) {
    var img = e.target;
    if (!img || img.tagName !== "IMG" || !img.dataset.c) return;
    var c = JSON.parse(img.dataset.c), i = +img.dataset.i + 1;
    if (i < c.length) { img.dataset.i = i; img.src = c[i]; }
    else { img.removeAttribute("data-c"); img.src = SIN_FOTO; }
  }, true);

  /* ---------- WhatsApp ---------- */
  function enlacePieza(p) {
    return location.href.split("#")[0] + "#" + p.id;
  }
  function textoPrecio(p) {
    if (p.promo != null) return precioCOP(p.promo) + " (promoción, antes " + precioCOP(p.precio) + ")";
    return p.precio != null ? precioCOP(p.precio) : "precio por confirmar";
  }
  function precioHTML(p) {
    if (p.promo != null) return '<s class="antes">' + esc(precioCOP(p.precio)) + '</s> <span class="promo">' + esc(precioCOP(p.promo)) + "</span>";
    return esc(p.precio != null ? precioCOP(p.precio) : "Precio por confirmar");
  }
  function llenar(plantilla, p) {
    return String(plantilla)
      .split("{producto}").join(p.nombre)
      .split("{codigo}").join(p.codigo)
      .split("{precio}").join(textoPrecio(p))
      .split("{enlace}").join(enlacePieza(p))
      .trim();
  }
  function waURL(texto) {
    return "https://wa.me/" + WA + "?text=" + encodeURIComponent(texto);
  }
  function waPieza(p) {
    var agotado = p.estado === "agotado";
    var plantilla = agotado
      ? (A.mensajeAgotado || "Hola, ¿cuándo vuelve a haber {producto}? {enlace}")
      : (A.mensaje || "Hola, me interesa {producto} ({codigo}) – {precio}. {enlace}");
    return waURL(llenar(plantilla, p));
  }

  /* ---------- Estado de la página ---------- */
  var productos = [];
  var categoria = "Todo";
  var busqueda = "";

  function categorias() {
    var vistas = [];
    productos.forEach(function (p) { if (vistas.indexOf(p.categoria) === -1) vistas.push(p.categoria); });
    return ["Todo"].concat(vistas);
  }

  /* Portada por secciones: con "Todo" y sin búsqueda se ven tarjetas de sección */
  function enPortada() { return categoria === "Todo" && !sinTildes(busqueda); }

  function tarjetaSeccion(c) {
    var lista = productos.filter(function (p) { return p.categoria === c; });
    var portada = lista.filter(function (p) { return p.fotos.length && p.estado !== "agotado"; })[0] || lista[0];
    var n = lista.length;
    return '<button type="button" class="seccion" data-cat="' + esc(c) + '">' +
      '<span class="seccion-foto">' + (portada && portada.fotos[0] ? imgHTML(portada.fotos[0], "", ' loading="lazy" decoding="async"') : "") + "</span>" +
      '<span class="seccion-info"><span class="seccion-nombre">' + esc(c) + '</span>' +
      '<span class="seccion-n">' + n + (n === 1 ? " pieza" : " piezas") + "</span></span></button>";
  }

  function irASeccion(c, sinHistorial) {
    categoria = c;
    if (!sinHistorial) {
      try {
        var url = location.pathname + (c === "Todo" ? "" : "?seccion=" + encodeURIComponent(c));
        history.pushState({ seccion: c }, "", url);
      } catch (e) { /* sin historial */ }
    }
    pintarChips(); pintar();
    var filtros = document.querySelector(".filtros"), conteo = $("conteo");
    var alto = filtros ? filtros.offsetHeight : 0;
    var y = conteo.getBoundingClientRect().top + window.pageYOffset - alto - 12;
    if (window.pageYOffset > y) window.scrollTo(0, y);
    var chip = document.querySelector('.chip[aria-pressed="true"]');
    if (chip && chip.scrollIntoView) chip.scrollIntoView({ block: "nearest", inline: "center" });
  }

  function seccionDeURL() {
    var m = /[?&]seccion=([^&#]*)/.exec(location.search);
    var c = m ? decodeURIComponent(m[1].replace(/\+/g, " ")) : "Todo";
    return categorias().indexOf(c) === -1 ? "Todo" : c;
  }

  function pintarChips() {
    var cats = categorias();
    $("chips").innerHTML = cats.map(function (c) {
      return '<button type="button" class="chip" data-cat="' + esc(c) + '" aria-pressed="' + (c === categoria) + '">' + esc(c === "Todo" ? "Secciones" : c) + "</button>";
    }).join("");
  }

  function visibles() {
    var q = sinTildes(busqueda);
    return productos.filter(function (p) {
      if (categoria !== "Todo" && p.categoria !== categoria) return false;
      if (!q) return true;
      return sinTildes([p.nombre, p.descripcion, p.categoria, p.codigo].join(" ")).indexOf(q) !== -1;
    });
  }

  function tarjeta(p) {
    var agotado = p.estado === "agotado";
    var sello = p.promo != null && p.estado !== "agotado" ? '<span class="sello promo">Promoción</span>'
      : p.estado === "nuevo" ? '<span class="sello nuevo">Nuevo</span>'
      : agotado ? '<span class="sello agotado">Agotado</span>' : "";
    var varias = p.fotos.length > 1;
    var mas = varias ? '<span class="mas-fotos">1/' + p.fotos.length + "</span>" : "";
    var flechas = varias
      ? '<button type="button" class="flecha flecha-izq" data-paso="-1" aria-label="Foto anterior de ' + esc(p.nombre) + '">' + ICONO_IZQ + "</button>" +
        '<button type="button" class="flecha flecha-der" data-paso="1" aria-label="Foto siguiente de ' + esc(p.nombre) + '">' + ICONO_DER + "</button>"
      : "";
    var precio = p.precio != null
      ? '<p class="precio">' + precioHTML(p) + "</p>"
      : '<p class="precio consultar">Consultar precio</p>';
    var boton = agotado
      ? '<a class="btn-wa apagado" href="' + esc(waPieza(p)) + '" target="_blank" rel="noopener">' + ICONO_WA + '<span>Avísame<span class="solo-ancho"> cuando llegue</span></span></a>'
      : '<a class="btn-wa" href="' + esc(waPieza(p)) + '" target="_blank" rel="noopener">' + ICONO_WA + '<span>Pedir<span class="solo-ancho"> por WhatsApp</span></span></a>';
    return '<article class="pieza' + (agotado ? " es-agotado" : "") + '">' +
      '<div class="pieza-marco' + (varias ? " con-flechas" : "") + '" data-pieza="' + esc(p.id) + '" data-n="0">' +
      '<button type="button" class="pieza-foto" data-abrir="' + esc(p.id) + '" aria-label="Ver ' + esc(p.nombre) + '">' +
      imgHTML(p.fotos[0], p.nombre, ' loading="lazy" decoding="async"') + sello + mas + "</button>" + flechas + "</div>" +
      '<div class="pieza-info"><p class="eyebrow">' + esc(p.categoria) + "</p>" +
      '<h3><button type="button" data-abrir="' + esc(p.id) + '">' + esc(p.nombre) + "</button></h3>" +
      (p.descripcion ? '<p class="pieza-desc">' + esc(p.descripcion) + "</p>" : "") +
      precio + boton + "</div></article>";
  }

  function pintar() {
    var rej = $("rejilla");
    if (enPortada()) {
      var cats = categorias().slice(1);
      rej.className = "rejilla rejilla-secciones";
      rej.innerHTML = cats.map(tarjetaSeccion).join("");
      $("conteo").innerHTML = cats.length + " secciones · " + productos.length + " piezas · <span class=\"conteo-ayuda\">Toca una sección</span>";
      $("vacio").hidden = true;
      return;
    }
    rej.className = "rejilla";
    var lista = visibles();
    $("rejilla").innerHTML = lista.map(tarjeta).join("");
    var n = lista.length;
    $("conteo").innerHTML = (categoria !== "Todo" || busqueda ? '<button type="button" class="volver" data-cat="Todo">← Secciones</button>' : "") +
      '<span>' + n + (n === 1 ? " pieza" : " piezas") + (categoria !== "Todo" ? " · " + esc(categoria) : "") + "</span>";
    var vacio = $("vacio");
    if (!n && productos.length) {
      vacio.innerHTML = "<strong>No hay piezas con esa búsqueda</strong><span>Prueba con otra palabra o mira todo el catálogo.</span>" +
        '<button type="button" class="btn-sec" id="limpiar">Ver todo</button>';
      vacio.hidden = false;
    } else {
      vacio.hidden = true;
    }
  }

  function error(msg) {
    $("rejilla").innerHTML = "";
    $("conteo").textContent = "";
    var v = $("vacio");
    v.innerHTML = "<strong>No se pudo cargar el catálogo</strong><span>" + msg + "</span>";
    v.hidden = false;
  }

  /* ---------- Ficha de detalle ---------- */
  var dlg = $("detalle");
  var actual = null;
  var fotoActual = 0;

  function verFoto(i) {
    if (!actual) return;
    fotoActual = i;
    var cont = $("d-img").parentNode;
    cont.innerHTML = imgHTML(actual.fotos[i], actual.nombre, ' id="d-img"');
    Array.prototype.forEach.call($("d-miniaturas").children, function (b, j) {
      b.setAttribute("aria-current", String(j === i));
    });
    pintarFlecha($("d-ant"), -1);
    pintarFlecha($("d-sig"), 1);
  }

  /* Flechas de la ficha: primero las fotos de la pieza y después la pieza vecina */
  function vecina(paso) {
    var lista = enPortada() ? [] : visibles();
    if (lista.indexOf(actual) === -1) {
      lista = productos.filter(function (p) { return p.categoria === actual.categoria; });
    }
    return lista[lista.indexOf(actual) + paso];
  }
  function hayFoto(paso) {
    var i = fotoActual + paso;
    return i >= 0 && i < actual.fotos.length;
  }
  function pintarFlecha(boton, paso) {
    var foto = hayFoto(paso);
    boton.hidden = !foto && !vecina(paso);
    boton.setAttribute("aria-label", (foto ? "Foto " : "Pieza ") + (paso > 0 ? "siguiente" : "anterior"));
  }
  function mover(paso) {
    if (!actual) return;
    if (hayFoto(paso)) { verFoto(fotoActual + paso); return; }
    var p = vecina(paso);
    if (!p) return;
    abrir(p.id, true);
    if (paso < 0 && p.fotos.length > 1) verFoto(p.fotos.length - 1);
    dlg.scrollTop = 0;
    try { history.replaceState(history.state, "", "#" + p.id); } catch (e) { /* sin historial */ }
  }

  /* Flechas de la tarjeta: solo las fotos de esa pieza, en círculo */
  function moverTarjeta(marco, paso) {
    var p = productos.find(function (x) { return x.id === marco.dataset.pieza; });
    if (!p || p.fotos.length < 2) return;
    var n = (+marco.dataset.n + paso + p.fotos.length) % p.fotos.length;
    marco.dataset.n = n;
    marco.querySelector("img").outerHTML = imgHTML(p.fotos[n], p.nombre);
    marco.querySelector(".mas-fotos").textContent = (n + 1) + "/" + p.fotos.length;
  }

  /* Deslizar con el dedo hacia los lados */
  function alDeslizar(zona, selector, accion) {
    var inicio = null;
    zona.addEventListener("touchstart", function (e) {
      var el = e.touches.length === 1 && e.target.closest(selector);
      inicio = el ? { el: el, x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
    }, { passive: true });
    zona.addEventListener("touchmove", function (e) {
      if (!inicio || !e.cancelable) return;
      var dx = e.touches[0].clientX - inicio.x, dy = e.touches[0].clientY - inicio.y;
      if (e.touches.length === 1 && Math.abs(dx) > Math.abs(dy)) e.preventDefault();   // de lado: no mover la página
    }, { passive: false });
    zona.addEventListener("touchend", function (e) {
      if (!inicio) return;
      var t = e.changedTouches[0], dx = t.clientX - inicio.x, dy = t.clientY - inicio.y, el = inicio.el;
      inicio = null;
      if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      if (e.cancelable) e.preventDefault();   // que el deslizamiento no cuente como toque
      accion(dx < 0 ? 1 : -1, el);
    });
    zona.addEventListener("touchcancel", function () { inicio = null; });
  }

  function abrir(id, desdeHash) {
    var p = productos.find(function (x) { return x.id === id; });
    if (!p) return;
    actual = p;
    $("d-cat").textContent = p.categoria + (p.estado === "agotado" ? " · Agotado" : p.estado === "nuevo" ? " · Nuevo" : "");
    $("d-nombre").textContent = p.nombre;
    $("d-precio").innerHTML = precioHTML(p);
    $("d-precio").className = "precio grande" + (p.precio == null ? " consultar" : "");
    $("d-desc").textContent = p.descripcion;
    $("d-cod").textContent = "Código " + p.codigo;
    var wa = $("d-wa");
    wa.href = waPieza(p);
    wa.className = "btn-wa" + (p.estado === "agotado" ? " apagado" : "");
    wa.innerHTML = ICONO_WA + "<span>" + (p.estado === "agotado" ? "Avísame cuando llegue" : "Pedir por WhatsApp") + "</span>";
    $("d-miniaturas").innerHTML = p.fotos.length > 1 ? p.fotos.map(function (f, i) {
      return '<button type="button" data-foto="' + i + '" aria-label="Foto ' + (i + 1) + '">' + imgHTML(f, "") + "</button>";
    }).join("") : "";
    $("d-enlace").hidden = true;
    $("d-copiar").textContent = "Copiar enlace de esta pieza";
    verFoto(0);
    if (!dlg.open) {
      if (typeof dlg.showModal === "function") dlg.showModal(); else dlg.setAttribute("open", "");
    }
    if (!desdeHash && location.hash !== "#" + p.id) {
      try {
        if (empujado) history.replaceState(null, "", "#" + p.id);
        else { history.pushState(null, "", "#" + p.id); empujado = true; }
      } catch (e) { /* sin historial */ }
    }
  }

  var empujado = false;
  function cerrar() {
    if (dlg.open) { if (typeof dlg.close === "function") dlg.close(); else { dlg.removeAttribute("open"); alCerrar(); } }
  }
  function alCerrar() {
    actual = null;
    try {
      if (empujado) { empujado = false; history.back(); }
      else if (location.hash) history.replaceState(null, "", location.href.split("#")[0]);
    } catch (e) { /* nada */ }
  }
  dlg.addEventListener("close", alCerrar);
  dlg.addEventListener("click", function (e) {
    if (e.target === dlg) { cerrar(); return; }
    var b = e.target.closest("[data-foto]");
    if (b) { verFoto(+b.dataset.foto); return; }
    var f = e.target.closest("[data-paso]");
    if (f) mover(+f.dataset.paso);
  });
  $("d-ant").innerHTML = ICONO_IZQ;
  $("d-sig").innerHTML = ICONO_DER;
  dlg.addEventListener("keydown", function (e) {
    if (e.target.tagName === "INPUT" || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "ArrowRight") mover(1);
    else if (e.key === "ArrowLeft") mover(-1);
  });
  alDeslizar($("d-marco"), "#d-marco", mover);
  alDeslizar($("rejilla"), ".con-flechas", function (paso, marco) { moverTarjeta(marco, paso); });
  $("d-cerrar").addEventListener("click", cerrar);
  $("d-copiar").addEventListener("click", function () {
    if (!actual) return;
    var url = enlacePieza(actual), boton = this, campo = $("d-enlace");
    var mostrar = function () { campo.value = url; campo.hidden = false; campo.select(); boton.textContent = "Copia el enlace de abajo"; };
    try {
      navigator.clipboard.writeText(url).then(function () { boton.textContent = "Enlace copiado"; }, mostrar);
    } catch (e) { mostrar(); }
  });
  window.addEventListener("popstate", function () {
    var c = seccionDeURL();
    if (c !== categoria) { categoria = c; pintarChips(); pintar(); }
  });
  window.addEventListener("hashchange", function () {
    var id = location.hash.slice(1);
    if (id) abrir(id, true); else { empujado = false; cerrar(); }
  });

  /* ---------- Eventos ---------- */
  document.addEventListener("click", function (e) {
    var f = e.target.closest(".pieza-marco [data-paso]");
    if (f) { moverTarjeta(f.parentNode, +f.dataset.paso); return; }
    var a = e.target.closest("[data-abrir]");
    if (a) {
      abrir(a.dataset.abrir);
      var marco = a.closest(".pieza-marco");
      if (marco && +marco.dataset.n) verFoto(+marco.dataset.n);   // abre en la foto que se estaba viendo
      return;
    }
    var c = e.target.closest("[data-cat]");
    if (c) {
      if (c.dataset.cat === "Todo" && busqueda) { busqueda = ""; $("q").value = ""; }
      irASeccion(c.dataset.cat); return;
    }
    if (e.target.id === "limpiar") { busqueda = ""; $("q").value = ""; irASeccion("Todo"); }
  });
  $("q").addEventListener("input", function () { busqueda = this.value; pintar(); });

  /* ---------- Marca, pie, botón flotante ---------- */
  $("flotante").href = waURL(A.mensajeGeneral || "Hola AUREV, vi el catálogo.");
  $("pie-wa").textContent = A.whatsappVisible || ("+" + WA);
  $("pie-texto").textContent = A.piePagina || "";
  $("anio").textContent = new Date().getFullYear();
  $("red-wa").href = $("flotante").href;
  var ig = String(A.instagram || "").replace(/^@/, "").trim();
  if (ig) {
    var urlIG = "https://www.instagram.com/" + encodeURIComponent(ig) + "/";
    $("pie-ig").hidden = false;
    $("pie-ig-link").href = urlIG;
    $("pie-ig-link").textContent = "@" + ig;
    $("red-ig").href = urlIG;
    $("red-ig").hidden = false;
  }
  var tt = String(A.tiktok || "").replace(/^@/, "").trim();
  if (tt) {
    var urlTT = "https://www.tiktok.com/@" + encodeURIComponent(tt);
    $("pie-tt").hidden = false;
    $("pie-tt-link").href = urlTT;
    $("pie-tt-link").textContent = "@" + tt;
    $("red-tt").href = urlTT;
    $("red-tt").hidden = false;
  }
  $("ir-catalogo").addEventListener("click", function (e) {
    e.preventDefault();
    var destino = document.querySelector(".filtros");
    var quieto = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    destino.scrollIntoView({ behavior: quieto ? "auto" : "smooth", block: "start" });
  });

  /* ---------- Cielo estrellado (estrellas que brillan, avanzan despacio y estrellas fugaces) ---------- */
  (function () {
    var cv = $("estrellas");
    if (!cv || !cv.getContext) return;
    var ctx = cv.getContext("2d");
    var quieto = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var w = 0, h = 0, dpr = 1, estrellas = [], fugaz = null, proxFugaz = 4000, antes = 0;

    // Halo dorado precalculado (más liviano que dibujar sombras en cada cuadro)
    var halo = document.createElement("canvas");
    halo.width = halo.height = 64;
    var hc = halo.getContext("2d");
    var g = hc.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,240,205,0.9)");
    g.addColorStop(0.25, "rgba(243,220,164,0.35)");
    g.addColorStop(1, "rgba(243,220,164,0)");
    hc.fillStyle = g;
    hc.fillRect(0, 0, 64, 64);

    function crear() {
      var n = Math.min(650, Math.round(w * h / 2300));
      estrellas = [];
      for (var i = 0; i < n; i++) {
        var capa = Math.random();
        var r = Math.pow(Math.random(), 3) * 1.5 + 0.3;
        estrellas.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: r,
          a: 0.35 + Math.random() * 0.65,
          vel: 0.6 + Math.random() * 2.2,          // velocidad del brillo
          fase: Math.random() * 6.283,
          v: 2 + capa * capa * 12,                 // px por segundo: las grandes avanzan más rápido
          oro: Math.random() < 0.2,
          destello: r > 1.35
        });
      }
    }

    function medir() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = Math.max(window.innerHeight, (window.screen && screen.height) || 0);
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      cv.style.width = w + "px";
      cv.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      crear();
    }

    function dibujar(t, dt) {
      ctx.clearRect(0, 0, w, h);
      var seg = t / 1000;
      for (var i = 0; i < estrellas.length; i++) {
        var s = estrellas[i];
        if (dt) {
          s.y += s.v * dt;
          s.x += s.v * 0.3 * dt;
          if (s.y > h + 4) { s.y = -4; s.x = Math.random() * w; }
          if (s.x > w + 4) { s.x = -4; }
        }
        var brillo = quieto ? s.a : s.a * (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(seg * s.vel + s.fase)));
        ctx.globalAlpha = brillo;
        ctx.fillStyle = s.oro ? "#f3dca4" : "#ece6da";
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, 6.2832);
        ctx.fill();
        if (s.destello) {
          var t2 = s.r * 9 * brillo;
          ctx.globalAlpha = brillo * 0.55;
          ctx.drawImage(halo, s.x - t2, s.y - t2, t2 * 2, t2 * 2);
          ctx.globalAlpha = brillo * 0.5;
          ctx.strokeStyle = "#f3dca4";
          ctx.lineWidth = 0.6;
          ctx.beginPath();
          ctx.moveTo(s.x - t2, s.y); ctx.lineTo(s.x + t2, s.y);
          ctx.moveTo(s.x, s.y - t2); ctx.lineTo(s.x, s.y + t2);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }

    function dibujarFugaz(dt) {
      if (!fugaz) return;
      fugaz.vida += dt;
      fugaz.x += fugaz.vx * dt;
      fugaz.y += fugaz.vy * dt;
      var p = fugaz.vida / fugaz.dura;
      if (p >= 1) { fugaz = null; return; }
      var op = Math.sin(p * Math.PI);
      var largo = 120;
      var tx = fugaz.x - fugaz.vx / fugaz.rapidez * largo, ty = fugaz.y - fugaz.vy / fugaz.rapidez * largo;
      var lg = ctx.createLinearGradient(fugaz.x, fugaz.y, tx, ty);
      lg.addColorStop(0, "rgba(255,240,205," + (0.95 * op) + ")");
      lg.addColorStop(1, "rgba(243,220,164,0)");
      ctx.strokeStyle = lg;
      ctx.lineWidth = 1.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(fugaz.x, fugaz.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
    }

    function cuadro(t) {
      var dt = antes ? Math.min((t - antes) / 1000, 0.05) : 0;
      antes = t;
      dibujar(t, dt);
      proxFugaz -= dt * 1000;
      if (!fugaz && proxFugaz <= 0) {
        var ang = (25 + Math.random() * 20) * Math.PI / 180, rap = 520 + Math.random() * 260;
        fugaz = { x: Math.random() * w * 0.7, y: Math.random() * h * 0.35, vx: Math.cos(ang) * rap, vy: Math.sin(ang) * rap, rapidez: rap, vida: 0, dura: 0.9 + Math.random() * 0.5 };
        proxFugaz = 6000 + Math.random() * 9000;
      }
      dibujarFugaz(dt);
      requestAnimationFrame(cuadro);
    }

    var ultimoAncho = 0, espera;
    window.addEventListener("resize", function () {
      if (window.innerWidth === ultimoAncho) return;
      clearTimeout(espera);
      espera = setTimeout(function () { ultimoAncho = window.innerWidth; medir(); if (quieto) dibujar(0, 0); }, 150);
    });
    ultimoAncho = window.innerWidth;
    medir();
    if (quieto) dibujar(0, 0); else requestAnimationFrame(cuadro);
  })();

  /* ---------- Carga de productos ---------- */
  function iniciar(texto) {
    try {
      productos = aProductos(leerCSV(texto));
    } catch (e) {
      error(esc(e.message));
      return;
    }
    if (!productos.length) {
      error("El archivo <code>productos.csv</code> no tiene productos. Agrega una fila por producto debajo de los títulos.");
      return;
    }
    categoria = seccionDeURL();
    pintarChips();
    pintar();
    var id = location.hash.slice(1);
    if (id) abrir(id, true);
  }

  if (window.PRODUCTOS_CSV) { iniciar(window.PRODUCTOS_CSV); return; }

  fetch("productos.csv", { cache: "no-cache" })
    .then(function (r) {
      if (!r.ok) throw new Error("http " + r.status);
      return r.arrayBuffer();
    })
    .then(function (buf) {
      var texto;
      try { texto = new TextDecoder("utf-8", { fatal: true }).decode(buf); }
      catch (e) { texto = new TextDecoder("windows-1252").decode(buf); }
      iniciar(texto);
    })
    .catch(function () {
      error(location.protocol === "file:"
        ? "Abriste el archivo directo desde el computador. El catálogo funciona cuando está publicado en internet (GitHub o Cloudflare)."
        : "No se encontró <code>productos.csv</code>. Revisa que el archivo esté en la carpeta principal y se llame exactamente así.");
    });
})();
