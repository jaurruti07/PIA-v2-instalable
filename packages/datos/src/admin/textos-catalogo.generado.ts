// ARCHIVO GENERADO por scripts/admin/generar-catalogos-admin.mjs: no editar a mano.
// Catálogo de textos editables del sitio público (apps/publico/messages/*/<espacio>.json, objeto
// `editables`) por paquete texts_<módulo>, con los metadatos para el operador.
import type { CatalogoTextosGenerado } from './textos';

export const CATALOGO_TEXTOS: CatalogoTextosGenerado = /* DATOS */ {
 "idiomas": [
  {
   "codigo": "es",
   "nombre": "Español",
   "claveHeredada": "es"
  },
  {
   "codigo": "en",
   "nombre": "English",
   "claveHeredada": "en"
  },
  {
   "codigo": "quc",
   "nombre": "K'iche'",
   "claveHeredada": "kiche"
  },
  {
   "codigo": "kek",
   "nombre": "Q'eqchi'",
   "claveHeredada": "qeqchi"
  },
  {
   "codigo": "cak",
   "nombre": "Kaqchikel",
   "claveHeredada": "kaqchikel"
  },
  {
   "codigo": "mam",
   "nombre": "Mam",
   "claveHeredada": "mam"
  },
  {
   "codigo": "tzj",
   "nombre": "Tz'utujil",
   "claveHeredada": "tzutujil"
  },
  {
   "codigo": "poh",
   "nombre": "Poqomchi'",
   "claveHeredada": "poqomchi"
  }
 ],
 "modulos": {
  "portal": {
   "titulo": "Portal principal",
   "ruta": "/",
   "secciones": [
    {
     "id": "header",
     "etiqueta": "Encabezado y Navegación",
     "descripcion": "Marca institucional y etiquetas principales de la barra superior de navegación."
    },
    {
     "id": "hero",
     "etiqueta": "Portada Principal (Hero)",
     "descripcion": "Mensaje de bienvenida, título principal, subtítulo, botones de acción y encabezado de la cinta de cifras."
    },
    {
     "id": "porque_existe",
     "etiqueta": "Sección \"¿Por qué existe?\"",
     "descripcion": "Texto institucional de presentación, propósito del portal y botones de acción de la banda principal."
    },
    {
     "id": "inclusion",
     "etiqueta": "Inclusión Universal (Encabezado)",
     "descripcion": "Título, etiqueta y descripción introductoria del módulo de inclusión multilingüe y guiado auditivo."
    },
    {
     "id": "todo_comienza",
     "etiqueta": "Sección \"Todo comienza aquí\"",
     "descripcion": "Encabezado y las cuatro tarjetas introductorias de los pilares (Accede, Explora, Aprende, Reporta)."
    },
    {
     "id": "que_obtienes",
     "etiqueta": "Sección \"¿Qué obtienes?\"",
     "descripcion": "Bloque de valor y beneficios, destacados rápidos y las tres tarjetas informativas de uso ciudadano."
    },
    {
     "id": "plataformas",
     "etiqueta": "Sección \"Nuestras plataformas\"",
     "descripcion": "Encabezado del ecosistema digital y textos descriptivos de cada tarjeta del carrusel de plataformas."
    },
    {
     "id": "asi_funciona",
     "etiqueta": "Sección \"Así funciona PIA\"",
     "descripcion": "Infografía en 6 pasos del flujo ciudadano y la barra inferior de garantías."
    },
    {
     "id": "principios",
     "etiqueta": "Principios y metodología",
     "descripcion": "Fundamentos institucionales y las tres tarjetas de principios anticorrupción."
    },
    {
     "id": "acceso_directo",
     "etiqueta": "Acceso Directo (Carrusel 3D)",
     "descripcion": "Encabezado y descripciones breves de las tarjetas del carrusel interactivo de acceso directo."
    },
    {
     "id": "footer",
     "etiqueta": "Pie de página (Footer)",
     "descripcion": "Frase institucional, títulos de columnas, datos de contacto visibles y aviso de derechos."
    }
   ],
   "entradas": [
    {
     "clave": "header.pia_abbr",
     "seccion": "header",
     "etiqueta": "Sigla del portal (Encabezado)",
     "descripcion": "Abreviatura destacada junto al logotipo oficial en la barra superior.",
     "porDefecto": "PIA",
     "maximo": 20,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {}
    },
    {
     "clave": "header.pia_name",
     "seccion": "header",
     "etiqueta": "Nombre del portal (Encabezado)",
     "descripcion": "Nombre institucional mostrado junto a la sigla en la barra superior.",
     "porDefecto": "Portal Integridad Activa",
     "maximo": 80,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Active Integrity Portal"
     }
    },
    {
     "clave": "header.nav_accede",
     "seccion": "header",
     "etiqueta": "Menú superior: Grupo 1",
     "descripcion": "Etiqueta del primer menú desplegable en el encabezado.",
     "porDefecto": "Accede",
     "maximo": 30,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Access"
     }
    },
    {
     "clave": "header.nav_explora",
     "seccion": "header",
     "etiqueta": "Menú superior: Grupo 2",
     "descripcion": "Etiqueta del segundo menú desplegable en el encabezado.",
     "porDefecto": "Explora",
     "maximo": 30,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Explore",
      "kiche": "Tz'etonik",
      "qeqchi": "Sik'ok",
      "kaqchikel": "Kanoj",
      "mam": "Kano'n",
      "tzutujil": "Kanoj",
      "poqomchi": "Sik'iik"
     }
    },
    {
     "clave": "header.nav_aprende",
     "seccion": "header",
     "etiqueta": "Menú superior: Grupo 3",
     "descripcion": "Etiqueta del tercer menú desplegable en el encabezado.",
     "porDefecto": "Aprende",
     "maximo": 30,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Learn",
      "kiche": "Eta'manik",
      "qeqchi": "Tz'olek",
      "kaqchikel": "Etamab'al",
      "mam": "Xnaq'tzb'il",
      "tzutujil": "Etamab'al",
      "poqomchi": "Na'lb'iik"
     }
    },
    {
     "clave": "header.nav_reporta",
     "seccion": "header",
     "etiqueta": "Menú superior: Grupo 4",
     "descripcion": "Etiqueta del cuarto menú desplegable en el encabezado.",
     "porDefecto": "Reporta",
     "maximo": 30,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Report",
      "kiche": "Q'alajisanik",
      "qeqchi": "Yehok Maak",
      "kaqchikel": "Rujikorisaxik",
      "mam": "Xpakyab'il",
      "tzutujil": "Q'alajisanik",
      "poqomchi": "Q'orb'al Maak"
     }
    },
    {
     "clave": "hero.eyebrow",
     "seccion": "hero",
     "etiqueta": "Cintillo superior de portada",
     "descripcion": "Etiqueta breve ubicada encima del título principal en la portada.",
     "porDefecto": "Transparencia — Gobierno de Guatemala · Organismo Ejecutivo",
     "maximo": 120,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Transparency — Government of Guatemala · Executive Branch"
     }
    },
    {
     "clave": "hero.title_prefix",
     "seccion": "hero",
     "etiqueta": "Título principal — Primera línea",
     "descripcion": "Primera parte del titular principal de la portada.",
     "porDefecto": "Portal de",
     "maximo": 60,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Active"
     }
    },
    {
     "clave": "hero.title_highlight",
     "seccion": "hero",
     "etiqueta": "Título principal — Línea destacada",
     "descripcion": "Segunda línea del titular principal con resaltado de color.",
     "porDefecto": "Integridad Activa",
     "maximo": 80,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Integrity Portal"
     }
    },
    {
     "clave": "hero.subtitle",
     "seccion": "hero",
     "etiqueta": "Subtítulo de bienvenida (Hero)",
     "descripcion": "Párrafo introductorio debajo del título principal de la portada.",
     "porDefecto": "Accede a información pública, explora datos abiertos, fortalece tus conocimientos sobre integridad y reporta irregularidades administrativas, todo desde un mismo ecosistema digital",
     "maximo": 420,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Access public information, explore open data, build your knowledge of integrity and report administrative irregularities, all from a single digital ecosystem"
     }
    },
    {
     "clave": "hero.contact_label",
     "seccion": "hero",
     "etiqueta": "Etiqueta de correo visible en portada",
     "descripcion": "Texto informativo de contacto mostrado en la cápsula debajo del subtítulo.",
     "porDefecto": "info@pia.gob.gt",
     "maximo": 100,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {}
    },
    {
     "clave": "hero.cta_explore",
     "seccion": "hero",
     "etiqueta": "Botón secundario de portada",
     "descripcion": "Texto del botón que desplaza hacia el carrusel de plataformas.",
     "porDefecto": "Explorar plataformas",
     "maximo": 50,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Explore platforms"
     }
    },
    {
     "clave": "hero.cta_report",
     "seccion": "hero",
     "etiqueta": "Botón principal de portada",
     "descripcion": "Texto del botón principal para presentar una denuncia en Vigilando la Integridad.",
     "porDefecto": "Presentar denuncia administrativa",
     "maximo": 50,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "File an administrative complaint"
     }
    },
    {
     "clave": "stats.section_tag",
     "seccion": "hero",
     "etiqueta": "Encabezado de la cinta de cifras",
     "descripcion": "Etiqueta superior sobre las métricas dinámicas del ecosistema en cifras.",
     "porDefecto": "El ecosistema en cifras",
     "maximo": 80,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "The ecosystem in figures"
     }
    },
    {
     "clave": "porque.tag",
     "seccion": "porque_existe",
     "etiqueta": "Etiqueta de sección \"¿Por qué existe?\"",
     "descripcion": "Etiqueta superior en color cian de la banda de presentación institucional.",
     "porDefecto": "¿Por qué existe?",
     "maximo": 80,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Why does it exist?"
     }
    },
    {
     "clave": "porque.lead_intro",
     "seccion": "porque_existe",
     "etiqueta": "Párrafo principal — Introducción",
     "descripcion": "Texto inicial del bloque institucional antes de la frase destacada en cian.",
     "porDefecto": "El Portal de Integridad Activa (PIA) nace para reunir en un solo lugar las plataformas, herramientas y servicios digitales de la Comisión Nacional contra la Corrupción al servicio del Organismo Ejecutivo, para promover la",
     "maximo": 450,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "The Active Integrity Portal (PIA) was created to bring together in one place the platforms, tools and digital services of the National Commission Against Corruption serving the Executive Branch, in order to promote"
     }
    },
    {
     "clave": "porque.lead_emphasis",
     "seccion": "porque_existe",
     "etiqueta": "Párrafo principal — Frase destacada",
     "descripcion": "Continuación enfatizada en color cian al cierre del párrafo principal.",
     "porDefecto": "transparencia, el acceso a la información pública, la integridad institucional y la participación ciudadana",
     "maximo": 240,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "transparency, access to public information, institutional integrity and citizen participation"
     }
    },
    {
     "clave": "porque.body_intro",
     "seccion": "porque_existe",
     "etiqueta": "Segundo párrafo — Introducción",
     "descripcion": "Texto previo a las cuatro acciones destacadas en negrita.",
     "porDefecto": "Su propósito es facilitar el acceso a la información, fortalecer la cultura de integridad y brindar mecanismos para que cualquier persona pueda",
     "maximo": 320,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Its purpose is to make information easier to access, strengthen a culture of integrity and provide mechanisms so that anyone can"
     }
    },
    {
     "clave": "porque.body_verb_1",
     "seccion": "porque_existe",
     "etiqueta": "Segundo párrafo — Acción destacada 1",
     "descripcion": "Primer verbo destacado en negrita cian.",
     "porDefecto": "consultar",
     "maximo": 40,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "consult"
     }
    },
    {
     "clave": "porque.body_verb_2",
     "seccion": "porque_existe",
     "etiqueta": "Segundo párrafo — Acción destacada 2",
     "descripcion": "Segundo verbo destacado en negrita cian.",
     "porDefecto": "aprender",
     "maximo": 40,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "learn"
     }
    },
    {
     "clave": "porque.body_verb_3",
     "seccion": "porque_existe",
     "etiqueta": "Segundo párrafo — Acción destacada 3",
     "descripcion": "Tercer verbo destacado en negrita cian.",
     "porDefecto": "participar",
     "maximo": 40,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "participate"
     }
    },
    {
     "clave": "porque.body_verb_4",
     "seccion": "porque_existe",
     "etiqueta": "Segundo párrafo — Acción destacada 4",
     "descripcion": "Cuarto verbo destacado en negrita cian.",
     "porDefecto": "reportar",
     "maximo": 40,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "report"
     }
    },
    {
     "clave": "porque.body_outro",
     "seccion": "porque_existe",
     "etiqueta": "Segundo párrafo — Cierre",
     "descripcion": "Frase final después de los cuatro verbos destacados.",
     "porDefecto": "de forma sencilla y segura",
     "maximo": 140,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "simply and safely"
     }
    },
    {
     "clave": "porque.cta_explore",
     "seccion": "porque_existe",
     "etiqueta": "Botón \"Explorar plataformas\" (¿Por qué existe?)",
     "descripcion": "Primer botón de acción dentro de la tarjeta \"¿Por qué existe?\".",
     "porDefecto": "Explorar plataformas",
     "maximo": 50,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Explore platforms"
     }
    },
    {
     "clave": "porque.cta_report",
     "seccion": "porque_existe",
     "etiqueta": "Botón \"Denunciar\" (¿Por qué existe?)",
     "descripcion": "Segundo botón de acción dentro de la tarjeta \"¿Por qué existe?\".",
     "porDefecto": "Denunciar en vía administrativa",
     "maximo": 50,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "File an administrative complaint"
     }
    },
    {
     "clave": "porque.cta_inclusion",
     "seccion": "porque_existe",
     "etiqueta": "Botón de Inclusión Universal",
     "descripcion": "Etiqueta del botón que despliega el módulo de Inclusión universal y guiada.",
     "porDefecto": "Inclusión universal y guiada",
     "maximo": 60,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Universal and guided inclusion"
     }
    },
    {
     "clave": "inclusion.badge",
     "seccion": "inclusion",
     "etiqueta": "Etiqueta del módulo Inclusión Universal",
     "descripcion": "Insignia superior del panel desplegable de inclusión y guiado auditivo.",
     "porDefecto": "Inclusión Universal y Guiado Auditivo",
     "maximo": 80,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Universal Inclusion and Audio Guidance"
     }
    },
    {
     "clave": "inclusion.title",
     "seccion": "inclusion",
     "etiqueta": "Título del módulo Inclusión Universal",
     "descripcion": "Título principal del panel de explicación en idiomas originarios e inglés.",
     "porDefecto": "Explicación del Portal en Idiomas Originarios e Inglés",
     "maximo": 140,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "The Portal Explained in Indigenous Languages and English"
     }
    },
    {
     "clave": "inclusion.subtitle",
     "seccion": "inclusion",
     "etiqueta": "Descripción del módulo Inclusión Universal",
     "descripcion": "Subtítulo explicativo debajo del título de Inclusión Universal.",
     "porDefecto": "Consulte y escuche la síntesis del Portal de Integridad Activa en español, inglés e idiomas mayas originarios (K'iche', Q'eqchi', Kaqchikel y Mam)",
     "maximo": 320,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Read and listen to a summary of the Active Integrity Portal in Spanish, English and the Mayan languages K'iche', Q'eqchi', Kaqchikel and Mam"
     }
    },
    {
     "clave": "comienza.tag",
     "seccion": "todo_comienza",
     "etiqueta": "Etiqueta superior \"Todo comienza aquí\"",
     "descripcion": "Etiqueta sobre el título \"Todo comienza aquí\".",
     "porDefecto": "Portal de Integridad Activa",
     "maximo": 80,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Active Integrity Portal"
     }
    },
    {
     "clave": "comienza.title",
     "seccion": "todo_comienza",
     "etiqueta": "Título de sección \"Todo comienza aquí\"",
     "descripcion": "Título principal de la tarjeta blanca introductoria.",
     "porDefecto": "Todo comienza aquí",
     "maximo": 90,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Everything starts here"
     }
    },
    {
     "clave": "comienza.subtitle_prefix",
     "seccion": "todo_comienza",
     "etiqueta": "Subtítulo \"Todo comienza aquí\" — Inicio",
     "descripcion": "Texto inicial antes de los pilares destacados (acceder, explorar, aprender, reportar).",
     "porDefecto": "Descubre las herramientas del Portal de Integridad Activa para",
     "maximo": 220,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Discover the tools of the Active Integrity Portal to"
     }
    },
    {
     "clave": "comienza.subtitle_suffix",
     "seccion": "todo_comienza",
     "etiqueta": "Subtítulo \"Todo comienza aquí\" — Cierre",
     "descripcion": "Texto final después de los pilares destacados.",
     "porDefecto": "fortaleciendo una gestión pública más transparente e íntegra",
     "maximo": 220,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "strengthening more transparent and ethical public management"
     }
    },
    {
     "clave": "comienza.card1_title",
     "seccion": "todo_comienza",
     "etiqueta": "Pilar 1 — Título",
     "descripcion": "Título de la primera tarjeta en \"Todo comienza aquí\".",
     "porDefecto": "Accede",
     "maximo": 50,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Access"
     }
    },
    {
     "clave": "comienza.card1_desc",
     "seccion": "todo_comienza",
     "etiqueta": "Pilar 1 — Descripción",
     "descripcion": "Descripción breve de la primera tarjeta.",
     "porDefecto": "Consulta información pública y servicios institucionales",
     "maximo": 220,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Consult public information and institutional services"
     }
    },
    {
     "clave": "comienza.card2_title",
     "seccion": "todo_comienza",
     "etiqueta": "Pilar 2 — Título",
     "descripcion": "Título de la segunda tarjeta en \"Todo comienza aquí\".",
     "porDefecto": "Explora",
     "maximo": 50,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Explore",
      "kiche": "Tz'etonik",
      "qeqchi": "Sik'ok",
      "kaqchikel": "Kanoj",
      "mam": "Kano'n",
      "tzutujil": "Kanoj",
      "poqomchi": "Sik'iik"
     }
    },
    {
     "clave": "comienza.card2_desc",
     "seccion": "todo_comienza",
     "etiqueta": "Pilar 2 — Descripción",
     "descripcion": "Descripción breve de la segunda tarjeta.",
     "porDefecto": "Visualiza datos, indicadores y plataformas de transparencia",
     "maximo": 220,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "View data, indicators and transparency platforms"
     }
    },
    {
     "clave": "comienza.card3_title",
     "seccion": "todo_comienza",
     "etiqueta": "Pilar 3 — Título",
     "descripcion": "Título de la tercera tarjeta en \"Todo comienza aquí\".",
     "porDefecto": "Aprende",
     "maximo": 50,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Learn",
      "kiche": "Eta'manik",
      "qeqchi": "Tz'olek",
      "kaqchikel": "Etamab'al",
      "mam": "Xnaq'tzb'il",
      "tzutujil": "Etamab'al",
      "poqomchi": "Na'lb'iik"
     }
    },
    {
     "clave": "comienza.card3_desc",
     "seccion": "todo_comienza",
     "etiqueta": "Pilar 3 — Descripción",
     "descripcion": "Descripción breve de la tercera tarjeta.",
     "porDefecto": "Fortalece tus conocimientos sobre integridad y ética pública",
     "maximo": 220,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Build your knowledge of integrity and public ethics"
     }
    },
    {
     "clave": "comienza.card4_title",
     "seccion": "todo_comienza",
     "etiqueta": "Pilar 4 — Título",
     "descripcion": "Título de la cuarta tarjeta en \"Todo comienza aquí\".",
     "porDefecto": "Reporta",
     "maximo": 50,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Report",
      "kiche": "Q'alajisanik",
      "qeqchi": "Yehok Maak",
      "kaqchikel": "Rujikorisaxik",
      "mam": "Xpakyab'il",
      "tzutujil": "Q'alajisanik",
      "poqomchi": "Q'orb'al Maak"
     }
    },
    {
     "clave": "comienza.card4_desc",
     "seccion": "todo_comienza",
     "etiqueta": "Pilar 4 — Descripción",
     "descripcion": "Descripción breve de la cuarta tarjeta.",
     "porDefecto": "Utiliza los mecanismos oficiales para denunciar de forma administrativa",
     "maximo": 220,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Use the official mechanisms to file administrative complaints"
     }
    },
    {
     "clave": "obtienes.tag",
     "seccion": "que_obtienes",
     "etiqueta": "Etiqueta de sección \"¿Qué obtienes?\"",
     "descripcion": "Etiqueta superior encima del título \"¿Qué obtienes?\".",
     "porDefecto": "Valor y beneficios",
     "maximo": 80,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Value and benefits"
     }
    },
    {
     "clave": "obtienes.title",
     "seccion": "que_obtienes",
     "etiqueta": "Título de sección \"¿Qué obtienes?\"",
     "descripcion": "Título principal de la sección de beneficios.",
     "porDefecto": "¿Qué obtienes?",
     "maximo": 90,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "What do you get?"
     }
    },
    {
     "clave": "obtienes.highlight1_num",
     "seccion": "que_obtienes",
     "etiqueta": "Beneficio 1 — Cifra/Dato",
     "descripcion": "Valor destacado de la primera tarjeta de beneficio.",
     "porDefecto": "8",
     "maximo": 24,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {}
    },
    {
     "clave": "obtienes.highlight1_lbl",
     "seccion": "que_obtienes",
     "etiqueta": "Beneficio 1 — Etiqueta",
     "descripcion": "Título de la primera tarjeta de beneficio.",
     "porDefecto": "Plataformas",
     "maximo": 60,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Platforms"
     }
    },
    {
     "clave": "obtienes.highlight1_sub",
     "seccion": "que_obtienes",
     "etiqueta": "Beneficio 1 — Subtexto",
     "descripcion": "Texto complementario de la primera tarjeta de beneficio.",
     "porDefecto": "Integradas para la transparencia",
     "maximo": 100,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Integrated for transparency"
     }
    },
    {
     "clave": "obtienes.highlight2_num",
     "seccion": "que_obtienes",
     "etiqueta": "Beneficio 2 — Cifra/Dato",
     "descripcion": "Valor destacado de la segunda tarjeta de beneficio.",
     "porDefecto": "24/7",
     "maximo": 24,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {}
    },
    {
     "clave": "obtienes.highlight2_lbl",
     "seccion": "que_obtienes",
     "etiqueta": "Beneficio 2 — Etiqueta",
     "descripcion": "Título de la segunda tarjeta de beneficio.",
     "porDefecto": "Actualización constante",
     "maximo": 60,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Constantly updated"
     }
    },
    {
     "clave": "obtienes.highlight2_sub",
     "seccion": "que_obtienes",
     "etiqueta": "Beneficio 2 — Subtexto",
     "descripcion": "Texto complementario de la segunda tarjeta de beneficio.",
     "porDefecto": "Disponibilidad y acceso permanente",
     "maximo": 100,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Permanent availability and access"
     }
    },
    {
     "clave": "obtienes.highlight3_num",
     "seccion": "que_obtienes",
     "etiqueta": "Beneficio 3 — Cifra/Dato",
     "descripcion": "Valor destacado de la tercera tarjeta de beneficio.",
     "porDefecto": "100%",
     "maximo": 24,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {}
    },
    {
     "clave": "obtienes.highlight3_lbl",
     "seccion": "que_obtienes",
     "etiqueta": "Beneficio 3 — Etiqueta",
     "descripcion": "Título de la tercera tarjeta de beneficio.",
     "porDefecto": "Transparencia",
     "maximo": 60,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Transparency",
      "kiche": "Saqilal",
      "qeqchi": "Saqenil sa’ k’anjel",
      "kaqchikel": "Saqilal pa samaj",
      "mam": "Saqtz’il pa ak’un",
      "tzutujil": "Saqilal",
      "poqomchi": "Saqilal"
     }
    },
    {
     "clave": "obtienes.highlight3_sub",
     "seccion": "que_obtienes",
     "etiqueta": "Beneficio 3 — Subtexto",
     "descripcion": "Texto complementario de la tercera tarjeta de beneficio.",
     "porDefecto": "Información abierta y accesible",
     "maximo": 100,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Open and accessible information"
     }
    },
    {
     "clave": "obtienes.highlight4_num",
     "seccion": "que_obtienes",
     "etiqueta": "Beneficio 4 — Cifra/Dato",
     "descripcion": "Valor destacado de la cuarta tarjeta de beneficio.",
     "porDefecto": "100%",
     "maximo": 24,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {}
    },
    {
     "clave": "obtienes.highlight4_lbl",
     "seccion": "que_obtienes",
     "etiqueta": "Beneficio 4 — Etiqueta",
     "descripcion": "Título de la cuarta tarjeta de beneficio.",
     "porDefecto": "Acceso integral",
     "maximo": 60,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Comprehensive access"
     }
    },
    {
     "clave": "obtienes.highlight4_sub",
     "seccion": "que_obtienes",
     "etiqueta": "Beneficio 4 — Subtexto",
     "descripcion": "Texto complementario de la cuarta tarjeta de beneficio.",
     "porDefecto": "Ecosistema unificado para la ciudadanía",
     "maximo": 100,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "A unified ecosystem for citizens"
     }
    },
    {
     "clave": "obtienes.info1_title",
     "seccion": "que_obtienes",
     "etiqueta": "Tarjeta informativa 1 — Título",
     "descripcion": "Título de la primera tarjeta inferior (\"¿Qué puedes hacer?\").",
     "porDefecto": "¿Qué puedes hacer?",
     "maximo": 80,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "What can you do?"
     }
    },
    {
     "clave": "obtienes.info1_item1",
     "seccion": "que_obtienes",
     "etiqueta": "Tarjeta informativa 1 — Punto 1",
     "descripcion": "Primer elemento de la lista \"¿Qué puedes hacer?\".",
     "porDefecto": "Consultar información",
     "maximo": 100,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Consult information"
     }
    },
    {
     "clave": "obtienes.info1_item2",
     "seccion": "que_obtienes",
     "etiqueta": "Tarjeta informativa 1 — Punto 2",
     "descripcion": "Segundo elemento de la lista \"¿Qué puedes hacer?\".",
     "porDefecto": "Analizar datos",
     "maximo": 100,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Analyze data"
     }
    },
    {
     "clave": "obtienes.info1_item3",
     "seccion": "que_obtienes",
     "etiqueta": "Tarjeta informativa 1 — Punto 3",
     "descripcion": "Tercer elemento de la lista \"¿Qué puedes hacer?\".",
     "porDefecto": "Acceder a recursos",
     "maximo": 100,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Access resources"
     }
    },
    {
     "clave": "obtienes.info1_item4",
     "seccion": "que_obtienes",
     "etiqueta": "Tarjeta informativa 1 — Punto 4",
     "descripcion": "Cuarto elemento de la lista \"¿Qué puedes hacer?\".",
     "porDefecto": "Reportar irregularidades",
     "maximo": 100,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Report irregularities"
     }
    },
    {
     "clave": "obtienes.info2_title",
     "seccion": "que_obtienes",
     "etiqueta": "Tarjeta informativa 2 — Título",
     "descripcion": "Título de la segunda tarjeta inferior (\"¿Quién puede utilizar PIA?\").",
     "porDefecto": "¿Quién puede utilizar PIA?",
     "maximo": 80,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Who can use PIA?"
     }
    },
    {
     "clave": "obtienes.info2_item1",
     "seccion": "que_obtienes",
     "etiqueta": "Tarjeta informativa 2 — Punto 1",
     "descripcion": "Primer público objetivo en \"¿Quién puede utilizar PIA?\".",
     "porDefecto": "Población en general",
     "maximo": 100,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "The general public"
     }
    },
    {
     "clave": "obtienes.info2_item2",
     "seccion": "que_obtienes",
     "etiqueta": "Tarjeta informativa 2 — Punto 2",
     "descripcion": "Segundo público objetivo en \"¿Quién puede utilizar PIA?\".",
     "porDefecto": "Sociedad civil organizada",
     "maximo": 100,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Organized civil society"
     }
    },
    {
     "clave": "obtienes.info2_item3",
     "seccion": "que_obtienes",
     "etiqueta": "Tarjeta informativa 2 — Punto 3",
     "descripcion": "Tercer público objetivo en \"¿Quién puede utilizar PIA?\".",
     "porDefecto": "Periodistas y academia",
     "maximo": 100,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Journalists and academia"
     }
    },
    {
     "clave": "obtienes.info2_item4",
     "seccion": "que_obtienes",
     "etiqueta": "Tarjeta informativa 2 — Punto 4",
     "descripcion": "Cuarto público objetivo en \"¿Quién puede utilizar PIA?\".",
     "porDefecto": "Contratistas del Estado",
     "maximo": 100,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "State contractors"
     }
    },
    {
     "clave": "obtienes.info2_item5",
     "seccion": "que_obtienes",
     "etiqueta": "Tarjeta informativa 2 — Punto 5",
     "descripcion": "Quinto público objetivo en \"¿Quién puede utilizar PIA?\".",
     "porDefecto": "Sectores fiscalizadores",
     "maximo": 100,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Oversight bodies"
     }
    },
    {
     "clave": "obtienes.info3_title",
     "seccion": "que_obtienes",
     "etiqueta": "Tarjeta informativa 3 — Título",
     "descripcion": "Título de la tercera tarjeta inferior (\"¿Qué buscamos lograr?\").",
     "porDefecto": "¿Qué buscamos lograr?",
     "maximo": 80,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "What do we aim to achieve?"
     }
    },
    {
     "clave": "obtienes.info3_desc",
     "seccion": "que_obtienes",
     "etiqueta": "Tarjeta informativa 3 — Párrafo",
     "descripcion": "Descripción del objetivo general en \"¿Qué buscamos lograr?\".",
     "porDefecto": "Fomentar una cultura de transparencia y acceso a la información, fortalecer la integridad pública y brindar mecanismos para consultar, aprender, participar y reportar de forma sencilla y segura circunstancias del Organismo Ejecutivo.",
     "maximo": 380,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "To foster a culture of transparency and access to information, strengthen public integrity and provide mechanisms to consult, learn, participate and report matters concerning the Executive Branch simply and safely."
     }
    },
    {
     "clave": "plataformas.tag",
     "seccion": "plataformas",
     "etiqueta": "Etiqueta de sección \"Nuestras plataformas\"",
     "descripcion": "Etiqueta superior de la sección oscura del carrusel de plataformas.",
     "porDefecto": "Ecosistema digital",
     "maximo": 80,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Digital ecosystem"
     }
    },
    {
     "clave": "plataformas.title",
     "seccion": "plataformas",
     "etiqueta": "Título de sección \"Nuestras plataformas\"",
     "descripcion": "Título principal sobre el carrusel de tarjetas giratorias.",
     "porDefecto": "Nuestras plataformas",
     "maximo": 90,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Our platforms"
     }
    },
    {
     "clave": "plataformas.subtitle",
     "seccion": "plataformas",
     "etiqueta": "Subtítulo de \"Nuestras plataformas\"",
     "descripcion": "Descripción general de los componentes del ecosistema debajo del título.",
     "porDefecto": "Ocho herramientas complementarias para acceder a información, analizar, prevenir, formarse en integridad, vigilar y denunciar administrativamente",
     "maximo": 320,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Eight complementary tools to access information, analyze, prevent, train in integrity, monitor and file administrative complaints"
     }
    },
    {
     "clave": "plataformas.choose_label",
     "seccion": "plataformas",
     "etiqueta": "Texto previo a pilares en plataformas",
     "descripcion": "Texto introductorio antes de \"Accede, Explora, Aprende y Reporta\".",
     "porDefecto": "Elige cómo quieres comenzar:",
     "maximo": 100,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Choose how you want to start:"
     }
    },
    {
     "clave": "plataformas.hint",
     "seccion": "plataformas",
     "etiqueta": "Indicación interactiva de tarjetas",
     "descripcion": "Aviso informativo que indica cómo interactuar con las tarjetas giratorias.",
     "porDefecto": "Pasa el cursor o toca cada tarjeta para más información",
     "maximo": 120,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Hover over or tap each card for more information"
     }
    },
    {
     "clave": "plataformas.directorio.title",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Directorio — Nombre",
     "descripcion": "Título en el frente de la tarjeta de Directorio Acceso al Ejecutivo.",
     "porDefecto": "Directorio Acceso al Ejecutivo",
     "maximo": 80,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Executive Branch Directory"
     }
    },
    {
     "clave": "plataformas.directorio.quote",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Directorio — Frase destacada",
     "descripcion": "Cita en la parte posterior de la tarjeta Directorio.",
     "porDefecto": "\"Información pública al alcance de todos\"",
     "maximo": 140,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "\"Public information within everyone's reach\""
     }
    },
    {
     "clave": "plataformas.directorio.what_is",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Directorio — ¿Qué es?",
     "descripcion": "Descripción \"¿Qué es?\" en el reverso de Directorio.",
     "porDefecto": "Consolida los datos de contacto y los mecanismos oficiales para solicitar acceso a la información pública en las instituciones del Organismo Ejecutivo",
     "maximo": 320,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Brings together the contact details and official mechanisms for requesting access to public information in Executive Branch institutions"
     }
    },
    {
     "clave": "plataformas.directorio.why_matters",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Directorio — ¿Por qué importa?",
     "descripcion": "Texto \"¿Por qué importa?\" en el reverso de Directorio.",
     "porDefecto": "Facilita la localización de enlaces institucionales y mecanismos de solicitud",
     "maximo": 260,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Makes it easier to find institutional contacts and request mechanisms"
     }
    },
    {
     "clave": "plataformas.directorio.cta",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Directorio — Botón",
     "descripcion": "Texto del enlace en el reverso de la tarjeta Directorio.",
     "porDefecto": "Visitar",
     "maximo": 40,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Visit"
     }
    },
    {
     "clave": "plataformas.codede.title",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Transparencia CODEDE — Nombre",
     "descripcion": "Título en el frente de la tarjeta Transparencia CODEDE.",
     "porDefecto": "Transparencia CODEDE",
     "maximo": 80,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "CODEDE Transparency",
      "kiche": "Saqilal CODEDE",
      "qeqchi": "Saqenil CODEDE",
      "kaqchikel": "Saqilal CODEDE",
      "mam": "Saqtz'il CODEDE",
      "tzutujil": "Saqilal CODEDE",
      "poqomchi": "Saqilal CODEDE"
     }
    },
    {
     "clave": "plataformas.codede.quote",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Transparencia CODEDE — Frase destacada",
     "descripcion": "Cita en el reverso de la tarjeta Transparencia CODEDE.",
     "porDefecto": "\"Información pública de oficio al alcance\"",
     "maximo": 140,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "\"Proactively published public information within reach\""
     }
    },
    {
     "clave": "plataformas.codede.what_is",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Transparencia CODEDE — ¿Qué es?",
     "descripcion": "Descripción \"¿Qué es?\" en el reverso de Transparencia CODEDE.",
     "porDefecto": "Portal que consolida la información pública de oficio publicada por las instituciones del Organismo Ejecutivo",
     "maximo": 320,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Portal that brings together the public information proactively published by Executive Branch institutions"
     }
    },
    {
     "clave": "plataformas.codede.why_matters",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Transparencia CODEDE — ¿Por qué importa?",
     "descripcion": "Texto \"¿Por qué importa?\" en el reverso de Transparencia CODEDE.",
     "porDefecto": "Garantiza el acceso proactivo a la información sin necesidad de solicitud previa",
     "maximo": 260,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Guarantees proactive access to information without a prior request"
     }
    },
    {
     "clave": "plataformas.codede.cta",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Transparencia CODEDE — Botón",
     "descripcion": "Texto del enlace en el reverso de la tarjeta Transparencia CODEDE.",
     "porDefecto": "Consultar",
     "maximo": 40,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Consult"
     }
    },
    {
     "clave": "plataformas.gobierno.title",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Tu Gobierno en Números — Nombre",
     "descripcion": "Título en el frente de la tarjeta Tu Gobierno en Números.",
     "porDefecto": "Tu Gobierno en Números",
     "maximo": 80,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Government in Numbers"
     }
    },
    {
     "clave": "plataformas.gobierno.quote",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Tu Gobierno en Números — Frase destacada",
     "descripcion": "Cita en el reverso de la tarjeta Tu Gobierno en Números.",
     "porDefecto": "\"Datos claros, gestión transparente\"",
     "maximo": 140,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "\"Clear data, transparent management\""
     }
    },
    {
     "clave": "plataformas.gobierno.what_is",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Tu Gobierno en Números — ¿Qué es?",
     "descripcion": "Descripción \"¿Qué es?\" en el reverso de Tu Gobierno en Números.",
     "porDefecto": "Tableros de rendición de cuentas con indicadores de gestión, ejecución presupuestaria y resultados institucionales",
     "maximo": 320,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Accountability dashboards with management indicators, budget execution and institutional results"
     }
    },
    {
     "clave": "plataformas.gobierno.why_matters",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Tu Gobierno en Números — ¿Por qué importa?",
     "descripcion": "Texto \"¿Por qué importa?\" en el reverso de Tu Gobierno en Números.",
     "porDefecto": "Permite a la ciudadanía consultar y compartir información pública de forma accesible",
     "maximo": 260,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Lets citizens consult and share public information in an accessible way"
     }
    },
    {
     "clave": "plataformas.gobierno.cta",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Tu Gobierno en Números — Botón",
     "descripcion": "Texto del enlace en el reverso de la tarjeta Tu Gobierno en Números.",
     "porDefecto": "Explorar",
     "maximo": 40,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Explore"
     }
    },
    {
     "clave": "plataformas.radiografia.title",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Radiografía — Nombre",
     "descripcion": "Título en el frente de la tarjeta Radiografía de la Corrupción.",
     "porDefecto": "Radiografía de la Corrupción",
     "maximo": 80,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Corruption Radiography",
      "kiche": "Q'alajisanik Itzelal",
      "qeqchi": "Xcha'alil li Moko Tiik Ta",
      "kaqchikel": "Rutz'etbal Itzelal",
      "mam": "T-tz'etb'il Myaw Ba'n",
      "tzutujil": "Rilbal Elaq'",
      "poqomchi": "Rilb'al Maak"
     }
    },
    {
     "clave": "plataformas.radiografia.quote",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Radiografía — Frase destacada",
     "descripcion": "Cita en el reverso de la tarjeta Radiografía de la Corrupción.",
     "porDefecto": "\"Los datos fortalecen el combate a la corrupción\"",
     "maximo": 140,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "\"Data strengthens the fight against corruption\""
     }
    },
    {
     "clave": "plataformas.radiografia.what_is",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Radiografía — ¿Qué es?",
     "descripcion": "Descripción \"¿Qué es?\" en el reverso de Radiografía de la Corrupción.",
     "porDefecto": "Plataforma que muestra información actualizada sobre denuncias penales y querellas, tendencias e instituciones denunciantes",
     "maximo": 320,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Platform with up-to-date information on criminal complaints and lawsuits, trends and the institutions that filed them"
     }
    },
    {
     "clave": "plataformas.radiografia.why_matters",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Radiografía — ¿Por qué importa?",
     "descripcion": "Texto \"¿Por qué importa?\" en el reverso de Radiografía de la Corrupción.",
     "porDefecto": "Convierte datos en transparencia activa y permite la auditoría social",
     "maximo": 260,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Turns data into active transparency and enables social oversight"
     }
    },
    {
     "clave": "plataformas.radiografia.cta",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Radiografía — Botón",
     "descripcion": "Texto del enlace en el reverso de Radiografía de la Corrupción.",
     "porDefecto": "Explorar",
     "maximo": 40,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Explore"
     }
    },
    {
     "clave": "plataformas.riesgo.title",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Riesgo en la Mira — Nombre",
     "descripcion": "Título en el frente de la tarjeta Riesgo en la Mira.",
     "porDefecto": "Riesgo en la Mira",
     "maximo": 80,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Risk Spotlight",
      "kiche": "Q'atb'al Elq'anem",
      "qeqchi": "Xk'amb'al li C'a'ux",
      "kaqchikel": "Tz'etoj Ruyonal Elaq'",
      "mam": "T-tz'etb'il Elq'",
      "tzutujil": "Chajinik Elaq'",
      "poqomchi": "Cha'jnil Elaq'"
     }
    },
    {
     "clave": "plataformas.riesgo.quote",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Riesgo en la Mira — Frase destacada",
     "descripcion": "Cita en el reverso de la tarjeta Riesgo en la Mira.",
     "porDefecto": "\"La prevención comienza identificando los riesgos\"",
     "maximo": 140,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "\"Prevention begins by identifying risks\""
     }
    },
    {
     "clave": "plataformas.riesgo.what_is",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Riesgo en la Mira — ¿Qué es?",
     "descripcion": "Descripción \"¿Qué es?\" en el reverso de Riesgo en la Mira.",
     "porDefecto": "Plataforma que muestra el estado de cumplimiento institucional en gestión de riesgos de corrupción, con semaforización",
     "maximo": 320,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Platform showing each institution's compliance status in managing corruption risks, with a traffic-light system"
     }
    },
    {
     "clave": "plataformas.riesgo.why_matters",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Riesgo en la Mira — ¿Por qué importa?",
     "descripcion": "Texto \"¿Por qué importa?\" en el reverso de Riesgo en la Mira.",
     "porDefecto": "Genera presión reputacional positiva y consolida la cultura de integridad preventiva",
     "maximo": 260,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Creates positive reputational pressure and consolidates a culture of preventive integrity"
     }
    },
    {
     "clave": "plataformas.riesgo.cta",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Riesgo en la Mira — Botón",
     "descripcion": "Texto del enlace en el reverso de Riesgo en la Mira.",
     "porDefecto": "Ver",
     "maximo": 40,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "View"
     }
    },
    {
     "clave": "plataformas.acadeti.title",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta ACADETI — Nombre",
     "descripcion": "Título en el frente de la tarjeta ACADETI.",
     "porDefecto": "ACADETI",
     "maximo": 80,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "ACADETI Academy",
      "kiche": "Tijob'al ACADETI",
      "qeqchi": "Tz'oleb'aal ACADETI",
      "kaqchikel": "Tijob'al ACADETI",
      "mam": "Ja te Xnaq'tzb'il ACADETI",
      "tzutujil": "Tijob'al ACADETI",
      "poqomchi": "Tijob'al ACADETI"
     }
    },
    {
     "clave": "plataformas.acadeti.quote",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta ACADETI — Frase destacada",
     "descripcion": "Cita en el reverso de la tarjeta ACADETI.",
     "porDefecto": "\"Formación continua para la integridad\"",
     "maximo": 140,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "\"Continuous training for integrity\""
     }
    },
    {
     "clave": "plataformas.acadeti.what_is",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta ACADETI — ¿Qué es?",
     "descripcion": "Descripción \"¿Qué es?\" en el reverso de ACADETI.",
     "porDefecto": "Plataforma educativa con cursos, materiales y recursos para fortalecer competencias en transparencia y ética pública",
     "maximo": 320,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Educational platform with courses, materials and resources to strengthen skills in transparency and public ethics"
     }
    },
    {
     "clave": "plataformas.acadeti.why_matters",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta ACADETI — ¿Por qué importa?",
     "descripcion": "Texto \"¿Por qué importa?\" en el reverso de ACADETI.",
     "porDefecto": "Capacita a servidores públicos y ciudadanía en buenas prácticas de integridad",
     "maximo": 260,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Trains public servants and citizens in good integrity practices"
     }
    },
    {
     "clave": "plataformas.acadeti.cta",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta ACADETI — Botón",
     "descripcion": "Texto del enlace en el reverso de ACADETI.",
     "porDefecto": "Entrar",
     "maximo": 40,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Enter"
     }
    },
    {
     "clave": "plataformas.canales.title",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Canales por la Integridad — Nombre",
     "descripcion": "Título en el frente de la tarjeta Canales por la Integridad.",
     "porDefecto": "Canales por la Integridad",
     "maximo": 80,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Channels for Integrity",
      "kiche": "B'e rech Jikomal",
      "qeqchi": "B'e re Tiikilal",
      "kaqchikel": "B'ey richin Jikomal",
      "mam": "Be te Jikomal",
      "tzutujil": "B'ey rech Jikomal",
      "poqomchi": "B'e re Jikomal"
     }
    },
    {
     "clave": "plataformas.canales.quote",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Canales por la Integridad — Frase destacada",
     "descripcion": "Cita en el reverso de la tarjeta Canales por la Integridad.",
     "porDefecto": "\"La integridad pública es un compromiso de todos\"",
     "maximo": 140,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "\"Public integrity is everyone's commitment\""
     }
    },
    {
     "clave": "plataformas.canales.what_is",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Canales por la Integridad — ¿Qué es?",
     "descripcion": "Descripción \"¿Qué es?\" en el reverso de Canales por la Integridad.",
     "porDefecto": "Directorio interactivo que reúne todos los canales de denuncia administrativa del Organismo Ejecutivo",
     "maximo": 320,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Interactive directory that brings together all the administrative reporting channels of the Executive Branch"
     }
    },
    {
     "clave": "plataformas.canales.why_matters",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Canales por la Integridad — ¿Por qué importa?",
     "descripcion": "Texto \"¿Por qué importa?\" en el reverso de Canales por la Integridad.",
     "porDefecto": "Fortalece la transparencia, reduce barreras y centraliza la información",
     "maximo": 260,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Strengthens transparency, reduces barriers and centralizes information"
     }
    },
    {
     "clave": "plataformas.canales.cta",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Canales por la Integridad — Botón",
     "descripcion": "Texto del enlace en el reverso de Canales por la Integridad.",
     "porDefecto": "Consultar",
     "maximo": 40,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Consult"
     }
    },
    {
     "clave": "plataformas.vigilando.title",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Vigilando la Integridad — Nombre",
     "descripcion": "Título en el frente de la tarjeta Vigilando la Integridad.",
     "porDefecto": "Vigilando la Integridad",
     "maximo": 80,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {}
    },
    {
     "clave": "plataformas.vigilando.quote",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Vigilando la Integridad — Frase destacada",
     "descripcion": "Cita en el reverso de la tarjeta Vigilando la Integridad.",
     "porDefecto": "\"Ante irregularidades, denunciar es clave\"",
     "maximo": 140,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "\"When facing irregularities, reporting is key\""
     }
    },
    {
     "clave": "plataformas.vigilando.what_is",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Vigilando la Integridad — ¿Qué es?",
     "descripcion": "Descripción \"¿Qué es?\" en el reverso de Vigilando la Integridad.",
     "porDefecto": "Plataforma oficial para canalizar denuncias administrativas en línea, disponible 24/7",
     "maximo": 320,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Official platform for filing administrative complaints online, available 24/7"
     }
    },
    {
     "clave": "plataformas.vigilando.why_matters",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Vigilando la Integridad — ¿Por qué importa?",
     "descripcion": "Texto \"¿Por qué importa?\" en el reverso de Vigilando la Integridad.",
     "porDefecto": "Centraliza denuncias administrativas, mejora tiempos de respuesta",
     "maximo": 260,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Centralizes administrative complaints and improves response times"
     }
    },
    {
     "clave": "plataformas.vigilando.cta",
     "seccion": "plataformas",
     "etiqueta": "Tarjeta Vigilando la Integridad — Botón",
     "descripcion": "Texto del enlace en el reverso de Vigilando la Integridad.",
     "porDefecto": "Denunciar",
     "maximo": 40,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Report"
     }
    },
    {
     "clave": "funciona.badge",
     "seccion": "asi_funciona",
     "etiqueta": "Insignia de sección \"Así funciona PIA\"",
     "descripcion": "Cápsula superior encima del título \"Así funciona PIA\".",
     "porDefecto": "Flujo de navegación e interacción",
     "maximo": 80,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Navigation and interaction flow"
     }
    },
    {
     "clave": "funciona.title",
     "seccion": "asi_funciona",
     "etiqueta": "Título de sección \"Así funciona PIA\"",
     "descripcion": "Título principal de la infografía de flujo en 6 pasos.",
     "porDefecto": "Así funciona PIA",
     "maximo": 90,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "How PIA works"
     }
    },
    {
     "clave": "funciona.subtitle",
     "seccion": "asi_funciona",
     "etiqueta": "Subtítulo de \"Así funciona PIA\"",
     "descripcion": "Párrafo introductorio de la línea de tiempo interactiva.",
     "porDefecto": "Un proceso guiado e intuitivo en 6 etapas que conecta las necesidades ciudadanas con el ecosistema de datos abiertos, fiscalización y denuncia administrativa",
     "maximo": 320,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "A guided, intuitive 6-stage process that connects citizens' needs with the ecosystem of open data, oversight and administrative complaints"
     }
    },
    {
     "clave": "funciona.step1_tag",
     "seccion": "asi_funciona",
     "etiqueta": "Paso 1 — Etiqueta",
     "descripcion": "Etiqueta de paso en la primera tarjeta del flujo.",
     "porDefecto": "Paso 01",
     "maximo": 30,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Step 01"
     }
    },
    {
     "clave": "funciona.step1_title",
     "seccion": "asi_funciona",
     "etiqueta": "Paso 1 — Título",
     "descripcion": "Título de la primera etapa del flujo.",
     "porDefecto": "1. Identificación de necesidad",
     "maximo": 100,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "1. Identify your need"
     }
    },
    {
     "clave": "funciona.step1_desc",
     "seccion": "asi_funciona",
     "etiqueta": "Paso 1 — Descripción",
     "descripcion": "Texto explicativo del paso 1.",
     "porDefecto": "Reconoce qué tipo de información pública o servicio requieres: solicitudes de datos, monitoreo de riesgos de corrupción, presentar denuncias administrativas, entre otros",
     "maximo": 320,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Recognize what kind of public information or service you need: data requests, monitoring of corruption risks, filing administrative complaints, among others"
     }
    },
    {
     "clave": "funciona.step2_tag",
     "seccion": "asi_funciona",
     "etiqueta": "Paso 2 — Etiqueta",
     "descripcion": "Etiqueta de paso en la segunda tarjeta del flujo.",
     "porDefecto": "Paso 02",
     "maximo": 30,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Step 02"
     }
    },
    {
     "clave": "funciona.step2_title",
     "seccion": "asi_funciona",
     "etiqueta": "Paso 2 — Título",
     "descripcion": "Título de la segunda etapa del flujo.",
     "porDefecto": "2. Selección de plataforma",
     "maximo": 100,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "2. Choose a platform"
     }
    },
    {
     "clave": "funciona.step2_desc",
     "seccion": "asi_funciona",
     "etiqueta": "Paso 2 — Descripción",
     "descripcion": "Texto explicativo del paso 2.",
     "porDefecto": "Navega entre las 8 plataformas del ecosistema PIA y elige la especializada para tu consulta (Directorio Acceso al Ejecutivo, Transparencia CODEDE, ACADETI, Canales por la Integridad, entre otros)",
     "maximo": 320,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Browse the 8 platforms of the PIA ecosystem and choose the one specialized in your query (Executive Branch Directory, CODEDE Transparency, ACADETI, Channels for Integrity, among others)"
     }
    },
    {
     "clave": "funciona.step3_tag",
     "seccion": "asi_funciona",
     "etiqueta": "Paso 3 — Etiqueta",
     "descripcion": "Etiqueta de paso en la tercera tarjeta del flujo.",
     "porDefecto": "Paso 03",
     "maximo": 30,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Step 03"
     }
    },
    {
     "clave": "funciona.step3_title",
     "seccion": "asi_funciona",
     "etiqueta": "Paso 3 — Título",
     "descripcion": "Título de la tercera etapa del flujo.",
     "porDefecto": "3. Consulta o interacción",
     "maximo": 100,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "3. Consult or interact"
     }
    },
    {
     "clave": "funciona.step3_desc",
     "seccion": "asi_funciona",
     "etiqueta": "Paso 3 — Descripción",
     "descripcion": "Texto explicativo del paso 3.",
     "porDefecto": "Accede directamente a tableros, buscadores interactivos, módulos de formación o al formulario seguro de denuncias 24/7",
     "maximo": 320,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Go directly to dashboards, interactive search tools, training modules or the secure 24/7 complaint form"
     }
    },
    {
     "clave": "funciona.step4_tag",
     "seccion": "asi_funciona",
     "etiqueta": "Paso 4 — Etiqueta",
     "descripcion": "Etiqueta de paso en la cuarta tarjeta del flujo.",
     "porDefecto": "Paso 04",
     "maximo": 30,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Step 04"
     }
    },
    {
     "clave": "funciona.step4_title",
     "seccion": "asi_funciona",
     "etiqueta": "Paso 4 — Título",
     "descripcion": "Título de la cuarta etapa del flujo.",
     "porDefecto": "4. Obtención de datos",
     "maximo": 100,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "4. Get the data"
     }
    },
    {
     "clave": "funciona.step4_desc",
     "seccion": "asi_funciona",
     "etiqueta": "Paso 4 — Descripción",
     "descripcion": "Texto explicativo del paso 4.",
     "porDefecto": "Visualiza datos abiertos, indicadores institucionales, certificaciones de cursos o números de correlativo de seguimiento",
     "maximo": 320,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "View open data, institutional indicators, course certificates or tracking reference numbers"
     }
    },
    {
     "clave": "funciona.step5_tag",
     "seccion": "asi_funciona",
     "etiqueta": "Paso 5 — Etiqueta",
     "descripcion": "Etiqueta de paso en la quinta tarjeta del flujo.",
     "porDefecto": "Paso 05",
     "maximo": 30,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Step 05"
     }
    },
    {
     "clave": "funciona.step5_title",
     "seccion": "asi_funciona",
     "etiqueta": "Paso 5 — Título",
     "descripcion": "Título de la quinta etapa del flujo.",
     "porDefecto": "5. Participación activa",
     "maximo": 100,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "5. Take an active part"
     }
    },
    {
     "clave": "funciona.step5_desc",
     "seccion": "asi_funciona",
     "etiqueta": "Paso 5 — Descripción",
     "descripcion": "Texto explicativo del paso 5.",
     "porDefecto": "Utiliza la información para auditar la gestión pública, ejercer tu derecho de petición o alertar sobre posibles anomalías de forma segura",
     "maximo": 320,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Use the information to audit public management, exercise your right of petition or safely flag possible anomalies"
     }
    },
    {
     "clave": "funciona.step6_tag",
     "seccion": "asi_funciona",
     "etiqueta": "Paso 6 — Etiqueta",
     "descripcion": "Etiqueta de paso en la tarjeta final del flujo.",
     "porDefecto": "Paso Final",
     "maximo": 30,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Final Step"
     }
    },
    {
     "clave": "funciona.step6_title",
     "seccion": "asi_funciona",
     "etiqueta": "Paso 6 — Título",
     "descripcion": "Título de la sexta y última etapa del flujo.",
     "porDefecto": "6. Fortalecimiento de Integridad",
     "maximo": 100,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "6. Stronger Integrity"
     }
    },
    {
     "clave": "funciona.step6_desc",
     "seccion": "asi_funciona",
     "etiqueta": "Paso 6 — Descripción",
     "descripcion": "Texto explicativo del paso 6.",
     "porDefecto": "Cada consulta, denuncia y acción fiscalizadora impulsa la cultura de probidad, reduce la opacidad y fortalece el Estado de Derecho",
     "maximo": 320,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Every query, complaint and oversight action drives a culture of probity, reduces opacity and strengthens the rule of law"
     }
    },
    {
     "clave": "funciona.feat1_title",
     "seccion": "asi_funciona",
     "etiqueta": "Garantía 1 — Título",
     "descripcion": "Título del primer recuadro inferior de garantías en \"Así funciona PIA\".",
     "porDefecto": "Actualización constante",
     "maximo": 60,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Constantly updated"
     }
    },
    {
     "clave": "funciona.feat1_desc",
     "seccion": "asi_funciona",
     "etiqueta": "Garantía 1 — Descripción",
     "descripcion": "Subtítulo del primer recuadro de garantías.",
     "porDefecto": "Información relevante en tiempo real",
     "maximo": 100,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Relevant information in real time"
     }
    },
    {
     "clave": "funciona.feat2_title",
     "seccion": "asi_funciona",
     "etiqueta": "Garantía 2 — Título",
     "descripcion": "Título del segundo recuadro inferior de garantías.",
     "porDefecto": "Disponible 24/7",
     "maximo": 60,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Available 24/7"
     }
    },
    {
     "clave": "funciona.feat2_desc",
     "seccion": "asi_funciona",
     "etiqueta": "Garantía 2 — Descripción",
     "descripcion": "Subtítulo del segundo recuadro de garantías.",
     "porDefecto": "Plataformas digitales activas",
     "maximo": 100,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Active digital platforms"
     }
    },
    {
     "clave": "funciona.feat3_title",
     "seccion": "asi_funciona",
     "etiqueta": "Garantía 3 — Título",
     "descripcion": "Título del tercer recuadro inferior de garantías.",
     "porDefecto": "Datos Abiertos",
     "maximo": 60,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Open Data"
     }
    },
    {
     "clave": "funciona.feat3_desc",
     "seccion": "asi_funciona",
     "etiqueta": "Garantía 3 — Descripción",
     "descripcion": "Subtítulo del tercer recuadro de garantías.",
     "porDefecto": "Visualización transparente",
     "maximo": 100,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Transparent visualization"
     }
    },
    {
     "clave": "funciona.feat4_title",
     "seccion": "asi_funciona",
     "etiqueta": "Garantía 4 — Título",
     "descripcion": "Título del cuarto recuadro inferior de garantías.",
     "porDefecto": "Seguimiento oficial",
     "maximo": 60,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Official follow-up"
     }
    },
    {
     "clave": "funciona.feat4_desc",
     "seccion": "asi_funciona",
     "etiqueta": "Garantía 4 — Descripción",
     "descripcion": "Subtítulo del cuarto recuadro de garantías.",
     "porDefecto": "Canales institucionales",
     "maximo": 100,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Institutional channels"
     }
    },
    {
     "clave": "principios.tag",
     "seccion": "principios",
     "etiqueta": "Etiqueta de sección \"Principios y metodología\"",
     "descripcion": "Etiqueta superior de la sección de principios institucionales.",
     "porDefecto": "¿En qué se basa este ecosistema?",
     "maximo": 80,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "What is this ecosystem based on?"
     }
    },
    {
     "clave": "principios.title",
     "seccion": "principios",
     "etiqueta": "Título de sección \"Principios y metodología\"",
     "descripcion": "Título principal de la banda de principios.",
     "porDefecto": "Principios y metodología",
     "maximo": 90,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Principles and methodology"
     }
    },
    {
     "clave": "principios.subtitle",
     "seccion": "principios",
     "etiqueta": "Subtítulo de \"Principios y metodología\"",
     "descripcion": "Párrafo introductorio sobre la lucha contra la corrupción y fortalecimiento estatal.",
     "porDefecto": "La lucha contra la corrupción constituye un pilar esencial para el desarrollo sostenible y el bienestar de la población guatemalteca. Este proyecto nace con el propósito de fortalecer a las instituciones del Estado y de promover la transparencia en cada una de sus acciones.",
     "maximo": 420,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "The fight against corruption is an essential pillar for sustainable development and the well-being of the Guatemalan people. This project was created to strengthen State institutions and promote transparency in each of their actions."
     }
    },
    {
     "clave": "principios.card1_title",
     "seccion": "principios",
     "etiqueta": "Principio 1 — Título",
     "descripcion": "Título de la primera tarjeta de principios.",
     "porDefecto": "Gestión y acompañamiento especializado",
     "maximo": 100,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Specialized management and support"
     }
    },
    {
     "clave": "principios.card1_desc",
     "seccion": "principios",
     "etiqueta": "Principio 1 — Descripción",
     "descripcion": "Texto de la primera tarjeta de principios.",
     "porDefecto": "Cada institución del Organismo Ejecutivo cuenta con una Instancia de Asuntos de Probidad que permite un abordaje integral y especializado en materia de prevención y combate de la corrupción",
     "maximo": 320,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Every Executive Branch institution has a Probity Affairs Unit that provides a comprehensive, specialized approach to preventing and fighting corruption"
     }
    },
    {
     "clave": "principios.card2_title",
     "seccion": "principios",
     "etiqueta": "Principio 2 — Título",
     "descripcion": "Título de la segunda tarjeta de principios.",
     "porDefecto": "Compromiso anticorrupción",
     "maximo": 100,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Anti-corruption commitment"
     }
    },
    {
     "clave": "principios.card2_desc",
     "seccion": "principios",
     "etiqueta": "Principio 2 — Descripción",
     "descripcion": "Texto de la segunda tarjeta de principios.",
     "porDefecto": "Impulso por la transparencia y rendición de cuentas permite transformar la administración del Organismo Ejecutivo en acciones concretas y visibles para la ciudadanía",
     "maximo": 320,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "The drive for transparency and accountability turns the administration of the Executive Branch into concrete actions that are visible to citizens"
     }
    },
    {
     "clave": "principios.card3_title",
     "seccion": "principios",
     "etiqueta": "Principio 3 — Título",
     "descripcion": "Título de la tercera tarjeta de principios.",
     "porDefecto": "Alineado con estándares internacionales",
     "maximo": 100,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Aligned with international standards"
     }
    },
    {
     "clave": "principios.card3_desc",
     "seccion": "principios",
     "etiqueta": "Principio 3 — Descripción",
     "descripcion": "Texto de la tercera tarjeta de principios.",
     "porDefecto": "El abordaje anticorrupción desarrollado dentro del Organismo Ejecutivo procura cumplir con compromisos internacionales asumidos por el Estado de Guatemala",
     "maximo": 320,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "The anti-corruption approach developed within the Executive Branch seeks to fulfill the international commitments undertaken by the State of Guatemala"
     }
    },
    {
     "clave": "acceso.tag",
     "seccion": "acceso_directo",
     "etiqueta": "Etiqueta de sección \"Acceso directo\"",
     "descripcion": "Etiqueta superior sobre el carrusel 3D de acceso directo.",
     "porDefecto": "Acceso directo",
     "maximo": 80,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Direct access"
     }
    },
    {
     "clave": "acceso.title",
     "seccion": "acceso_directo",
     "etiqueta": "Título de sección \"Accede a nuestras plataformas\"",
     "descripcion": "Título principal de la sección del carrusel 3D.",
     "porDefecto": "Accede a nuestras plataformas",
     "maximo": 90,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Go to our platforms"
     }
    },
    {
     "clave": "acceso.subtitle",
     "seccion": "acceso_directo",
     "etiqueta": "Subtítulo de \"Accede a nuestras plataformas\"",
     "descripcion": "Texto explicativo debajo del título de acceso directo.",
     "porDefecto": "Cada plataforma cumple una función diferente, pero juntas conforman un ecosistema digital para fortalecer la integridad pública. Puedes ingresar por cualquiera de ellas o recorrerlas según tu necesidad.",
     "maximo": 360,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Each platform has a different purpose, but together they form a digital ecosystem to strengthen public integrity. You can start with any of them or go through them as you need."
     }
    },
    {
     "clave": "acceso.directorio.name",
     "seccion": "acceso_directo",
     "etiqueta": "Carrusel 3D: Directorio — Nombre",
     "descripcion": "Nombre visible en la tarjeta 3D de Directorio Acceso al Ejecutivo.",
     "porDefecto": "Directorio Acceso al Ejecutivo",
     "maximo": 80,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Executive Branch Directory"
     }
    },
    {
     "clave": "acceso.directorio.desc",
     "seccion": "acceso_directo",
     "etiqueta": "Carrusel 3D: Directorio — Descripción",
     "descripcion": "Resumen breve en la tarjeta 3D de Directorio.",
     "porDefecto": "Consolida datos de contacto y mecanismos de acceso a la información",
     "maximo": 200,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Brings together contact details and mechanisms for accessing information"
     }
    },
    {
     "clave": "acceso.directorio.pill",
     "seccion": "acceso_directo",
     "etiqueta": "Carrusel 3D: Directorio — Botón",
     "descripcion": "Etiqueta del botón inferior de la tarjeta 3D de Directorio.",
     "porDefecto": "Accede",
     "maximo": 30,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Access"
     }
    },
    {
     "clave": "acceso.codede.name",
     "seccion": "acceso_directo",
     "etiqueta": "Carrusel 3D: Transparencia CODEDE — Nombre",
     "descripcion": "Nombre visible en la tarjeta 3D de Transparencia CODEDE.",
     "porDefecto": "Transparencia CODEDE",
     "maximo": 80,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "CODEDE Transparency",
      "kiche": "Saqilal CODEDE",
      "qeqchi": "Saqenil CODEDE",
      "kaqchikel": "Saqilal CODEDE",
      "mam": "Saqtz'il CODEDE",
      "tzutujil": "Saqilal CODEDE",
      "poqomchi": "Saqilal CODEDE"
     }
    },
    {
     "clave": "acceso.codede.desc",
     "seccion": "acceso_directo",
     "etiqueta": "Carrusel 3D: Transparencia CODEDE — Descripción",
     "descripcion": "Resumen breve en la tarjeta 3D de Transparencia CODEDE.",
     "porDefecto": "Información pública de oficio del Organismo Ejecutivo",
     "maximo": 200,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Proactively published public information of the Executive Branch"
     }
    },
    {
     "clave": "acceso.codede.pill",
     "seccion": "acceso_directo",
     "etiqueta": "Carrusel 3D: Transparencia CODEDE — Botón",
     "descripcion": "Etiqueta del botón inferior de la tarjeta 3D de Transparencia CODEDE.",
     "porDefecto": "Explora",
     "maximo": 30,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Explore",
      "kiche": "Tz'etonik",
      "qeqchi": "Sik'ok",
      "kaqchikel": "Kanoj",
      "mam": "Kano'n",
      "tzutujil": "Kanoj",
      "poqomchi": "Sik'iik"
     }
    },
    {
     "clave": "acceso.gobierno.name",
     "seccion": "acceso_directo",
     "etiqueta": "Carrusel 3D: Tu Gobierno en Números — Nombre",
     "descripcion": "Nombre visible en la tarjeta 3D de Tu Gobierno en Números.",
     "porDefecto": "Tu Gobierno en Números",
     "maximo": 80,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Government in Numbers"
     }
    },
    {
     "clave": "acceso.gobierno.desc",
     "seccion": "acceso_directo",
     "etiqueta": "Carrusel 3D: Tu Gobierno en Números — Descripción",
     "descripcion": "Resumen breve en la tarjeta 3D de Tu Gobierno en Números.",
     "porDefecto": "Tableros de rendición de cuentas con indicadores de gestión",
     "maximo": 200,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Accountability dashboards with management indicators"
     }
    },
    {
     "clave": "acceso.gobierno.pill",
     "seccion": "acceso_directo",
     "etiqueta": "Carrusel 3D: Tu Gobierno en Números — Botón",
     "descripcion": "Etiqueta del botón inferior de la tarjeta 3D de Tu Gobierno en Números.",
     "porDefecto": "Explora",
     "maximo": 30,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Explore",
      "kiche": "Tz'etonik",
      "qeqchi": "Sik'ok",
      "kaqchikel": "Kanoj",
      "mam": "Kano'n",
      "tzutujil": "Kanoj",
      "poqomchi": "Sik'iik"
     }
    },
    {
     "clave": "acceso.radiografia.name",
     "seccion": "acceso_directo",
     "etiqueta": "Carrusel 3D: Radiografía — Nombre",
     "descripcion": "Nombre visible en la tarjeta 3D de Radiografía de la Corrupción.",
     "porDefecto": "Radiografía de la Corrupción",
     "maximo": 80,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Corruption Radiography",
      "kiche": "Q'alajisanik Itzelal",
      "qeqchi": "Xcha'alil li Moko Tiik Ta",
      "kaqchikel": "Rutz'etbal Itzelal",
      "mam": "T-tz'etb'il Myaw Ba'n",
      "tzutujil": "Rilbal Elaq'",
      "poqomchi": "Rilb'al Maak"
     }
    },
    {
     "clave": "acceso.radiografia.desc",
     "seccion": "acceso_directo",
     "etiqueta": "Carrusel 3D: Radiografía — Descripción",
     "descripcion": "Resumen breve en la tarjeta 3D de Radiografía.",
     "porDefecto": "Visualización de datos abiertos sobre denuncias penales y querellas, así como sus tendencias",
     "maximo": 200,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Open data visualization of criminal complaints and lawsuits and their trends"
     }
    },
    {
     "clave": "acceso.radiografia.pill",
     "seccion": "acceso_directo",
     "etiqueta": "Carrusel 3D: Radiografía — Botón",
     "descripcion": "Etiqueta del botón inferior de la tarjeta 3D de Radiografía.",
     "porDefecto": "Explora",
     "maximo": 30,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Explore",
      "kiche": "Tz'etonik",
      "qeqchi": "Sik'ok",
      "kaqchikel": "Kanoj",
      "mam": "Kano'n",
      "tzutujil": "Kanoj",
      "poqomchi": "Sik'iik"
     }
    },
    {
     "clave": "acceso.riesgo.name",
     "seccion": "acceso_directo",
     "etiqueta": "Carrusel 3D: Riesgo en la Mira — Nombre",
     "descripcion": "Nombre visible en la tarjeta 3D de Riesgo en la Mira.",
     "porDefecto": "Riesgo en la Mira",
     "maximo": 80,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Risk Spotlight",
      "kiche": "Q'atb'al Elq'anem",
      "qeqchi": "Xk'amb'al li C'a'ux",
      "kaqchikel": "Tz'etoj Ruyonal Elaq'",
      "mam": "T-tz'etb'il Elq'",
      "tzutujil": "Chajinik Elaq'",
      "poqomchi": "Cha'jnil Elaq'"
     }
    },
    {
     "clave": "acceso.riesgo.desc",
     "seccion": "acceso_directo",
     "etiqueta": "Carrusel 3D: Riesgo en la Mira — Descripción",
     "descripcion": "Resumen breve en la tarjeta 3D de Riesgo en la Mira.",
     "porDefecto": "Transparencia en la gestión de riesgos de corrupción a nivel institucional",
     "maximo": 200,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Transparency in the management of corruption risks at the institutional level"
     }
    },
    {
     "clave": "acceso.riesgo.pill",
     "seccion": "acceso_directo",
     "etiqueta": "Carrusel 3D: Riesgo en la Mira — Botón",
     "descripcion": "Etiqueta del botón inferior de la tarjeta 3D de Riesgo en la Mira.",
     "porDefecto": "Explora",
     "maximo": 30,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Explore",
      "kiche": "Tz'etonik",
      "qeqchi": "Sik'ok",
      "kaqchikel": "Kanoj",
      "mam": "Kano'n",
      "tzutujil": "Kanoj",
      "poqomchi": "Sik'iik"
     }
    },
    {
     "clave": "acceso.acadeti.name",
     "seccion": "acceso_directo",
     "etiqueta": "Carrusel 3D: ACADETI — Nombre",
     "descripcion": "Nombre visible en la tarjeta 3D de ACADETI.",
     "porDefecto": "ACADETI",
     "maximo": 80,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "ACADETI Academy",
      "kiche": "Tijob'al ACADETI",
      "qeqchi": "Tz'oleb'aal ACADETI",
      "kaqchikel": "Tijob'al ACADETI",
      "mam": "Ja te Xnaq'tzb'il ACADETI",
      "tzutujil": "Tijob'al ACADETI",
      "poqomchi": "Tijob'al ACADETI"
     }
    },
    {
     "clave": "acceso.acadeti.desc",
     "seccion": "acceso_directo",
     "etiqueta": "Carrusel 3D: ACADETI — Descripción",
     "descripcion": "Resumen breve en la tarjeta 3D de ACADETI.",
     "porDefecto": "Plataforma educativa para la formación en integridad",
     "maximo": 200,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Educational platform for integrity training"
     }
    },
    {
     "clave": "acceso.acadeti.pill",
     "seccion": "acceso_directo",
     "etiqueta": "Carrusel 3D: ACADETI — Botón",
     "descripcion": "Etiqueta del botón inferior de la tarjeta 3D de ACADETI.",
     "porDefecto": "Aprende",
     "maximo": 30,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Learn",
      "kiche": "Eta'manik",
      "qeqchi": "Tz'olek",
      "kaqchikel": "Etamab'al",
      "mam": "Xnaq'tzb'il",
      "tzutujil": "Etamab'al",
      "poqomchi": "Na'lb'iik"
     }
    },
    {
     "clave": "acceso.canales.name",
     "seccion": "acceso_directo",
     "etiqueta": "Carrusel 3D: Canales por la Integridad — Nombre",
     "descripcion": "Nombre visible en la tarjeta 3D de Canales por la Integridad.",
     "porDefecto": "Canales por la Integridad",
     "maximo": 80,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Channels for Integrity",
      "kiche": "B'e rech Jikomal",
      "qeqchi": "B'e re Tiikilal",
      "kaqchikel": "B'ey richin Jikomal",
      "mam": "Be te Jikomal",
      "tzutujil": "B'ey rech Jikomal",
      "poqomchi": "B'e re Jikomal"
     }
    },
    {
     "clave": "acceso.canales.desc",
     "seccion": "acceso_directo",
     "etiqueta": "Carrusel 3D: Canales por la Integridad — Descripción",
     "descripcion": "Resumen breve en la tarjeta 3D de Canales por la Integridad.",
     "porDefecto": "Directorio interactivo de canales de denuncia administrativa",
     "maximo": 200,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Interactive directory of administrative reporting channels"
     }
    },
    {
     "clave": "acceso.canales.pill",
     "seccion": "acceso_directo",
     "etiqueta": "Carrusel 3D: Canales por la Integridad — Botón",
     "descripcion": "Etiqueta del botón inferior de la tarjeta 3D de Canales por la Integridad.",
     "porDefecto": "Reporta",
     "maximo": 30,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Report",
      "kiche": "Q'alajisanik",
      "qeqchi": "Yehok Maak",
      "kaqchikel": "Rujikorisaxik",
      "mam": "Xpakyab'il",
      "tzutujil": "Q'alajisanik",
      "poqomchi": "Q'orb'al Maak"
     }
    },
    {
     "clave": "acceso.vigilando.name",
     "seccion": "acceso_directo",
     "etiqueta": "Carrusel 3D: Vigilando la Integridad — Nombre",
     "descripcion": "Nombre visible en la tarjeta 3D de Vigilando la Integridad.",
     "porDefecto": "Vigilando la Integridad",
     "maximo": 80,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {}
    },
    {
     "clave": "acceso.vigilando.desc",
     "seccion": "acceso_directo",
     "etiqueta": "Carrusel 3D: Vigilando la Integridad — Descripción",
     "descripcion": "Resumen breve en la tarjeta 3D de Vigilando la Integridad.",
     "porDefecto": "Canal oficial 24/7 para presentar denuncias administrativas de forma segura",
     "maximo": 200,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Official 24/7 channel to file administrative complaints safely"
     }
    },
    {
     "clave": "acceso.vigilando.pill",
     "seccion": "acceso_directo",
     "etiqueta": "Carrusel 3D: Vigilando la Integridad — Botón",
     "descripcion": "Etiqueta del botón inferior de la tarjeta 3D de Vigilando la Integridad.",
     "porDefecto": "Reporta",
     "maximo": 30,
     "multilinea": false,
     "espacio": "inicio",
     "traducciones": {
      "en": "Report",
      "kiche": "Q'alajisanik",
      "qeqchi": "Yehok Maak",
      "kaqchikel": "Rujikorisaxik",
      "mam": "Xpakyab'il",
      "tzutujil": "Q'alajisanik",
      "poqomchi": "Q'orb'al Maak"
     }
    },
    {
     "clave": "footer.brand_phrase",
     "seccion": "footer",
     "etiqueta": "Frase institucional del pie de página",
     "descripcion": "Párrafo debajo de los logotipos en la primera columna del pie de página.",
     "porDefecto": "Dónde hay vigilancia, hay menos corrupción. La integridad del Organismo Ejecutivo empieza con una denuncia bien canalizada.",
     "maximo": 300,
     "multilinea": true,
     "espacio": "comun",
     "traducciones": {
      "en": "Where there is oversight, there is less corruption. Integrity in the Executive Branch starts with a well-channelled complaint."
     }
    },
    {
     "clave": "footer.col1_title",
     "seccion": "footer",
     "etiqueta": "Pie de página — Título columna 1",
     "descripcion": "Encabezado de la columna de enlaces de denuncia.",
     "porDefecto": "Reporta irregularidades",
     "maximo": 60,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Report irregularities"
     }
    },
    {
     "clave": "footer.col2_title",
     "seccion": "footer",
     "etiqueta": "Pie de página — Título columna 2",
     "descripcion": "Encabezado de la columna de enlaces de exploración.",
     "porDefecto": "Explora datos",
     "maximo": 60,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Explore data"
     }
    },
    {
     "clave": "footer.col3_title",
     "seccion": "footer",
     "etiqueta": "Pie de página — Título columna 3",
     "descripcion": "Encabezado superior de la tercera columna de enlaces.",
     "porDefecto": "Accede a la información",
     "maximo": 60,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Access information"
     }
    },
    {
     "clave": "footer.col4_title",
     "seccion": "footer",
     "etiqueta": "Pie de página — Subtítulo \"Aprende\"",
     "descripcion": "Encabezado del bloque de formación en la tercera columna.",
     "porDefecto": "Aprende",
     "maximo": 60,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Learn"
     }
    },
    {
     "clave": "footer.col5_title",
     "seccion": "footer",
     "etiqueta": "Pie de página — Título de contacto",
     "descripcion": "Encabezado de la columna de contacto y redes sociales.",
     "porDefecto": "Contacto",
     "maximo": 60,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Contact"
     }
    },
    {
     "clave": "footer.contact_email",
     "seccion": "footer",
     "etiqueta": "Pie de página — Texto de correo visible",
     "descripcion": "Texto del correo electrónico visible en la sección de contacto del pie de página.",
     "porDefecto": "info@pia.gob.gt",
     "maximo": 100,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {}
    },
    {
     "clave": "footer.contact_web",
     "seccion": "footer",
     "etiqueta": "Pie de página — Texto de sitio web visible",
     "descripcion": "Texto del enlace web visible en la sección de contacto del pie de página.",
     "porDefecto": "pia.gob.gt",
     "maximo": 100,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {}
    },
    {
     "clave": "footer.copyright",
     "seccion": "footer",
     "etiqueta": "Aviso de derechos / Pie inferior",
     "descripcion": "Línea institucional ubicada en la parte inferior izquierda del pie de página.",
     "porDefecto": "© Gobierno de Guatemala 2025. Comprometidos con la integridad pública.",
     "maximo": 180,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "© Government of Guatemala 2025. Committed to public integrity."
     }
    }
   ]
  },
  "directorio": {
   "titulo": "Directorio Acceso al Ejecutivo",
   "ruta": "/directorio/",
   "secciones": [
    {
     "id": "header",
     "etiqueta": "Encabezado y Navegación",
     "descripcion": "Etiquetas principales de la barra superior de navegación."
    },
    {
     "id": "hero",
     "etiqueta": "Portada Principal (Hero)",
     "descripcion": "Cintillo superior, título, lema, descripción introductoria, botones y etiqueta de indicadores."
    },
    {
     "id": "sobre",
     "etiqueta": "Sección \"Sobre la plataforma\"",
     "descripcion": "Texto de presentación institucional y acordeón de preguntas informativas."
    },
    {
     "id": "glosario",
     "etiqueta": "Glosario de Términos",
     "descripcion": "Encabezado y tarjetas de conceptos clave del acceso a la información pública."
    },
    {
     "id": "servicios",
     "etiqueta": "Mecanismos de Acceso",
     "descripcion": "Encabezado y etiquetas de los canales disponibles en el directorio."
    },
    {
     "id": "directorio",
     "etiqueta": "Directorio y Filtros",
     "descripcion": "Encabezado principal del listado interactivo y título del panel de filtros."
    },
    {
     "id": "faq",
     "etiqueta": "Preguntas Frecuentes (FAQ)",
     "descripcion": "Encabezado y preguntas frecuentes sobre solicitudes de información pública."
    },
    {
     "id": "footer",
     "etiqueta": "Pie de página (Footer)",
     "descripcion": "Descripción institucional, títulos de columnas, datos de contacto visibles y derechos."
    }
   ],
   "entradas": [
    {
     "clave": "header.nav_accede",
     "seccion": "header",
     "etiqueta": "Menú superior: Grupo 1",
     "descripcion": "Etiqueta del primer menú desplegable en el encabezado.",
     "porDefecto": "Accede",
     "maximo": 30,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Access"
     }
    },
    {
     "clave": "header.nav_explora",
     "seccion": "header",
     "etiqueta": "Menú superior: Grupo 2",
     "descripcion": "Etiqueta del segundo menú desplegable en el encabezado.",
     "porDefecto": "Explora",
     "maximo": 30,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Explore",
      "kiche": "Tz'etonik",
      "qeqchi": "Sik'ok",
      "kaqchikel": "Kanoj",
      "mam": "Kano'n",
      "tzutujil": "Kanoj",
      "poqomchi": "Sik'iik"
     }
    },
    {
     "clave": "header.nav_aprende",
     "seccion": "header",
     "etiqueta": "Menú superior: Grupo 3",
     "descripcion": "Etiqueta del tercer menú desplegable en el encabezado.",
     "porDefecto": "Aprende",
     "maximo": 30,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Learn",
      "kiche": "Eta'manik",
      "qeqchi": "Tz'olek",
      "kaqchikel": "Etamab'al",
      "mam": "Xnaq'tzb'il",
      "tzutujil": "Etamab'al",
      "poqomchi": "Na'lb'iik"
     }
    },
    {
     "clave": "header.nav_reporta",
     "seccion": "header",
     "etiqueta": "Menú superior: Grupo 4",
     "descripcion": "Etiqueta del cuarto menú desplegable en el encabezado.",
     "porDefecto": "Reporta",
     "maximo": 30,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Report",
      "kiche": "Q'alajisanik",
      "qeqchi": "Yehok Maak",
      "kaqchikel": "Rujikorisaxik",
      "mam": "Xpakyab'il",
      "tzutujil": "Q'alajisanik",
      "poqomchi": "Q'orb'al Maak"
     }
    },
    {
     "clave": "hero.eyebrow",
     "seccion": "hero",
     "etiqueta": "Cintillo superior de portada",
     "descripcion": "Etiqueta breve ubicada encima del título principal.",
     "porDefecto": "Transparencia y Acceso a la Información",
     "maximo": 100,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "Transparency and Access to Information"
     }
    },
    {
     "clave": "hero.title_prefix",
     "seccion": "hero",
     "etiqueta": "Título principal — Primera línea",
     "descripcion": "Primera parte del título de portada.",
     "porDefecto": "Directorio:",
     "maximo": 50,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "Directory:"
     }
    },
    {
     "clave": "hero.title_highlight",
     "seccion": "hero",
     "etiqueta": "Título principal — Línea destacada",
     "descripcion": "Segunda línea destacada del título de portada.",
     "porDefecto": "Acceso al Ejecutivo",
     "maximo": 80,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "Access to the Executive"
     }
    },
    {
     "clave": "hero.lema",
     "seccion": "hero",
     "etiqueta": "Lema institucional (Portada)",
     "descripcion": "Frase corta en cian debajo del título principal.",
     "porDefecto": "Acceso a la Información Pública",
     "maximo": 100,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "Access to Public Information"
     }
    },
    {
     "clave": "hero.sub",
     "seccion": "hero",
     "etiqueta": "Subtítulo descriptivo (Hero)",
     "descripcion": "Párrafo introductorio debajo del lema en la portada.",
     "porDefecto": "Esta herramienta pone a disposición de la ciudadanía un directorio consolidado de las dependencias responsables de garantizar el acceso a la información pública en las instituciones del Organismo Ejecutivo. Su objetivo es facilitar la localización de enlaces institucionales, mecanismos de solicitud de información y datos de contacto de las unidades responsables.",
     "maximo": 520,
     "multilinea": true,
     "espacio": "directorio",
     "traducciones": {
      "en": "This tool gives citizens a consolidated directory of the units responsible for guaranteeing access to public information in the institutions of the Executive Branch. Its purpose is to make it easy to find institutional links, information request mechanisms and contact details of the responsible units."
     }
    },
    {
     "clave": "hero.cta_primary",
     "seccion": "hero",
     "etiqueta": "Botón principal de portada",
     "descripcion": "Botón que desplaza hacia el directorio interactivo.",
     "porDefecto": "Consultar Directorio",
     "maximo": 50,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "Browse the directory"
     }
    },
    {
     "clave": "hero.cta_secondary",
     "seccion": "hero",
     "etiqueta": "Botón secundario de portada",
     "descripcion": "Botón que desplaza hacia la sección \"Sobre la plataforma\".",
     "porDefecto": "Conocer más",
     "maximo": 50,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "Learn more"
     }
    },
    {
     "clave": "stats.ribbon_tag",
     "seccion": "hero",
     "etiqueta": "Encabezado de la cinta de cifras",
     "descripcion": "Etiqueta superior sobre los KPIs del módulo.",
     "porDefecto": "Indicadores del módulo",
     "maximo": 80,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "Module indicators"
     }
    },
    {
     "clave": "sobre.tag",
     "seccion": "sobre",
     "etiqueta": "Etiqueta \"Sobre la plataforma\"",
     "descripcion": "Etiqueta superior en la tarjeta informativa principal.",
     "porDefecto": "Sobre la plataforma",
     "maximo": 60,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "About the platform"
     }
    },
    {
     "clave": "sobre.lead_prefix",
     "seccion": "sobre",
     "etiqueta": "Presentación — Inicio",
     "descripcion": "Palabra inicial antes del nombre destacado de la plataforma.",
     "porDefecto": "El",
     "maximo": 30,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "The"
     }
    },
    {
     "clave": "sobre.lead_highlight",
     "seccion": "sobre",
     "etiqueta": "Presentación — Nombre destacado",
     "descripcion": "Nombre enfatizado de la plataforma en el párrafo introductorio.",
     "porDefecto": "Directorio Acceso al Ejecutivo",
     "maximo": 80,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "Directory of Access to the Executive"
     }
    },
    {
     "clave": "sobre.lead_suffix",
     "seccion": "sobre",
     "etiqueta": "Presentación — Desarrollo",
     "descripcion": "Continuación del párrafo principal de presentación.",
     "porDefecto": "centraliza información clave de las dependencias encargadas de información pública en el Organismo Ejecutivo para fortalecer la transparencia y facilitar el ejercicio del derecho de acceso a la información a ciudadanas, ciudadanos, periodistas, sociedad civil, sector público e investigadores.",
     "maximo": 480,
     "multilinea": true,
     "espacio": "directorio",
     "traducciones": {
      "en": "brings together key information on the units in charge of public information in the Executive Branch, to strengthen transparency and make it easier for citizens, journalists, civil society, the public sector and researchers to exercise their right of access to information."
     }
    },
    {
     "clave": "sobre.acc1_q",
     "seccion": "sobre",
     "etiqueta": "Acordeón 1 — Pregunta",
     "descripcion": "Primera pregunta en \"Sobre la plataforma\".",
     "porDefecto": "¿Qué es la plataforma?",
     "maximo": 140,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "What is the platform?"
     }
    },
    {
     "clave": "sobre.acc1_a",
     "seccion": "sobre",
     "etiqueta": "Acordeón 1 — Respuesta",
     "descripcion": "Respuesta de la primera pregunta informativa.",
     "porDefecto": "Es una herramienta digital centralizada de consulta pública que unifica los datos de contacto, ubicaciones y canales oficiales para solicitar acceso a la información pública en todas las dependencias e instituciones del Organismo Ejecutivo de Guatemala.",
     "maximo": 500,
     "multilinea": true,
     "espacio": "directorio",
     "traducciones": {
      "en": "A centralized public lookup tool that brings together the contact details, locations and official channels for requesting access to public information in every unit and institution of Guatemala's Executive Branch."
     }
    },
    {
     "clave": "sobre.acc2_q",
     "seccion": "sobre",
     "etiqueta": "Acordeón 2 — Pregunta",
     "descripcion": "Segunda pregunta en \"Sobre la plataforma\".",
     "porDefecto": "¿Quiénes pueden ingresar y utilizarla?",
     "maximo": 140,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "Who can use it?"
     }
    },
    {
     "clave": "sobre.acc2_a",
     "seccion": "sobre",
     "etiqueta": "Acordeón 2 — Respuesta",
     "descripcion": "Respuesta de la segunda pregunta informativa.",
     "porDefecto": "Toda la ciudadanía, estudiantes, investigadores, periodistas, servidores públicos y cualquier persona interesada en consultar información o contactar a las entidades estatales. El acceso es totalmente libre, público y gratuito, sin necesidad de registro ni credenciales.",
     "maximo": 500,
     "multilinea": true,
     "espacio": "directorio",
     "traducciones": {
      "en": "All citizens, students, researchers, journalists, public servants and anyone interested in looking up information or contacting government bodies. Access is completely free and public, with no registration or credentials required."
     }
    },
    {
     "clave": "sobre.acc3_q",
     "seccion": "sobre",
     "etiqueta": "Acordeón 3 — Pregunta",
     "descripcion": "Tercera pregunta en \"Sobre la plataforma\".",
     "porDefecto": "¿Qué puedes encontrar aquí?",
     "maximo": 140,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "What can you find here?"
     }
    },
    {
     "clave": "sobre.acc3_a",
     "seccion": "sobre",
     "etiqueta": "Acordeón 3 — Respuesta",
     "descripcion": "Respuesta de la tercera pregunta informativa.",
     "porDefecto": "Encontrarás para cada entidad información relacionada con el electrónico institucional, número de teléfono, dirección y ubicación de la Unidad, enlace para poder realizar solicitudes en línea y para información pública de oficio de cada institución.",
     "maximo": 500,
     "multilinea": true,
     "espacio": "directorio",
     "traducciones": {
      "en": "For each institution you will find its official email, phone number, the address and location of the Unit, a link for online requests and a link to its proactively published public information."
     }
    },
    {
     "clave": "sobre.acc4_q",
     "seccion": "sobre",
     "etiqueta": "Acordeón 4 — Pregunta",
     "descripcion": "Cuarta pregunta en \"Sobre la plataforma\".",
     "porDefecto": "¿Cómo usar y navegar en el directorio?",
     "maximo": 140,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "How do I use and navigate the directory?"
     }
    },
    {
     "clave": "sobre.acc4_a",
     "seccion": "sobre",
     "etiqueta": "Acordeón 4 — Respuesta",
     "descripcion": "Respuesta de la cuarta pregunta informativa.",
     "porDefecto": "Puedes buscar instituciones por nombre o palabras clave, filtrar por sector gubernamental o por disponibilidad de servicios (solicitud en línea o de oficio), alternar entre vista de tarjetas o de lista, realizar búsquedas por voz y descargar la información consolidada en reportes PDF o Excel.",
     "maximo": 520,
     "multilinea": true,
     "espacio": "directorio",
     "traducciones": {
      "en": "You can search institutions by name or keyword, filter by government sector or by available services (online request or proactive publication), switch between card and list views, search by voice and download the consolidated information as PDF or Excel reports."
     }
    },
    {
     "clave": "glosario.tag",
     "seccion": "glosario",
     "etiqueta": "Etiqueta del Glosario",
     "descripcion": "Etiqueta superior encima del título del glosario.",
     "porDefecto": "Conceptos clave",
     "maximo": 60,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "Key concepts"
     }
    },
    {
     "clave": "glosario.title",
     "seccion": "glosario",
     "etiqueta": "Título del Glosario",
     "descripcion": "Título principal de la sección de glosario.",
     "porDefecto": "Glosario de términos",
     "maximo": 100,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "Glossary of terms"
     }
    },
    {
     "clave": "glosario.card1_title",
     "seccion": "glosario",
     "etiqueta": "Glosario tarjeta 1 — Título",
     "descripcion": "Título del primer concepto del glosario.",
     "porDefecto": "Acceso a la información pública",
     "maximo": 90,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "Access to public information"
     }
    },
    {
     "clave": "glosario.card1_desc",
     "seccion": "glosario",
     "etiqueta": "Glosario tarjeta 1 — Definición",
     "descripcion": "Definición del primer concepto del glosario.",
     "porDefecto": "Derecho de toda persona a solicitar y recibir información generada por el Estado, salvo las excepciones establecidas por ley.",
     "maximo": 300,
     "multilinea": true,
     "espacio": "directorio",
     "traducciones": {
      "en": "The right of every person to request and receive information produced by the State, except for the exceptions established by law."
     }
    },
    {
     "clave": "glosario.card2_title",
     "seccion": "glosario",
     "etiqueta": "Glosario tarjeta 2 — Título",
     "descripcion": "Título del segundo concepto del glosario.",
     "porDefecto": "Transparencia",
     "maximo": 90,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "Transparency"
     }
    },
    {
     "clave": "glosario.card2_desc",
     "seccion": "glosario",
     "etiqueta": "Glosario tarjeta 2 — Definición",
     "descripcion": "Definición del segundo concepto del glosario.",
     "porDefecto": "Principio que obliga a las instituciones a publicar y facilitar el acceso a la información de su gestión, promoviendo la rendición de cuentas.",
     "maximo": 300,
     "multilinea": true,
     "espacio": "directorio",
     "traducciones": {
      "en": "Principle that requires institutions to publish and give access to information about their management, promoting accountability."
     }
    },
    {
     "clave": "glosario.card3_title",
     "seccion": "glosario",
     "etiqueta": "Glosario tarjeta 3 — Título",
     "descripcion": "Título del tercer concepto del glosario.",
     "porDefecto": "Información Pública de Oficio",
     "maximo": 90,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "Proactively published public information"
     }
    },
    {
     "clave": "glosario.card3_desc",
     "seccion": "glosario",
     "etiqueta": "Glosario tarjeta 3 — Definición",
     "descripcion": "Definición del tercer concepto del glosario.",
     "porDefecto": "Información que las entidades deben publicar de forma proactiva, sin necesidad de que sea solicitada, para garantizar la transparencia.",
     "maximo": 300,
     "multilinea": true,
     "espacio": "directorio",
     "traducciones": {
      "en": "Information that bodies must publish proactively, without being asked, to guarantee transparency."
     }
    },
    {
     "clave": "glosario.card4_title",
     "seccion": "glosario",
     "etiqueta": "Glosario tarjeta 4 — Título",
     "descripcion": "Título del cuarto concepto del glosario.",
     "porDefecto": "Solicitud de información",
     "maximo": 90,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "Information request"
     }
    },
    {
     "clave": "glosario.card4_desc",
     "seccion": "glosario",
     "etiqueta": "Glosario tarjeta 4 — Definición",
     "descripcion": "Definición del cuarto concepto del glosario.",
     "porDefecto": "Petición formal que realiza un ciudadano a una institución para obtener información pública, a través de los canales habilitados.",
     "maximo": 300,
     "multilinea": true,
     "espacio": "directorio",
     "traducciones": {
      "en": "Formal request made by a citizen to an institution to obtain public information through the available channels."
     }
    },
    {
     "clave": "glosario.card5_title",
     "seccion": "glosario",
     "etiqueta": "Glosario tarjeta 5 — Título",
     "descripcion": "Título del quinto concepto del glosario.",
     "porDefecto": "Organismo Ejecutivo",
     "maximo": 90,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "Executive Branch"
     }
    },
    {
     "clave": "glosario.card5_desc",
     "seccion": "glosario",
     "etiqueta": "Glosario tarjeta 5 — Definición",
     "descripcion": "Definición del quinto concepto del glosario.",
     "porDefecto": "Rama del Estado encargada de la administración pública, conformada por ministerios, secretarías y otras dependencias.",
     "maximo": 300,
     "multilinea": true,
     "espacio": "directorio",
     "traducciones": {
      "en": "Branch of the State in charge of public administration, made up of ministries, secretariats and other units."
     }
    },
    {
     "clave": "servicios.tag",
     "seccion": "servicios",
     "etiqueta": "Etiqueta de Servicios disponibles",
     "descripcion": "Etiqueta superior de la sección de mecanismos de acceso.",
     "porDefecto": "Servicios disponibles",
     "maximo": 60,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "Available services"
     }
    },
    {
     "clave": "servicios.title",
     "seccion": "servicios",
     "etiqueta": "Título de Mecanismos de acceso",
     "descripcion": "Título principal de la fila de servicios disponibles.",
     "porDefecto": "Mecanismos de acceso a la información",
     "maximo": 100,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "Mechanisms for accessing information"
     }
    },
    {
     "clave": "servicios.sub",
     "seccion": "servicios",
     "etiqueta": "Subtítulo de Mecanismos de acceso",
     "descripcion": "Descripción breve debajo del título de servicios disponibles.",
     "porDefecto": "Cada institución ofrece diferentes canales para ejercer tu derecho a la información.",
     "maximo": 220,
     "multilinea": true,
     "espacio": "directorio",
     "traducciones": {
      "en": "Each institution offers different channels to exercise your right to information."
     }
    },
    {
     "clave": "servicios.pill1",
     "seccion": "servicios",
     "etiqueta": "Servicio 1 — Etiqueta",
     "descripcion": "Primera insignia de servicio disponible.",
     "porDefecto": "Correo electrónico",
     "maximo": 40,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "Email"
     }
    },
    {
     "clave": "servicios.pill2",
     "seccion": "servicios",
     "etiqueta": "Servicio 2 — Etiqueta",
     "descripcion": "Segunda insignia de servicio disponible.",
     "porDefecto": "Teléfono",
     "maximo": 40,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "Phone"
     }
    },
    {
     "clave": "servicios.pill3",
     "seccion": "servicios",
     "etiqueta": "Servicio 3 — Etiqueta",
     "descripcion": "Tercera insignia de servicio disponible.",
     "porDefecto": "Solicitud en línea",
     "maximo": 40,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "Online request"
     }
    },
    {
     "clave": "servicios.pill4",
     "seccion": "servicios",
     "etiqueta": "Servicio 4 — Etiqueta",
     "descripcion": "Cuarta insignia de servicio disponible.",
     "porDefecto": "Información de oficio",
     "maximo": 40,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "Proactively published information"
     }
    },
    {
     "clave": "servicios.pill5",
     "seccion": "servicios",
     "etiqueta": "Servicio 5 — Etiqueta",
     "descripcion": "Quinta insignia de servicio disponible.",
     "porDefecto": "Atención presencial",
     "maximo": 40,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "In-person service"
     }
    },
    {
     "clave": "directorio.tag",
     "seccion": "directorio",
     "etiqueta": "Etiqueta de sección Directorio",
     "descripcion": "Etiqueta superior encima del título del listado.",
     "porDefecto": "Directorio",
     "maximo": 60,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "Directory"
     }
    },
    {
     "clave": "directorio.title",
     "seccion": "directorio",
     "etiqueta": "Título de sección Directorio",
     "descripcion": "Título principal del listado de instituciones.",
     "porDefecto": "Directorio de Acceso al Ejecutivo",
     "maximo": 100,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "Directory of Access to the Executive"
     }
    },
    {
     "clave": "directorio.disclaimer",
     "seccion": "directorio",
     "etiqueta": "Nota informativa de actualización",
     "descripcion": "Aviso institucional sobre el origen y actualización periódica debajo del título del directorio.",
     "porDefecto": "La información que se presenta ha sido proporcionada por las Unidades de Acceso a la Información Pública del Organismo Ejecutivo. La actualización de la misma es notificada por las mismas Unidades y se realiza de forma periódica.",
     "maximo": 420,
     "multilinea": true,
     "espacio": "directorio",
     "traducciones": {
      "en": "The information shown was provided by the Public Information Access Units of the Executive Branch. Updates are reported by those Units and are made periodically."
     }
    },
    {
     "clave": "directorio.filters_title",
     "seccion": "directorio",
     "etiqueta": "Título del bloque de filtros",
     "descripcion": "Encabezado de la barra de filtros de búsqueda.",
     "porDefecto": "Filtros de Búsqueda",
     "maximo": 60,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "Search filters"
     }
    },
    {
     "clave": "faq.tag",
     "seccion": "faq",
     "etiqueta": "Etiqueta de Preguntas frecuentes",
     "descripcion": "Etiqueta superior de la sección FAQ.",
     "porDefecto": "Preguntas frecuentes",
     "maximo": 60,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "Frequently asked questions"
     }
    },
    {
     "clave": "faq.title",
     "seccion": "faq",
     "etiqueta": "Título de Preguntas frecuentes",
     "descripcion": "Título principal de la sección FAQ.",
     "porDefecto": "Resolvemos tus dudas",
     "maximo": 100,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "We answer your questions"
     }
    },
    {
     "clave": "faq.sub",
     "seccion": "faq",
     "etiqueta": "Subtítulo de Preguntas frecuentes",
     "descripcion": "Descripción introductoria de la sección FAQ.",
     "porDefecto": "Respuestas a las consultas más comunes sobre el directorio y el acceso a la información pública.",
     "maximo": 240,
     "multilinea": true,
     "espacio": "directorio",
     "traducciones": {
      "en": "Answers to the most common questions about the directory and access to public information."
     }
    },
    {
     "clave": "faq.q1",
     "seccion": "faq",
     "etiqueta": "FAQ 1 — Pregunta",
     "descripcion": "Primera pregunta frecuente.",
     "porDefecto": "¿Qué es una solicitud de acceso a la información pública?",
     "maximo": 180,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "What is a request for access to public information?"
     }
    },
    {
     "clave": "faq.a1",
     "seccion": "faq",
     "etiqueta": "FAQ 1 — Respuesta",
     "descripcion": "Respuesta de la primera pregunta frecuente.",
     "porDefecto": "Es el derecho que tiene toda persona, sin necesidad de justificar su interés, de solicitar y obtener información que se encuentre en posesión de las instituciones públicas, de acuerdo con lo establecido en la Ley de Acceso a la Información Pública (Decreto 57-2008). Las entidades obligadas deben proporcionar la información solicitada, salvo las excepciones expresamente reguladas por la ley.",
     "maximo": 700,
     "multilinea": true,
     "espacio": "directorio",
     "traducciones": {
      "en": "It is the right of every person, without having to justify their interest, to request and obtain information held by public institutions, as established in the Law on Access to Public Information (Decree 57-2008). The bodies concerned must provide the requested information, except for the exceptions expressly set out in the law."
     }
    },
    {
     "clave": "faq.q2",
     "seccion": "faq",
     "etiqueta": "FAQ 2 — Pregunta",
     "descripcion": "Segunda pregunta frecuente.",
     "porDefecto": "¿Qué es la Información Pública de Oficio?",
     "maximo": 180,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "What is proactively published public information?"
     }
    },
    {
     "clave": "faq.a2",
     "seccion": "faq",
     "etiqueta": "FAQ 2 — Respuesta",
     "descripcion": "Respuesta de la segunda pregunta frecuente.",
     "porDefecto": "Es la información que las instituciones públicas están obligadas a publicar y mantener actualizada de forma permanente, sin necesidad de que exista una solicitud previa. Esta información incluye aspectos como estructura organizacional, directorios de funcionarios, presupuesto, contrataciones, programas, informes de gestión y otros datos definidos en el artículo 10 de la Ley de Acceso a la Información Pública.",
     "maximo": 700,
     "multilinea": true,
     "espacio": "directorio",
     "traducciones": {
      "en": "It is the information that public institutions must publish and keep permanently up to date without any prior request. It includes organizational structure, directories of officials, budget, procurement, programs, management reports and other data defined in article 10 of the Law on Access to Public Information."
     }
    },
    {
     "clave": "faq.q3",
     "seccion": "faq",
     "etiqueta": "FAQ 3 — Pregunta",
     "descripcion": "Tercera pregunta frecuente.",
     "porDefecto": "¿Cómo encuentro la institución que necesito?",
     "maximo": 180,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "How do I find the institution I need?"
     }
    },
    {
     "clave": "faq.a3",
     "seccion": "faq",
     "etiqueta": "FAQ 3 — Respuesta",
     "descripcion": "Respuesta de la tercera pregunta frecuente.",
     "porDefecto": "Puede utilizar el buscador y los filtros disponibles en el directorio para localizar la institución de su interés. También puede navegar por categoría, nombre de la entidad o sector gubernamental hasta encontrar la dependencia correspondiente y consultar su información de contacto y acceso a la información pública.",
     "maximo": 700,
     "multilinea": true,
     "espacio": "directorio",
     "traducciones": {
      "en": "Use the search box and the filters in the directory to find the institution you are interested in. You can also browse by category, name or government sector until you find the right unit and check its contact and public information details."
     }
    },
    {
     "clave": "faq.q4",
     "seccion": "faq",
     "etiqueta": "FAQ 4 — Pregunta",
     "descripcion": "Cuarta pregunta frecuente.",
     "porDefecto": "¿La información del directorio está actualizada?",
     "maximo": 180,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "Is the directory information up to date?"
     }
    },
    {
     "clave": "faq.a4",
     "seccion": "faq",
     "etiqueta": "FAQ 4 — Respuesta",
     "descripcion": "Respuesta de la cuarta pregunta frecuente.",
     "porDefecto": "La información publicada proviene de las fuentes oficiales de cada institución y es actualizada periódicamente. No obstante, debido a cambios administrativos, organizacionales o tecnológicos que puedan ocurrir en las entidades públicas, se recomienda verificar directamente con la institución correspondiente cualquier dato que requiera confirmación inmediata.",
     "maximo": 700,
     "multilinea": true,
     "espacio": "directorio",
     "traducciones": {
      "en": "The information comes from each institution's official sources and is updated periodically. However, because of administrative, organizational or technological changes in public bodies, we recommend confirming directly with the institution any detail that needs immediate verification."
     }
    },
    {
     "clave": "faq.q5",
     "seccion": "faq",
     "etiqueta": "FAQ 5 — Pregunta",
     "descripcion": "Quinta pregunta frecuente.",
     "porDefecto": "¿Puedo realizar solicitudes directamente desde esta plataforma?",
     "maximo": 180,
     "multilinea": false,
     "espacio": "directorio",
     "traducciones": {
      "en": "Can I submit requests directly from this platform?"
     }
    },
    {
     "clave": "faq.a5",
     "seccion": "faq",
     "etiqueta": "FAQ 5 — Respuesta",
     "descripcion": "Respuesta de la quinta pregunta frecuente.",
     "porDefecto": "No. Esta plataforma tiene un carácter informativo y de consulta. Su objetivo es facilitar el acceso a los datos de contacto, enlaces y canales oficiales de las instituciones públicas. Las solicitudes de acceso a la información pública deben realizarse directamente ante la Unidad de Información Pública de la institución correspondiente, utilizando los medios que esta tenga habilitados para tal fin (portal web, formulario electrónico, correo electrónico, atención presencial u otros canales oficiales).",
     "maximo": 800,
     "multilinea": true,
     "espacio": "directorio",
     "traducciones": {
      "en": "No. This platform is for information and lookup only. Its purpose is to make the contact details, links and official channels of public institutions easy to find. Requests for access to public information must be made directly to the Public Information Unit of the institution concerned, through the channels it provides (website, online form, email, in-person service or other official channels)."
     }
    },
    {
     "clave": "footer.brand_phrase",
     "seccion": "footer",
     "etiqueta": "Descripción del pie de página",
     "descripcion": "Párrafo debajo de los logotipos en la primera columna del pie de página.",
     "porDefecto": "Dónde hay vigilancia, hay menos corrupción. La integridad del Organismo Ejecutivo empieza con una denuncia bien canalizada.",
     "maximo": 300,
     "multilinea": true,
     "espacio": "comun",
     "traducciones": {
      "en": "Where there is oversight, there is less corruption. Integrity in the Executive Branch starts with a well-channelled complaint."
     }
    },
    {
     "clave": "footer.col1_title",
     "seccion": "footer",
     "etiqueta": "Pie de página — Título columna 1",
     "descripcion": "Encabezado de la columna Reporta irregularidades.",
     "porDefecto": "Reporta irregularidades",
     "maximo": 60,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Report irregularities"
     }
    },
    {
     "clave": "footer.col2_title",
     "seccion": "footer",
     "etiqueta": "Pie de página — Título columna 2",
     "descripcion": "Encabezado de la columna Explora datos.",
     "porDefecto": "Explora datos",
     "maximo": 60,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Explore data"
     }
    },
    {
     "clave": "footer.col3_title",
     "seccion": "footer",
     "etiqueta": "Pie de página — Título columna 3",
     "descripcion": "Encabezado de la columna Accede a la información.",
     "porDefecto": "Accede a la información",
     "maximo": 60,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Access information"
     }
    },
    {
     "clave": "footer.col4_title",
     "seccion": "footer",
     "etiqueta": "Pie de página — Subtítulo \"Aprende\"",
     "descripcion": "Encabezado del bloque de formación en la tercera columna.",
     "porDefecto": "Aprende",
     "maximo": 60,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Learn"
     }
    },
    {
     "clave": "footer.col5_title",
     "seccion": "footer",
     "etiqueta": "Pie de página — Título de contacto",
     "descripcion": "Encabezado de la columna de contacto y redes sociales.",
     "porDefecto": "Contacto",
     "maximo": 60,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Contact"
     }
    },
    {
     "clave": "footer.contact_email",
     "seccion": "footer",
     "etiqueta": "Pie de página — Correo visible",
     "descripcion": "Texto del correo visible en el pie de página.",
     "porDefecto": "info@pia.gob.gt",
     "maximo": 100,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {}
    },
    {
     "clave": "footer.contact_web",
     "seccion": "footer",
     "etiqueta": "Pie de página — Sitio web visible",
     "descripcion": "Texto del enlace web visible en el pie de página.",
     "porDefecto": "pia.gob.gt",
     "maximo": 100,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {}
    },
    {
     "clave": "footer.copyright",
     "seccion": "footer",
     "etiqueta": "Aviso de derechos / Pie inferior",
     "descripcion": "Texto institucional al pie de la página.",
     "porDefecto": "© Gobierno de Guatemala 2025. Comprometidos con la integridad pública.",
     "maximo": 180,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "© Government of Guatemala 2025. Committed to public integrity."
     }
    }
   ]
  },
  "tableros": {
   "titulo": "Tu Gobierno en Números",
   "ruta": "/gobierno_en_numeros/",
   "secciones": [
    {
     "id": "header",
     "etiqueta": "Encabezado y Navegación",
     "descripcion": "Etiquetas principales de la barra superior de navegación."
    },
    {
     "id": "hero",
     "etiqueta": "Portada Principal (Hero)",
     "descripcion": "Cintillo, título, lema, descripción introductoria, botones y etiqueta de indicadores."
    },
    {
     "id": "sobre",
     "etiqueta": "Sección \"Sobre la plataforma\"",
     "descripcion": "Párrafos institucionales de presentación y tarjetas de atributos destacados."
    },
    {
     "id": "glosario",
     "etiqueta": "Glosario (Encabezado)",
     "descripcion": "Etiqueta y título principal de la sección de glosario de rendición de cuentas."
    },
    {
     "id": "tableros",
     "etiqueta": "Tableros y Filtros",
     "descripcion": "Encabezado de tableros, nota de responsabilidad institucional y título de filtros."
    },
    {
     "id": "faq",
     "etiqueta": "Preguntas Frecuentes (FAQ)",
     "descripcion": "Encabezado y preguntas frecuentes sobre los tableros de rendición de cuentas."
    },
    {
     "id": "footer",
     "etiqueta": "Pie de página (Footer)",
     "descripcion": "Descripción institucional, títulos de columnas, datos de contacto visibles y derechos."
    }
   ],
   "entradas": [
    {
     "clave": "header.nav_accede",
     "seccion": "header",
     "etiqueta": "Menú superior: Grupo 1",
     "descripcion": "Etiqueta del primer menú desplegable en el encabezado.",
     "porDefecto": "Accede",
     "maximo": 30,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Access"
     }
    },
    {
     "clave": "header.nav_explora",
     "seccion": "header",
     "etiqueta": "Menú superior: Grupo 2",
     "descripcion": "Etiqueta del segundo menú desplegable en el encabezado.",
     "porDefecto": "Explora",
     "maximo": 30,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Explore",
      "kiche": "Tz'etonik",
      "qeqchi": "Sik'ok",
      "kaqchikel": "Kanoj",
      "mam": "Kano'n",
      "tzutujil": "Kanoj",
      "poqomchi": "Sik'iik"
     }
    },
    {
     "clave": "header.nav_aprende",
     "seccion": "header",
     "etiqueta": "Menú superior: Grupo 3",
     "descripcion": "Etiqueta del tercer menú desplegable en el encabezado.",
     "porDefecto": "Aprende",
     "maximo": 30,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Learn",
      "kiche": "Eta'manik",
      "qeqchi": "Tz'olek",
      "kaqchikel": "Etamab'al",
      "mam": "Xnaq'tzb'il",
      "tzutujil": "Etamab'al",
      "poqomchi": "Na'lb'iik"
     }
    },
    {
     "clave": "header.nav_reporta",
     "seccion": "header",
     "etiqueta": "Menú superior: Grupo 4",
     "descripcion": "Etiqueta del cuarto menú desplegable en el encabezado.",
     "porDefecto": "Reporta",
     "maximo": 30,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Report",
      "kiche": "Q'alajisanik",
      "qeqchi": "Yehok Maak",
      "kaqchikel": "Rujikorisaxik",
      "mam": "Xpakyab'il",
      "tzutujil": "Q'alajisanik",
      "poqomchi": "Q'orb'al Maak"
     }
    },
    {
     "clave": "hero.eyebrow",
     "seccion": "hero",
     "etiqueta": "Cintillo superior de portada",
     "descripcion": "Etiqueta breve ubicada encima del título principal.",
     "porDefecto": "Transparencia y Rendición de Cuentas",
     "maximo": 100,
     "multilinea": false,
     "espacio": "tableros",
     "traducciones": {
      "en": "Transparency and Accountability"
     }
    },
    {
     "clave": "hero.title_prefix",
     "seccion": "hero",
     "etiqueta": "Título principal — Primera línea",
     "descripcion": "Primera palabra del título principal.",
     "porDefecto": "Tu",
     "maximo": 40,
     "multilinea": false,
     "espacio": "tableros",
     "traducciones": {
      "en": "Explore"
     }
    },
    {
     "clave": "hero.title_highlight",
     "seccion": "hero",
     "etiqueta": "Título principal — Línea destacada",
     "descripcion": "Segunda línea destacada del título de portada.",
     "porDefecto": "Gobierno en Números",
     "maximo": 80,
     "multilinea": false,
     "espacio": "tableros",
     "traducciones": {
      "en": "Tu Gobierno en Números"
     }
    },
    {
     "clave": "hero.lema",
     "seccion": "hero",
     "etiqueta": "Lema institucional (Portada)",
     "descripcion": "Frase breve en cian debajo del título principal.",
     "porDefecto": "Tableros de Rendición de cuentas",
     "maximo": 100,
     "multilinea": false,
     "espacio": "tableros",
     "traducciones": {
      "en": "Accountability dashboards"
     }
    },
    {
     "clave": "hero.sub",
     "seccion": "hero",
     "etiqueta": "Subtítulo descriptivo (Hero)",
     "descripcion": "Párrafo introductorio debajo del lema en la portada.",
     "porDefecto": "Son herramientas de prevención que busca favorecer la rendición de cuentas. Centraliza y publica de manera proactiva, información importante sobre la gestión de recursos en las instituciones que conforman el Organismo Ejecutivo.",
     "maximo": 460,
     "multilinea": true,
     "espacio": "tableros",
     "traducciones": {
      "en": "Prevention tools that promote accountability. They centralize and proactively publish key information on how resources are managed by the institutions of the Executive Branch."
     }
    },
    {
     "clave": "hero.cta_primary",
     "seccion": "hero",
     "etiqueta": "Botón principal de portada",
     "descripcion": "Botón que desplaza hacia los tableros.",
     "porDefecto": "Consultar Tableros",
     "maximo": 50,
     "multilinea": false,
     "espacio": "tableros",
     "traducciones": {
      "en": "Browse Dashboards"
     }
    },
    {
     "clave": "hero.cta_secondary",
     "seccion": "hero",
     "etiqueta": "Botón secundario de portada",
     "descripcion": "Botón que desplaza hacia \"Sobre la plataforma\".",
     "porDefecto": "Conocer Más",
     "maximo": 50,
     "multilinea": false,
     "espacio": "tableros",
     "traducciones": {
      "en": "Learn More"
     }
    },
    {
     "clave": "stats.ribbon_tag",
     "seccion": "hero",
     "etiqueta": "Encabezado de la cinta de cifras",
     "descripcion": "Etiqueta superior sobre los KPIs del módulo.",
     "porDefecto": "Indicadores del módulo",
     "maximo": 80,
     "multilinea": false,
     "espacio": "tableros",
     "traducciones": {
      "en": "Module indicators"
     }
    },
    {
     "clave": "sobre.tag",
     "seccion": "sobre",
     "etiqueta": "Etiqueta \"Sobre la plataforma\"",
     "descripcion": "Etiqueta superior encima del título de presentación.",
     "porDefecto": "Sobre la plataforma",
     "maximo": 60,
     "multilinea": false,
     "espacio": "tableros",
     "traducciones": {
      "en": "About the platform"
     }
    },
    {
     "clave": "sobre.title_prefix",
     "seccion": "sobre",
     "etiqueta": "Título \"Sobre la plataforma\" — Inicio",
     "descripcion": "Palabra inicial del título en la sección de presentación.",
     "porDefecto": "Tu",
     "maximo": 40,
     "multilinea": false,
     "espacio": "tableros",
     "traducciones": {
      "en": "About"
     }
    },
    {
     "clave": "sobre.title_highlight",
     "seccion": "sobre",
     "etiqueta": "Título \"Sobre la plataforma\" — Destacado",
     "descripcion": "Texto destacado en color dentro del título de presentación.",
     "porDefecto": "Gobierno en Números",
     "maximo": 80,
     "multilinea": false,
     "espacio": "tableros",
     "traducciones": {
      "en": "Tu Gobierno en Números"
     }
    },
    {
     "clave": "sobre.p1",
     "seccion": "sobre",
     "etiqueta": "Párrafo 1 de presentación",
     "descripcion": "Primer párrafo informativo sobre el propósito de los tableros.",
     "porDefecto": "Facilita el acceso a información gubernamental mediante tableros claros, accesibles y de fácil comprensión, fortaleciendo la transparencia y la rendición de cuentas.",
     "maximo": 360,
     "multilinea": true,
     "espacio": "tableros",
     "traducciones": {
      "en": "It makes government information easier to access through clear, accessible and easy-to-understand dashboards, strengthening transparency and accountability."
     }
    },
    {
     "clave": "sobre.p2",
     "seccion": "sobre",
     "etiqueta": "Párrafo 2 de presentación",
     "descripcion": "Segundo párrafo informativo indicando los públicos objetivo.",
     "porDefecto": "Dirigido a ciudadanía, periodistas, organizaciones, academia y autoridades que requieran información clara y consolidada para conocer, analizar y dar seguimiento a la gestión y uso de los recursos públicos del Organismo Ejecutivo.",
     "maximo": 400,
     "multilinea": true,
     "espacio": "tableros",
     "traducciones": {
      "en": "Aimed at citizens, journalists, organizations, academia and authorities who need clear, consolidated information to learn about, analyze and follow up on the management and use of the Executive Branch's public resources."
     }
    },
    {
     "clave": "sobre.feat1",
     "seccion": "sobre",
     "etiqueta": "Atributo destacado 1",
     "descripcion": "Etiqueta de la primera ficha de características.",
     "porDefecto": "Datos actualizados",
     "maximo": 50,
     "multilinea": false,
     "espacio": "tableros",
     "traducciones": {
      "en": "Up-to-date data"
     }
    },
    {
     "clave": "sobre.feat2",
     "seccion": "sobre",
     "etiqueta": "Atributo destacado 2",
     "descripcion": "Etiqueta de la segunda ficha de características.",
     "porDefecto": "Comparte información",
     "maximo": 50,
     "multilinea": false,
     "espacio": "tableros",
     "traducciones": {
      "en": "Share information"
     }
    },
    {
     "clave": "sobre.feat3",
     "seccion": "sobre",
     "etiqueta": "Atributo destacado 3",
     "descripcion": "Etiqueta de la tercera ficha de características.",
     "porDefecto": "Exporta resultados",
     "maximo": 50,
     "multilinea": false,
     "espacio": "tableros",
     "traducciones": {
      "en": "Export results"
     }
    },
    {
     "clave": "sobre.feat4",
     "seccion": "sobre",
     "etiqueta": "Atributo destacado 4",
     "descripcion": "Etiqueta de la cuarta ficha de características.",
     "porDefecto": "Transparencia activa",
     "maximo": 50,
     "multilinea": false,
     "espacio": "tableros",
     "traducciones": {
      "en": "Proactive transparency"
     }
    },
    {
     "clave": "glosario.tag",
     "seccion": "glosario",
     "etiqueta": "Etiqueta del Glosario",
     "descripcion": "Etiqueta superior del glosario de rendición de cuentas.",
     "porDefecto": "Conceptos clave",
     "maximo": 60,
     "multilinea": false,
     "espacio": "tableros",
     "traducciones": {
      "en": "Key concepts"
     }
    },
    {
     "clave": "glosario.title",
     "seccion": "glosario",
     "etiqueta": "Título del Glosario",
     "descripcion": "Título principal de la sección de glosario.",
     "porDefecto": "Glosario de Transparencia y Rendición de Cuentas",
     "maximo": 120,
     "multilinea": false,
     "espacio": "tableros",
     "traducciones": {
      "en": "Transparency and Accountability Glossary"
     }
    },
    {
     "clave": "tableros.tag",
     "seccion": "tableros",
     "etiqueta": "Etiqueta de sección Tableros",
     "descripcion": "Etiqueta superior encima del título de tableros.",
     "porDefecto": "Datos y transparencia",
     "maximo": 60,
     "multilinea": false,
     "espacio": "tableros",
     "traducciones": {
      "en": "Data and transparency"
     }
    },
    {
     "clave": "tableros.title",
     "seccion": "tableros",
     "etiqueta": "Título de sección Tableros",
     "descripcion": "Título principal del catálogo de tableros.",
     "porDefecto": "Tableros de Rendición de Cuentas",
     "maximo": 100,
     "multilinea": false,
     "espacio": "tableros",
     "traducciones": {
      "en": "Accountability Dashboards"
     }
    },
    {
     "clave": "tableros.disclaimer",
     "seccion": "tableros",
     "etiqueta": "Nota de responsabilidad institucional",
     "descripcion": "Aviso informativo debajo del título de tableros.",
     "porDefecto": "La información que se presenta ha sido proporcionada bajo responsabilidad de las dependencias encargadas del acceso a la información pública del Organismo Ejecutivo. La actualización de los enlaces y contenidos es responsabilidad de cada institución.",
     "maximo": 420,
     "multilinea": true,
     "espacio": "tableros",
     "traducciones": {
      "en": "The information shown has been provided under the responsibility of the Executive Branch offices in charge of access to public information. Each institution is responsible for keeping its links and content up to date."
     }
    },
    {
     "clave": "tableros.filters_title",
     "seccion": "tableros",
     "etiqueta": "Título del bloque de filtros",
     "descripcion": "Encabezado de la barra de filtros de búsqueda.",
     "porDefecto": "Filtros de Búsqueda",
     "maximo": 60,
     "multilinea": false,
     "espacio": "tableros",
     "traducciones": {
      "en": "Search Filters"
     }
    },
    {
     "clave": "faq.tag",
     "seccion": "faq",
     "etiqueta": "Etiqueta de Preguntas frecuentes",
     "descripcion": "Etiqueta superior de la sección FAQ.",
     "porDefecto": "Preguntas frecuentes",
     "maximo": 60,
     "multilinea": false,
     "espacio": "tableros",
     "traducciones": {
      "en": "Frequently asked questions"
     }
    },
    {
     "clave": "faq.title",
     "seccion": "faq",
     "etiqueta": "Título de Preguntas frecuentes",
     "descripcion": "Título principal de la sección FAQ.",
     "porDefecto": "Resolvemos tus dudas",
     "maximo": 100,
     "multilinea": false,
     "espacio": "tableros",
     "traducciones": {
      "en": "We answer your questions"
     }
    },
    {
     "clave": "faq.sub",
     "seccion": "faq",
     "etiqueta": "Subtítulo de Preguntas frecuentes",
     "descripcion": "Descripción introductoria de la sección FAQ.",
     "porDefecto": "Respuestas a las consultas más comunes sobre la plataforma y los tableros de rendición de cuentas.",
     "maximo": 240,
     "multilinea": true,
     "espacio": "tableros",
     "traducciones": {
      "en": "Answers to the most common questions about the platform and the accountability dashboards."
     }
    },
    {
     "clave": "faq.q1",
     "seccion": "faq",
     "etiqueta": "FAQ 1 — Pregunta",
     "descripcion": "Primera pregunta frecuente.",
     "porDefecto": "¿Qué información puedo consultar?",
     "maximo": 180,
     "multilinea": false,
     "espacio": "tableros",
     "traducciones": {
      "en": "What information can I find?"
     }
    },
    {
     "clave": "faq.a1",
     "seccion": "faq",
     "etiqueta": "FAQ 1 — Respuesta",
     "descripcion": "Respuesta de la primera pregunta frecuente.",
     "porDefecto": "En algunos tableros podrás consultar las autoridades de cada institución, el presupuesto vigente, el presupuesto ejecutado, información de pago de salarios, avance en proyectos prioritarios, resultados o logros, espacios para sugerencias y mucho más.",
     "maximo": 600,
     "multilinea": true,
     "espacio": "tableros",
     "traducciones": {
      "en": "Some dashboards show each institution's authorities, current and executed budget, salary payments, progress on priority projects, results or achievements, channels for suggestions and much more."
     }
    },
    {
     "clave": "faq.q2",
     "seccion": "faq",
     "etiqueta": "FAQ 2 — Pregunta",
     "descripcion": "Segunda pregunta frecuente.",
     "porDefecto": "¿Quién actualiza los tableros?",
     "maximo": 180,
     "multilinea": false,
     "espacio": "tableros",
     "traducciones": {
      "en": "Who updates the dashboards?"
     }
    },
    {
     "clave": "faq.a2",
     "seccion": "faq",
     "etiqueta": "FAQ 2 — Respuesta",
     "descripcion": "Respuesta de la segunda pregunta frecuente.",
     "porDefecto": "Cada institución es responsable de la actualización y calidad de la información publicada en su tablero. La plataforma solo enlaza a las fuentes oficiales.",
     "maximo": 500,
     "multilinea": true,
     "espacio": "tableros",
     "traducciones": {
      "en": "Each institution is responsible for updating its dashboard and for the quality of the information it publishes. The platform only links to the official sources."
     }
    },
    {
     "clave": "faq.q3",
     "seccion": "faq",
     "etiqueta": "FAQ 3 — Pregunta",
     "descripcion": "Tercera pregunta frecuente.",
     "porDefecto": "¿Puedo descargar información?",
     "maximo": 180,
     "multilinea": false,
     "espacio": "tableros",
     "traducciones": {
      "en": "Can I download information?"
     }
    },
    {
     "clave": "faq.a3",
     "seccion": "faq",
     "etiqueta": "FAQ 3 — Respuesta",
     "descripcion": "Respuesta de la tercera pregunta frecuente.",
     "porDefecto": "Sí, puede exportar los resultados filtrados en formato PDF o Excel utilizando los botones de exportación disponibles en la sección del directorio.",
     "maximo": 500,
     "multilinea": true,
     "espacio": "tableros",
     "traducciones": {
      "en": "Yes, you can export the filtered results as PDF or Excel with the export buttons in the directory section."
     }
    },
    {
     "clave": "faq.q4",
     "seccion": "faq",
     "etiqueta": "FAQ 4 — Pregunta",
     "descripcion": "Cuarta pregunta frecuente.",
     "porDefecto": "¿Cómo comparto un tablero?",
     "maximo": 180,
     "multilinea": false,
     "espacio": "tableros",
     "traducciones": {
      "en": "How do I share a dashboard?"
     }
    },
    {
     "clave": "faq.a4",
     "seccion": "faq",
     "etiqueta": "FAQ 4 — Respuesta",
     "descripcion": "Respuesta de la cuarta pregunta frecuente.",
     "porDefecto": "Cada tarjeta tiene un botón de compartir que genera un mensaje con el nombre de la institución y el enlace al tablero, listo para enviar por WhatsApp o copiar al portapapeles.",
     "maximo": 500,
     "multilinea": true,
     "espacio": "tableros",
     "traducciones": {
      "en": "Each card has a share button that builds a message with the institution's name and the dashboard link, ready to send by WhatsApp or copy to the clipboard."
     }
    },
    {
     "clave": "faq.q5",
     "seccion": "faq",
     "etiqueta": "FAQ 5 — Pregunta",
     "descripcion": "Quinta pregunta frecuente.",
     "porDefecto": "¿La plataforma genera información propia?",
     "maximo": 180,
     "multilinea": false,
     "espacio": "tableros",
     "traducciones": {
      "en": "Does the platform produce its own information?"
     }
    },
    {
     "clave": "faq.a5",
     "seccion": "faq",
     "etiqueta": "FAQ 5 — Respuesta",
     "descripcion": "Respuesta de la quinta pregunta frecuente.",
     "porDefecto": "No. La plataforma es un directorio que enlaza a las fuentes oficiales de cada institución. No genera ni modifica la información publicada.",
     "maximo": 500,
     "multilinea": true,
     "espacio": "tableros",
     "traducciones": {
      "en": "No. The platform is a directory that links to each institution's official sources. It does not produce or change the published information."
     }
    },
    {
     "clave": "footer.brand_phrase",
     "seccion": "footer",
     "etiqueta": "Descripción del pie de página",
     "descripcion": "Párrafo debajo de los logotipos en la primera columna del pie de página.",
     "porDefecto": "Dónde hay vigilancia, hay menos corrupción. La integridad del Organismo Ejecutivo empieza con una denuncia bien canalizada.",
     "maximo": 300,
     "multilinea": true,
     "espacio": "comun",
     "traducciones": {
      "en": "Where there is oversight, there is less corruption. Integrity in the Executive Branch starts with a well-channelled complaint."
     }
    },
    {
     "clave": "footer.col1_title",
     "seccion": "footer",
     "etiqueta": "Pie de página — Título columna 1",
     "descripcion": "Encabezado de la columna Reporta irregularidades.",
     "porDefecto": "Reporta irregularidades",
     "maximo": 60,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Report irregularities"
     }
    },
    {
     "clave": "footer.col2_title",
     "seccion": "footer",
     "etiqueta": "Pie de página — Título columna 2",
     "descripcion": "Encabezado de la columna Explora datos.",
     "porDefecto": "Explora datos",
     "maximo": 60,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Explore data"
     }
    },
    {
     "clave": "footer.col3_title",
     "seccion": "footer",
     "etiqueta": "Pie de página — Título columna 3",
     "descripcion": "Encabezado de la columna Accede a la información.",
     "porDefecto": "Accede a la información",
     "maximo": 60,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Access information"
     }
    },
    {
     "clave": "footer.col4_title",
     "seccion": "footer",
     "etiqueta": "Pie de página — Subtítulo \"Aprende\"",
     "descripcion": "Encabezado del bloque de formación en la tercera columna.",
     "porDefecto": "Aprende",
     "maximo": 60,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Learn"
     }
    },
    {
     "clave": "footer.col5_title",
     "seccion": "footer",
     "etiqueta": "Pie de página — Título de contacto",
     "descripcion": "Encabezado de la columna de contacto y redes sociales.",
     "porDefecto": "Contacto",
     "maximo": 60,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Contact"
     }
    },
    {
     "clave": "footer.contact_email",
     "seccion": "footer",
     "etiqueta": "Pie de página — Correo visible",
     "descripcion": "Texto del correo visible en el pie de página.",
     "porDefecto": "info@pia.gob.gt",
     "maximo": 100,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {}
    },
    {
     "clave": "footer.contact_web",
     "seccion": "footer",
     "etiqueta": "Pie de página — Sitio web visible",
     "descripcion": "Texto del enlace web visible en el pie de página.",
     "porDefecto": "pia.gob.gt",
     "maximo": 100,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {}
    },
    {
     "clave": "footer.copyright",
     "seccion": "footer",
     "etiqueta": "Aviso de derechos / Pie inferior",
     "descripcion": "Texto institucional al pie de la página.",
     "porDefecto": "© Gobierno de Guatemala 2025. Comprometidos con la integridad pública.",
     "maximo": 180,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "© Government of Guatemala 2025. Committed to public integrity."
     }
    }
   ]
  },
  "canales": {
   "titulo": "Canales por la Integridad",
   "ruta": "/canales-por-la-integridad/",
   "secciones": [
    {
     "id": "header",
     "etiqueta": "Encabezado y Navegación",
     "descripcion": "Etiquetas principales de la barra superior de navegación."
    },
    {
     "id": "hero",
     "etiqueta": "Portada Principal (Hero)",
     "descripcion": "Cintillo, título, lema, descripción, botones, aviso de confidencialidad y cinta de cifras."
    },
    {
     "id": "listado",
     "etiqueta": "Listado de Canales y Filtros",
     "descripcion": "Encabezado del listado, aviso de alcance administrativo, tipos de canales y filtros."
    },
    {
     "id": "sobre",
     "etiqueta": "Sección \"Sobre la plataforma\"",
     "descripcion": "Mensaje de compromiso institucional y acordeón informativo."
    },
    {
     "id": "definiciones",
     "etiqueta": "Definiciones Clave",
     "descripcion": "Encabezado y tarjetas del carrusel de definiciones fundamentales."
    },
    {
     "id": "dashboard_cnc",
     "etiqueta": "Dashboard de Cumplimiento CNC",
     "descripcion": "Encabezados y descripciones estáticas de la sección de cumplimiento."
    },
    {
     "id": "vigilando",
     "etiqueta": "Banner \"Vigilando la Integridad\"",
     "descripcion": "Bloque promocional de la plataforma oficial de denuncias en línea y sus 4 garantías."
    },
    {
     "id": "faq",
     "etiqueta": "Preguntas Frecuentes (FAQ)",
     "descripcion": "Encabezado y preguntas frecuentes sobre los canales de denuncia."
    },
    {
     "id": "footer",
     "etiqueta": "Pie de página (Footer)",
     "descripcion": "Descripción institucional, aviso de confidencialidad, títulos de columnas y derechos."
    }
   ],
   "entradas": [
    {
     "clave": "header.nav_accede",
     "seccion": "header",
     "etiqueta": "Menú superior: Grupo 1",
     "descripcion": "Etiqueta del primer menú desplegable en el encabezado.",
     "porDefecto": "Accede",
     "maximo": 30,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Access"
     }
    },
    {
     "clave": "header.nav_explora",
     "seccion": "header",
     "etiqueta": "Menú superior: Grupo 2",
     "descripcion": "Etiqueta del segundo menú desplegable en el encabezado.",
     "porDefecto": "Explora",
     "maximo": 30,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Explore",
      "kiche": "Tz'etonik",
      "qeqchi": "Sik'ok",
      "kaqchikel": "Kanoj",
      "mam": "Kano'n",
      "tzutujil": "Kanoj",
      "poqomchi": "Sik'iik"
     }
    },
    {
     "clave": "header.nav_aprende",
     "seccion": "header",
     "etiqueta": "Menú superior: Grupo 3",
     "descripcion": "Etiqueta del tercer menú desplegable en el encabezado.",
     "porDefecto": "Aprende",
     "maximo": 30,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Learn",
      "kiche": "Eta'manik",
      "qeqchi": "Tz'olek",
      "kaqchikel": "Etamab'al",
      "mam": "Xnaq'tzb'il",
      "tzutujil": "Etamab'al",
      "poqomchi": "Na'lb'iik"
     }
    },
    {
     "clave": "header.nav_reporta",
     "seccion": "header",
     "etiqueta": "Menú superior: Grupo 4",
     "descripcion": "Etiqueta del cuarto menú desplegable en el encabezado.",
     "porDefecto": "Reporta",
     "maximo": 30,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Report",
      "kiche": "Q'alajisanik",
      "qeqchi": "Yehok Maak",
      "kaqchikel": "Rujikorisaxik",
      "mam": "Xpakyab'il",
      "tzutujil": "Q'alajisanik",
      "poqomchi": "Q'orb'al Maak"
     }
    },
    {
     "clave": "hero.eyebrow",
     "seccion": "hero",
     "etiqueta": "Cintillo superior de portada",
     "descripcion": "Etiqueta breve ubicada encima del título principal.",
     "porDefecto": "Gobierno de Guatemala · Organismo Ejecutivo",
     "maximo": 100,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Government of Guatemala · Executive Branch"
     }
    },
    {
     "clave": "hero.title_prefix",
     "seccion": "hero",
     "etiqueta": "Título principal — Primera línea",
     "descripcion": "Primera parte del título de portada.",
     "porDefecto": "Canales por la",
     "maximo": 50,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Channels for"
     }
    },
    {
     "clave": "hero.title_highlight",
     "seccion": "hero",
     "etiqueta": "Título principal — Línea destacada",
     "descripcion": "Segunda línea destacada del título de portada.",
     "porDefecto": "Integridad",
     "maximo": 60,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Integrity"
     }
    },
    {
     "clave": "hero.lema",
     "seccion": "hero",
     "etiqueta": "Lema institucional (Portada)",
     "descripcion": "Frase breve debajo del título principal.",
     "porDefecto": "Tu voz fortalece la integridad",
     "maximo": 100,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Your voice strengthens integrity"
     }
    },
    {
     "clave": "hero.sub",
     "seccion": "hero",
     "etiqueta": "Subtítulo descriptivo (Hero)",
     "descripcion": "Párrafo introductorio debajo del lema en la portada.",
     "porDefecto": "Listado público y actualizado de canales de denuncia administrativa del Organismo Ejecutivo. Encuentra fácilmente dónde y cómo reportar posibles irregularidades.",
     "maximo": 420,
     "multilinea": true,
     "espacio": "canales",
     "traducciones": {
      "en": "Public, up-to-date list of administrative complaint channels of the Executive Branch. Easily find where and how to report possible irregularities."
     }
    },
    {
     "clave": "hero.cta_primary",
     "seccion": "hero",
     "etiqueta": "Botón principal de portada",
     "descripcion": "Botón que desplaza hacia el listado de canales.",
     "porDefecto": "Consultar canales",
     "maximo": 50,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Browse channels"
     }
    },
    {
     "clave": "hero.cta_secondary",
     "seccion": "hero",
     "etiqueta": "Botón secundario de portada",
     "descripcion": "Botón que desplaza hacia \"¿Qué es Canales por la Integridad?\".",
     "porDefecto": "¿Qué es Canales por la Integridad?",
     "maximo": 70,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "What is Channels for Integrity?"
     }
    },
    {
     "clave": "hero.security_label",
     "seccion": "hero",
     "etiqueta": "Aviso de confidencialidad — Título",
     "descripcion": "Texto en negrita del aviso de seguridad debajo de los botones.",
     "porDefecto": "Tratamiento seguro y confidencial:",
     "maximo": 80,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Secure and confidential handling:"
     }
    },
    {
     "clave": "hero.security_text",
     "seccion": "hero",
     "etiqueta": "Aviso de confidencialidad — Descripción",
     "descripcion": "Texto complementario de garantía de confidencialidad.",
     "porDefecto": "Se garantiza la protección de tu identidad y la gestión reservada de cada reporte de denuncia.",
     "maximo": 260,
     "multilinea": true,
     "espacio": "canales",
     "traducciones": {
      "en": "Your identity is protected and every complaint report is handled confidentially."
     }
    },
    {
     "clave": "stats.ribbon_tag",
     "seccion": "hero",
     "etiqueta": "Encabezado de la cinta de cifras",
     "descripcion": "Etiqueta superior sobre los KPIs del módulo.",
     "porDefecto": "Indicadores del módulo",
     "maximo": 80,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Module indicators"
     }
    },
    {
     "clave": "listado.tag",
     "seccion": "listado",
     "etiqueta": "Etiqueta de sección Listado",
     "descripcion": "Etiqueta superior encima del título principal del listado.",
     "porDefecto": "Canales de denuncia",
     "maximo": 60,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Complaint channels"
     }
    },
    {
     "clave": "listado.title",
     "seccion": "listado",
     "etiqueta": "Título de sección Listado",
     "descripcion": "Título principal del listado de canales.",
     "porDefecto": "Listado de Canales de denuncia del Organismo Ejecutivo",
     "maximo": 120,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Complaint channels of the Executive Branch"
     }
    },
    {
     "clave": "listado.sub_prefix",
     "seccion": "listado",
     "etiqueta": "Nota de alcance — Inicio",
     "descripcion": "Texto inicial antes de la frase destacada en negrita.",
     "porDefecto": "Cada institución puede tener uno o más de los siguientes canales habilitados para recepcionar únicamente",
     "maximo": 220,
     "multilinea": true,
     "espacio": "canales",
     "traducciones": {
      "en": "Each institution may have one or more of the following channels enabled to receive only"
     }
    },
    {
     "clave": "listado.sub_emphasis",
     "seccion": "listado",
     "etiqueta": "Nota de alcance — Frase destacada",
     "descripcion": "Frase enfatizada en negrita sobre el alcance administrativo.",
     "porDefecto": "denuncias administrativas del Organismo Ejecutivo",
     "maximo": 140,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "administrative complaints about the Executive Branch"
     }
    },
    {
     "clave": "listado.sub_suffix",
     "seccion": "listado",
     "etiqueta": "Nota de alcance — Cierre",
     "descripcion": "Aclaración final del alcance entre paréntesis.",
     "porDefecto": "(no aplica para denuncias penales ni para instituciones fuera del Organismo Ejecutivo).",
     "maximo": 220,
     "multilinea": true,
     "espacio": "canales",
     "traducciones": {
      "en": "(not for criminal complaints or for institutions outside the Executive Branch)."
     }
    },
    {
     "clave": "listado.pill1",
     "seccion": "listado",
     "etiqueta": "Tipo de canal 1 — Etiqueta",
     "descripcion": "Primera insignia de canal de denuncia.",
     "porDefecto": "Teléfono",
     "maximo": 40,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Phone"
     }
    },
    {
     "clave": "listado.pill2",
     "seccion": "listado",
     "etiqueta": "Tipo de canal 2 — Etiqueta",
     "descripcion": "Segunda insignia de canal de denuncia.",
     "porDefecto": "Correo electrónico",
     "maximo": 40,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Email"
     }
    },
    {
     "clave": "listado.pill3",
     "seccion": "listado",
     "etiqueta": "Tipo de canal 3 — Etiqueta",
     "descripcion": "Tercera insignia de canal de denuncia.",
     "porDefecto": "Formulario web",
     "maximo": 40,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Web form"
     }
    },
    {
     "clave": "listado.pill4",
     "seccion": "listado",
     "etiqueta": "Tipo de canal 4 — Etiqueta",
     "descripcion": "Cuarta insignia de canal de denuncia.",
     "porDefecto": "Presencial",
     "maximo": 40,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "In person"
     }
    },
    {
     "clave": "listado.pill5",
     "seccion": "listado",
     "etiqueta": "Tipo de canal 5 — Etiqueta",
     "descripcion": "Quinta insignia de canal de denuncia.",
     "porDefecto": "Otro canal",
     "maximo": 40,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Other channel"
     }
    },
    {
     "clave": "listado.filters_title",
     "seccion": "listado",
     "etiqueta": "Título del bloque de filtros",
     "descripcion": "Encabezado de la barra de filtros de búsqueda.",
     "porDefecto": "Filtros de Búsqueda",
     "maximo": 60,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Search filters"
     }
    },
    {
     "clave": "sobre.tag",
     "seccion": "sobre",
     "etiqueta": "Etiqueta \"Sobre la plataforma\"",
     "descripcion": "Etiqueta superior en la banda oscura de presentación.",
     "porDefecto": "Sobre la plataforma",
     "maximo": 60,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "About the platform"
     }
    },
    {
     "clave": "sobre.lead_prefix",
     "seccion": "sobre",
     "etiqueta": "Frase principal — Inicio",
     "descripcion": "Texto inicial antes de la palabra enfatizada.",
     "porDefecto": "En Guatemala, la integridad pública es un compromiso de",
     "maximo": 160,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "In Guatemala, public integrity is a commitment of"
     }
    },
    {
     "clave": "sobre.lead_emphasis",
     "seccion": "sobre",
     "etiqueta": "Frase principal — Palabra destacada",
     "descripcion": "Palabra enfatizada en cursiva/cian.",
     "porDefecto": "todos",
     "maximo": 40,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "everyone"
     }
    },
    {
     "clave": "sobre.lead_suffix",
     "seccion": "sobre",
     "etiqueta": "Frase principal — Cierre",
     "descripcion": "Continuación de la frase institucional.",
     "porDefecto": ". Por eso nace Canales por la Integridad.",
     "maximo": 140,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": ". That is why Channels for Integrity was created."
     }
    },
    {
     "clave": "sobre.acc1_q",
     "seccion": "sobre",
     "etiqueta": "Acordeón 1 — Pregunta",
     "descripcion": "Primera pregunta en \"Sobre la plataforma\".",
     "porDefecto": "¿Qué es Canales por la Integridad?",
     "maximo": 140,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "What is Channels for Integrity?"
     }
    },
    {
     "clave": "sobre.acc1_a",
     "seccion": "sobre",
     "etiqueta": "Acordeón 1 — Respuesta",
     "descripcion": "Respuesta de la primera pregunta.",
     "porDefecto": "Listado interactivo que reúne los canales de denuncia administrativa del Organismo Ejecutivo.",
     "maximo": 340,
     "multilinea": true,
     "espacio": "canales",
     "traducciones": {
      "en": "An interactive list that brings together the administrative complaint channels of the Executive Branch."
     }
    },
    {
     "clave": "sobre.acc2_q",
     "seccion": "sobre",
     "etiqueta": "Acordeón 2 — Pregunta",
     "descripcion": "Segunda pregunta en \"Sobre la plataforma\".",
     "porDefecto": "¿Por qué es importante?",
     "maximo": 140,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Why does it matter?"
     }
    },
    {
     "clave": "sobre.acc2_a",
     "seccion": "sobre",
     "etiqueta": "Acordeón 2 — Respuesta",
     "descripcion": "Respuesta de la segunda pregunta.",
     "porDefecto": "Fortalece la transparencia y la participación ciudadana en la rendición de cuentas pública.",
     "maximo": 340,
     "multilinea": true,
     "espacio": "canales",
     "traducciones": {
      "en": "It strengthens transparency and citizen participation in public accountability."
     }
    },
    {
     "clave": "sobre.acc3_q",
     "seccion": "sobre",
     "etiqueta": "Acordeón 3 — Pregunta",
     "descripcion": "Tercera pregunta en \"Sobre la plataforma\".",
     "porDefecto": "¿A quién está dirigida?",
     "maximo": 140,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Who is it for?"
     }
    },
    {
     "clave": "sobre.acc3_a",
     "seccion": "sobre",
     "etiqueta": "Acordeón 3 — Respuesta",
     "descripcion": "Respuesta de la tercera pregunta.",
     "porDefecto": "A toda la población y actores interesados en denunciar irregularidades en el Organismo Ejecutivo.",
     "maximo": 340,
     "multilinea": true,
     "espacio": "canales",
     "traducciones": {
      "en": "Everyone interested in reporting irregularities in the Executive Branch."
     }
    },
    {
     "clave": "definiciones.tag",
     "seccion": "definiciones",
     "etiqueta": "Etiqueta de Definiciones clave",
     "descripcion": "Etiqueta superior del carrusel de definiciones.",
     "porDefecto": "Glosario",
     "maximo": 60,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Glossary"
     }
    },
    {
     "clave": "definiciones.title",
     "seccion": "definiciones",
     "etiqueta": "Título de Definiciones clave",
     "descripcion": "Título principal de la sección de definiciones.",
     "porDefecto": "Definiciones clave",
     "maximo": 100,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Key definitions"
     }
    },
    {
     "clave": "definiciones.sub",
     "seccion": "definiciones",
     "etiqueta": "Subtítulo de Definiciones clave",
     "descripcion": "Descripción introductoria debajo del título.",
     "porDefecto": "Conoce los conceptos fundamentales de la denuncia administrativa y la integridad pública.",
     "maximo": 240,
     "multilinea": true,
     "espacio": "canales",
     "traducciones": {
      "en": "Learn the basic concepts of administrative complaints and public integrity."
     }
    },
    {
     "clave": "definiciones.def1_title",
     "seccion": "definiciones",
     "etiqueta": "Definición 1 — Título",
     "descripcion": "Título de la primera tarjeta de definición.",
     "porDefecto": "Denuncia administrativa",
     "maximo": 80,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Administrative complaint"
     }
    },
    {
     "clave": "definiciones.def1_desc",
     "seccion": "definiciones",
     "etiqueta": "Definición 1 — Descripción",
     "descripcion": "Texto de la primera tarjeta de definición.",
     "porDefecto": "Aviso formal sobre posibles irregularidades cometidas en instituciones del Estado, que activa los mecanismos internos de investigación.",
     "maximo": 320,
     "multilinea": true,
     "espacio": "canales",
     "traducciones": {
      "en": "A formal notice about possible irregularities in State institutions that triggers internal investigation mechanisms."
     }
    },
    {
     "clave": "definiciones.def2_title",
     "seccion": "definiciones",
     "etiqueta": "Definición 2 — Título",
     "descripcion": "Título de la segunda tarjeta de definición.",
     "porDefecto": "Irregularidad",
     "maximo": 80,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Irregularity"
     }
    },
    {
     "clave": "definiciones.def2_desc",
     "seccion": "definiciones",
     "etiqueta": "Definición 2 — Descripción",
     "descripcion": "Texto de la segunda tarjeta de definición.",
     "porDefecto": "Acto u omisión que se aparta de normas, procedimientos o principios establecidos en el ordenamiento jurídico.",
     "maximo": 320,
     "multilinea": true,
     "espacio": "canales",
     "traducciones": {
      "en": "An act or omission that departs from the rules, procedures or principles set by law."
     }
    },
    {
     "clave": "definiciones.def3_title",
     "seccion": "definiciones",
     "etiqueta": "Definición 3 — Título",
     "descripcion": "Título de la tercera tarjeta de definición.",
     "porDefecto": "Falta ética",
     "maximo": 80,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Ethical misconduct"
     }
    },
    {
     "clave": "definiciones.def3_desc",
     "seccion": "definiciones",
     "etiqueta": "Definición 3 — Descripción",
     "descripcion": "Texto de la tercera tarjeta de definición.",
     "porDefecto": "Conducta contraria a los principios de integridad, honestidad y transparencia que rigen la función pública.",
     "maximo": 320,
     "multilinea": true,
     "espacio": "canales",
     "traducciones": {
      "en": "Conduct contrary to the principles of integrity, honesty and transparency that govern public service."
     }
    },
    {
     "clave": "definiciones.def4_title",
     "seccion": "definiciones",
     "etiqueta": "Definición 4 — Título",
     "descripcion": "Título de la cuarta tarjeta de definición.",
     "porDefecto": "Acto de corrupción",
     "maximo": 80,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Act of corruption"
     }
    },
    {
     "clave": "definiciones.def4_desc",
     "seccion": "definiciones",
     "etiqueta": "Definición 4 — Descripción",
     "descripcion": "Texto de la cuarta tarjeta de definición.",
     "porDefecto": "Uso indebido de cargos, recursos públicos o influencias para obtener beneficios personales o de terceros.",
     "maximo": 320,
     "multilinea": true,
     "espacio": "canales",
     "traducciones": {
      "en": "Misuse of office, public resources or influence to obtain benefits for oneself or others."
     }
    },
    {
     "clave": "definiciones.def5_title",
     "seccion": "definiciones",
     "etiqueta": "Definición 5 — Título",
     "descripcion": "Título de la quinta tarjeta de definición.",
     "porDefecto": "Canal de denuncia",
     "maximo": 80,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Complaint channel"
     }
    },
    {
     "clave": "definiciones.def5_desc",
     "seccion": "definiciones",
     "etiqueta": "Definición 5 — Descripción",
     "descripcion": "Texto de la quinta tarjeta de definición.",
     "porDefecto": "Mecanismo oficial habilitado por las instituciones del Organismo Ejecutivo para recibir reportes sobre irregularidades administrativas, promoviendo la transparencia y la rendición de cuentas.",
     "maximo": 360,
     "multilinea": true,
     "espacio": "canales",
     "traducciones": {
      "en": "An official mechanism set up by Executive Branch institutions to receive reports of administrative irregularities, promoting transparency and accountability."
     }
    },
    {
     "clave": "dashboard.tag",
     "seccion": "dashboard_cnc",
     "etiqueta": "Etiqueta del Dashboard CNC",
     "descripcion": "Etiqueta superior del bloque de cumplimiento del protocolo CNC.",
     "porDefecto": "Transparencia e Indicadores",
     "maximo": 80,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Transparency and indicators"
     }
    },
    {
     "clave": "dashboard.title",
     "seccion": "dashboard_cnc",
     "etiqueta": "Título del Dashboard CNC",
     "descripcion": "Título principal de la sección Dashboard de Cumplimiento CNC.",
     "porDefecto": "Dashboard de Cumplimiento del Protocolo CNC",
     "maximo": 120,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "CNC Protocol Compliance Dashboard"
     }
    },
    {
     "clave": "dashboard.sub",
     "seccion": "dashboard_cnc",
     "etiqueta": "Subtítulo del Dashboard CNC",
     "descripcion": "Descripción introductoria del monitoreo del protocolo CNC.",
     "porDefecto": "Monitoreo en tiempo real del grado de adopción del protocolo estándar de la Comisión Nacional contra la Corrupción (CNC) en el Organismo Ejecutivo.",
     "maximo": 320,
     "multilinea": true,
     "espacio": "canales",
     "traducciones": {
      "en": "Real-time monitoring of how widely the standard protocol of the National Commission Against Corruption (CNC) has been adopted in the Executive Branch."
     }
    },
    {
     "clave": "dashboard.toggle_hint",
     "seccion": "dashboard_cnc",
     "etiqueta": "Texto guía para desplegar Dashboard",
     "descripcion": "Indicación breve junto al botón de mostrar u ocultar el dashboard.",
     "porDefecto": "Haz clic para desplegar u ocultar las estadísticas y métricas de cumplimiento",
     "maximo": 180,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Click to show or hide the compliance statistics and metrics"
     }
    },
    {
     "clave": "dashboard.table_title",
     "seccion": "dashboard_cnc",
     "etiqueta": "Título de tabla de adopción CNC",
     "descripcion": "Encabezado sobre la tabla de cumplimiento por institución.",
     "porDefecto": "Detalle de Adopción por Institución",
     "maximo": 100,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Adoption detail by institution"
     }
    },
    {
     "clave": "dashboard.table_sub",
     "seccion": "dashboard_cnc",
     "etiqueta": "Subtítulo de tabla de adopción CNC",
     "descripcion": "Texto explicativo debajo del título de la tabla.",
     "porDefecto": "Estado verificado de cada dependencia según los estándares de la Comisión Nacional contra la Corrupción",
     "maximo": 240,
     "multilinea": true,
     "espacio": "canales",
     "traducciones": {
      "en": "Verified status of each agency according to the standards of the National Commission Against Corruption"
     }
    },
    {
     "clave": "vigilando.eyebrow",
     "seccion": "vigilando",
     "etiqueta": "Cintillo de \"Vigilando la Integridad\"",
     "descripcion": "Etiqueta superior de la tarjeta promocional de Vigilando.",
     "porDefecto": "Plataforma oficial de denuncias",
     "maximo": 80,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Official complaints platform"
     }
    },
    {
     "clave": "vigilando.title_line1",
     "seccion": "vigilando",
     "etiqueta": "Titular Vigilando — Línea 1",
     "descripcion": "Primera línea del titular de la sección Vigilando.",
     "porDefecto": "¿Identificaste una",
     "maximo": 50,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Did you spot an"
     }
    },
    {
     "clave": "vigilando.title_line2",
     "seccion": "vigilando",
     "etiqueta": "Titular Vigilando — Línea 2",
     "descripcion": "Segunda línea del titular antes de la frase destacada.",
     "porDefecto": "irregularidad?",
     "maximo": 50,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "irregularity?"
     }
    },
    {
     "clave": "vigilando.title_em1",
     "seccion": "vigilando",
     "etiqueta": "Titular Vigilando — Destacado 1",
     "descripcion": "Primera parte de la frase enfatizada en cian.",
     "porDefecto": "Denuncia",
     "maximo": 40,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Report it"
     }
    },
    {
     "clave": "vigilando.title_em2",
     "seccion": "vigilando",
     "etiqueta": "Titular Vigilando — Destacado 2",
     "descripcion": "Segunda parte de la frase enfatizada en cian.",
     "porDefecto": "en línea",
     "maximo": 40,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "online"
     }
    },
    {
     "clave": "vigilando.desc_brand",
     "seccion": "vigilando",
     "etiqueta": "Descripción Vigilando — Nombre destacado",
     "descripcion": "Nombre en negrita al inicio del párrafo de Vigilando.",
     "porDefecto": "Vigilando la Integridad",
     "maximo": 80,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {}
    },
    {
     "clave": "vigilando.desc_body",
     "seccion": "vigilando",
     "etiqueta": "Descripción Vigilando — Texto",
     "descripcion": "Continuación del párrafo informativo de Vigilando.",
     "porDefecto": "es el canal oficial del Gobierno de Guatemala para recibir y gestionar denuncias administrativas las 24 horas. Conoce qué puedes denunciar, cómo opera la plataforma y las herramientas a tu disposición.",
     "maximo": 420,
     "multilinea": true,
     "espacio": "canales",
     "traducciones": {
      "en": "is the official channel of the Government of Guatemala to receive and manage administrative complaints 24 hours a day. Learn what you can report, how the platform works and the tools available to you."
     }
    },
    {
     "clave": "vigilando.cta_primary",
     "seccion": "vigilando",
     "etiqueta": "Botón principal Vigilando",
     "descripcion": "Texto del botón para abrir el portal de denuncias.",
     "porDefecto": "Ir a denunciar",
     "maximo": 50,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Go to report"
     }
    },
    {
     "clave": "vigilando.cta_secondary",
     "seccion": "vigilando",
     "etiqueta": "Botón secundario Vigilando",
     "descripcion": "Texto del botón informativo de Vigilando.",
     "porDefecto": "Conoce más",
     "maximo": 50,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Learn more"
     }
    },
    {
     "clave": "vigilando.badge",
     "seccion": "vigilando",
     "etiqueta": "Insignia de confianza Vigilando",
     "descripcion": "Etiqueta destacada sobre las tarjetas de atributos.",
     "porDefecto": "100% Confidencial",
     "maximo": 50,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "100% Confidential"
     }
    },
    {
     "clave": "vigilando.feat1_title",
     "seccion": "vigilando",
     "etiqueta": "Garantía 1 — Título",
     "descripcion": "Título de la primera tarjeta de atributo.",
     "porDefecto": "Disponible 24/7",
     "maximo": 60,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Available 24/7"
     }
    },
    {
     "clave": "vigilando.feat1_desc",
     "seccion": "vigilando",
     "etiqueta": "Garantía 1 — Descripción",
     "descripcion": "Descripción de la primera tarjeta de atributo.",
     "porDefecto": "Presenta tu denuncia en cualquier momento, desde cualquier dispositivo.",
     "maximo": 200,
     "multilinea": true,
     "espacio": "canales",
     "traducciones": {
      "en": "File your complaint at any time, from any device."
     }
    },
    {
     "clave": "vigilando.feat2_title",
     "seccion": "vigilando",
     "etiqueta": "Garantía 2 — Título",
     "descripcion": "Título de la segunda tarjeta de atributo.",
     "porDefecto": "Protección al denunciante",
     "maximo": 60,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Whistleblower protection"
     }
    },
    {
     "clave": "vigilando.feat2_desc",
     "seccion": "vigilando",
     "etiqueta": "Garantía 2 — Descripción",
     "descripcion": "Descripción de la segunda tarjeta de atributo.",
     "porDefecto": "Tu identidad y datos personales están protegidos conforme a la ley.",
     "maximo": 200,
     "multilinea": true,
     "espacio": "canales",
     "traducciones": {
      "en": "Your identity and personal data are protected by law."
     }
    },
    {
     "clave": "vigilando.feat3_title",
     "seccion": "vigilando",
     "etiqueta": "Garantía 3 — Título",
     "descripcion": "Título de la tercera tarjeta de atributo.",
     "porDefecto": "Seguimiento en línea",
     "maximo": 60,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Online follow-up"
     }
    },
    {
     "clave": "vigilando.feat3_desc",
     "seccion": "vigilando",
     "etiqueta": "Garantía 3 — Descripción",
     "descripcion": "Descripción de la tercera tarjeta de atributo.",
     "porDefecto": "Consulta el estado de tu denuncia directamente desde la plataforma.",
     "maximo": 200,
     "multilinea": true,
     "espacio": "canales",
     "traducciones": {
      "en": "Check the status of your complaint directly on the platform."
     }
    },
    {
     "clave": "vigilando.feat4_title",
     "seccion": "vigilando",
     "etiqueta": "Garantía 4 — Título",
     "descripcion": "Título de la cuarta tarjeta de atributo.",
     "porDefecto": "Gestión institucional",
     "maximo": 60,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Institutional handling"
     }
    },
    {
     "clave": "vigilando.feat4_desc",
     "seccion": "vigilando",
     "etiqueta": "Garantía 4 — Descripción",
     "descripcion": "Descripción de la cuarta tarjeta de atributo.",
     "porDefecto": "Cada denuncia es recibida por la Instancia de Probidad correspondiente.",
     "maximo": 200,
     "multilinea": true,
     "espacio": "canales",
     "traducciones": {
      "en": "Each complaint is received by the corresponding Probity Office."
     }
    },
    {
     "clave": "faq.tag",
     "seccion": "faq",
     "etiqueta": "Etiqueta de Preguntas frecuentes",
     "descripcion": "Etiqueta superior de la sección FAQ.",
     "porDefecto": "Preguntas frecuentes",
     "maximo": 60,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Frequently asked questions"
     }
    },
    {
     "clave": "faq.title",
     "seccion": "faq",
     "etiqueta": "Título de Preguntas frecuentes",
     "descripcion": "Título principal de la sección FAQ.",
     "porDefecto": "Resolvemos tus dudas",
     "maximo": 100,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "We answer your questions"
     }
    },
    {
     "clave": "faq.sub",
     "seccion": "faq",
     "etiqueta": "Subtítulo de Preguntas frecuentes",
     "descripcion": "Descripción introductoria de la sección FAQ.",
     "porDefecto": "Respuestas a las consultas más comunes sobre la plataforma.",
     "maximo": 240,
     "multilinea": true,
     "espacio": "canales",
     "traducciones": {
      "en": "Answers to the most common questions about the platform."
     }
    },
    {
     "clave": "faq.q1",
     "seccion": "faq",
     "etiqueta": "FAQ 1 — Pregunta",
     "descripcion": "Primera pregunta frecuente.",
     "porDefecto": "¿Puedo consultar los canales sin presentar una denuncia?",
     "maximo": 180,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Can I browse the channels without filing a complaint?"
     }
    },
    {
     "clave": "faq.a1",
     "seccion": "faq",
     "etiqueta": "FAQ 1 — Respuesta",
     "descripcion": "Respuesta de la primera pregunta frecuente.",
     "porDefecto": "Sí. La plataforma permite explorar libremente todos los canales habilitados sin necesidad de ingresar datos personales.",
     "maximo": 500,
     "multilinea": true,
     "espacio": "canales",
     "traducciones": {
      "en": "Yes. The platform lets you freely explore all enabled channels without entering personal data."
     }
    },
    {
     "clave": "faq.q2",
     "seccion": "faq",
     "etiqueta": "FAQ 2 — Pregunta",
     "descripcion": "Segunda pregunta frecuente.",
     "porDefecto": "¿Qué tipo de hechos puedo denunciar?",
     "maximo": 180,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "What can I report?"
     }
    },
    {
     "clave": "faq.a2",
     "seccion": "faq",
     "etiqueta": "FAQ 2 — Respuesta",
     "descripcion": "Respuesta de la segunda pregunta frecuente.",
     "porDefecto": "Actos que constituyan faltas éticas, corrupción, abuso de autoridad o irregularidades administrativas en el Organismo Ejecutivo.",
     "maximo": 500,
     "multilinea": true,
     "espacio": "canales",
     "traducciones": {
      "en": "Acts that constitute ethical misconduct, corruption, abuse of authority or administrative irregularities in the Executive Branch."
     }
    },
    {
     "clave": "faq.q3",
     "seccion": "faq",
     "etiqueta": "FAQ 3 — Pregunta",
     "descripcion": "Tercera pregunta frecuente.",
     "porDefecto": "¿Quién recibe la denuncia?",
     "maximo": 180,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Who receives the complaint?"
     }
    },
    {
     "clave": "faq.a3",
     "seccion": "faq",
     "etiqueta": "FAQ 3 — Respuesta",
     "descripcion": "Respuesta de la tercera pregunta frecuente.",
     "porDefecto": "La Instancia de Asuntos de Probidad de cada institución es la responsable de recibir y tramitar las denuncias administrativas.",
     "maximo": 500,
     "multilinea": true,
     "espacio": "canales",
     "traducciones": {
      "en": "The Probity Affairs Office of each institution is responsible for receiving and processing administrative complaints."
     }
    },
    {
     "clave": "faq.q4",
     "seccion": "faq",
     "etiqueta": "FAQ 4 — Pregunta",
     "descripcion": "Cuarta pregunta frecuente.",
     "porDefecto": "¿Todas las instituciones tienen canales?",
     "maximo": 180,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Do all institutions have channels?"
     }
    },
    {
     "clave": "faq.a4",
     "seccion": "faq",
     "etiqueta": "FAQ 4 — Respuesta",
     "descripcion": "Respuesta de la cuarta pregunta frecuente.",
     "porDefecto": "Aún no todas, pero la plataforma se actualiza constantemente conforme las instituciones habilitan sus mecanismos.",
     "maximo": 500,
     "multilinea": true,
     "espacio": "canales",
     "traducciones": {
      "en": "Not all yet, but the platform is updated constantly as institutions enable their mechanisms."
     }
    },
    {
     "clave": "faq.q5",
     "seccion": "faq",
     "etiqueta": "FAQ 5 — Pregunta",
     "descripcion": "Quinta pregunta frecuente.",
     "porDefecto": "¿Qué hacer si mi institución no aparece?",
     "maximo": 180,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "What if my institution is not listed?"
     }
    },
    {
     "clave": "faq.a5_prefix",
     "seccion": "faq",
     "etiqueta": "FAQ 5 — Respuesta (Inicio)",
     "descripcion": "Texto previo al enlace de correo electrónico.",
     "porDefecto": "Escríbenos a",
     "maximo": 100,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "Write to us at"
     }
    },
    {
     "clave": "faq.a5_suffix",
     "seccion": "faq",
     "etiqueta": "FAQ 5 — Respuesta (Cierre)",
     "descripcion": "Texto posterior al enlace de correo electrónico.",
     "porDefecto": "y gestionaremos la incorporación.",
     "maximo": 180,
     "multilinea": false,
     "espacio": "canales",
     "traducciones": {
      "en": "and we will arrange for it to be added."
     }
    },
    {
     "clave": "footer.brand_phrase",
     "seccion": "footer",
     "etiqueta": "Descripción del pie de página",
     "descripcion": "Párrafo debajo de los logotipos en la primera columna del pie de página.",
     "porDefecto": "Dónde hay vigilancia, hay menos corrupción. La integridad del Organismo Ejecutivo empieza con una denuncia bien canalizada.",
     "maximo": 300,
     "multilinea": true,
     "espacio": "comun",
     "traducciones": {
      "en": "Where there is oversight, there is less corruption. Integrity in the Executive Branch starts with a well-channelled complaint."
     }
    },
    {
     "clave": "footer.col1_title",
     "seccion": "footer",
     "etiqueta": "Pie de página — Título columna 1",
     "descripcion": "Encabezado de la columna Reporta irregularidades.",
     "porDefecto": "Reporta irregularidades",
     "maximo": 60,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Report irregularities"
     }
    },
    {
     "clave": "footer.col2_title",
     "seccion": "footer",
     "etiqueta": "Pie de página — Título columna 2",
     "descripcion": "Encabezado de la columna Explora datos.",
     "porDefecto": "Explora datos",
     "maximo": 60,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Explore data"
     }
    },
    {
     "clave": "footer.col3_title",
     "seccion": "footer",
     "etiqueta": "Pie de página — Título columna 3",
     "descripcion": "Encabezado de la columna Accede a la información.",
     "porDefecto": "Accede a la información",
     "maximo": 60,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Access information"
     }
    },
    {
     "clave": "footer.col4_title",
     "seccion": "footer",
     "etiqueta": "Pie de página — Subtítulo \"Aprende\"",
     "descripcion": "Encabezado del bloque de formación en la tercera columna.",
     "porDefecto": "Aprende",
     "maximo": 60,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Learn"
     }
    },
    {
     "clave": "footer.col5_title",
     "seccion": "footer",
     "etiqueta": "Pie de página — Título de contacto",
     "descripcion": "Encabezado de la columna de contacto y redes sociales.",
     "porDefecto": "Contacto",
     "maximo": 60,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Contact"
     }
    },
    {
     "clave": "footer.contact_email",
     "seccion": "footer",
     "etiqueta": "Pie de página — Correo visible",
     "descripcion": "Texto del correo visible en el pie de página.",
     "porDefecto": "info@pia.gob.gt",
     "maximo": 100,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {}
    },
    {
     "clave": "footer.contact_web",
     "seccion": "footer",
     "etiqueta": "Pie de página — Sitio web visible",
     "descripcion": "Texto del enlace web visible en el pie de página.",
     "porDefecto": "pia.gob.gt",
     "maximo": 100,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {}
    },
    {
     "clave": "footer.copyright",
     "seccion": "footer",
     "etiqueta": "Aviso de derechos / Pie inferior",
     "descripcion": "Texto institucional al pie de la página.",
     "porDefecto": "© Gobierno de Guatemala 2025. Comprometidos con la integridad pública.",
     "maximo": 180,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "© Government of Guatemala 2025. Committed to public integrity."
     }
    }
   ]
  },
  "riesgo": {
   "titulo": "Riesgo en la Mira",
   "ruta": "/riesgo/",
   "secciones": [
    {
     "id": "header",
     "etiqueta": "Encabezado y Navegación",
     "descripcion": "Etiquetas principales de la barra superior de navegación."
    },
    {
     "id": "hero",
     "etiqueta": "Portada Principal (Hero) y Panel de Estado",
     "descripcion": "Cintillo, lema, descripción, pilares, botones, etiquetas del semáforo y cinta de cifras."
    },
    {
     "id": "que_mide",
     "etiqueta": "Sección \"¿Qué mide este sistema?\"",
     "descripcion": "Encabezado y tarjetas explicativas de lo que SÍ mide y lo que NO mide la plataforma."
    },
    {
     "id": "cumplir",
     "etiqueta": "Sección \"¿Qué significa cumplir?\"",
     "descripcion": "Tres pasos metodológicos de cumplimiento y nota metodológica inferior."
    },
    {
     "id": "riesgos_frecuentes",
     "etiqueta": "Sección \"Riesgos más frecuentes\"",
     "descripcion": "Encabezado, subtítulo y nota inferior sobre patrones de corrupción frecuentes."
    },
    {
     "id": "datos_gestion",
     "etiqueta": "Sección \"Datos de la gestión\"",
     "descripcion": "Encabezado y subtítulo del resumen de indicadores del ciclo."
    },
    {
     "id": "catalogo",
     "etiqueta": "Catálogo de Instituciones",
     "descripcion": "Encabezado, descripción y nota aclaratoria sobre indicadores adicionales."
    },
    {
     "id": "comparador",
     "etiqueta": "Nivel de Cumplimiento (Gráficos)",
     "descripcion": "Encabezado, subtítulo y nota de uso del comparador visual entre años."
    },
    {
     "id": "abordaje",
     "etiqueta": "Abordaje Técnico",
     "descripcion": "Marco metodológico, cuatro tarjetas técnicas y cita institucional de cierre."
    },
    {
     "id": "footer",
     "etiqueta": "Pie de página (Footer)",
     "descripcion": "Descripción institucional, títulos de columnas, datos de contacto visibles y derechos."
    }
   ],
   "entradas": [
    {
     "clave": "header.nav_accede",
     "seccion": "header",
     "etiqueta": "Menú superior: Grupo 1",
     "descripcion": "Etiqueta del primer menú desplegable en el encabezado.",
     "porDefecto": "Accede",
     "maximo": 30,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Access"
     }
    },
    {
     "clave": "header.nav_explora",
     "seccion": "header",
     "etiqueta": "Menú superior: Grupo 2",
     "descripcion": "Etiqueta del segundo menú desplegable en el encabezado.",
     "porDefecto": "Explora",
     "maximo": 30,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Explore",
      "kiche": "Tz'etonik",
      "qeqchi": "Sik'ok",
      "kaqchikel": "Kanoj",
      "mam": "Kano'n",
      "tzutujil": "Kanoj",
      "poqomchi": "Sik'iik"
     }
    },
    {
     "clave": "header.nav_aprende",
     "seccion": "header",
     "etiqueta": "Menú superior: Grupo 3",
     "descripcion": "Etiqueta del tercer menú desplegable en el encabezado.",
     "porDefecto": "Aprende",
     "maximo": 30,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Learn",
      "kiche": "Eta'manik",
      "qeqchi": "Tz'olek",
      "kaqchikel": "Etamab'al",
      "mam": "Xnaq'tzb'il",
      "tzutujil": "Etamab'al",
      "poqomchi": "Na'lb'iik"
     }
    },
    {
     "clave": "header.nav_reporta",
     "seccion": "header",
     "etiqueta": "Menú superior: Grupo 4",
     "descripcion": "Etiqueta del cuarto menú desplegable en el encabezado.",
     "porDefecto": "Reporta",
     "maximo": 30,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Report",
      "kiche": "Q'alajisanik",
      "qeqchi": "Yehok Maak",
      "kaqchikel": "Rujikorisaxik",
      "mam": "Xpakyab'il",
      "tzutujil": "Q'alajisanik",
      "poqomchi": "Q'orb'al Maak"
     }
    },
    {
     "clave": "hero.eyebrow",
     "seccion": "hero",
     "etiqueta": "Cintillo superior de portada",
     "descripcion": "Etiqueta breve ubicada encima del logotipo en la portada.",
     "porDefecto": "Gestión de Riesgos - Gobierno de Guatemala · Organismo Ejecutivo",
     "maximo": 120,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Risk Management - Government of Guatemala · Executive Branch"
     }
    },
    {
     "clave": "hero.lema",
     "seccion": "hero",
     "etiqueta": "Subtítulo destacado de portada",
     "descripcion": "Frase en cian debajo del logotipo de Riesgo en la Mira.",
     "porDefecto": "Identificación de riesgos, análisis y presentación a máxima autoridad",
     "maximo": 140,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Risk identification, analysis and presentation to the highest authority"
     }
    },
    {
     "clave": "hero.sub",
     "seccion": "hero",
     "etiqueta": "Párrafo descriptivo (Hero)",
     "descripcion": "Descripción introductoria sobre el monitoreo GRC.",
     "porDefecto": "Monitoreo público de la debida gestión de riesgos de Corrupción (GRC) en las Instituciones del Organismo Ejecutivo de Guatemala, que puedan afectar la integridad, transparencia y adecuada administración de los recursos públicos.",
     "maximo": 480,
     "multilinea": true,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Public monitoring of proper corruption risk management (CRM) in the institutions of Guatemala's Executive Branch, covering risks that may affect the integrity, transparency and sound management of public resources."
     }
    },
    {
     "clave": "hero.pill1",
     "seccion": "hero",
     "etiqueta": "Pilar Hero 1",
     "descripcion": "Primera cápsula debajo de la descripción principal.",
     "porDefecto": "Identificación",
     "maximo": 40,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Identification"
     }
    },
    {
     "clave": "hero.pill2",
     "seccion": "hero",
     "etiqueta": "Pilar Hero 2",
     "descripcion": "Segunda cápsula debajo de la descripción principal.",
     "porDefecto": "Análisis y evaluación",
     "maximo": 40,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Analysis and assessment"
     }
    },
    {
     "clave": "hero.pill3",
     "seccion": "hero",
     "etiqueta": "Pilar Hero 3",
     "descripcion": "Tercera cápsula debajo de la descripción principal.",
     "porDefecto": "Tratamiento",
     "maximo": 40,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Treatment"
     }
    },
    {
     "clave": "hero.pill4",
     "seccion": "hero",
     "etiqueta": "Pilar Hero 4",
     "descripcion": "Cuarta cápsula debajo de la descripción principal.",
     "porDefecto": "Monitoreo",
     "maximo": 40,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Monitoring"
     }
    },
    {
     "clave": "hero.cta_primary",
     "seccion": "hero",
     "etiqueta": "Botón principal de portada",
     "descripcion": "Botón que desplaza hacia el catálogo de instituciones.",
     "porDefecto": "Ver catálogo",
     "maximo": 50,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "See catalog"
     }
    },
    {
     "clave": "hero.cta_secondary",
     "seccion": "hero",
     "etiqueta": "Botón secundario de portada",
     "descripcion": "Botón que desplaza hacia Datos de la gestión.",
     "porDefecto": "Ver datos",
     "maximo": 50,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "See data"
     }
    },
    {
     "clave": "hero.panel_title",
     "seccion": "hero",
     "etiqueta": "Panel de semáforo — Título",
     "descripcion": "Encabezado del recuadro lateral de estado de cumplimiento.",
     "porDefecto": "Estado de cumplimiento",
     "maximo": 60,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Compliance status"
     }
    },
    {
     "clave": "hero.sem_cumple",
     "seccion": "hero",
     "etiqueta": "Semáforo — Etiqueta Verde",
     "descripcion": "Etiqueta de la celda verde del panel lateral.",
     "porDefecto": "Cumplen",
     "maximo": 40,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Compliant"
     }
    },
    {
     "clave": "hero.sem_parcial",
     "seccion": "hero",
     "etiqueta": "Semáforo — Etiqueta Amarilla",
     "descripcion": "Etiqueta de la celda amarilla del panel lateral.",
     "porDefecto": "Parcial",
     "maximo": 40,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Partial"
     }
    },
    {
     "clave": "hero.sem_proceso",
     "seccion": "hero",
     "etiqueta": "Semáforo — Etiqueta Naranja",
     "descripcion": "Etiqueta de la celda naranja del panel lateral.",
     "porDefecto": "En proceso",
     "maximo": 40,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "In progress"
     }
    },
    {
     "clave": "hero.sem_total",
     "seccion": "hero",
     "etiqueta": "Semáforo — Etiqueta Total",
     "descripcion": "Etiqueta de la cuarta celda del panel lateral.",
     "porDefecto": "Total instituciones",
     "maximo": 40,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Total institutions"
     }
    },
    {
     "clave": "hero.bar_buenas",
     "seccion": "hero",
     "etiqueta": "Panel lateral — Indicador 1",
     "descripcion": "Etiqueta de la primera barra resumen del panel lateral.",
     "porDefecto": "Aplicación de buenas prácticas GRC",
     "maximo": 80,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Adoption of CRM good practices"
     }
    },
    {
     "clave": "hero.bar_avanzado",
     "seccion": "hero",
     "etiqueta": "Panel lateral — Indicador 2",
     "descripcion": "Etiqueta de la segunda barra resumen del panel lateral.",
     "porDefecto": "Nivel avanzado",
     "maximo": 80,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Advanced level"
     }
    },
    {
     "clave": "hero.update_note",
     "seccion": "hero",
     "etiqueta": "Nota inferior del panel lateral",
     "descripcion": "Texto de verificación debajo del selector de años.",
     "porDefecto": "Datos verificados por CNC",
     "maximo": 80,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Data verified by the CNC"
     }
    },
    {
     "clave": "stats.ribbon_tag",
     "seccion": "hero",
     "etiqueta": "Encabezado de la cinta de cifras",
     "descripcion": "Etiqueta superior sobre los KPIs del módulo.",
     "porDefecto": "Indicadores del módulo",
     "maximo": 80,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Module indicators"
     }
    },
    {
     "clave": "que_mide.tag",
     "seccion": "que_mide",
     "etiqueta": "Etiqueta \"¿Qué mide este sistema?\"",
     "descripcion": "Etiqueta superior en la sección de metodología.",
     "porDefecto": "El sistema",
     "maximo": 60,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "The system"
     }
    },
    {
     "clave": "que_mide.title",
     "seccion": "que_mide",
     "etiqueta": "Título \"¿Qué mide este sistema?\"",
     "descripcion": "Título principal de la tarjeta \"¿Qué mide este sistema?\".",
     "porDefecto": "¿Qué mide este sistema?",
     "maximo": 100,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "What does this system measure?"
     }
    },
    {
     "clave": "que_mide.sub",
     "seccion": "que_mide",
     "etiqueta": "Subtítulo \"¿Qué mide este sistema?\"",
     "descripcion": "Texto explicativo debajo del título.",
     "porDefecto": "Conoce exactamente qué evalúa y qué no evalúa la plataforma, garantizando objetividad en la metodología.",
     "maximo": 260,
     "multilinea": true,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Learn exactly what the platform does and does not assess, keeping the methodology objective."
     }
    },
    {
     "clave": "que_mide.si_title",
     "seccion": "que_mide",
     "etiqueta": "Tarjeta SÍ mide — Título",
     "descripcion": "Título de la tarjeta verde \"Lo que SÍ mide\".",
     "porDefecto": "✅ Lo que SÍ mide",
     "maximo": 80,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "✅ What it DOES measure"
     }
    },
    {
     "clave": "que_mide.si_prefix",
     "seccion": "que_mide",
     "etiqueta": "Tarjeta SÍ mide — Inicio",
     "descripcion": "Texto inicial antes de la frase destacada en negrita.",
     "porDefecto": "Cada entidad del Organismo Ejecutivo debe agotar la metodología internamente, que consiste en la",
     "maximo": 220,
     "multilinea": true,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Each Executive Branch entity must complete the methodology internally, which consists of the"
     }
    },
    {
     "clave": "que_mide.si_emphasis",
     "seccion": "que_mide",
     "etiqueta": "Tarjeta SÍ mide — Frase destacada",
     "descripcion": "Frase enfatizada en negrita dentro de la tarjeta \"Lo que SÍ mide\".",
     "porDefecto": "identificación, análisis y presentación",
     "maximo": 120,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "identification, analysis and presentation"
     }
    },
    {
     "clave": "que_mide.si_suffix",
     "seccion": "que_mide",
     "etiqueta": "Tarjeta SÍ mide — Cierre",
     "descripcion": "Continuación después de la frase destacada.",
     "porDefecto": "a la máxima autoridad, esto último es lo verificado por la Comisión Nacional contra la Corrupción.",
     "maximo": 240,
     "multilinea": true,
     "espacio": "riesgo",
     "traducciones": {
      "en": "to the highest authority; the latter is what the National Commission against Corruption verifies."
     }
    },
    {
     "clave": "que_mide.no_title",
     "seccion": "que_mide",
     "etiqueta": "Tarjeta NO mide — Título",
     "descripcion": "Título de la tarjeta \"Lo que NO mide\".",
     "porDefecto": "🚫 Lo que NO mide",
     "maximo": 80,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "🚫 What it does NOT measure"
     }
    },
    {
     "clave": "que_mide.no_desc",
     "seccion": "que_mide",
     "etiqueta": "Tarjeta NO mide — Descripción",
     "descripcion": "Texto explicativo de lo que no evalúa la plataforma.",
     "porDefecto": "La implementación de controles internos específicos. Los documentos de análisis de riesgos son de uso interno de cada entidad con el fin de preservar la objetividad del proceso y evitar ejercicios meramente formales de cumplimiento.",
     "maximo": 420,
     "multilinea": true,
     "espacio": "riesgo",
     "traducciones": {
      "en": "The implementation of specific internal controls. Risk analysis documents are for each entity's internal use, to keep the process objective and avoid merely formal compliance exercises."
     }
    },
    {
     "clave": "cumplir.tag",
     "seccion": "cumplir",
     "etiqueta": "Etiqueta \"¿Qué significa cumplir?\"",
     "descripcion": "Etiqueta superior de la sección de 3 pasos.",
     "porDefecto": "Proceso",
     "maximo": 60,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Process"
     }
    },
    {
     "clave": "cumplir.title",
     "seccion": "cumplir",
     "etiqueta": "Título \"¿Qué significa cumplir?\"",
     "descripcion": "Título principal de la sección de cumplimiento.",
     "porDefecto": "¿Qué significa cumplir?",
     "maximo": 100,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "What does compliance mean?"
     }
    },
    {
     "clave": "cumplir.sub",
     "seccion": "cumplir",
     "etiqueta": "Subtítulo \"¿Qué significa cumplir?\"",
     "descripcion": "Descripción breve de los tres pasos verificados.",
     "porDefecto": "Tres pasos verificados que definen el cumplimiento del lineamiento de gestión de riesgos de corrupción.",
     "maximo": 240,
     "multilinea": true,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Three verified steps define compliance with the corruption risk management guideline."
     }
    },
    {
     "clave": "cumplir.step1_title",
     "seccion": "cumplir",
     "etiqueta": "Paso 01 — Título",
     "descripcion": "Título de la primera etapa de cumplimiento.",
     "porDefecto": "Identificación de riesgos",
     "maximo": 80,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Risk identification"
     }
    },
    {
     "clave": "cumplir.step1_desc",
     "seccion": "cumplir",
     "etiqueta": "Paso 01 — Descripción",
     "descripcion": "Descripción de la primera etapa.",
     "porDefecto": "Elaboración de un catálogo de eventos de corrupción potenciales específicos de la institución, por proceso y área crítica.",
     "maximo": 300,
     "multilinea": true,
     "espacio": "riesgo",
     "traducciones": {
      "en": "A catalog of potential corruption events specific to the institution, by process and critical area."
     }
    },
    {
     "clave": "cumplir.step1_badge",
     "seccion": "cumplir",
     "etiqueta": "Paso 01 — Insignia",
     "descripcion": "Etiqueta inferior de la primera tarjeta.",
     "porDefecto": "Paso fundamental",
     "maximo": 40,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Core step"
     }
    },
    {
     "clave": "cumplir.step2_title",
     "seccion": "cumplir",
     "etiqueta": "Paso 02 — Título",
     "descripcion": "Título de la segunda etapa de cumplimiento.",
     "porDefecto": "Análisis de riesgos",
     "maximo": 80,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Risk analysis"
     }
    },
    {
     "clave": "cumplir.step2_desc",
     "seccion": "cumplir",
     "etiqueta": "Paso 02 — Descripción",
     "descripcion": "Descripción de la segunda etapa.",
     "porDefecto": "Valoración de la probabilidad e impacto de cada riesgo identificado para priorizar y enfocar los esfuerzos de mitigación.",
     "maximo": 300,
     "multilinea": true,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Assessment of the likelihood and impact of each identified risk to prioritize and focus mitigation efforts."
     }
    },
    {
     "clave": "cumplir.step2_badge",
     "seccion": "cumplir",
     "etiqueta": "Paso 02 — Insignia",
     "descripcion": "Etiqueta inferior de la segunda tarjeta.",
     "porDefecto": "Priorización",
     "maximo": 40,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Prioritization"
     }
    },
    {
     "clave": "cumplir.step3_title",
     "seccion": "cumplir",
     "etiqueta": "Paso 03 — Título",
     "descripcion": "Título de la tercera etapa de cumplimiento.",
     "porDefecto": "Presentación a máxima autoridad",
     "maximo": 80,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Presentation to the highest authority"
     }
    },
    {
     "clave": "cumplir.step3_desc",
     "seccion": "cumplir",
     "etiqueta": "Paso 03 — Descripción",
     "descripcion": "Descripción de la tercera etapa.",
     "porDefecto": "Validación formal ante la autoridad superior de la institución, verificada por la CNC mediante acta documentada.",
     "maximo": 300,
     "multilinea": true,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Formal validation before the institution's highest authority, verified by the CNC through documented minutes."
     }
    },
    {
     "clave": "cumplir.step3_badge",
     "seccion": "cumplir",
     "etiqueta": "Paso 03 — Insignia",
     "descripcion": "Etiqueta inferior de la tercera tarjeta.",
     "porDefecto": "Verificado CNC",
     "maximo": 40,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Verified by the CNC"
     }
    },
    {
     "clave": "cumplir.note",
     "seccion": "cumplir",
     "etiqueta": "Nota metodológica inferior",
     "descripcion": "Nota informativa centrada al pie de los tres pasos.",
     "porDefecto": "Los documentos de análisis de riesgos son de uso interno de cada entidad con el fin de preservar la objetividad del proceso y evitar ejercicios meramente formales de cumplimiento.",
     "maximo": 360,
     "multilinea": true,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Risk analysis documents are for each entity's internal use, to keep the process objective and avoid merely formal compliance exercises."
     }
    },
    {
     "clave": "riesgos.tag",
     "seccion": "riesgos_frecuentes",
     "etiqueta": "Etiqueta de Riesgos frecuentes",
     "descripcion": "Etiqueta superior de la sección de riesgos frecuentes.",
     "porDefecto": "Contexto",
     "maximo": 60,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Context"
     }
    },
    {
     "clave": "riesgos.title",
     "seccion": "riesgos_frecuentes",
     "etiqueta": "Título de Riesgos frecuentes",
     "descripcion": "Título principal de la sección de patrones frecuentes.",
     "porDefecto": "Riesgos de corrupción más frecuentes",
     "maximo": 100,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Most frequent corruption risks"
     }
    },
    {
     "clave": "riesgos.sub",
     "seccion": "riesgos_frecuentes",
     "etiqueta": "Subtítulo de Riesgos frecuentes",
     "descripcion": "Descripción introductoria sobre los patrones identificados.",
     "porDefecto": "Patrones de corrupción identificados por la CNC en el Organismo Ejecutivo. Haz clic en \"Ver más\" para conocer el detalle.",
     "maximo": 260,
     "multilinea": true,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Corruption patterns identified by the CNC in the Executive Branch. Click \"See more\" for details."
     }
    },
    {
     "clave": "riesgos.note",
     "seccion": "riesgos_frecuentes",
     "etiqueta": "Nota inferior de Riesgos frecuentes",
     "descripcion": "Nota al pie del bloque de riesgos frecuentes.",
     "porDefecto": "Estos patrones se actualizan periódicamente considerando los actos de corrupción reportados y las tendencias de denuncia.",
     "maximo": 260,
     "multilinea": true,
     "espacio": "riesgo",
     "traducciones": {
      "en": "These patterns are updated periodically based on reported acts of corruption and complaint trends."
     }
    },
    {
     "clave": "datos.tag",
     "seccion": "datos_gestion",
     "etiqueta": "Etiqueta \"Datos de la gestión\"",
     "descripcion": "Etiqueta superior de la sección de indicadores del ciclo.",
     "porDefecto": "Indicadores",
     "maximo": 60,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Indicators"
     }
    },
    {
     "clave": "datos.title",
     "seccion": "datos_gestion",
     "etiqueta": "Título \"Datos de la gestión\"",
     "descripcion": "Título principal de la sección de resumen de indicadores.",
     "porDefecto": "📊 Datos de la gestión",
     "maximo": 100,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "📊 Management data"
     }
    },
    {
     "clave": "datos.sub",
     "seccion": "datos_gestion",
     "etiqueta": "Subtítulo \"Datos de la gestión\"",
     "descripcion": "Descripción breve del resumen de cumplimiento del ciclo actual.",
     "porDefecto": "Resumen del estado de cumplimiento del ciclo actual, verificado conforme al lineamiento vigente.",
     "maximo": 240,
     "multilinea": true,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Summary of the compliance status of the current cycle, verified against the current guideline."
     }
    },
    {
     "clave": "catalogo.tag",
     "seccion": "catalogo",
     "etiqueta": "Etiqueta de Catálogo de instituciones",
     "descripcion": "Etiqueta superior encima del título del catálogo.",
     "porDefecto": "Directorio",
     "maximo": 60,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Directory"
     }
    },
    {
     "clave": "catalogo.title",
     "seccion": "catalogo",
     "etiqueta": "Título de Catálogo de instituciones",
     "descripcion": "Título principal de la tabla de cumplimiento.",
     "porDefecto": "Catálogo de instituciones",
     "maximo": 100,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Institution catalog"
     }
    },
    {
     "clave": "catalogo.sub",
     "seccion": "catalogo",
     "etiqueta": "Subtítulo de Catálogo de instituciones",
     "descripcion": "Descripción debajo del título del catálogo.",
     "porDefecto": "Estado de cumplimiento en gestión de riesgos de corrupción por institución, sector y nivel de adopción.",
     "maximo": 240,
     "multilinea": true,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Corruption risk management compliance status by institution, sector and adoption level."
     }
    },
    {
     "clave": "catalogo.note",
     "seccion": "catalogo",
     "etiqueta": "Nota aclaratoria del catálogo",
     "descripcion": "Nota al pie de la tabla de instituciones.",
     "porDefecto": "\"El proceso de adopción de buenas prácticas de Gestión de Riesgos de Corrupción GRC\" y \"Verificación hallazgos CGC\" son indicadores adicionales no obligatorios.",
     "maximo": 320,
     "multilinea": true,
     "espacio": "riesgo",
     "traducciones": {
      "en": "\"Adoption of Corruption Risk Management (CRM) good practices\" and \"CGC findings verification\" are additional, non-mandatory indicators."
     }
    },
    {
     "clave": "comparador.tag",
     "seccion": "comparador",
     "etiqueta": "Etiqueta de Nivel de cumplimiento",
     "descripcion": "Etiqueta superior de la sección de gráficos comparativos.",
     "porDefecto": "Visualización",
     "maximo": 60,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Visualization"
     }
    },
    {
     "clave": "comparador.title",
     "seccion": "comparador",
     "etiqueta": "Título de Nivel de cumplimiento",
     "descripcion": "Título principal del comparador visual.",
     "porDefecto": "📋 Nivel de cumplimiento por institución",
     "maximo": 120,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "📋 Compliance level by institution"
     }
    },
    {
     "clave": "comparador.sub",
     "seccion": "comparador",
     "etiqueta": "Subtítulo de Nivel de cumplimiento",
     "descripcion": "Descripción introductoria del comparador de años.",
     "porDefecto": "Compara el grado de cumplimiento entre años. Selecciona el tipo de gráfico: barras, líneas, áreas o pastel.",
     "maximo": 260,
     "multilinea": true,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Compare compliance across years. Choose the chart type: bars, lines, areas or pie."
     }
    },
    {
     "clave": "comparador.note",
     "seccion": "comparador",
     "etiqueta": "Nota de uso de gráficos",
     "descripcion": "Nota explicativa debajo del lienzo del gráfico.",
     "porDefecto": "Para gráficos de barras/líneas/áreas: seleccione hasta 3 años y use paginación. Para gráfico de pastel: se muestra la distribución del primer año seleccionado.",
     "maximo": 300,
     "multilinea": true,
     "espacio": "riesgo",
     "traducciones": {
      "en": "For bar/line/area charts: select up to 3 years and use the pagination. The pie chart shows the distribution for the first selected year."
     }
    },
    {
     "clave": "abordaje.tag",
     "seccion": "abordaje",
     "etiqueta": "Etiqueta de Abordaje técnico",
     "descripcion": "Etiqueta superior de la sección metodológica.",
     "porDefecto": "Metodología",
     "maximo": 60,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Methodology"
     }
    },
    {
     "clave": "abordaje.title",
     "seccion": "abordaje",
     "etiqueta": "Título de Abordaje técnico",
     "descripcion": "Título principal de la sección Abordaje técnico.",
     "porDefecto": "Abordaje técnico",
     "maximo": 100,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Technical approach"
     }
    },
    {
     "clave": "abordaje.sub",
     "seccion": "abordaje",
     "etiqueta": "Subtítulo de Abordaje técnico",
     "descripcion": "Descripción introductoria de la metodología CNC.",
     "porDefecto": "La CNC verifica la presentación a la máxima autoridad sin divulgar contenido analítico sensible, garantizando objetividad y solidez metodológica.",
     "maximo": 300,
     "multilinea": true,
     "espacio": "riesgo",
     "traducciones": {
      "en": "The CNC verifies the presentation to the highest authority without disclosing sensitive analytical content, ensuring objectivity and methodological rigor."
     }
    },
    {
     "clave": "abordaje.card1_title",
     "seccion": "abordaje",
     "etiqueta": "Tarjeta técnica 1 — Título",
     "descripcion": "Título de la primera tarjeta técnica.",
     "porDefecto": "Lineamiento vigente",
     "maximo": 80,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Current guideline"
     }
    },
    {
     "clave": "abordaje.card1_desc",
     "seccion": "abordaje",
     "etiqueta": "Tarjeta técnica 1 — Descripción",
     "descripcion": "Descripción de la primera tarjeta técnica.",
     "porDefecto": "Marco normativo actualizado para la gestión de riesgos de corrupción en el Organismo Ejecutivo.",
     "maximo": 260,
     "multilinea": true,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Updated regulatory framework for corruption risk management in the Executive Branch."
     }
    },
    {
     "clave": "abordaje.card2_title",
     "seccion": "abordaje",
     "etiqueta": "Tarjeta técnica 2 — Título",
     "descripcion": "Título de la segunda tarjeta técnica.",
     "porDefecto": "Guía metodológica",
     "maximo": 80,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Methodological guide"
     }
    },
    {
     "clave": "abordaje.card2_desc",
     "seccion": "abordaje",
     "etiqueta": "Tarjeta técnica 2 — Descripción",
     "descripcion": "Descripción de la segunda tarjeta técnica.",
     "porDefecto": "Documento técnico para identificar, analizar y priorizar riesgos con criterios verificables.",
     "maximo": 260,
     "multilinea": true,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Technical document to identify, analyze and prioritize risks with verifiable criteria."
     }
    },
    {
     "clave": "abordaje.card3_title",
     "seccion": "abordaje",
     "etiqueta": "Tarjeta técnica 3 — Título",
     "descripcion": "Título de la tercera tarjeta técnica.",
     "porDefecto": "Verificación CNC",
     "maximo": 80,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "CNC verification"
     }
    },
    {
     "clave": "abordaje.card3_desc",
     "seccion": "abordaje",
     "etiqueta": "Tarjeta técnica 3 — Descripción",
     "descripcion": "Descripción de la tercera tarjeta técnica.",
     "porDefecto": "La CNC valida mediante actas la presentación formal a la máxima autoridad institucional.",
     "maximo": 260,
     "multilinea": true,
     "espacio": "riesgo",
     "traducciones": {
      "en": "The CNC validates, through minutes, the formal presentation to the institution's highest authority."
     }
    },
    {
     "clave": "abordaje.card4_title",
     "seccion": "abordaje",
     "etiqueta": "Tarjeta técnica 4 — Título",
     "descripcion": "Título de la cuarta tarjeta técnica.",
     "porDefecto": "Patrones de corrupción",
     "maximo": 80,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Corruption patterns"
     }
    },
    {
     "clave": "abordaje.card4_desc",
     "seccion": "abordaje",
     "etiqueta": "Tarjeta técnica 4 — Descripción",
     "descripcion": "Descripción de la cuarta tarjeta técnica.",
     "porDefecto": "Análisis de datos históricos de denuncias para generar alertas tempranas y tendencias.",
     "maximo": 260,
     "multilinea": true,
     "espacio": "riesgo",
     "traducciones": {
      "en": "Analysis of historical complaint data to produce early warnings and trends."
     }
    },
    {
     "clave": "abordaje.quote",
     "seccion": "abordaje",
     "etiqueta": "Frase de cierre metodológico",
     "descripcion": "Cita destacada al final de la sección Abordaje técnico.",
     "porDefecto": "\"Publicamos el cumplimiento de la gestión de riesgos de corrupción y explicamos el método.\"",
     "maximo": 220,
     "multilinea": false,
     "espacio": "riesgo",
     "traducciones": {
      "en": "\"We publish corruption risk management compliance and explain the method.\""
     }
    },
    {
     "clave": "footer.brand_phrase",
     "seccion": "footer",
     "etiqueta": "Descripción del pie de página",
     "descripcion": "Párrafo debajo de los logotipos en la primera columna del pie de página.",
     "porDefecto": "Dónde hay vigilancia, hay menos corrupción. La integridad del Organismo Ejecutivo empieza con una denuncia bien canalizada.",
     "maximo": 300,
     "multilinea": true,
     "espacio": "comun",
     "traducciones": {
      "en": "Where there is oversight, there is less corruption. Integrity in the Executive Branch starts with a well-channelled complaint."
     }
    },
    {
     "clave": "footer.col1_title",
     "seccion": "footer",
     "etiqueta": "Pie de página — Título columna 1",
     "descripcion": "Encabezado de la columna Reporta irregularidades.",
     "porDefecto": "Reporta irregularidades",
     "maximo": 60,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Report irregularities"
     }
    },
    {
     "clave": "footer.col2_title",
     "seccion": "footer",
     "etiqueta": "Pie de página — Título columna 2",
     "descripcion": "Encabezado de la columna Explora datos.",
     "porDefecto": "Explora datos",
     "maximo": 60,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Explore data"
     }
    },
    {
     "clave": "footer.col3_title",
     "seccion": "footer",
     "etiqueta": "Pie de página — Título columna 3",
     "descripcion": "Encabezado de la columna Accede a la información.",
     "porDefecto": "Accede a la información",
     "maximo": 60,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Access information"
     }
    },
    {
     "clave": "footer.col4_title",
     "seccion": "footer",
     "etiqueta": "Pie de página — Subtítulo \"Aprende\"",
     "descripcion": "Encabezado del bloque de formación en la tercera columna.",
     "porDefecto": "Aprende",
     "maximo": 60,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Learn"
     }
    },
    {
     "clave": "footer.col5_title",
     "seccion": "footer",
     "etiqueta": "Pie de página — Título de contacto",
     "descripcion": "Encabezado de la columna de contacto y redes sociales.",
     "porDefecto": "Contacto",
     "maximo": 60,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Contact"
     }
    },
    {
     "clave": "footer.contact_email",
     "seccion": "footer",
     "etiqueta": "Pie de página — Correo visible",
     "descripcion": "Texto del correo visible en el pie de página.",
     "porDefecto": "info@pia.gob.gt",
     "maximo": 100,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {}
    },
    {
     "clave": "footer.contact_web",
     "seccion": "footer",
     "etiqueta": "Pie de página — Sitio web visible",
     "descripcion": "Texto del enlace web visible en el pie de página.",
     "porDefecto": "pia.gob.gt",
     "maximo": 100,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {}
    },
    {
     "clave": "footer.copyright",
     "seccion": "footer",
     "etiqueta": "Aviso de derechos / Pie inferior",
     "descripcion": "Texto institucional al pie de la página.",
     "porDefecto": "© Gobierno de Guatemala 2025. Comprometidos con la integridad pública.",
     "maximo": 180,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "© Government of Guatemala 2025. Committed to public integrity."
     }
    }
   ]
  }
 }
} /* FIN */;
