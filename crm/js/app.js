/* CRM de Vitrina Digital: datos de la hoja de Google + oficina animada con la actividad real de los agentes. */
(function () {
  "use strict";
  var CFG = window.CRM_CONFIG || {};

  /* ---------- Departamentos ---------- */
  var DEPS = {
    marketing:    { nombre: "Marketing",        agente: "Prospector",     rol: "Busca negocios por provincias", color: "#C2501B", fila: 1, col: 1 },
    direccion:    { nombre: "Dirección",        agente: "Líder",          rol: "Coordina, decide e informa",    color: "#263D26", fila: 1, col: 2 },
    ventas:       { nombre: "Ventas",           agente: "Comercial",      rol: "Guiones, mensajes y propuestas", color: "#2D3E79", fila: 1, col: 3 },
    calidad:      { nombre: "Diseño y calidad", agente: "Codex",          rol: "Revisa diseño, seguridad y viabilidad; crea imágenes", color: "#0E7C7B", fila: 2, col: 1 },
    organizacion: { nombre: "Organización",     agente: "Operaciones",    rol: "CRM, agenda y base de datos",   color: "#A8700F", fila: 2, col: 2 },
    desarrollo:   { nombre: "Desarrollo",       agente: "Producto final", rol: "Construye webs, CRM y cartas QR", color: "#6B4FA0", fila: 2, col: 3 }
  };
  var ORDEN_ESTADOS = ["NUEVO", "CUALIFICADO", "CONTACTADO", "RESPONDIÓ", "REUNIÓN", "PROPUESTA", "GANADO", "EN_PRODUCCIÓN", "ENTREGADO", "PERDIDO", "DESCARTADO", "NO_CONTACTAR"];
  var PESTANAS = ["Negocios", "Llamadas", "Reuniones", "Pedidos", "Informes", "Actividad"];

  var datos = {}, cabeceras = {}, demo = false, vistos = {}, cola = [], reproduciendo = false;
  var temporizadores = [];

  /* ---------- Utilidades ---------- */
  function $(id) { return document.getElementById(id); }
  function h(tag, attrs, hijos) {
    var el = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "texto") el.textContent = attrs[k];
      else if (k === "clase") el.className = attrs[k];
      else if (k.slice(0, 2) === "on") el.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== undefined && attrs[k] !== null && attrs[k] !== false) el.setAttribute(k, attrs[k]);
    });
    (hijos || []).forEach(function (c) { if (c) el.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return el;
  }
  function vaciar(el) { while (el.firstChild) el.removeChild(el.firstChild); }
  function letra(i) { var s = ""; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  function aviso(texto, error) {
    var a = $("aviso"); a.textContent = texto; a.className = "aviso-flotante" + (error ? " aviso-flotante--error" : ""); a.hidden = false;
    clearTimeout(aviso.t); aviso.t = setTimeout(function () { a.hidden = true; }, 3200);
  }
  function fecha(s) { var d = new Date(s); return isNaN(d) ? null : d; }
  function hace(s) {
    var d = fecha(s); if (!d) return s || "";
    var min = Math.round((Date.now() - d) / 60000);
    if (min < 1) return "ahora"; if (min < 60) return "hace " + min + " min";
    var horas = Math.round(min / 60); if (horas < 24) return "hace " + horas + " h";
    var dias = Math.round(horas / 24); return dias === 1 ? "ayer" : "hace " + dias + " días";
  }
  function horaCorta(s) { var d = fecha(s); return d ? d.toLocaleString("es-ES", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : s; }
  function valor(o, nombre) { // busca una columna ignorando el sufijo " (dueño)"
    if (!o) return "";
    if (o[nombre] !== undefined) return o[nombre];
    var k = Object.keys(o).find(function (c) { return c.replace(/\s*\(dueño\)\s*$/, "") === nombre; });
    return k ? o[k] : "";
  }

  /* ---------- Carga de datos ---------- */
  function convertir(nombre, filas) {
    var cab = (filas[0] || []).map(String);
    cabeceras[nombre] = cab;
    return filas.slice(1).map(function (f, i) {
      var o = { _fila: i + 2 };
      cab.forEach(function (c, j) { o[c] = f[j] !== undefined ? String(f[j]) : ""; });
      return o;
    }).filter(function (o) { return cab.some(function (c) { return o[c] !== ""; }); });
  }

  function cargarTodo() {
    if (demo) { pintarTodo(); return Promise.resolve(); }
    marcarSync("Sincronizando…");
    return Google.leer(PESTANAS.map(function (p) { return p + "!A1:Z2000"; })).then(function (rangos) {
      rangos.forEach(function (r, i) { datos[PESTANAS[i]] = convertir(PESTANAS[i], r.values || []); });
      var nuevos = registrarActividad(datos.Actividad, true);
      pintarTodo();
      marcarSync("Sincronizado " + new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }), true);
      return nuevos;
    }).catch(errorSync);
  }

  function cargarActividad() {
    if (demo) return;
    Google.leer(["Actividad!A1:Z2000"]).then(function (r) {
      datos.Actividad = convertir("Actividad", r[0].values || []);
      var nuevos = registrarActividad(datos.Actividad, false);
      if (nuevos.length) { pintarFeed(); pintarKpis(); encolar(nuevos); }
      marcarSync("Sincronizado " + new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }), true);
    }).catch(errorSync);
  }

  function registrarActividad(lista, inicial) {
    var nuevos = [];
    (lista || []).forEach(function (e) { if (!vistos[e.id]) { vistos[e.id] = true; if (!inicial) nuevos.push(e); } });
    return nuevos;
  }

  function errorSync(err) {
    marcarSync("Sin conexión con la hoja", false, true);
    if (err && err.message === "sesion_caducada") aviso("La sesión ha caducado. Vuelve a entrar.", true);
    else aviso("No se pudo leer la hoja: " + (err && err.message || "error"), true);
  }
  function marcarSync(texto, ok, error) {
    $("sync-texto").textContent = texto;
    $("sync").className = "sync" + (ok ? " sync--ok" : "") + (error ? " sync--error" : "");
  }

  function guardar(pestana, item, columna, nuevo) {
    var cab = cabeceras[pestana] || [];
    var idx = cab.findIndex(function (c) { return c === columna || c.replace(/\s*\(dueño\)\s*$/, "") === columna; });
    if (idx < 0) { aviso("No existe la columna " + columna, true); return; }
    var anterior = item[cab[idx]];
    item[cab[idx]] = nuevo;
    if (demo) { aviso("Modo ejemplo: el cambio no se guarda."); pintarKpis(); return; }
    Google.escribir(pestana + "!" + letra(idx) + item._fila, nuevo).then(function () {
      aviso("Guardado en tu hoja");
      pintarKpis();
    }).catch(function (e) { item[cab[idx]] = anterior; aviso("No se pudo guardar: " + e.message, true); });
  }

  /* ---------- KPIs ---------- */
  function pendientes() { return (datos.Llamadas || []).filter(function (l) { return !valor(l, "resultado"); }); }
  function pintarKpis() {
    var neg = datos.Negocios || [], ped = datos.Pedidos || [];
    var cual = neg.filter(function (n) { return n.estado === "CUALIFICADO"; }).length;
    var curso = ped.filter(function (p) { return /^si$/i.test(valor(p, "OK")) && !/entregad/i.test(p["estado_producción"] || ""); }).length;
    var zona = "—";
    (datos.Actividad || []).slice().reverse().some(function (e) {
      var m = /Asigna zona/i.test(e.accion) && (e.detalle || "").split("·")[0].trim();
      if (m) zona = m; return !!m;
    });
    var k = $("kpis"); vaciar(k);
    [["Negocios", neg.length], ["Cualificados", cual], ["Llamadas pendientes", pendientes().length],
     ["Reuniones", (datos.Reuniones || []).length], ["Pedidos en curso", curso], ["Última zona", zona]].forEach(function (x) {
      k.appendChild(h("div", { clase: "kpi" }, [h("span", { clase: "kpi__valor", texto: String(x[1]) }), h("span", { clase: "kpi__nombre", texto: x[0] })]));
    });
    var n = pendientes().length; $("insignia-llamadas").textContent = n ? String(n) : "";
  }

  /* ---------- Oficina ---------- */
  var salas = {};
  function construirPlanta() {
    var planta = $("planta");
    Object.keys(DEPS).forEach(function (clave) {
      var d = DEPS[clave];
      var bocadillo = h("p", { clase: "bocadillo" });
      var sala = h("article", { clase: "sala", "data-dep": clave, style: "--dep:" + d.color + ";grid-row:" + d.fila + ";grid-column:" + d.col }, [
        h("header", { clase: "sala__cabecera" }, [h("span", { clase: "sala__dep", texto: d.nombre }), h("span", { clase: "sala__luz", "aria-hidden": "true" })]),
        h("div", { clase: "sala__escena", "aria-hidden": "true" }, [escenaSVG(d)]),
        bocadillo,
        h("div", { clase: "sala__pie" }, [
          h("p", { clase: "sala__agente", texto: d.agente }),
          h("p", { clase: "sala__rol", texto: d.rol }),
          h("p", { clase: "sala__ultima", texto: "Sin actividad todavía" })
        ])
      ]);
      salas[clave] = sala;
      planta.appendChild(sala);
    });
    window.addEventListener("resize", dibujarPasillos);
    setTimeout(dibujarPasillos, 50);
  }

  function escenaSVG(d) {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 200 110");
    svg.innerHTML =
      '<rect x="0" y="86" width="200" height="24" fill="rgba(0,0,0,.04)"/>' +
      '<rect class="mesa" x="38" y="70" width="124" height="7" rx="2" fill="#7A5A3A"/>' +
      '<rect x="46" y="77" width="5" height="22" fill="#6A4C30"/><rect x="149" y="77" width="5" height="22" fill="#6A4C30"/>' +
      '<rect class="pantalla" x="86" y="34" width="56" height="34" rx="3" fill="#1E2A22"/>' +
      '<rect class="pantalla__luz" x="90" y="38" width="48" height="26" rx="2" fill="' + d.color + '" opacity=".25"/>' +
      '<g class="lineas"><rect x="94" y="43" width="30" height="3" rx="1.5" fill="#F1E9DE" opacity=".7"/><rect x="94" y="50" width="38" height="3" rx="1.5" fill="#F1E9DE" opacity=".5"/><rect x="94" y="57" width="22" height="3" rx="1.5" fill="#F1E9DE" opacity=".5"/></g>' +
      '<rect x="110" y="68" width="8" height="3" fill="#1E2A22"/>' +
      '<g class="persona"><circle cx="62" cy="40" r="11" fill="#E9C9A6"/><path d="M51 37c2-9 20-11 22 0c-4-3-9-4-11-4s-8 1-11 4z" fill="#3B2A20"/>' +
      '<path d="M44 70c0-14 8-20 18-20s18 6 18 20z" fill="' + d.color + '"/>' +
      '<rect class="brazo" x="72" y="58" width="18" height="6" rx="3" fill="' + d.color + '"/></g>' +
      '<rect class="papel" x="54" y="62" width="14" height="9" rx="1" fill="#FFFDF9" stroke="#D9CFC0"/>' +
      '<g class="planta-deco"><rect x="168" y="62" width="14" height="14" rx="2" fill="#C2501B" opacity=".85"/><path d="M175 62c-6-10-2-18 0-20c2 2 6 10 0 20z" fill="#3F7A4B"/></g>';
    return svg;
  }

  function centro(el) {
    var p = $("planta").getBoundingClientRect(), r = el.getBoundingClientRect();
    return { x: r.left - p.left + r.width / 2, y: r.top - p.top + r.height / 2 };
  }
  function dibujarPasillos() {
    var svg = $("pasillos"), p = $("planta").getBoundingClientRect();
    svg.setAttribute("viewBox", "0 0 " + p.width + " " + p.height);
    svg.setAttribute("width", p.width); svg.setAttribute("height", p.height);
    var pares = [["marketing", "direccion"], ["direccion", "ventas"], ["calidad", "organizacion"], ["organizacion", "desarrollo"],
                 ["marketing", "calidad"], ["direccion", "organizacion"], ["ventas", "desarrollo"]];
    svg.innerHTML = "";
    pares.forEach(function (par) {
      var a = centro(salas[par[0]]), b = centro(salas[par[1]]);
      var l = document.createElementNS("http://www.w3.org/2000/svg", "line");
      l.setAttribute("x1", a.x); l.setAttribute("y1", a.y); l.setAttribute("x2", b.x); l.setAttribute("y2", b.y);
      svg.appendChild(l);
    });
  }

  function velocidad() { return Number($("velocidad").value) || 1; }
  function esperar(ms) { return new Promise(function (ok) { temporizadores.push(setTimeout(ok, ms / velocidad())); }); }

  function trabajar(dep, evento) {
    var sala = salas[dep]; if (!sala) return Promise.resolve();
    sala.classList.add("trabajando");
    sala.classList.toggle("bloqueo", evento.estado === "bloqueo");
    var b = sala.querySelector(".bocadillo");
    b.textContent = evento.accion + (evento.detalle ? " · " + evento.detalle : "");
    b.classList.add("visible");
    sala.querySelector(".sala__ultima").textContent = "Ahora: " + evento.accion;
    return esperar(2200).then(function () {
      b.classList.remove("visible");
      sala.classList.remove("trabajando", "bloqueo");
      sala.querySelector(".sala__ultima").textContent = "Última: " + evento.accion + " · " + hace(evento.fecha_hora);
    });
  }

  function enviar(de, para, evento) {
    if (!salas[de] || !salas[para] || de === para) return Promise.resolve();
    var a = centro(salas[de]), b = centro(salas[para]);
    var paquete = h("div", { clase: "paquete", style: "--dep:" + DEPS[de].color }, [h("span", { texto: evento.lead_id || "✉" })]);
    $("planta").appendChild(paquete);
    var medioX = (a.x + b.x) / 2, medioY = Math.min(a.y, b.y) - 50;
    var anim = paquete.animate([
      { transform: "translate(" + a.x + "px," + a.y + "px) scale(.6)", opacity: 0 },
      { transform: "translate(" + a.x + "px," + a.y + "px) scale(1)", opacity: 1, offset: .12 },
      { transform: "translate(" + medioX + "px," + medioY + "px) scale(1.1)", offset: .55 },
      { transform: "translate(" + b.x + "px," + b.y + "px) scale(.9)", opacity: 1, offset: .92 },
      { transform: "translate(" + b.x + "px," + b.y + "px) scale(.5)", opacity: 0 }
    ], { duration: 1500 / velocidad(), easing: "cubic-bezier(.45,.05,.35,1)" });
    return anim.finished.then(function () {
      paquete.remove();
      salas[para].classList.add("recibe");
      setTimeout(function () { salas[para].classList.remove("recibe"); }, 700);
    });
  }

  function encolar(eventos) {
    cola = cola.concat(eventos);
    if (!reproduciendo) siguiente();
  }
  function siguiente() {
    if (!cola.length) { reproduciendo = false; $("estado-oficina").textContent = "En directo · " + ultimaActividad(); $("estado-oficina").classList.remove("activo"); return; }
    reproduciendo = true;
    var e = cola.shift();
    $("estado-oficina").textContent = "Trabajando: " + (DEPS[e.departamento] ? DEPS[e.departamento].nombre : e.departamento);
    $("estado-oficina").classList.add("activo");
    resaltarFeed(e.id);
    trabajar(e.departamento, e)
      .then(function () { return e.para ? enviar(e.departamento, e.para, e) : null; })
      .then(function () { return esperar(250); })
      .then(siguiente);
  }
  function ultimaActividad() {
    var l = datos.Actividad || []; return l.length ? "última actividad " + hace(l[l.length - 1].fecha_hora) : "sin actividad todavía";
  }
  function repetirUltimoDia() {
    var l = datos.Actividad || []; if (!l.length) return;
    var dia = (l[l.length - 1].fecha_hora || "").slice(0, 10);
    cola = [];
    encolar(l.filter(function (e) { return (e.fecha_hora || "").slice(0, 10) === dia; }));
  }

  function pintarUltimas() {
    (datos.Actividad || []).forEach(function (e) {
      var s = salas[e.departamento]; if (s) s.querySelector(".sala__ultima").textContent = "Última: " + e.accion + " · " + hace(e.fecha_hora);
    });
  }

  function pintarFeed() {
    var f = $("feed"); vaciar(f);
    (datos.Actividad || []).slice(-40).reverse().forEach(function (e) {
      var d = DEPS[e.departamento] || { nombre: e.departamento, color: "#777" };
      var para = DEPS[e.para];
      f.appendChild(h("li", { clase: "evento" + (e.estado === "bloqueo" ? " evento--bloqueo" : ""), "data-id": e.id, style: "--dep:" + d.color }, [
        h("p", { clase: "evento__meta" }, [h("span", { clase: "evento__dep", texto: d.nombre }), h("time", { texto: horaCorta(e.fecha_hora) })]),
        h("p", { clase: "evento__accion", texto: e.accion }),
        e.detalle ? h("p", { clase: "evento__detalle", texto: e.detalle }) : null,
        para ? h("p", { clase: "evento__para", texto: "→ " + para.nombre }) : null
      ]));
    });
  }
  function resaltarFeed(id) {
    Array.prototype.forEach.call(document.querySelectorAll(".evento"), function (li) { li.classList.toggle("actual", li.dataset.id === id); });
  }

  /* ---------- Embudo ---------- */
  function pintarEmbudo() {
    var cont = $("embudo"); vaciar(cont);
    var neg = datos.Negocios || [];
    var max = 1, cuentas = {};
    neg.forEach(function (n) { cuentas[n.estado] = (cuentas[n.estado] || 0) + 1; });
    ORDEN_ESTADOS.forEach(function (e) { max = Math.max(max, cuentas[e] || 0); });
    ORDEN_ESTADOS.forEach(function (e) {
      var n = cuentas[e] || 0;
      var ejemplos = neg.filter(function (x) { return x.estado === e; }).slice(0, 4).map(function (x) { return x.nombre; }).join(" · ");
      cont.appendChild(h("div", { clase: "etapa" + (n ? "" : " etapa--vacia") }, [
        h("span", { clase: "etapa__nombre", texto: e.replace("_", " ").toLowerCase() }),
        h("span", { clase: "etapa__barra" }, [h("span", { clase: "etapa__relleno", style: "width:" + Math.max(n ? 4 : 0, (n / max) * 100) + "%" })]),
        h("span", { clase: "etapa__n", texto: String(n) }),
        h("span", { clase: "etapa__ejemplos", texto: ejemplos })
      ]));
    });
  }

  /* ---------- Negocios ---------- */
  function pintarNegocios() {
    var t = $("tabla-negocios"); vaciar(t);
    var q = $("buscar").value.trim().toLowerCase(), est = $("filtro-estado").value;
    var filas = (datos.Negocios || []).filter(function (n) {
      return (!est || n.estado === est) && (!q || [n.nombre, n.ciudad, n.sector].join(" ").toLowerCase().indexOf(q) >= 0);
    });
    t.appendChild(h("thead", {}, [h("tr", {}, ["Negocio", "Ciudad", "Teléfono", "Valoración", "Digital", "Estado", "Próximo paso", "Tus notas"].map(function (c) { return h("th", { texto: c, scope: "col" }); }))]));
    var tb = h("tbody");
    filas.forEach(function (n) {
      var notas = h("textarea", { clase: "celda-edit", rows: "2", "aria-label": "Notas sobre " + n.nombre });
      notas.value = valor(n, "notas");
      notas.addEventListener("change", function () { guardar("Negocios", n, "notas", notas.value); });
      tb.appendChild(h("tr", {}, [
        h("td", {}, [h("strong", { texto: n.nombre }), h("span", { clase: "sub", texto: n.sector }), h("span", { clase: "sub sub--op", texto: n.oportunidades })]),
        h("td", { texto: n.ciudad }),
        h("td", {}, [n["teléfono"] ? h("a", { href: "tel:" + n["teléfono"].replace(/\s/g, ""), texto: n["teléfono"] }) : h("span", { clase: "sub", texto: "—" })]),
        h("td", { texto: n.rating ? n.rating + " ★ (" + (n["reseñas"] || "0") + ")" : "—" }),
        h("td", {}, [h("span", { clase: "medidor", style: "--v:" + (Number(n["puntuación_digital"]) || 0) }, [h("span", { texto: n["puntuación_digital"] || "—" })])]),
        h("td", {}, [h("span", { clase: "estado estado--" + (n.estado || "").toLowerCase().replace(/[^a-z]/g, ""), texto: n.estado || "—" })]),
        h("td", { texto: n["próximo_paso"] || "" }),
        h("td", {}, [notas])
      ]));
    });
    if (!filas.length) tb.appendChild(h("tr", {}, [h("td", { colspan: "8", clase: "vacio", texto: "No hay negocios con ese filtro." })]));
    t.appendChild(tb);
  }
  function rellenarFiltro() {
    var s = $("filtro-estado"); var actual = s.value;
    while (s.options.length > 1) s.remove(1);
    ORDEN_ESTADOS.forEach(function (e) { if ((datos.Negocios || []).some(function (n) { return n.estado === e; })) s.appendChild(h("option", { value: e, texto: e })); });
    s.value = actual;
  }

  /* ---------- Llamadas ---------- */
  function campoSelect(etiqueta, opciones, actual, alCambiar) {
    var s = h("select");
    [""].concat(opciones).forEach(function (o) { s.appendChild(h("option", { value: o, texto: o || "—" })); });
    s.value = actual || "";
    s.addEventListener("change", function () { alCambiar(s.value); });
    return h("label", { clase: "campo" }, [h("span", { texto: etiqueta }), s]);
  }
  function campoTexto(etiqueta, actual, alCambiar, area, ayuda) {
    var i = h(area ? "textarea" : "input", area ? { rows: "2" } : { type: "text", placeholder: ayuda || "" });
    i.value = actual || "";
    i.addEventListener("change", function () { alCambiar(i.value.trim()); });
    return h("label", { clase: "campo" + (area ? " campo--ancho" : "") }, [h("span", { texto: etiqueta }), i]);
  }
  function pintarLlamadas() {
    var c = $("lista-llamadas"); vaciar(c);
    var lista = (datos.Llamadas || []).slice().sort(function (a, b) { return (valor(a, "resultado") ? 1 : 0) - (valor(b, "resultado") ? 1 : 0); });
    if (!lista.length) c.appendChild(h("p", { clase: "vacio", texto: "No hay llamadas preparadas. Marketing las prepara cada mañana." }));
    lista.forEach(function (l) {
      var hecha = !!valor(l, "resultado");
      c.appendChild(h("article", { clase: "tarjeta" + (hecha ? " tarjeta--hecha" : "") }, [
        h("header", { clase: "tarjeta__cab" }, [
          h("div", {}, [h("h3", { texto: l.nombre }), h("p", { clase: "sub", texto: (l.id || "") + " · " + (l.fecha_prevista || "") + " · mejor: " + (l.mejor_horario || "—") })]),
          l["teléfono"] ? h("a", { clase: "boton boton--principal boton--peq", href: "tel:" + l["teléfono"].replace(/\s/g, ""), texto: "Llamar " + l["teléfono"] }) : null
        ]),
        h("div", { clase: "tarjeta__campos" }, [
          campoSelect("Resultado", ["no contesta", "no interesa", "no llamar más", "quiere info", "reunión"], valor(l, "resultado"), function (v) { guardar("Llamadas", l, "resultado", v); pintarLlamadas(); }),
          campoTexto("Email o WhatsApp que te dio", valor(l, "destino_solicitado"), function (v) { guardar("Llamadas", l, "destino_solicitado", v); }),
          campoSelect("Acepta un recordatorio", ["sí", "no"], valor(l, "acepta_seguimiento"), function (v) { guardar("Llamadas", l, "acepta_seguimiento", v); }),
          campoTexto("Fecha de la reunión", valor(l, "fecha_reunión"), function (v) { guardar("Llamadas", l, "fecha_reunión", v); }, false, "dd/mm/aaaa hh:mm"),
          campoTexto("Notas", valor(l, "notas"), function (v) { guardar("Llamadas", l, "notas", v); }, true)
        ]),
        l.guion ? h("p", { clase: "sub", texto: "Guion: " + l.guion }) : null
      ]));
    });
  }

  /* ---------- Reuniones, pedidos e informes ---------- */
  function pintarReuniones() {
    var c = $("lista-reuniones"); vaciar(c);
    var lista = datos.Reuniones || [];
    if (!lista.length) c.appendChild(h("p", { clase: "vacio", texto: "Todavía no hay reuniones. Cuando marques «reunión» en una llamada, aparecerá aquí y en tu calendario." }));
    lista.forEach(function (r) {
      c.appendChild(h("article", { clase: "tarjeta" }, [
        h("header", { clase: "tarjeta__cab" }, [h("div", {}, [h("h3", { texto: r.nombre }), h("p", { clase: "sub", texto: [r.fecha_hora, r.formato, r.estado].filter(Boolean).join(" · ") })])]),
        h("div", { clase: "tarjeta__campos" }, [campoTexto("Notas de la reunión", valor(r, "notas_reunión"), function (v) { guardar("Reuniones", r, "notas_reunión", v); }, true)])
      ]));
    });
  }
  function pintarPedidos() {
    var c = $("lista-pedidos"); vaciar(c);
    var lista = datos.Pedidos || [];
    if (!lista.length) c.appendChild(h("p", { clase: "vacio", texto: "No hay pedidos. Cuando un negocio te confirme, añade una fila en la pestaña Pedidos de la hoja y márcala con OK = SI." }));
    lista.forEach(function (p) {
      c.appendChild(h("article", { clase: "tarjeta" }, [
        h("header", { clase: "tarjeta__cab" }, [
          h("div", {}, [h("h3", { texto: p.nombre }), h("p", { clase: "sub", texto: (p.servicios || "") + (p["estado_producción"] ? " · " + p["estado_producción"] : "") })]),
          h("span", { clase: "estado " + (/^si$/i.test(valor(p, "OK")) ? "estado--ganado" : "estado--nuevo"), texto: /^si$/i.test(valor(p, "OK")) ? "En producción" : "Esperando OK" })
        ]),
        h("div", { clase: "tarjeta__campos" }, [
          campoSelect("OK para producir", ["SI", "NO"], valor(p, "OK"), function (v) { guardar("Pedidos", p, "OK", v); pintarPedidos(); }),
          campoTexto("Detalles", valor(p, "detalles"), function (v) { guardar("Pedidos", p, "detalles", v); }, true)
        ]),
        p.entrega ? h("p", { clase: "sub", texto: "Entrega: " + p.entrega }) : null
      ]));
    });
  }
  function pintarInformes() {
    var c = $("lista-informes"); vaciar(c);
    var lista = (datos.Informes || []).slice().reverse();
    if (!lista.length) c.appendChild(h("p", { clase: "vacio", texto: "Los informes del cierre de cada jornada aparecerán aquí." }));
    lista.forEach(function (i) {
      c.appendChild(h("article", { clase: "tarjeta" }, [
        h("header", { clase: "tarjeta__cab" }, [h("h3", { texto: i.fecha || "Informe" })]),
        h("p", { texto: i.resumen || "" }),
        h("p", { clase: "sub", texto: ["Nuevos: " + (i.leads_nuevos || "0"), "Llamadas pendientes: " + (i.llamadas_pendientes || "0"), "Reuniones: " + (i.reuniones || "0"), "Pedidos: " + (i.pedidos_en_curso || "0")].join(" · ") })
      ]));
    });
  }

  function pintarTodo() {
    pintarKpis(); pintarFeed(); pintarUltimas(); rellenarFiltro(); pintarEmbudo(); pintarNegocios(); pintarLlamadas(); pintarReuniones(); pintarPedidos(); pintarInformes();
    $("estado-oficina").textContent = "En directo · " + ultimaActividad();
  }

  /* ---------- Navegación ---------- */
  function mostrar(vista) {
    Array.prototype.forEach.call(document.querySelectorAll(".nav"), function (b) { b.classList.toggle("activo", b.dataset.vista === vista); b.setAttribute("aria-current", b.dataset.vista === vista ? "page" : "false"); });
    Array.prototype.forEach.call(document.querySelectorAll(".vista"), function (v) { v.hidden = v.id !== "vista-" + vista; });
    if (vista === "oficina") setTimeout(dibujarPasillos, 30);
  }

  /* ---------- Arranque ---------- */
  function abrirApp() {
    $("acceso").hidden = true; $("app").hidden = false;
    if (!Object.keys(salas).length) construirPlanta();
    return cargarTodo();
  }

  document.addEventListener("DOMContentLoaded", function () {
    Array.prototype.forEach.call(document.querySelectorAll(".nav"), function (b) { b.addEventListener("click", function () { mostrar(b.dataset.vista); }); });
    $("buscar").addEventListener("input", pintarNegocios);
    $("filtro-estado").addEventListener("change", pintarNegocios);
    $("btn-repetir").addEventListener("click", repetirUltimoDia);

    if (!Google.configurado()) $("acceso-aviso").textContent = "Falta configurar el ID de cliente de Google en js/config.js. Mientras tanto puedes ver la interfaz con datos de ejemplo.";
    $("btn-entrar").addEventListener("click", function () {
      if (!Google.configurado()) return;
      $("acceso-aviso").textContent = "Abriendo Google…";
      Google.entrar().then(function () {
        demo = false; $("banda-demo").hidden = true;
        return abrirApp();
      }).then(function () {
        temporizadores.push(setInterval(cargarActividad, (CFG.refrescoActividadSeg || 30) * 1000));
        temporizadores.push(setInterval(cargarTodo, (CFG.refrescoDatosSeg || 120) * 1000));
      }).catch(function (e) { $("acceso-aviso").textContent = "No se pudo entrar: " + e.message; });
    });
    $("btn-demo").addEventListener("click", function () {
      demo = true; datos = window.CRM_DEMO ? window.CRM_DEMO() : {}; cabeceras = datos._cabeceras || {};
      $("banda-demo").hidden = false; marcarSync("Datos de ejemplo", true);
      abrirApp().then(function () { setTimeout(repetirUltimoDia, 600); });
    });
    $("btn-salir").addEventListener("click", function () { Google.salir(); location.reload(); });
  });
})();
