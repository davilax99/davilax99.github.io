/* Configuración del CRM de Vitrina Digital.
   clientId: ID de cliente OAuth de Google (tipo "Aplicación web") creado en Google Cloud Console,
   con estos orígenes de JavaScript autorizados: https://davilax99.github.io y http://localhost:4174
   Mientras esté vacío, solo funciona la vista con datos de ejemplo. */
window.CRM_CONFIG = {
  clientId: "243606062954-30jp7qkulnju7cq0h4otvmdrmvvnbt6e.apps.googleusercontent.com",
  hoja: "1d7xLIP1D7OOsB5WgPPBRa_MjwqHXOGNEnxFFx5yfu5w",
  refrescoActividadSeg: 30,   // cada cuánto se buscan eventos nuevos de los agentes
  refrescoDatosSeg: 120       // cada cuánto se recargan negocios, llamadas, reuniones y pedidos
};
