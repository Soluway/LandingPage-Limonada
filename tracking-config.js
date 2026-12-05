/* IDs de los tags de publicidad. Vacío = ese tag no se carga (la atribución funciona igual).
   Son públicos (viajan en cualquier página con el tag): se versionan acá a propósito.
   Mismos valores que las variables GA_MEASUREMENT_ID / GOOGLE_ADS_ID / META_PIXEL_ID de la app.
   ANTES de completarlos: la Política de Privacidad tiene que mencionar cookies de analítica y
   publicidad (ver TODO.md de limonada-app). */
window.LIMONADA_TRACKING = {
  gaId: "",       // GA4: G-XXXXXXXXXX
  adsId: "",      // Google Ads: AW-1234567890
  metaPixelId: "" // Meta Pixel: solo dígitos
};
