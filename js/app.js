/* Vitrina Digital · interacción
   - Transformación de la portada ligada al scroll (secuencia WebP dibujada en canvas).
   - Servicios: pestañas en escritorio, acordeón en móvil.
   - Formulario con validación accesible y envío configurable. */
(function () {
  "use strict";

  var raiz = document.documentElement;
  raiz.classList.remove("sin-js");
  raiz.classList.add("con-js");

  var CONFIG = window.VITRINA || {};
  var reducido = window.matchMedia("(prefers-reduced-motion: reduce)");
  var escritorio = window.matchMedia("(min-width: 900px) and (min-aspect-ratio: 9/8)");
  var MARFIL = "#F1E9DE";

  function limitar(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function interp(a, b, t) { return a + (b - a) * t; }
  function suave(t) { return t * t * (3 - 2 * t); }

  /* ---------- Cabecera ---------- */
  var cabecera = document.querySelector(".cabecera");
  function bordeCabecera() { cabecera.classList.toggle("con-borde", window.scrollY > 8); }

  /* ---------- Escena controlada por el scroll ---------- */
  var escena = document.getElementById("escena");
  var fija = escena.querySelector(".escena__fija");
  var lienzo = escena.querySelector(".escena__lienzo");
  var poster = escena.querySelector(".escena__poster");
  var guia = escena.querySelector(".escena__guia");
  var pasos = escena.querySelectorAll(".escena__pasos li");
  var ctx = lienzo.getContext("2d", { alpha: false });

  var TOTAL = parseInt(escena.dataset.fotogramas, 10) || 1;
  // Fotograma que debe verse en el 50 % del recorrido (la tienda convertida a medias en navegador).
  var MITAD = limitar(parseInt(escena.dataset.mitad, 10) || Math.round((TOTAL - 1) / 2), 1, TOTAL - 2);
  function indicePara(p) {
    var f = p <= 0.5 ? (p / 0.5) * MITAD : MITAD + ((p - 0.5) / 0.5) * (TOTAL - 1 - MITAD);
    return limitar(Math.round(f), 0, TOTAL - 1);
  }
  var textoPortada = document.querySelector(".portada__texto");
  var ANCHO_FUENTE = 720, ALTO_FUENTE = 1280;
  var juego = (window.innerWidth < 900 || (navigator.connection && navigator.connection.saveData)) ? "480" : "720";
  var fotogramas = new Array(TOTAL);
  var cargando = {};
  var claves = [];
  for (var k = 0; k < TOTAL; k += 6) claves.push(k);
  if (claves[claves.length - 1] !== TOTAL - 1) claves.push(TOTAL - 1);

  var estado = { progreso: 0, indice: -1, dibujado: -1, ancho: 0, alto: 0, pendiente: false, forzar: true };
  var activa = false;

  function ruta(i) {
    var n = String(i);
    while (n.length < 3) n = "0" + n;
    return escena.dataset.ruta + "/" + juego + "/f" + n + ".webp";
  }

  function cargar(i) {
    if (fotogramas[i] || cargando[i]) return null;
    cargando[i] = true;
    var img = new Image();
    img.decoding = "async";
    img.src = ruta(i);
    var listo = img.decode ? img.decode() : new Promise(function (ok, mal) { img.onload = ok; img.onerror = mal; });
    return listo.then(function () {
      if (window.createImageBitmap) return createImageBitmap(img).catch(function () { return img; });
      return img;
    }).then(function (fuente) {
      fotogramas[i] = fuente;
      delete cargando[i];
      if (Math.abs(i - estado.indice) <= 3) { estado.forzar = true; programar(); }
    }).catch(function () { delete cargando[i]; });
  }

  // Cola de carga: primero fotogramas clave repartidos por toda la animación; después, los más cercanos a la posición actual.
  var enVuelo = 0, MAX_VUELO = 4;
  function siguienteACargar() {
    for (var a = 0; a < claves.length; a++) if (!fotogramas[claves[a]] && !cargando[claves[a]]) return claves[a];
    var centro = Math.max(0, estado.indice);
    for (var d = 0; d < TOTAL; d++) {
      var arriba = centro + d, abajo = centro - d;
      if (arriba < TOTAL && !fotogramas[arriba] && !cargando[arriba]) return arriba;
      if (abajo >= 0 && !fotogramas[abajo] && !cargando[abajo]) return abajo;
    }
    return -1;
  }
  function bombear() {
    while (enVuelo < MAX_VUELO) {
      var i = siguienteACargar();
      if (i < 0) return;
      var p = cargar(i);
      if (!p) continue;
      enVuelo++;
      p.then(function () { enVuelo--; bombear(); });
    }
  }

  function masCercano(i) {
    if (fotogramas[i]) return i;
    for (var d = 1; d < TOTAL; d++) {
      if (i - d >= 0 && fotogramas[i - d]) return i - d;
      if (i + d < TOTAL && fotogramas[i + d]) return i + d;
    }
    return -1;
  }

  function medidas() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = fija.clientWidth, h = fija.clientHeight;
    if (w !== estado.ancho || h !== estado.alto || lienzo.width !== Math.round(w * dpr)) {
      estado.ancho = w; estado.alto = h;
      lienzo.width = Math.round(w * dpr);
      lienzo.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      estado.forzar = true;
    }
  }

  function calcularProgreso() {
    var recorrido = escena.offsetHeight - fija.offsetHeight;
    if (recorrido <= 0) return 0;
    return limitar(-escena.getBoundingClientRect().top / recorrido, 0, 1);
  }

  function dibujar(i, p) {
    var fuente = fotogramas[i];
    if (!fuente) return false;
    var W = estado.ancho, H = estado.alto;
    var s, dx, dy;
    if (escritorio.matches) {
      // El fotograma ocupa todo el alto y se apoya en el borde derecho; el resto es el mismo marfil del vídeo.
      s = H / ALTO_FUENTE;
      dx = W - ANCHO_FUENTE * s;
      dy = 0;
    } else {
      // Móvil: reencuadre alrededor de la floristería, que se abre poco a poco hasta mostrar el navegador completo.
      var t = suave(p);
      var x0 = interp(150, 0, t), y0 = interp(60, 170, t), y1 = interp(1230, 1120, t), x1 = ANCHO_FUENTE;
      var arriba = parseFloat(getComputedStyle(raiz).getPropertyValue("--cab")) || 56;
      var altoUtil = H - arriba;
      s = Math.min(W / (x1 - x0), altoUtil / (y1 - y0));
      dx = W - x1 * s;
      dy = arriba + altoUtil / 2 - ((y0 + y1) / 2) * s;
    }
    ctx.fillStyle = MARFIL;
    ctx.fillRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(fuente, dx, dy, ANCHO_FUENTE * s, ALTO_FUENTE * s);
    if (dx > 0) {
      // Funde el borde izquierdo del archivo con el fondo para que no se perciba el rectángulo.
      var g = ctx.createLinearGradient(dx, 0, dx + 28 * s, 0);
      g.addColorStop(0, MARFIL);
      g.addColorStop(1, "rgba(241,233,222,0)");
      ctx.fillStyle = g;
      ctx.fillRect(dx - 1, 0, 28 * s + 1, H);
    }
    return true;
  }

  function actualizarGuia(p) {
    if (!guia) return;
    guia.style.setProperty("--guia", limitar((p - 0.2) / 0.1, 0, 1).toFixed(3));
    guia.style.setProperty("--progreso", p.toFixed(4));
    var paso = p < 0.34 ? 0 : (p < 0.72 ? 1 : 2);
    for (var j = 0; j < pasos.length; j++) pasos[j].classList.toggle("activo", j === paso);
  }

  function fotograma() {
    estado.pendiente = false;
    if (!activa) return;
    medidas();
    var p = calcularProgreso();
    var i = indicePara(p);
    estado.progreso = p;
    // En escritorio el texto de portada se desvanece al salir, para que no se transparente bajo la cabecera.
    textoPortada.style.opacity = escritorio.matches ? limitar(1 - window.scrollY / (fija.offsetHeight * 0.45), 0, 1).toFixed(3) : "";
    estado.indice = i;
    actualizarGuia(p);
    var disponible = masCercano(i);
    if (disponible >= 0 && (disponible !== estado.dibujado || estado.forzar || !escritorio.matches)) {
      if (dibujar(disponible, p)) {
        estado.dibujado = disponible;
        estado.forzar = false;
        escena.dataset.fotograma = String(disponible);
        if (!escena.classList.contains("lista")) escena.classList.add("lista");
      }
    }
    if (!fotogramas[i]) bombear();
  }

  function programar() {
    if (estado.pendiente) return;
    estado.pendiente = true;
    window.requestAnimationFrame(fotograma);
  }

  function activar() {
    activa = !reducido.matches;
    raiz.classList.toggle("anima", activa);
    escena.classList.remove("lista");
    estado.forzar = true;
    if (!activa) return;
    // El cartel (mismo fotograma 0) se usa como primer fotograma mientras llega la secuencia.
    var usarPoster = function () {
      if (!fotogramas[0] && juego === "720") fotogramas[0] = poster;
      programar();
      bombear();
    };
    if (poster.complete && poster.naturalWidth) usarPoster(); else poster.addEventListener("load", usarPoster, { once: true });
  }

  /* Enlace “Ver cómo funciona”: avanza hasta el punto medio de la transformación. */
  var irMitad = document.querySelector("[data-ir-a-mitad]");
  if (irMitad) irMitad.addEventListener("click", function (e) {
    e.preventDefault();
    var destino;
    if (activa) {
      var inicio = escena.getBoundingClientRect().top + window.scrollY;
      destino = inicio + 0.5 * (escena.offsetHeight - fija.offsetHeight);
    } else {
      var final = document.querySelector(".portada__final");
      destino = final.getBoundingClientRect().top + window.scrollY - cabecera.offsetHeight;
    }
    window.scrollTo({ top: destino, behavior: reducido.matches ? "auto" : "smooth" });
  });

  window.addEventListener("scroll", function () { bordeCabecera(); programar(); }, { passive: true });
  window.addEventListener("resize", function () { estado.forzar = true; programar(); });
  var alCambiar = function () { estado.forzar = true; activar(); };
  if (reducido.addEventListener) reducido.addEventListener("change", alCambiar); else reducido.addListener(alCambiar);
  if (escritorio.addEventListener) escritorio.addEventListener("change", function () { estado.forzar = true; programar(); });
  bordeCabecera();
  activar();

  /* ---------- Servicios: pestañas (escritorio) / acordeón (móvil) ---------- */
  var botones = Array.prototype.slice.call(document.querySelectorAll(".servicio__boton"));
  function abrir(boton) {
    botones.forEach(function (b) {
      var abierto = b === boton;
      b.setAttribute("aria-expanded", abierto ? "true" : "false");
      document.getElementById(b.getAttribute("aria-controls")).hidden = !abierto;
    });
  }
  botones.forEach(function (b, n) {
    b.addEventListener("click", function () {
      var abierto = b.getAttribute("aria-expanded") === "true";
      if (abierto && !window.matchMedia("(min-width: 900px)").matches) {
        b.setAttribute("aria-expanded", "false");
        document.getElementById(b.getAttribute("aria-controls")).hidden = true;
      } else {
        abrir(b);
      }
    });
    b.addEventListener("keydown", function (e) {
      var dir = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
      if (!dir) return;
      e.preventDefault();
      botones[(n + dir + botones.length) % botones.length].focus();
    });
  });

  /* ---------- WhatsApp de la agencia (solo con número real configurado) ---------- */
  var wa = document.querySelector("[data-whatsapp]");
  var numero = String(CONFIG.whatsapp || "").replace(/\D/g, "");
  if (wa && numero.length >= 9) {
    wa.href = "https://wa.me/" + numero + "?text=" + encodeURIComponent(CONFIG.whatsappMensaje || "");
    wa.target = "_blank";
    wa.rel = "noopener";
    wa.hidden = false;
  }

  /* ---------- Formulario ---------- */
  var form = document.getElementById("formulario");
  var estadoForm = form.querySelector(".formulario__estado");
  var enviar = form.querySelector('button[type="submit"]');
  var confirmacion = document.getElementById("confirmacion");
  var RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function contactoValido(v) {
    if (RE_EMAIL.test(v)) return true;
    var digitos = v.replace(/[\s().-]/g, "");
    return /^\+?\d{9,15}$/.test(digitos);
  }

  var reglas = {
    nombre: function (v) { return v.length >= 2 ? "" : "Escribe tu nombre."; },
    negocio: function (v) { return v.length >= 2 ? "" : "Escribe el nombre de tu negocio."; },
    contacto: function (v) {
      if (!v) return "Indica un correo electrónico o un teléfono.";
      return contactoValido(v) ? "" : "Revisa el dato: escribe un correo (nombre@dominio.es) o un teléfono de 9 cifras.";
    }
  };

  function marcar(campo, mensaje) {
    var error = document.getElementById("e-" + campo.name);
    campo.setAttribute("aria-invalid", mensaje ? "true" : "false");
    if (error) { error.textContent = mensaje; error.hidden = !mensaje; }
  }

  Object.keys(reglas).forEach(function (nombre) {
    var campo = form.elements[nombre];
    campo.addEventListener("blur", function () {
      if (campo.value.trim() || campo.getAttribute("aria-invalid") === "true") marcar(campo, reglas[nombre](campo.value.trim()));
    });
    campo.addEventListener("input", function () {
      if (campo.getAttribute("aria-invalid") === "true") marcar(campo, reglas[nombre](campo.value.trim()));
    });
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    estadoForm.textContent = "";
    estadoForm.classList.remove("ok");
    var primero = null;
    Object.keys(reglas).forEach(function (nombre) {
      var campo = form.elements[nombre];
      var msg = reglas[nombre](campo.value.trim());
      marcar(campo, msg);
      if (msg && !primero) primero = campo;
    });
    if (primero) {
      estadoForm.textContent = "Revisa los campos marcados.";
      primero.focus();
      return;
    }
    if (!CONFIG.envio && !CONFIG.web3formsClave) {
      estadoForm.textContent = "El envío del formulario todavía no está activado. Inténtalo más tarde.";
      return;
    }
    var datos = {
      nombre: form.elements.nombre.value.trim(),
      negocio: form.elements.negocio.value.trim(),
      contacto: form.elements.contacto.value.trim(),
      objetivo: form.elements.objetivo.value.trim(),
      web: form.elements.web.value
    };
    enviar.disabled = true;
    enviar.textContent = "Enviando…";
    var controlador = window.AbortController ? new AbortController() : null;
    var tiempo = setTimeout(function () { if (controlador) controlador.abort(); }, 15000);
    var usaWeb3 = !!CONFIG.web3formsClave;
    var destino = usaWeb3 ? "https://api.web3forms.com/submit" : CONFIG.envio;
    var cuerpo = usaWeb3 ? {
      access_key: CONFIG.web3formsClave,
      subject: "Nueva solicitud de propuesta · " + datos.negocio,
      from_name: "Web de Vitrina Digital",
      nombre: datos.nombre, negocio: datos.negocio, contacto: datos.contacto,
      objetivo: datos.objetivo || "(no indicado)",
      botcheck: datos.web ? true : false
    } : datos;
    if (usaWeb3 && RE_EMAIL.test(datos.contacto)) cuerpo.replyto = datos.contacto;
    fetch(destino, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(cuerpo),
      signal: controlador ? controlador.signal : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        return { ok: r.ok && (j.ok === true || j.success === true), j: j };
      });
    }).then(function (res) {
      if (!res.ok) throw new Error(res.j && res.j.error || "error");
      form.reset();
      form.hidden = true;
      confirmacion.hidden = false;
      confirmacion.focus();
    }).catch(function (err) {
      estadoForm.textContent = err && err.message === "no_configurado"
        ? "El envío del formulario todavía no está activado. Inténtalo más tarde."
        : "No hemos podido enviar tu solicitud. Comprueba tu conexión e inténtalo de nuevo.";
    }).then(function () {
      clearTimeout(tiempo);
      enviar.disabled = false;
      enviar.textContent = "Pedir una propuesta";
    });
  });
})();
