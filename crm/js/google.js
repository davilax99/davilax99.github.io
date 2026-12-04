/* Acceso a Google: inicio de sesión (Google Identity Services) y lectura/escritura en la hoja con la API de Sheets.
   El token vive solo en memoria de la pestaña; no se guarda en el navegador. */
(function () {
  "use strict";
  var CFG = window.CRM_CONFIG || {};
  var ALCANCE = "https://www.googleapis.com/auth/spreadsheets";
  var token = null, caduca = 0, cliente = null, esperando = [];

  function cargarGIS() {
    return new Promise(function (ok, mal) {
      if (window.google && google.accounts && google.accounts.oauth2) return ok();
      var s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client";
      s.async = true;
      s.onload = function () { ok(); };
      s.onerror = function () { mal(new Error("No se pudo cargar el inicio de sesión de Google")); };
      document.head.appendChild(s);
    });
  }

  function pedirToken(silencioso) {
    return cargarGIS().then(function () {
      return new Promise(function (ok, mal) {
        if (!cliente) {
          cliente = google.accounts.oauth2.initTokenClient({
            client_id: CFG.clientId,
            scope: ALCANCE,
            callback: function (r) {
              var cola = esperando; esperando = [];
              if (r.error) { cola.forEach(function (p) { p.mal(new Error(r.error)); }); return; }
              token = r.access_token;
              caduca = Date.now() + (Number(r.expires_in || 3600) - 60) * 1000;
              cola.forEach(function (p) { p.ok(token); });
            },
            error_callback: function (e) {
              var cola = esperando; esperando = [];
              cola.forEach(function (p) { p.mal(new Error(e && e.type || "acceso_cancelado")); });
            }
          });
        }
        esperando.push({ ok: ok, mal: mal });
        cliente.requestAccessToken({ prompt: silencioso ? "" : "consent" });
      });
    });
  }

  function tokenValido() {
    if (token && Date.now() < caduca) return Promise.resolve(token);
    return pedirToken(true);
  }

  function api(ruta, opciones) {
    return tokenValido().then(function (t) {
      opciones = opciones || {};
      opciones.headers = Object.assign({ Authorization: "Bearer " + t, "Content-Type": "application/json" }, opciones.headers || {});
      return fetch("https://sheets.googleapis.com/v4/spreadsheets/" + CFG.hoja + ruta, opciones);
    }).then(function (r) {
      if (r.status === 401) { token = null; throw new Error("sesion_caducada"); }
      if (!r.ok) return r.json().catch(function () { return {}; }).then(function (j) { throw new Error((j.error && j.error.message) || ("HTTP " + r.status)); });
      return r.json();
    });
  }

  window.Google = {
    configurado: function () { return !!CFG.clientId; },
    entrar: function () { return pedirToken(false); },
    salir: function () {
      if (token && window.google && google.accounts) google.accounts.oauth2.revoke(token, function () {});
      token = null; caduca = 0;
    },
    leer: function (rangos) {
      var q = rangos.map(function (r) { return "ranges=" + encodeURIComponent(r); }).join("&");
      return api("/values:batchGet?" + q + "&valueRenderOption=FORMATTED_VALUE").then(function (j) { return j.valueRanges || []; });
    },
    escribir: function (rango, valor) {
      return api("/values/" + encodeURIComponent(rango) + "?valueInputOption=USER_ENTERED", {
        method: "PUT",
        body: JSON.stringify({ range: rango, values: [[valor]] })
      });
    }
  };
})();
