/* ============================================================
   Terra Golf Living · configuración de la landing
   Lo único que hay que tocar para salir al aire está aquí.
   ============================================================ */
window.TERRA_CONFIG = {
  // URL del disparador "Inbound Webhook" del workflow en GoHighLevel
  // (Automation → Workflows → trigger Inbound Webhook → copiar URL).
  // Vacío = modo prueba: el formulario no envía nada y lo muestra en consola.
  WEBHOOK_URL: '',

  // WhatsApp de atención (solo dígitos, con código de país). Pendiente: número oficial de Terra.
  WHATSAPP: '523112695246',

  // Medición. Vacío = no se carga.
  META_PIXEL_ID: '',
  GA4_ID: '',               // G-XXXXXXXXXX
  GOOGLE_ADS_ID: '',        // AW-XXXXXXXXX
  GOOGLE_ADS_LEAD_LABEL: '',// etiqueta de la conversión "Lead formulario"

  // Aviso de privacidad (pendiente). Sin esto la landing no debe salir al aire.
  PRIVACY_URL: 'aviso-de-privacidad.html',

  // Página a la que se redirige después de enviar
  THANKS_URL: 'gracias.html'
};
