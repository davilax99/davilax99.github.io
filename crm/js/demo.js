/* Datos de EJEMPLO inventados, solo para ver la interfaz sin iniciar sesión. No son negocios reales. */
window.CRM_DEMO = function () {
  function tabla(cab, filas) { return filas.map(function (f, i) { var o = { _fila: i + 2 }; cab.forEach(function (c, j) { o[c] = f[j] || ""; }); return o; }); }
  var hoy = new Date(), d = hoy.toISOString().slice(0, 10);
  function t(h) { return d + "T" + h; }
  var cab = {
    Negocios: ["id", "nombre", "sector", "ciudad", "teléfono", "email_publico", "web", "rating", "reseñas", "puntuación_digital", "oportunidades", "servicio_recomendado", "estado", "próximo_paso", "último_contacto", "notas (dueño)"],
    Llamadas: ["fecha_prevista", "id", "nombre", "teléfono", "mejor_horario", "guion", "resultado (dueño)", "destino_solicitado (dueño)", "acepta_seguimiento (dueño)", "fecha_reunión (dueño)", "notas (dueño)"],
    Reuniones: ["id", "nombre", "fecha_hora", "formato", "evento_calendar", "estado", "notas_reunión (dueño)"],
    Pedidos: ["id", "nombre", "servicios", "detalles (dueño)", "OK (dueño)", "estado_producción", "entrega", "revisiones_codex"],
    Informes: ["fecha", "resumen", "leads_nuevos", "llamadas_pendientes", "reuniones", "pedidos_en_curso", "ruta_informe"],
    Actividad: ["id", "fecha_hora", "agente", "departamento", "accion", "detalle", "para", "lead_id", "estado", "origen"]
  };
  return {
    _cabeceras: cab,
    Negocios: tabla(cab.Negocios, [
      ["E01", "Bar Ejemplo Uno", "Restauración", "Ciudad Demo", "600 000 001", "", "", "4.6", "210", "35", "sin web; reservas por teléfono", "web;carta_qr", "CUALIFICADO", "llamada"],
      ["E02", "Peluquería Ficticia", "Belleza", "Ciudad Demo", "600 000 002", "", "", "4.8", "95", "40", "citas por WhatsApp", "web;reservas", "CUALIFICADO", "llamada"],
      ["E03", "Taller de Muestra", "Taller", "Ciudad Demo", "600 000 003", "", "", "4.4", "60", "45", "sin web", "web", "REUNIÓN", "reunión jueves"],
      ["E04", "Café Prototipo", "Restauración", "Ciudad Demo", "600 000 004", "", "", "4.2", "130", "50", "carta en PDF", "carta_qr", "GANADO", "producir carta QR"],
      ["E05", "Floristería Inventada", "Comercio", "Ciudad Demo", "600 000 005", "", "", "", "", "55", "ficha de Google incompleta", "google", "NUEVO", "verificar valoración"]
    ]),
    Llamadas: tabla(cab.Llamadas, [
      [d, "E01", "Bar Ejemplo Uno", "600 000 001", "10:30-12:00", "clientes/ejemplo/llamadas/guion.md"],
      [d, "E02", "Peluquería Ficticia", "600 000 002", "15:00-16:00", "clientes/ejemplo/llamadas/guion.md"],
      [d, "E03", "Taller de Muestra", "600 000 003", "9:00-10:00", "", "reunión", "", "", "10/12/2026 11:00"]
    ]),
    Reuniones: tabla(cab.Reuniones, [["E03", "Taller de Muestra", "10/12/2026 11:00", "presencial", "creado", "pendiente"]]),
    Pedidos: tabla(cab.Pedidos, [["E04", "Café Prototipo", "carta_qr", "Carta con 3 secciones y alérgenos", "SI", "en curso", "", "diseño: CAMBIOS"]]),
    Informes: tabla(cab.Informes, [[d, "Jornada de ejemplo: 5 negocios, 2 llamadas pendientes, 1 reunión y 1 pedido en producción.", "5", "2", "1", "1", ""]]),
    Actividad: tabla(cab.Actividad, [
      ["D01", t("10:00"), "Líder", "direccion", "Abre la jornada", "Entorno comprobado", "organizacion", "", "ok", "ejemplo"],
      ["D02", t("10:01"), "Operaciones", "organizacion", "Sincroniza el CRM", "1 reunión nueva anotada por el dueño", "direccion", "", "ok", "ejemplo"],
      ["D03", t("10:02"), "Líder", "direccion", "Asigna zona de búsqueda", "Ciudad Demo · hostelería, belleza, talleres", "marketing", "", "ok", "ejemplo"],
      ["D04", t("10:20"), "Prospector", "marketing", "Entrega negocios", "5 negocios, 2 cualificados", "organizacion", "", "ok", "ejemplo"],
      ["D05", t("10:25"), "Operaciones", "organizacion", "Crea evento en el calendario", "Reunión con Taller de Muestra", "ventas", "E03", "ok", "ejemplo"],
      ["D06", t("10:30"), "Comercial", "ventas", "Prepara guiones de llamada", "2 guiones personalizados", "organizacion", "", "ok", "ejemplo"],
      ["D07", t("11:00"), "Líder", "direccion", "Recibe OK de pedido", "Carta QR para Café Prototipo", "desarrollo", "E04", "ok", "ejemplo"],
      ["D08", t("11:05"), "Codex", "calidad", "Genera imágenes", "4 imágenes ilustrativas", "desarrollo", "E04", "ok", "ejemplo"],
      ["D09", t("11:40"), "Producto final", "desarrollo", "Construye la carta QR", "Primera versión lista", "calidad", "E04", "ok", "ejemplo"],
      ["D10", t("11:50"), "Codex", "calidad", "Revisa el diseño", "Pide cambios de contraste", "desarrollo", "E04", "bloqueo", "ejemplo"],
      ["D11", t("12:10"), "Producto final", "desarrollo", "Entrega ZIP", "Listo para subir al hosting", "direccion", "E04", "ok", "ejemplo"]
    ])
  };
};
