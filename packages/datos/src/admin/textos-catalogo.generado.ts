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
      "en": "Access",
      "kiche": "Okib'al",
      "qeqchi": "Okenk",
      "kaqchikel": "Okib'äl"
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
      "en": "Transparency — Government of Guatemala · Executive Branch",
      "kiche": "Saqilal — Gobierno de Guatemala · Organismo Ejecutivo",
      "qeqchi": "Saqenil — Gobierno de Guatemala · Organismo Ejecutivo",
      "kaqchikel": "Saqilal — Gobierno de Guatemala · Organismo Ejecutivo"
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
      "en": "Access public information, explore open data, build your knowledge of integrity and report administrative irregularities, all from a single digital ecosystem",
      "kiche": "Chatzukuj ri saqil tzijol, chatz'eta' ri jaqal tzijol, chachuq'ab'isaj ri aweta'mab'al chrij ri jikomal xuquje' chaq'alajisaj ri taq sachoj, ronojel pa jun k'olb'al pa kematz'ib'",
      "qeqchi": "Taak'ul li esil chiru tenamit, taasik' li esil teeb'il, taakawresi laa na'leb' chirix li tiikilal ut taaye li maak sa' li k'anjel, chixjunil sa' jun ajwi' na'ajej sa' internet",
      "kaqchikel": "Tikanöx ri saqil rutzijol, titz'et ri jaqäl rutzijol, tachuq'ab'isaj ri awetamab'al chi rij ri jikomal chuqa' tajikorisaj ri taq sachoj, ronojel pa jun k'ojlib'äl pa kematz'ib'"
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
      "en": "Explore platforms",
      "kiche": "Chatz'eta' ri taq plataforma",
      "qeqchi": "Xsik'b'al li plataformas",
      "kaqchikel": "Kekanöx ri taq plataforma",
      "mam": "Kano'n plataformas",
      "tzutujil": "Kanoj plataformas"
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
      "en": "File an administrative complaint",
      "kiche": "Chab'ana' jun q'alajisanik",
      "qeqchi": "Xyeeb'al jun denuncia administrativa",
      "kaqchikel": "Tab'ana' jun jikorisaxik",
      "mam": "Tq'o'n jun xpakyab'il administrativa"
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
      "en": "The ecosystem in figures",
      "kiche": "Ri k'olb'al pa ajilab'al",
      "qeqchi": "Li k'anjel sa' ajl",
      "kaqchikel": "Ri k'ojlib'äl pa ajilanïk",
      "mam": "Ecosistema toj ajlab'il"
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
      "en": "Why does it exist?",
      "kiche": "¿Jas che k'o?",
      "qeqchi": "K'a'ut naq wan?",
      "kaqchikel": "¿Achike ruma k'o?"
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
      "en": "The Active Integrity Portal (PIA) was created to bring together in one place the platforms, tools and digital services of the National Commission Against Corruption serving the Executive Branch, in order to promote",
      "kiche": "Ri Portal de Integridad Activa (PIA) xpe rech kumol pa jun k'olb'al ri taq plataforma, ri taq chakub'al xuquje' ri taq patanijik pa kematz'ib' rech ri Comisión Nacional contra la Corrupción pa upatanixik ri Organismo Ejecutivo, rech kuya' uchuq'ab' ri",
      "qeqchi": "Li Portal de Integridad Activa (PIA) kiyo'la re xch'utub'ankil sa' jun ajwi' na'ajej li plataformas, li k'anjelob'aal ut li k'anjel sa' internet re li Comisión Nacional contra la Corrupción choq' re li Organismo Ejecutivo, re xkawresinkil li",
      "kaqchikel": "Ri Portal de Integridad Activa (PIA) xpe richin numol pa jun k'ojlib'äl ri taq plataforma, ri taq samajib'äl chuqa' ri taq samaj pa kematz'ib' richin ri Comisión Nacional contra la Corrupción pa rusamajixik ri Organismo Ejecutivo, richin nuya' ruchuq'a' ri"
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
      "en": "transparency, access to public information, institutional integrity and citizen participation",
      "kiche": "saqilal, ri okib'al pa ri saqil tzijol, ri jikomal pa ri taq patanib'al xuquje' ri kik'oje'ik ri winaq pa ri chak",
      "qeqchi": "saqenil, xk'ulb'al li esil chiru tenamit, li tiikilal sa' li rochoch k'anjel ut xk'anjelak li tenamit",
      "kaqchikel": "saqilal, ri okib'äl pa ri saqil rutzijol, ri jikomal pa ri taq rochoch samaj chuqa' ri kik'oje'ik ri winaqi' pa ri samaj"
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
      "en": "Its purpose is to make information easier to access, strengthen a culture of integrity and provide mechanisms so that anyone can",
      "kiche": "Ri urayib'al are kuya' b'e chi re ri tzijol, kuchuq'ab'isaj ri jikomal xuquje' kuya' taq b'e rech xab'achin winaq kakwinik",
      "qeqchi": "Li xk'anjel a'an xk'eeb'al li esil, xkawresinkil li tiikilal ut xk'eeb'al b'e re naq k'a'ru chi poyanam naru tixb'aanu:",
      "kaqchikel": "Ri rurayib'al are nuya' b'ey chi re ri rutzijol, nuchuq'ab'isaj ri jikomal chuqa' nuya' taq b'ey richin xab'achike winäq nitikïr"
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
      "en": "consult",
      "kiche": "kutzukuj",
      "qeqchi": "sik'ok",
      "kaqchikel": "nukanoj"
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
      "en": "learn",
      "kiche": "kreta'maj",
      "qeqchi": "tzolok",
      "kaqchikel": "nretamaj"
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
      "en": "participate",
      "kiche": "kuya' utzij",
      "qeqchi": "k'anjelak chi komonil",
      "kaqchikel": "nuya' rutzij"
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
      "en": "report",
      "kiche": "kuq'alajisaj",
      "qeqchi": "yehok maak",
      "kaqchikel": "nujikorisaj"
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
      "en": "simply and safely",
      "kiche": "pa jun lew b'e xuquje' pa chajinik",
      "qeqchi": "chi ch'aab'aq ut chi kolb'il",
      "kaqchikel": "pa jun ütz b'ey chuqa' pa chajinïk"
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
      "en": "Explore platforms",
      "kiche": "Chatz'eta' ri taq plataforma",
      "qeqchi": "Xsik'b'al li plataformas",
      "kaqchikel": "Kekanöx ri taq plataforma",
      "mam": "Kano'n plataformas",
      "tzutujil": "Kanoj plataformas"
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
      "en": "File an administrative complaint",
      "kiche": "Chab'ana' q'alajisanik",
      "qeqchi": "Xyeeb'al li maak sa' vía administrativa",
      "kaqchikel": "Tab'ana' jikorisaxik",
      "mam": "Xpakyab'il administrativa",
      "tzutujil": "Q'alajisanik administrativa"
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
      "en": "Universal and guided inclusion",
      "kiche": "Ronojel ri winaq k'o kik'olb'al",
      "qeqchi": "Re chixjunil, rik'in k'utb'esink",
      "kaqchikel": "Ronojel ri winaqi' k'o kik'ojlib'äl"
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
      "en": "Universal Inclusion and Audio Guidance",
      "kiche": "Ronojel ri winaq k'o kik'olb'al xuquje' tzijol ri kata'",
      "qeqchi": "Re Chixjunil ut rik'in Ab'ink",
      "kaqchikel": "Ronojel ri winaqi' k'o kik'ojlib'äl chuqa' rutzijol ri nak'axaj"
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
      "en": "The Portal Explained in Indigenous Languages and English",
      "kiche": "Ri Portal pa taq ch'ab'al rech ri qatinamit xuquje' pa inglés",
      "qeqchi": "Xch'olob'ankil li Portal sa' li Aatinob'aal re li Tenamit ut sa' Inglés",
      "kaqchikel": "Ri Portal pa taq qach'ab'äl chuqa' pa inglés",
      "mam": "Tqanil ti'j Portal toj Yol Maya ex Inglés"
     }
    },
    {
     "clave": "inclusion.subtitle",
     "seccion": "inclusion",
     "etiqueta": "Descripción del módulo Inclusión Universal",
     "descripcion": "Subtítulo explicativo debajo del título de Inclusión Universal.",
     "porDefecto": "Consulte y escuche la síntesis del Portal de Integridad Activa en español, inglés e idiomas mayas originarios (K'iche', Q'eqchi', Kaqchikel, Mam, Tz'utujil y Poqomchi')",
     "maximo": 320,
     "multilinea": true,
     "espacio": "inicio",
     "traducciones": {
      "en": "Read and listen to a summary of the Active Integrity Portal in Spanish, English and the Mayan languages K'iche', Q'eqchi', Kaqchikel, Mam, Tz'utujil and Poqomchi'",
      "kiche": "Chatzukuj xuquje' chata' ri ch'uti tzijol chrij ri Portal de Integridad Activa pa kaxlan tzij, pa inglés xuquje' pa qach'ab'al (K'iche', Q'eqchi', Kaqchikel xuquje' Mam)",
      "qeqchi": "Taawil ut taab'i xch'olob'ankil li Portal de Integridad Activa sa' kaxlan aatin, sa' inglés ut sa' li Mayab' aatinob'aal (K'iche', Q'eqchi', Kaqchikel ut Mam)",
      "kaqchikel": "Tikanöx chuqa' tak'axaj ri ch'utin rutzijol chi rij ri Portal de Integridad Activa pa kaxlan ch'ab'äl, pa inglés chuqa' pa qach'ab'äl (K'iche', Q'eqchi', Kaqchikel chuqa' Mam)"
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
      "en": "Everything starts here",
      "kiche": "Ronojel kamajtaj wawe'",
      "qeqchi": "Arin naxtikib' chixjunil",
      "kaqchikel": "Ronojel nitikir wawe'"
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
      "en": "Discover the tools of the Active Integrity Portal to",
      "kiche": "Chawetamaj ri taq chakub'al rech ri Portal de Integridad Activa rech",
      "qeqchi": "Taanaw li k'anjelob'aal re li Portal de Integridad Activa re",
      "kaqchikel": "Tawetamaj ri taq samajib'äl richin ri Portal de Integridad Activa richin"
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
      "en": "strengthening more transparent and ethical public management",
      "kiche": "rech kachuq'ab'ix jun patanijik chi kech ri winaq ri saqil xuquje' jikom",
      "qeqchi": "re xkawresinkil jun k'anjel chiru tenamit chi saqenil ut chi tiikilal",
      "kaqchikel": "richin nichuq'ab'ïx jun samaj richin ri winaqi' ri saqil chuqa' jikïl"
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
      "en": "Access",
      "kiche": "Okib'al",
      "qeqchi": "Okenk",
      "kaqchikel": "Okib'äl"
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
      "en": "Consult public information and institutional services",
      "kiche": "Chatzukuj ri saqil tzijol xuquje' ri patanijik rech ri taq patanib'al",
      "qeqchi": "Taasik' li esil chiru tenamit ut li k'anjel re li rochoch k'anjel",
      "kaqchikel": "Tikanöx ri saqil rutzijol chuqa' ri taq samaj richin ri taq rochoch samaj",
      "mam": "Ka'yin tqanil te tnam ex aq'untl kye ja te Kavil"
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
      "en": "View data, indicators and transparency platforms",
      "kiche": "Chatz'eta' ri tzijol, ri taq retal xuquje' ri taq plataforma rech saqilal",
      "qeqchi": "Taawil li esil, li indicadores ut li plataformas re saqenil",
      "kaqchikel": "Titz'et ri rutzijol, ri taq retal chuqa' ri taq plataforma richin saqilal",
      "mam": "Ka'yin tqanil, indicadores ex plataformas te saqtz'il"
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
      "en": "Build your knowledge of integrity and public ethics",
      "kiche": "Chachuq'ab'isaj ri aweta'mab'al chrij ri jikomal",
      "qeqchi": "Taakawresi laa na'leb' chirix li tiikilal ut li chaab'il k'anjel chiru tenamit",
      "kaqchikel": "Tachuq'ab'isaj ri awetamab'al chi rij ri jikomal"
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
      "en": "Use the official mechanisms to file administrative complaints",
      "kiche": "Chakoj ri taq b'e rech ri Q'atb'al Tzij rech kab'an jun q'alajisanik",
      "qeqchi": "Taaroksi li b'e re awab'ejil re xyeeb'al li maak sa' vía administrativa",
      "kaqchikel": "Tawokisaj ri taq b'ey richin ri Q'atb'al Tzij richin nab'än jun jikorisaxik"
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
      "en": "Value and benefits",
      "kiche": "Upatan xuquje' utzil",
      "qeqchi": "Xwankil ut xtenq'",
      "kaqchikel": "Rejqalem chuqa' rutzil"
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
      "en": "What do you get?",
      "kiche": "¿Jas kak'am?",
      "qeqchi": "K'a'ru taak'ul?",
      "kaqchikel": "¿Achike nak'ül?"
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
      "en": "Platforms",
      "kiche": "Taq plataforma",
      "kaqchikel": "Taq plataforma"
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
      "en": "Integrated for transparency",
      "kiche": "Kimolom rech ri saqilal",
      "qeqchi": "Ch'utub'anb'il re li saqenil",
      "kaqchikel": "Kimolon richin ri saqilal"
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
      "en": "Constantly updated",
      "kiche": "Junelik k'ak' tzijol",
      "qeqchi": "Naak'ob'resiman rajlal",
      "kaqchikel": "Junelïk k'ak'a' rutzijol"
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
      "en": "Permanent availability and access",
      "kiche": "K'o junelik, junelik jaqal",
      "qeqchi": "Wank rajlal re okenk",
      "kaqchikel": "K'o junelïk, junelïk jaqäl"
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
      "en": "Open and accessible information",
      "kiche": "Tzijol jaqal chi kech ronojel",
      "qeqchi": "Esil teeb'il choq' re chixjunil",
      "kaqchikel": "Rutzijol jaqäl richin ronojel"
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
      "en": "Comprehensive access",
      "kiche": "Tz'aqat okib'al",
      "qeqchi": "Okenk sa' chixjunil",
      "kaqchikel": "Tz'aqät okib'äl"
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
      "en": "A unified ecosystem for citizens",
      "kiche": "Jun k'olb'al chi kech ronojel ri winaq",
      "qeqchi": "Jun ajwi' na'ajej choq' re li tenamit",
      "kaqchikel": "Jun k'ojlib'äl richin ronojel ri winaqi'"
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
      "en": "What can you do?",
      "kiche": "¿Jas kakwinij kab'an?",
      "qeqchi": "K'a'ru naru taab'aanu?",
      "kaqchikel": "¿Achike yatikïr nab'än?"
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
      "en": "Consult information",
      "kiche": "Utzukuxik tzijol",
      "qeqchi": "Xsik'b'al esil",
      "kaqchikel": "Rukanoxik rutzijol",
      "mam": "Ka'yin tqanil"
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
      "en": "Analyze data",
      "kiche": "Unik'oxik tzijol",
      "qeqchi": "Rilb'al chi us li esil",
      "kaqchikel": "Runik'oxik rutzijol"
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
      "en": "Access resources",
      "kiche": "Okik pa ri taq chakub'al",
      "qeqchi": "Xk'ulb'al k'anjelob'aal",
      "kaqchikel": "Okïk pa ri taq samajib'äl"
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
      "en": "Report irregularities",
      "kiche": "Uq'alajisaxik sachoj",
      "qeqchi": "Xyeeb'al li maak",
      "kaqchikel": "Rujikorisaxik sachoj",
      "mam": "Xpakyab'il ti'j myaw ba'n"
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
      "en": "Who can use PIA?",
      "kiche": "¿Jachin kakwinik kukoj ri PIA?",
      "qeqchi": "Ani naru naroksi li PIA?",
      "kaqchikel": "¿Achike nitikïr nrokisaj ri PIA?",
      "mam": "¿Alkye jaku t-ajb'en PIA?"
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
      "en": "The general public",
      "kiche": "Ronojel ri winaq",
      "qeqchi": "Chixjunil li tenamit",
      "kaqchikel": "Ronojel ri winaqi'",
      "mam": "Kykyaqil xjal"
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
      "en": "Organized civil society",
      "kiche": "Taq molaj rech ri tinamit",
      "qeqchi": "Sociedad civil",
      "kaqchikel": "Taq molaj richin ri tinamït"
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
      "en": "Journalists and academia",
      "kiche": "Aj tz'ib' rech tzijol xuquje' aj tijonel",
      "qeqchi": "Aj tz'iib'esil ut aj k'utunel",
      "kaqchikel": "Taq tz'ib'anela' chuqa' taq tijonela'"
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
      "en": "State contractors",
      "kiche": "Ri kechakun ruk' ri Estado",
      "qeqchi": "Neke'k'anjelak chiru li Estado",
      "kaqchikel": "Ri yesamäj rik'in ri Estado"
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
      "en": "Oversight bodies",
      "kiche": "Ri kechajin ri chak rech ri Estado",
      "qeqchi": "Neke'rileb' li k'anjel re li awab'ejil",
      "kaqchikel": "Ri yechajin ri samaj richin ri Estado"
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
      "en": "What do we aim to achieve?",
      "kiche": "¿Jas kaqaj kaqariq?",
      "qeqchi": "K'a'ru naqaj xtawb'al?",
      "kaqchikel": "¿Achike niqajo' niqïl?"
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
      "en": "To foster a culture of transparency and access to information, strengthen public integrity and provide mechanisms to consult, learn, participate and report matters concerning the Executive Branch simply and safely.",
      "kiche": "Kaqaya' uchuq'ab' ri saqilal xuquje' ri okib'al pa ri tzijol, kaqachuq'ab'isaj ri jikomal xuquje' kaqaya' taq b'e rech kakwinik katzukun, kateta'manik, kaya' atzij xuquje' kaq'alajisaj pa jun lew b'e xuquje' pa chajinik ri kab'an pa ri Organismo Ejecutivo.",
      "qeqchi": "Xkawresinkil li saqenil ut xk'ulb'al li esil, xkawresinkil li tiikilal sa' li k'anjel chiru tenamit ut xk'eeb'al b'e re sik'ok, tzolok, k'anjelak chi komonil ut yehok maak chi ch'aab'aq ut chi kolb'il chirix li k'a'ru nak'ulman sa' li Organismo Ejecutivo.",
      "kaqchikel": "Niqaya' ruchuq'a' ri saqilal chuqa' ri okib'äl pa ri rutzijol, niqachuq'ab'isaj ri jikomal chuqa' niqaya' taq b'ey richin yatikïr yakanon, yatetamanïk, naya' atzij chuqa' najikorisaj pa jun ütz b'ey chuqa' pa chajinïk ri nb'an pa ri Organismo Ejecutivo."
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
      "en": "Digital ecosystem",
      "kiche": "K'olb'al pa kematz'ib'",
      "qeqchi": "K'anjel sa' internet",
      "kaqchikel": "K'ojlib'äl pa kematz'ib'"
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
      "en": "Our platforms",
      "kiche": "Ri qaplataforma",
      "qeqchi": "Li qaplataformas",
      "kaqchikel": "Ri qaplataforma"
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
      "en": "Eight complementary tools to access information, analyze, prevent, train in integrity, monitor and file administrative complaints",
      "kiche": "Wajxaqib' chakub'al ri kekito' kib' rech okik pa ri tzijol, unik'oxik, uq'atexik, reta'maxik ri jikomal, uchajixik xuquje' uq'alajisaxik ri taq sachoj",
      "qeqchi": "Waqxaqib' k'anjelob'aal li neke'xtenq'a rib' re xk'ulb'al li esil, rilb'al chi us, xramb'al li elq', tzolok chirix li tiikilal, k'aak'alenk ut xyeeb'al li maak sa' vía administrativa",
      "kaqchikel": "Wajxaqi' samajib'äl ri yeto'on chi kiwech richin okïk pa ri rutzijol, runik'oxik, ruq'atexik, retamaxik ri jikomal, ruchajixik chuqa' rujikorisaxik ri taq sachoj"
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
      "en": "Choose how you want to start:",
      "kiche": "Chacha' jas kawaj kamajij:",
      "qeqchi": "Taasik' chan ru taatikib':",
      "kaqchikel": "Tacha' achike rub'eyal nawajo' natikirisaj:"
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
      "en": "Hover over or tap each card for more information",
      "kiche": "Chak'ama' ri cursor o chach'eye' ri tarjeta rech nik'aj chik tzijol",
      "qeqchi": "Taak'e li cursor malaj taach'e' li junjunq chi tarjeta re xnawb'al chik",
      "kaqchikel": "Tak'waj ri cursor o tachap ri tarjeta richin ch'aqa' chik rutzijol"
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
      "en": "Executive Branch Directory",
      "kiche": "Directorio rech okib'al pa ri Ejecutivo",
      "kaqchikel": "Directorio richin okib'äl pa ri Ejecutivo"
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
      "en": "\"Public information within everyone's reach\"",
      "kiche": "\"Ri saqil tzijol k'o pa uq'ab' ronojel\"",
      "qeqchi": "\"Esil chiru tenamit choq' re chixjunil\"",
      "kaqchikel": "\"Ri saqil rutzijol k'o pa kiq'a' ronojel\""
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
      "en": "Brings together the contact details and official mechanisms for requesting access to public information in Executive Branch institutions",
      "kiche": "Kumol ri utzijol ch'awem xuquje' ri taq b'e rech uk'utuxik ri saqil tzijol pa ri taq patanib'al rech ri Organismo Ejecutivo",
      "qeqchi": "Naxch'utub' b'ar naru taatz'iib'a ut li b'e re awab'ejil re xpatz'b'al esil sa' li rochoch k'anjel re li Organismo Ejecutivo",
      "kaqchikel": "Numol ri rutzijol ch'ab'ej chuqa' ri taq b'ey richin ruk'utuxik ri saqil rutzijol pa ri taq rochoch samaj richin ri Organismo Ejecutivo"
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
      "en": "Makes it easier to find institutional contacts and request mechanisms",
      "kiche": "Kuya' b'e rech kariqitaj ri taq enlace xuquje' ri taq b'e rech k'utunik",
      "qeqchi": "Naxk'e re naq ch'aab'aq xtawb'al li enlace ut li b'e re xpatz'b'al esil",
      "kaqchikel": "Nuya' b'ey richin nilitäj ri taq enlace chuqa' ri taq b'ey richin k'utunïk"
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
      "en": "Visit",
      "kiche": "Chatok",
      "qeqchi": "Okenk",
      "kaqchikel": "Katok",
      "mam": "Ka'yin"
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
      "en": "\"Proactively published public information within reach\"",
      "kiche": "\"Ri saqil tzijol k'o pa aq'ab'\"",
      "qeqchi": "\"Esil q'axb'il chiru tenamit choq' re chixjunil\"",
      "kaqchikel": "\"Ri saqil rutzijol k'o pa aq'a'\""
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
      "en": "Portal that brings together the public information proactively published by Executive Branch institutions",
      "kiche": "Portal ri kumol ri saqil tzijol ri ketz'ib'aj ri taq patanib'al rech ri Organismo Ejecutivo pa kijununal",
      "qeqchi": "Portal li naxch'utub' li esil q'axb'il chiru tenamit xb'aaneb' li rochoch k'anjel re li Organismo Ejecutivo",
      "kaqchikel": "Portal ri numol ri saqil rutzijol ri nikitz'ib'aj ri taq rochoch samaj richin ri Organismo Ejecutivo pa kiyonil"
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
      "en": "Guarantees proactive access to information without a prior request",
      "kiche": "Kuya' ri tzijol chi kech ri winaq man rajawaxik ta kak'utux nab'e",
      "qeqchi": "Naxk'e li esil chi ink'a' naq tento taapatz'",
      "kaqchikel": "Nuya' ri rutzijol chi ke ri winaqi' man k'atzinel ta nik'utüx nab'ey"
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
      "en": "Consult",
      "kiche": "Chatzukuj",
      "qeqchi": "Sik'ok",
      "kaqchikel": "Tikanöx",
      "mam": "Q'ol Tzij",
      "tzutujil": "Tz'ononik"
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
      "en": "Government in Numbers",
      "kiche": "Qatinamit pa Ajlab'al",
      "kaqchikel": "Qatinamit pa Ajlab'al",
      "mam": "Ju Tnam sa' Ajlab'il",
      "tzutujil": "Qatinamit pa Ajlab'al",
      "poqomchi": "Qatinamit pan Ajl"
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
      "en": "\"Clear data, transparent management\"",
      "kiche": "\"Q'alaj tzijol, saqil chak\"",
      "qeqchi": "\"Esil saqen, k'anjel chi saqenil\"",
      "kaqchikel": "\"Q'alaj rutzijol, saqil samaj\""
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
      "en": "Accountability dashboards with management indicators, budget execution and institutional results",
      "kiche": "Taq tablero rech uq'alajisaxik ri chak ruk' taq retal rech ri chak, ri ukojik ri pwaq xuquje' ri xb'an pa ri taq patanib'al",
      "qeqchi": "Tableros re xyeeb'al chiru tenamit li k'anjel, rik'in indicadores re li k'anjel, re roksinkil li tumin ut re li k'a'ru xtaw li rochoch k'anjel",
      "kaqchikel": "Taq tablero richin ruq'alajisaxik ri samaj rik'in taq retal richin ri samaj, rokisaxik ri pwaq chuqa' ri xb'an pa ri taq rochoch samaj"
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
      "en": "Lets citizens consult and share public information in an accessible way",
      "kiche": "Kuya' b'e chi kech ri winaq kakitzukuj xuquje' kakijach ri saqil tzijol pa jun lew b'e",
      "qeqchi": "Naxk'e re naq li tenamit tixsik' ut tixk'e re jalan li esil chi ch'aab'aq",
      "kaqchikel": "Nuya' b'ey chi ke ri winaqi' nikikanoj chuqa' nikikomonij ri saqil rutzijol pa jun ütz b'ey"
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
      "en": "Explore",
      "kiche": "Chatz'eta'",
      "qeqchi": "Sik'ok",
      "kaqchikel": "Tikanöx",
      "mam": "Kano'n",
      "tzutujil": "Kanoj"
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
      "en": "\"Data strengthens the fight against corruption\"",
      "kiche": "\"Ri tzijol kuchuq'ab'isaj ri ch'o'j chi rij ri itzelal\"",
      "qeqchi": "\"Li esil naxkawresi li pleet chi rix li elq'\"",
      "kaqchikel": "\"Ri rutzijol nuchuq'ab'isaj ri ch'a'oj chi rij ri itzelal\""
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
      "en": "Platform with up-to-date information on criminal complaints and lawsuits, trends and the institutions that filed them",
      "kiche": "Plataforma ri kuk'ut k'ak' tzijol chrij ri denuncias penales xuquje' querellas, ri kib'e xuquje' ri taq patanib'al ri xeq'alajisan",
      "qeqchi": "Plataforma li naxk'ut ak' esil chirix li denuncias penales ut querellas, chan ru yoo ut ani li rochoch k'anjel neke'xye li maak",
      "kaqchikel": "Plataforma ri nuk'üt k'ak'a' rutzijol chi rij ri denuncias penales chuqa' querellas, ri kib'ey chuqa' ri taq rochoch samaj ri xejikorisan"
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
      "en": "Turns data into active transparency and enables social oversight",
      "kiche": "Kuk'ex ri tzijol pa saqilal xuquje' kuya' b'e chi re ri auditoría social",
      "qeqchi": "Naxjal li esil choq' saqenil ut naxk'e re naq li tenamit tixk'aak'ale li k'anjel",
      "kaqchikel": "Nujal ri rutzijol pa saqilal chuqa' nuya' b'ey chi re ri auditoría social"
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
      "en": "Explore",
      "kiche": "Chatz'eta'",
      "qeqchi": "Sik'ok",
      "kaqchikel": "Tikanöx",
      "mam": "Kano'n",
      "tzutujil": "Kanoj"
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
      "en": "\"Prevention begins by identifying risks\"",
      "kiche": "\"Ri uq'atexik kamajtaj ruk' uriqik ri k'ayewal\"",
      "qeqchi": "\"Xramb'al li elq' naxtikib' rik'in xtawb'al li riesgos\"",
      "kaqchikel": "\"Ri ruq'atexik nitikir rik'in rilik ri k'ayewal\""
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
      "en": "Platform showing each institution's compliance status in managing corruption risks, with a traffic-light system",
      "kiche": "Plataforma ri kuk'ut jas ub'anik ri taq patanib'al pa uq'atexik ri k'ayewal rech itzelal, ruk' kajib' b'onil rech retal",
      "qeqchi": "Plataforma li naxk'ut chan ru neke'xtz'aqob'resi li rochoch k'anjel xramb'al li riesgos re elq', rik'in semáforo",
      "kaqchikel": "Plataforma ri nuk'üt achike rub'anik ri taq rochoch samaj pa ruq'atexik ri k'ayewal richin itzelal, rik'in taq b'onil richin retal"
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
      "en": "Creates positive reputational pressure and consolidates a culture of preventive integrity",
      "kiche": "Kuya' uchuq'ab' ri utzilaj b'i'aj rech ri patanib'al xuquje' kuchuq'ab'isaj ri jikomal rech uq'atexik",
      "qeqchi": "Naxkawresi li tiikilal re xramb'al li elq' sa' li rochoch k'anjel",
      "kaqchikel": "Nuya' ruchuq'a' ri ütz rub'i' ri rochoch samaj chuqa' nuchuq'ab'isaj ri jikomal richin ruq'atexik"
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
      "en": "View",
      "kiche": "Chatz'eta'",
      "qeqchi": "Rilb'al",
      "kaqchikel": "Titz'et",
      "mam": "Ka'yin"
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
      "en": "\"Continuous training for integrity\"",
      "kiche": "\"Junelik tijonik rech ri jikomal\"",
      "qeqchi": "\"Tzolok rajlal re li tiikilal\"",
      "kaqchikel": "\"Junelïk tijonïk richin ri jikomal\""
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
      "en": "Educational platform with courses, materials and resources to strengthen skills in transparency and public ethics",
      "kiche": "Plataforma rech tijonik ruk' taq kurs, taq wuj xuquje' taq chakub'al rech kachuq'ab'ix ri eta'mab'al chrij ri saqilal xuquje' ri utzilaj b'anikil pa ri chak",
      "qeqchi": "Tz'oleb'aal sa' internet rik'in cursos, hu ut k'anjelob'aal re xkawresinkil li na'leb' chirix li saqenil ut li chaab'il k'anjel chiru tenamit",
      "kaqchikel": "Plataforma richin tijonïk rik'in taq kurs, taq wuj chuqa' taq samajib'äl richin nichuq'ab'ïx ri etamab'äl chi rij ri saqilal chuqa' ri ütz b'anob'äl pa ri samaj"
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
      "en": "Trains public servants and citizens in good integrity practices",
      "kiche": "Kutijoj ri aj chak rech ri amaq' xuquje' ri winaq pa ri utzilaj taq b'anikil rech jikomal",
      "qeqchi": "Naxk'ut chiru li aj k'anjel chiru tenamit ut chiru li tenamit li chaab'il na'leb' re tiikilal",
      "kaqchikel": "Yerutijoj ri taq samajela' richin ri amaq' chuqa' ri winaqi' pa ri ütz taq b'anob'äl richin jikomal"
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
      "en": "Enter",
      "kiche": "Chatok",
      "qeqchi": "Okenk",
      "kaqchikel": "Katok"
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
      "en": "\"Public integrity is everyone's commitment\"",
      "kiche": "\"Ri jikomal are uchak ronojel\"",
      "qeqchi": "\"Li tiikilal sa' li k'anjel chiru tenamit, a'an xk'anjel chixjunil\"",
      "kaqchikel": "\"Ri jikomal are kisamaj ronojel\""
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
      "en": "Interactive directory that brings together all the administrative reporting channels of the Executive Branch",
      "kiche": "Directorio ri kumol ronojel ri taq b'e rech q'alajisanik pa ri Organismo Ejecutivo",
      "qeqchi": "Directorio li naxch'utub' chixjunil li b'e re denuncia administrativa re li Organismo Ejecutivo",
      "kaqchikel": "Directorio ri numol ronojel ri taq b'ey richin jikorisaxik pa ri Organismo Ejecutivo"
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
      "en": "Strengthens transparency, reduces barriers and centralizes information",
      "kiche": "Kuchuq'ab'isaj ri saqilal, kuqasaj ri taq k'ayewal xuquje' kumol ri tzijol pa jun k'olb'al",
      "qeqchi": "Naxkawresi li saqenil, naxch'inob'resi li ch'a'ajkilal ut naxch'utub' li esil sa' jun na'ajej",
      "kaqchikel": "Nuchuq'ab'isaj ri saqilal, nuqasaj ri taq k'ayewal chuqa' numol ri rutzijol pa jun k'ojlib'äl"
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
      "en": "Consult",
      "kiche": "Chatzukuj",
      "qeqchi": "Sik'ok",
      "kaqchikel": "Tikanöx",
      "mam": "Q'ol Tzij",
      "tzutujil": "Tz'ononik"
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
      "en": "\"When facing irregularities, reporting is key\"",
      "kiche": "\"We k'o sachoj, rajawaxik kaq'alajisax\"",
      "qeqchi": "\"Wi nakawil jun maak, tento taaye\"",
      "kaqchikel": "\"We k'o sachoj, k'atzinel nijikorisäx\""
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
      "en": "Official platform for filing administrative complaints online, available 24/7",
      "kiche": "Plataforma rech kab'an q'alajisanik pa internet, k'o ronojel q'ij (24/7)",
      "qeqchi": "Plataforma re awab'ejil re xyeeb'al li denuncias administrativas sa' internet, wank 24/7",
      "kaqchikel": "Plataforma richin nb'an jikorisaxik pa k'amaya'l, k'o ronojel q'ij (24/7)"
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
      "en": "Centralizes administrative complaints and improves response times",
      "kiche": "Kumol ri taq q'alajisanik xuquje' kuchanimarisaj ri utzalijik",
      "qeqchi": "Naxch'utub' li denuncias administrativas ut naxchaab'ilob'resi li hoonal re xsumenkil",
      "kaqchikel": "Numol ri taq jikorisaxik chuqa' nuchanimarisaj ri rutzolin tzij"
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
      "en": "Report",
      "kiche": "Chaq'alajisaj",
      "qeqchi": "Yehok maak",
      "kaqchikel": "Tajikorisaj",
      "mam": "Xpakyab'il",
      "tzutujil": "Q'alajisanik"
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
      "en": "Navigation and interaction flow",
      "kiche": "Ub'eyal ri b'inem pa ri portal",
      "qeqchi": "Chan ru nab'eek sa' li portal",
      "kaqchikel": "Rub'eyal ri b'iyin pa ri portal"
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
      "en": "How PIA works",
      "kiche": "Jewa' kachakun ri PIA",
      "qeqchi": "Jo' a'in nak'anjelak li PIA",
      "kaqchikel": "Ke re' nsamäj ri PIA",
      "mam": "Tza'n n-ajb'en PIA"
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
      "en": "A guided, intuitive 6-stage process that connects citizens' needs with the ecosystem of open data, oversight and administrative complaints",
      "kiche": "Jun b'e ruk' 6 taq retal ri kuk'am ri kajawaxik ri winaq k'a pa ri jaqal tzijol, ri chajinik xuquje' ri q'alajisanik",
      "qeqchi": "Jun b'e sa' waqib' raqal li naxk'am li k'a'ru naraj li tenamit toj sa' li esil teeb'il, sa' rilb'al li k'anjel ut sa' li denuncia administrativa",
      "kaqchikel": "Jun b'ey rik'in 6 taq retal ri nuk'waj ri nik'atzin chi ke ri winaqi' k'a pa ri jaqäl rutzijol, ri chajinïk chuqa' ri jikorisaxik"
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
      "en": "Step 01",
      "kiche": "Retal 01",
      "qeqchi": "B'e 01",
      "kaqchikel": "Retal 01"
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
      "en": "1. Identify your need",
      "kiche": "1. Uriqik ri kajawaxik",
      "qeqchi": "1. Xnawb'al k'a'ru nakaj",
      "kaqchikel": "1. Rilik ri nik'atzin"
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
      "en": "Recognize what kind of public information or service you need: data requests, monitoring of corruption risks, filing administrative complaints, among others",
      "kiche": "Chawetamaj jas tzijol o patanijik kajawaxik chawe: uk'utuxik tzijol, uchajixik ri k'ayewal rech itzelal, ub'anik q'alajisanik xuquje' nik'aj chik",
      "qeqchi": "Taanaw k'a'ru chi esil malaj k'anjel nakaj: xpatz'b'al esil, rilb'al li riesgos re elq', xyeeb'al denuncias administrativas, ut jalan chik",
      "kaqchikel": "Tawetamaj achike rutzijol o samaj nik'atzin chawe: ruk'utuxik rutzijol, ruchajixik ri k'ayewal richin itzelal, rub'anik jikorisaxik chuqa' ch'aqa' chik"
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
      "en": "Step 02",
      "kiche": "Retal 02",
      "qeqchi": "B'e 02",
      "kaqchikel": "Retal 02"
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
      "en": "2. Choose a platform",
      "kiche": "2. Ucha'ik ri plataforma",
      "qeqchi": "2. Xsik'b'al ru li plataforma",
      "kaqchikel": "2. Rucha'ik ri plataforma"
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
      "en": "Browse the 8 platforms of the PIA ecosystem and choose the one specialized in your query (Executive Branch Directory, CODEDE Transparency, ACADETI, Channels for Integrity, among others)",
      "kiche": "Chab'inib'ej pa ri 8 taq plataforma rech ri PIA xuquje' chacha' ri utz chawe (Directorio Acceso al Ejecutivo, Transparencia CODEDE, ACADETI, Canales por la Integridad xuquje' nik'aj chik)",
      "qeqchi": "Taawil li 8 plataformas re li PIA ut taasik' ru li plataforma li nakaj (Directorio Acceso al Ejecutivo, Transparencia CODEDE, ACADETI, Canales por la Integridad, ut jalan chik)",
      "kaqchikel": "Tab'iyin pa ri 8 taq plataforma richin ri PIA chuqa' tacha' ri ütz chawe (Directorio Acceso al Ejecutivo, Transparencia CODEDE, ACADETI, Canales por la Integridad chuqa' ch'aqa' chik)"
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
      "en": "Step 03",
      "kiche": "Retal 03",
      "qeqchi": "B'e 03",
      "kaqchikel": "Retal 03"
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
      "en": "3. Consult or interact",
      "kiche": "3. Tzukunik o chak",
      "qeqchi": "3. Sik'ok ut k'anjelak",
      "kaqchikel": "3. Kanoj o samaj"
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
      "en": "Go directly to dashboards, interactive search tools, training modules or the secure 24/7 complaint form",
      "kiche": "Chatok pa ri taq tablero, ri taq tzukub'al, ri taq tijonik o pa ri formulario rech q'alajisanik (24/7)",
      "qeqchi": "Taaok sa' li tableros, sa' li sik'leb'aal, sa' li tz'olok malaj sa' li formulario re yehok maak 24/7",
      "kaqchikel": "Katok pa ri taq tablero, ri taq kanob'äl, ri taq tijonïk o pa ri formulario richin jikorisaxik (24/7)"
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
      "en": "Step 04",
      "kiche": "Retal 04",
      "qeqchi": "B'e 04",
      "kaqchikel": "Retal 04"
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
      "en": "4. Get the data",
      "kiche": "4. Uk'amik ri tzijol",
      "qeqchi": "4. Xk'ulb'al li esil",
      "kaqchikel": "4. Ruk'amik ri rutzijol"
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
      "en": "View open data, institutional indicators, course certificates or tracking reference numbers",
      "kiche": "Chatz'eta' ri jaqal tzijol, ri taq retal rech ri patanib'al, ri uwujil ri tijonik o ri ajilab'al rech utzukuxik ri aq'alajisanik",
      "qeqchi": "Taawil li esil teeb'il, li indicadores re li rochoch k'anjel, li hu re cursos malaj li xajlal re rilb'al laa denuncia",
      "kaqchikel": "Titz'et ri jaqäl rutzijol, ri taq retal richin ri rochoch samaj, ri ruwujil ri tijonïk o ri ajilab'äl richin rukanoxik ri ajikorisaxik"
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
      "en": "Step 05",
      "kiche": "Retal 05",
      "qeqchi": "B'e 05",
      "kaqchikel": "Retal 05"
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
      "en": "5. Take an active part",
      "kiche": "5. Uk'oje'ik ri winaq",
      "qeqchi": "5. K'anjelak chi komonil",
      "kaqchikel": "5. Kik'oje'ik ri winaqi'"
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
      "en": "Use the information to audit public management, exercise your right of petition or safely flag possible anomalies",
      "kiche": "Chakoj ri tzijol rech kachajij ri chak rech ri amaq', rech kak'utuj tzijol o rech kaya' rutzijol jun sachoj pa chajinik",
      "qeqchi": "Taaroksi li esil re rilb'al li k'anjel chiru tenamit, re xpatz'b'al li k'a'ru aawe malaj re xyeeb'al chi kolb'il li k'a'ru ink'a' us",
      "kaqchikel": "Tawokisaj ri rutzijol richin nachajij ri samaj richin ri amaq', richin nak'utuj rutzijol o richin naya' rutzijol jun sachoj pa chajinïk"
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
      "en": "Final Step",
      "kiche": "Uk'isb'al retal",
      "qeqchi": "Rosoqjik",
      "kaqchikel": "Ruk'isib'äl retal"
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
      "en": "6. Stronger Integrity",
      "kiche": "6. Uchuq'ab'isaxik ri jikomal",
      "qeqchi": "6. Xkawresinkil li Tiikilal",
      "kaqchikel": "6. Ruchuq'ab'isaxik ri jikomal"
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
      "en": "Every query, complaint and oversight action drives a culture of probity, reduces opacity and strengthens the rule of law",
      "kiche": "Chi jujunal ri tzukunik, ri q'alajisanik xuquje' ri chajinik kuya' uchuq'ab' ri jikomal, kuqasaj ri ewal xuquje' kuchuq'ab'isaj ri Estado de Derecho",
      "qeqchi": "Li junjunq chi sik'ok, yehok maak ut k'aak'alenk naxkawresi li tiikilal, naxch'inob'resi li muqmu k'anjel ut naxkawresi li Estado de Derecho",
      "kaqchikel": "Chikijununal ri kanoj, ri jikorisaxik chuqa' ri chajinïk nuya' ruchuq'a' ri jikomal, nuqasaj ri ewan chuqa' nuchuq'ab'isaj ri Estado de Derecho"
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
      "en": "Constantly updated",
      "kiche": "Junelik k'ak' tzijol",
      "qeqchi": "Naak'ob'resiman rajlal",
      "kaqchikel": "Junelïk k'ak'a' rutzijol"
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
      "en": "Relevant information in real time",
      "kiche": "Nimalaj tzijol pa ri ramaj k'o wi",
      "qeqchi": "Ak' esil sa' li hoonal a'an",
      "kaqchikel": "Nïm rutzijol pa ri ramaj k'o wi"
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
      "en": "Available 24/7",
      "kiche": "K'o ronojel q'ij (24/7)",
      "qeqchi": "Wank 24/7",
      "kaqchikel": "K'o ronojel q'ij (24/7)",
      "mam": "At tkyaqil q'ij (24/7)"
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
      "en": "Active digital platforms",
      "kiche": "Taq plataforma kechakun",
      "qeqchi": "Plataformas yookeb' chi k'anjelak",
      "kaqchikel": "Taq plataforma yesamäj"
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
      "en": "Open Data",
      "kiche": "Jaqal tzijol",
      "qeqchi": "Esil Teeb'il",
      "kaqchikel": "Jaqäl rutzijol"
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
      "en": "Transparent visualization",
      "kiche": "Saqil rilik",
      "qeqchi": "Rilb'al chi saqen",
      "kaqchikel": "Saqil rutz'etik"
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
      "en": "Official follow-up",
      "kiche": "Utzukuxik rech Q'atb'al Tzij",
      "qeqchi": "Rilb'al xb'aan li awab'ejil",
      "kaqchikel": "Rukanoxik richin Q'atb'al Tzij"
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
      "en": "Institutional channels",
      "kiche": "Kib'e ri taq patanib'al",
      "qeqchi": "B'e re li rochoch k'anjel",
      "kaqchikel": "Kib'ey ri taq rochoch samaj",
      "mam": "Be kye ja te Kavil"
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
      "en": "What is this ecosystem based on?",
      "kiche": "¿Jas kuto'o we k'olb'al ri'?",
      "qeqchi": "B'ar naxxaqab' rib' li k'anjel a'in?",
      "kaqchikel": "¿Achike nito'on re k'ojlib'äl re'?"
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
      "en": "Principles and methodology",
      "kiche": "Taq nab'e tzij xuquje' ub'eyal",
      "qeqchi": "Na'leb' ut chan ru nak'anjelak",
      "kaqchikel": "Taq nab'ey tzij chuqa' rub'eyal"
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
      "en": "The fight against corruption is an essential pillar for sustainable development and the well-being of the Guatemalan people. This project was created to strengthen State institutions and promote transparency in each of their actions.",
      "kiche": "Ri ch'o'j chi rij ri itzelal are jun nimalaj uxe' rech ri utzil xuquje' ri ki'kotemal ri winaq rech Guatemala. We chak ri' xpe rech kuchuq'ab'isaj ri taq patanib'al rech ri Estado xuquje' kuya' uchuq'ab' ri saqilal pa ronojel ri kakib'an.",
      "qeqchi": "Li pleet chirix li elq' a'an jun xb'eenil ke'ral re xwaklijik li tenamit ut li chaab'il wanjik re li tenamit Guatemala. Li k'anjel a'in kiyo'la re xkawresinkil li rochoch k'anjel re li Estado ut re xk'eeb'al li saqenil sa' chixjunil li neke'xb'aanu.",
      "kaqchikel": "Ri ch'a'oj chi rij ri itzelal jun nïm ruxe'el richin ri utzil chuqa' ri kikotem kichin ri winaqi' richin Guatemala. Re samaj re' xpe richin nuchuq'ab'isaj ri taq rochoch samaj richin ri Estado chuqa' nuya' ruchuq'a' ri saqilal pa ronojel ri nikib'än."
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
      "en": "Specialized management and support",
      "kiche": "Chak xuquje' to'b'al ruk' eta'mab'al",
      "qeqchi": "K'anjel ut tenq' rik'in na'leb'",
      "kaqchikel": "Samaj chuqa' to'ïk rik'in etamab'äl"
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
      "en": "Every Executive Branch institution has a Probity Affairs Unit that provides a comprehensive, specialized approach to preventing and fighting corruption",
      "kiche": "Chi jujunal ri patanib'al rech ri Organismo Ejecutivo k'o jun Instancia de Asuntos de Probidad ri kuto' uq'atexik xuquje' ri ch'o'j chi rij ri itzelal pa tz'aqat b'e",
      "qeqchi": "Li junjunq chi rochoch k'anjel re li Organismo Ejecutivo wan jun Instancia de Asuntos de Probidad li naxk'anjela chi tz'aqal xramb'al ut xpleetinkil li elq'",
      "kaqchikel": "Chikijununal ri rochoch samaj richin ri Organismo Ejecutivo k'o jun Instancia de Asuntos de Probidad ri nito'on pa ruq'atexik chuqa' ri ch'a'oj chi rij ri itzelal pa tz'aqät b'ey"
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
      "en": "Anti-corruption commitment",
      "kiche": "Qatzij chi rij ri itzelal",
      "qeqchi": "Xk'uub'ankil xramb'al li elq'",
      "kaqchikel": "Qatzij chi rij ri itzelal"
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
      "en": "The drive for transparency and accountability turns the administration of the Executive Branch into concrete actions that are visible to citizens",
      "kiche": "Ri saqilal xuquje' ri uq'alajisaxik ri chak kakik'ex ri chak pa ri Organismo Ejecutivo pa taq b'anikil ri kakil ri winaq",
      "qeqchi": "Li saqenil ut xyeeb'al k'a'ru nab'aanuman naxjal li k'anjel re li Organismo Ejecutivo choq' k'anjel li naru narilman xb'aan li tenamit",
      "kaqchikel": "Ri saqilal chuqa' ri ruq'alajisaxik ri samaj nikijäl ri samaj pa ri Organismo Ejecutivo pa taq b'anob'äl ri nikitz'ët ri winaqi'"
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
      "en": "Aligned with international standards",
      "kiche": "Junam ruk' ri taq pixab' rech ronojel uwach ulew",
      "qeqchi": "Jo' naxye li estándares internacionales",
      "kaqchikel": "Junam rik'in ri taq pixa' richin ronojel ruwach'ulew"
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
      "en": "The anti-corruption approach developed within the Executive Branch seeks to fulfill the international commitments undertaken by the State of Guatemala",
      "kiche": "Ri chak chi rij ri itzelal pa ri Organismo Ejecutivo kraj kutz'aqatisaj ri tzij xuya' ri Estado de Guatemala chi kiwach ri nik'aj chik amaq'",
      "qeqchi": "Li k'anjel chirix li elq' sa' li Organismo Ejecutivo naxyal xtz'aqob'resinkil li k'a'ru kixye li Estado de Guatemala chiru jalan tenamit",
      "kaqchikel": "Ri samaj chi rij ri itzelal pa ri Organismo Ejecutivo nrajo' nutz'aqatisaj ri tzij xuya' ri Estado de Guatemala chi kiwäch ch'aqa' chik amaq'"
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
      "en": "Direct access",
      "kiche": "Okib'al",
      "qeqchi": "Okenk anaqwan",
      "kaqchikel": "Okib'äl"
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
      "en": "Go to our platforms",
      "kiche": "Chatok pa ri qaplataforma",
      "qeqchi": "Taaok sa' li qaplataformas",
      "kaqchikel": "Katok pa ri qaplataforma"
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
      "en": "Each platform has a different purpose, but together they form a digital ecosystem to strengthen public integrity. You can start with any of them or go through them as you need.",
      "kiche": "Chi jujunal ri plataforma k'o jun upatan, are k'u konojel kakib'an jun k'olb'al pa kematz'ib' rech kachuq'ab'ix ri jikomal. Kakwinik katok pa xab'achike chi ke o kab'in chi kiwach jas ri kajawaxik chawe.",
      "qeqchi": "Li junjunq chi plataforma jalan xk'anjel, ab'an chi junajeb' neke'xyiib' jun k'anjel sa' internet re xkawresinkil li tiikilal. Naru taaok sa' jun reheb' malaj taawil chixjunileb' jo' nakaj.",
      "kaqchikel": "Chikijununal ri plataforma k'o jun rusamaj, xa k'u konojel nikib'än jun k'ojlib'äl pa kematz'ib' richin nichuq'ab'ïx ri jikomal. Yatikïr yatok pa xab'achike chi ke o yatb'iyin chi kiwäch achi'el nik'atzin chawe."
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
      "en": "Executive Branch Directory",
      "kiche": "Directorio rech okib'al pa ri Ejecutivo",
      "kaqchikel": "Directorio richin okib'äl pa ri Ejecutivo"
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
      "en": "Brings together contact details and mechanisms for accessing information",
      "kiche": "Kumol ri utzijol ch'awem xuquje' ri taq b'e rech okik pa ri tzijol",
      "qeqchi": "Naxch'utub' b'ar naru taatz'iib'a ut li b'e re xk'ulb'al li esil",
      "kaqchikel": "Numol ri rutzijol ch'ab'ej chuqa' ri taq b'ey richin okïk pa ri rutzijol"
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
      "en": "Access",
      "kiche": "Okib'al",
      "qeqchi": "Okenk",
      "kaqchikel": "Okib'äl"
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
      "en": "Proactively published public information of the Executive Branch",
      "kiche": "Saqil tzijol rech ri Organismo Ejecutivo",
      "qeqchi": "Esil q'axb'il chiru tenamit re li Organismo Ejecutivo",
      "kaqchikel": "Saqil rutzijol richin ri Organismo Ejecutivo"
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
      "en": "Government in Numbers",
      "kiche": "Qatinamit pa Ajlab'al",
      "kaqchikel": "Qatinamit pa Ajlab'al",
      "mam": "Ju Tnam sa' Ajlab'il",
      "tzutujil": "Qatinamit pa Ajlab'al",
      "poqomchi": "Qatinamit pan Ajl"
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
      "en": "Accountability dashboards with management indicators",
      "kiche": "Taq tablero rech uq'alajisaxik ri chak ruk' taq retal rech ri chak",
      "qeqchi": "Tableros re xyeeb'al chiru tenamit li k'anjel rik'in indicadores",
      "kaqchikel": "Taq tablero richin ruq'alajisaxik ri samaj rik'in taq retal richin ri samaj"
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
      "en": "Open data visualization of criminal complaints and lawsuits and their trends",
      "kiche": "Jaqal tzijol chrij ri denuncias penales xuquje' querellas, xuquje' ri kib'e",
      "qeqchi": "Rilb'al li esil teeb'il chirix li denuncias penales ut querellas, ut chan ru yookeb'",
      "kaqchikel": "Jaqäl rutzijol chi rij ri denuncias penales chuqa' querellas, chuqa' ri kib'ey"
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
      "en": "Transparency in the management of corruption risks at the institutional level",
      "kiche": "Saqilal pa uq'atexik ri k'ayewal rech itzelal pa ri taq patanib'al",
      "qeqchi": "Saqenil chirix chan ru nake'ramman li riesgos re elq' sa' li rochoch k'anjel",
      "kaqchikel": "Saqilal pa ruq'atexik ri k'ayewal richin itzelal pa ri taq rochoch samaj"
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
      "en": "Educational platform for integrity training",
      "kiche": "Plataforma rech tijonik chrij ri jikomal",
      "qeqchi": "Tz'oleb'aal sa' internet re tzolok chirix li tiikilal",
      "kaqchikel": "Plataforma richin tijonïk chi rij ri jikomal"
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
      "en": "Interactive directory of administrative reporting channels",
      "kiche": "Directorio rech ri taq b'e rech q'alajisanik",
      "qeqchi": "Directorio re li b'e re denuncia administrativa",
      "kaqchikel": "Directorio richin ri taq b'ey richin jikorisaxik"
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
      "en": "Official 24/7 channel to file administrative complaints safely",
      "kiche": "B'e rech Q'atb'al Tzij (24/7) rech kab'an q'alajisanik pa chajinik",
      "qeqchi": "B'e re awab'ejil 24/7 re xyeeb'al denuncias administrativas chi kolb'il",
      "kaqchikel": "B'ey richin Q'atb'al Tzij (24/7) richin nb'an jikorisaxik pa chajinïk"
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
     "porDefecto": "Donde hay vigilancia, hay menos corrupción. La integridad del Organismo Ejecutivo empieza con una denuncia bien canalizada.",
     "maximo": 300,
     "multilinea": true,
     "espacio": "comun",
     "traducciones": {
      "en": "Where there is oversight, there is less corruption. Integrity in the Executive Branch starts with a well-channelled complaint.",
      "kiche": "Jawi' k'o chajinik, xa jub'iq ri itzelal. Ri jikomal pa ri Organismo Ejecutivo kamajtaj ruk' jun q'alajisanik ri utz ub'e.",
      "qeqchi": "B'ar wan li k'aak'alenk, ch'inaq li elq'. Li tiikilal sa' li Organismo Ejecutivo naxtikib' rik'in jun yehok maak chaab'il k'ameb'il.",
      "kaqchikel": "Akuchi' k'o chajinïk, jub'a' ri itzelal. Ri jikomal pa ri Organismo Ejecutivo nitikir rik'in jun jikorisaxik ri ütz rub'ey."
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
      "en": "Report irregularities",
      "kiche": "Chaq'alajisaj ri sachoj",
      "qeqchi": "Yehok re li maak",
      "kaqchikel": "Tajikorisaj ri sachoj",
      "mam": "Xpakyab'il ti'j myaw ba'n"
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
      "en": "Explore data",
      "kiche": "Chatz'eta' ri tzijol",
      "qeqchi": "Sik'ok esil",
      "kaqchikel": "Tikanöx rutzijol",
      "mam": "Kano'n tqanil",
      "tzutujil": "Kanoj datos"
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
      "en": "Access information",
      "kiche": "Chatok pa ri tzijol",
      "qeqchi": "Okenk sa' li esil",
      "kaqchikel": "Katok pa ri rutzijol",
      "mam": "Ka'yin tqanil"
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
     "clave": "footer.col5_title",
     "seccion": "footer",
     "etiqueta": "Pie de página — Título de contacto",
     "descripcion": "Encabezado de la columna de contacto y redes sociales.",
     "porDefecto": "Contacto",
     "maximo": 60,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Contact",
      "kiche": "Kojach'ab'ej",
      "kaqchikel": "Tojach'ab'ej"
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
      "en": "© Government of Guatemala 2025. Committed to public integrity.",
      "kiche": "© Gobierno de Guatemala 2025. Kaqaya' qib' rech ri jikomal pa ri patanijik chi kech ri winaq.",
      "qeqchi": "© Gobierno de Guatemala 2025. Xqakuy qib' chirix li tiikilal sa' li k'anjel chiru tenamit.",
      "kaqchikel": "© Gobierno de Guatemala 2025. Niqaya' qi' richin ri jikomal pa ri samaj richin ri winaqi'."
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
      "en": "Access",
      "kiche": "Okib'al",
      "qeqchi": "Okenk",
      "kaqchikel": "Okib'äl"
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
      "en": "Transparency and Access to Information",
      "kiche": "Saqilal xuquje' okib'al pa ri tzijol",
      "qeqchi": "Saqenil ut Xk'ulb'al li Esil",
      "kaqchikel": "Saqilal chuqa' okib'äl pa ri rutzijol"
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
      "en": "Access to the Executive",
      "kiche": "Okib'al pa ri Ejecutivo",
      "kaqchikel": "Okib'äl pa ri Ejecutivo"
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
      "en": "Access to Public Information",
      "kiche": "Okib'al pa ri saqil tzijol",
      "qeqchi": "Xk'ulb'al li Esil chiru Tenamit",
      "kaqchikel": "Okib'äl pa ri saqil rutzijol"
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
      "en": "This tool gives citizens a consolidated directory of the units responsible for guaranteeing access to public information in the institutions of the Executive Branch. Its purpose is to make it easy to find institutional links, information request mechanisms and contact details of the responsible units.",
      "kiche": "We chakub'al ri' kuya' chi kech ri winaq jun directorio ri kumol ri taq patanib'al ri k'o pa kiq'ab' ri okib'al pa ri saqil tzijol pa ri Organismo Ejecutivo. Urayib'al are kuya' b'e rech kariqitaj ri taq enlace, ri taq b'e rech k'utunik tzijol xuquje' ri utzijol ch'awem rech ri taq unidad.",
      "qeqchi": "Li k'anjelob'aal a'in naxk'e chiru li tenamit jun directorio re chixjunil li rochoch k'anjel li tento neke'xk'e li esil chiru tenamit sa' li Organismo Ejecutivo. Naxk'e re naq ch'aab'aq xtawb'al li enlace re li rochoch k'anjel, li b'e re xpatz'b'al esil ut b'ar naru taatz'iib'a malaj taatz'iib'a chaq.",
      "kaqchikel": "Re samajib'äl re' nuya' chi ke ri winaqi' jun directorio ri numol ri taq rochoch samaj ri k'o pa kiq'a' ri okib'äl pa ri saqil rutzijol pa ri Organismo Ejecutivo. Rurayib'al are nuya' b'ey richin nilitäj ri taq enlace, ri taq b'ey richin k'utunïk rutzijol chuqa' ri rutzijol ch'ab'ej richin ri taq unidad."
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
      "en": "Browse the directory",
      "kiche": "Chatz'eta' ri Directorio",
      "qeqchi": "Xsik'b'al sa' li Directorio",
      "kaqchikel": "Titz'et ri Directorio",
      "mam": "Q'ol Tzij toj Directorio",
      "tzutujil": "Tz'ononik pa Directorio"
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
      "en": "Learn more",
      "kiche": "Chawetamaj",
      "qeqchi": "Taanaw chik",
      "kaqchikel": "Tawetamaj",
      "mam": "Ka'yin tqanil"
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
      "en": "Module indicators",
      "kiche": "Taq retal rech we k'olb'al ri'",
      "qeqchi": "Indicadores re li k'anjelob'aal",
      "kaqchikel": "Taq retal richin re k'ojlib'äl re'"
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
      "en": "About the platform",
      "kiche": "Chrij ri plataforma",
      "qeqchi": "Chirix li plataforma",
      "kaqchikel": "Chi rij ri plataforma",
      "mam": "Tqanil ti'j plataforma"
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
      "en": "The",
      "kiche": "Ri",
      "qeqchi": "Li",
      "kaqchikel": "Ri"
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
      "en": "Directory of Access to the Executive",
      "kiche": "Directorio rech okib'al pa ri Ejecutivo",
      "kaqchikel": "Directorio richin okib'äl pa ri Ejecutivo"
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
      "en": "brings together key information on the units in charge of public information in the Executive Branch, to strengthen transparency and make it easier for citizens, journalists, civil society, the public sector and researchers to exercise their right of access to information.",
      "kiche": "kumol ri nimalaj tzijol rech ri taq patanib'al ri k'o pa kiq'ab' ri saqil tzijol pa ri Organismo Ejecutivo, rech kachuq'ab'ix ri saqilal xuquje' kaya' b'e chi kech ri winaq, ri aj tz'ib' rech tzijol, ri taq molaj, ri aj chak rech ri amaq' xuquje' ri ajtzukunel rech kakik'utuj ri tzijol.",
      "qeqchi": "naxch'utub' li xb'eenil esil re li rochoch k'anjel li neke'xk'e li esil chiru tenamit sa' li Organismo Ejecutivo, re xkawresinkil li saqenil ut re naq ch'aab'aq naq li tenamit, eb' li aj tz'iib'esil, li sociedad civil, li aj k'anjel chiru tenamit ut eb' li aj k'utunel teke'xk'ul li esil.",
      "kaqchikel": "numol ri nïm rutzijol richin ri taq rochoch samaj ri k'o pa kiq'a' ri saqil rutzijol pa ri Organismo Ejecutivo, richin nichuq'ab'ïx ri saqilal chuqa' niya' b'ey chi ke ri winaqi', ri taq tz'ib'anela', ri taq molaj, ri taq samajela' richin ri amaq' chuqa' ri taq kanonela' richin nikik'utuj ri rutzijol."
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
      "en": "What is the platform?",
      "kiche": "¿Jas ri plataforma?",
      "qeqchi": "K'a'ru li plataforma?",
      "kaqchikel": "¿Achike ri plataforma?",
      "mam": "¿Ti'tzan aju plataforma lu'?"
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
      "en": "A centralized public lookup tool that brings together the contact details, locations and official channels for requesting access to public information in every unit and institution of Guatemala's Executive Branch.",
      "kiche": "Are jun chakub'al pa kematz'ib' chi kech ronojel ri kumol ri utzijol ch'awem, ri k'olib'al xuquje' ri taq b'e rech kak'utux ri saqil tzijol pa ronojel ri taq patanib'al rech ri Organismo Ejecutivo rech Guatemala.",
      "qeqchi": "A'an jun k'anjelob'aal sa' internet re sik'ok li naxch'utub' sa' jun na'ajej li xteléfono, xna'aj ut li b'e re xpatz'b'al esil sa' chixjunil li rochoch k'anjel re li Organismo Ejecutivo re Guatemala.",
      "kaqchikel": "Jun samajib'äl pa kematz'ib' richin ronojel ri numol ri rutzijol ch'ab'ej, ri k'ojlib'äl chuqa' ri taq b'ey richin nik'utüx ri saqil rutzijol pa ronojel ri taq rochoch samaj richin ri Organismo Ejecutivo richin Guatemala."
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
      "en": "Who can use it?",
      "kiche": "¿Jachin kakwinik kok xuquje' kukoj?",
      "qeqchi": "Ani naru neke'ok ut neke'roksi?",
      "kaqchikel": "¿Achike nitikïr nok chuqa' nrokisaj?",
      "mam": "¿Alkye jaku t-ajb'en?"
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
      "en": "All citizens, students, researchers, journalists, public servants and anyone interested in looking up information or contacting government bodies. Access is completely free and public, with no registration or credentials required.",
      "kiche": "Ronojel ri winaq, ri ajtijoxel, ri ajtzukunel, ri aj tz'ib' rech tzijol, ri aj chak rech ri amaq' xuquje' xab'achin kraj kutzukuj tzijol o kuch'ab'ej ri taq patanib'al rech ri Estado. Ri okib'al jaqal, rech ronojel xuquje' man kak'ayix taj, man rajawaxik ta katz'ib'ax ab'i'.",
      "qeqchi": "Chixjunil li tenamit, eb' li tzolom, eb' li aj k'utunel, eb' li aj tz'iib'esil, eb' li aj k'anjel chiru tenamit ut k'a'ru chi poyanam li naraj xsik'b'al esil malaj xtz'iib'ankil chaq rik'in li rochoch k'anjel. Maak'a' xtz'ak, wank choq' re chixjunil, ut ink'a' tento taatz'iib'a aawib'.",
      "kaqchikel": "Ronojel ri winaqi', ri taq tijoxela', ri taq kanonela', ri taq tz'ib'anela', ri taq samajela' richin ri amaq' chuqa' xab'achike nrajo' nukanoj rutzijol o yerutzijoj ri taq rochoch samaj richin ri Estado. Ri okib'äl jaqäl, richin ronojel chuqa' man nik'ayij ta, man k'atzinel ta nitz'ib'äx ab'i'."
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
      "en": "What can you find here?",
      "kiche": "¿Jas kariqo wawe'?",
      "qeqchi": "K'a'ru naru taataw arin?",
      "kaqchikel": "¿Achike nawïl wawe'?"
     }
    },
    {
     "clave": "sobre.acc3_a",
     "seccion": "sobre",
     "etiqueta": "Acordeón 3 — Respuesta",
     "descripcion": "Respuesta de la tercera pregunta informativa.",
     "porDefecto": "Encontrarás para cada entidad información relacionada con el correo electrónico institucional, número de teléfono, dirección y ubicación de la Unidad, enlace para poder realizar solicitudes en línea y para información pública de oficio de cada institución.",
     "maximo": 500,
     "multilinea": true,
     "espacio": "directorio",
     "traducciones": {
      "en": "For each institution you will find its official email, phone number, the address and location of the Unit, a link for online requests and a link to its proactively published public information.",
      "kiche": "Pa chi jujunal ri patanib'al kariqo ri ucorreo, ri ajilab'al rech teléfono, ri k'olib'al rech ri Unidad, ri enlace rech kab'an k'utunik pa internet xuquje' ri enlace rech ri saqil tzijol ri kaq'alajisax pa ujunal.",
      "qeqchi": "Re li junjunq chi rochoch k'anjel taataw li xcorreo electrónico, xajlal li teléfono, xna'aj li Unidad, li enlace re xpatz'b'al esil sa' internet ut li enlace re li esil q'axb'il chiru tenamit.",
      "kaqchikel": "Pa chikijununal ri rochoch samaj nawïl ri rucorreo, rajilab'al teléfono, ruk'ojlib'äl ri Unidad, ri enlace richin nb'an k'utunïk pa k'amaya'l chuqa' ri enlace richin ri saqil rutzijol ri niq'alajisäx pa ruyonil."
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
      "en": "How do I use and navigate the directory?",
      "kiche": "¿Jas kakoj xuquje' kab'in pa ri directorio?",
      "qeqchi": "Chan ru roksinkil li directorio?",
      "kaqchikel": "¿Achike rub'eyal nokisäx chuqa' nb'iyin pa ri directorio?"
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
      "en": "You can search institutions by name or keyword, filter by government sector or by available services (online request or proactive publication), switch between card and list views, search by voice and download the consolidated information as PDF or Excel reports.",
      "kiche": "Kakwinik katzukuj taq patanib'al ruk' ub'i' o ruk' taq tzij, kakoj filtro jas uwach o jas patanijik k'o (k'utunik pa internet o tzijol pa ujunal), kak'ex ri rilik chi xo'l taq tarjeta o cholaj, katzukun ruk' ach'ab'al xuquje' kaqasaj ri tzijol pa PDF o Excel.",
      "qeqchi": "Naru taasik' li rochoch k'anjel rik'in xk'ab'a' malaj rik'in aatin, taachaab'ilob'resi li sik'ok rik'in li xpaayil li rochoch k'anjel malaj rik'in li k'anjel wan (xpatz'b'al sa' internet malaj esil q'axb'il), taajal li rilb'al sa' tarjetas malaj sa' lista, taasik' rik'in xyaab' aatin ut taak'am li esil sa' PDF malaj Excel.",
      "kaqchikel": "Yatikïr nakanoj taq rochoch samaj rik'in rub'i' o rik'in taq tzij, nawokisaj filtro achi'el ruwäch o achike samaj k'o (k'utunïk pa k'amaya'l o rutzijol pa ruyonil), najäl rutz'etik chi kikojol taq tarjeta o cholaj, yakanon rik'in ach'ab'äl chuqa' naqasaj ri rutzijol pa PDF o Excel."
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
      "en": "Key concepts",
      "kiche": "Nimaq taq tzij",
      "qeqchi": "Xb'eenil aatin",
      "kaqchikel": "Nima'q taq tzij"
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
      "en": "Glossary of terms",
      "kiche": "Cholb'al tzij",
      "qeqchi": "Xch'olob'ankil li aatin",
      "kaqchikel": "Soltzij",
      "mam": "Tx'oltzij",
      "tzutujil": "Soltzij"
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
      "en": "Access to public information",
      "kiche": "Okib'al pa ri saqil tzijol",
      "qeqchi": "Xk'ulb'al li esil chiru tenamit",
      "kaqchikel": "Okib'äl pa ri saqil rutzijol"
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
      "en": "The right of every person to request and receive information produced by the State, except for the exceptions established by law.",
      "kiche": "Ri b'e k'o chi re chi jujunal winaq rech kuk'utuj xuquje' kuk'ul ri tzijol b'anom rumal ri Estado, xa we man are ta ri kub'ij ri ley.",
      "qeqchi": "Xwankil li junjunq chi poyanam re xpatz'b'al ut xk'ulb'al li esil li naxyiib' li Estado, ka'ajwi' li ink'a' naxk'e li chaq'rab'.",
      "kaqchikel": "Ri b'ey k'o chi re chikijununal winäq richin nuk'utuj chuqa' nuk'ül ri rutzijol b'anon ruma ri Estado, xa we man are ta ri nub'ij ri ley."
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
      "en": "Transparency",
      "kiche": "Saqilal",
      "qeqchi": "Saqenil",
      "kaqchikel": "Saqilal",
      "mam": "Saqtz'il pa ak'un",
      "tzutujil": "Saqilal",
      "poqomchi": "Saqilal"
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
      "en": "Principle that requires institutions to publish and give access to information about their management, promoting accountability.",
      "kiche": "Nab'e tzij ri kub'ij chi ri taq patanib'al kakiq'alajisaj xuquje' kakiya' b'e chi re ri tzijol chrij ri kichak, rech kaya' uchuq'ab' ri uq'alajisaxik ri chak.",
      "qeqchi": "Na'leb' li naxye naq tento li rochoch k'anjel teke'xq'axtesi ut teke'xk'e li esil chirix li xk'anjel, re naq teke'xye chiru tenamit k'a'ru neke'xb'aanu rik'in li tumin.",
      "kaqchikel": "Nab'ey tzij ri nub'ij chi ri taq rochoch samaj nikiq'alajisaj chuqa' nikiya' b'ey chi re ri rutzijol chi rij ri kisamaj, richin niya' ruchuq'a' ruq'alajisaxik ri samaj."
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
      "en": "Proactively published public information",
      "kiche": "Saqil tzijol kaq'alajisax pa ujunal",
      "qeqchi": "Esil q'axb'il chiru tenamit (de Oficio)",
      "kaqchikel": "Saqil rutzijol niq'alajisäx pa ruyonil"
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
      "en": "Information that bodies must publish proactively, without being asked, to guarantee transparency.",
      "kiche": "Tzijol ri rajawaxik kakiq'alajisaj ri taq patanib'al pa kijununal, man rajawaxik ta kak'utux nab'e, rech kachajix ri saqilal.",
      "qeqchi": "Esil li tento teke'xq'axtesi li rochoch k'anjel chi ink'a' naq tento patz'b'il, re xk'eeb'al li saqenil.",
      "kaqchikel": "Rutzijol ri k'atzinel nikiq'alajisaj ri taq rochoch samaj pa kiyonil, man k'atzinel ta nik'utüx nab'ey, richin nichajïx ri saqilal."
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
      "en": "Information request",
      "kiche": "K'utunik tzijol",
      "qeqchi": "Xpatz'b'al esil",
      "kaqchikel": "K'utunïk rutzijol"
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
      "en": "Formal request made by a citizen to an institution to obtain public information through the available channels.",
      "kiche": "K'utunik ri kub'an jun winaq chi re jun patanib'al rech kuk'am saqil tzijol, pa ri taq b'e ya'om.",
      "qeqchi": "Patz'om li naxb'aanu jun poyanam chiru jun rochoch k'anjel re xk'ulb'al esil, sa' li b'e li wankeb' re a'an.",
      "kaqchikel": "K'utunïk ri nub'än jun winäq chi re jun rochoch samaj richin nuk'äm saqil rutzijol, pa ri taq b'ey ya'on."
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
      "en": "Branch of the State in charge of public administration, made up of ministries, secretariats and other units.",
      "kiche": "Ujach ri Estado ri k'o pa uq'ab' ri chak rech ri amaq', kimolom ri ministerios, secretarías xuquje' nik'aj chik taq patanib'al.",
      "qeqchi": "Xraqal li Estado li naxk'anjela li awab'ejil, wankeb' chi sa' li ministerios, secretarías ut jalan chik rochoch k'anjel.",
      "kaqchikel": "Rujach ri Estado ri k'o pa ruq'a' ri samaj richin ri amaq', kimolon ri ministerios, secretarías chuqa' ch'aqa' chik taq rochoch samaj."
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
      "en": "Available services",
      "kiche": "Taq patanijik k'olik",
      "qeqchi": "K'anjel li wan",
      "kaqchikel": "Taq samaj e k'o"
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
      "en": "Mechanisms for accessing information",
      "kiche": "Taq b'e rech okib'al pa ri tzijol",
      "qeqchi": "B'e re xk'ulb'al li esil",
      "kaqchikel": "Taq b'ey richin okib'äl pa ri rutzijol"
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
      "en": "Each institution offers different channels to exercise your right to information.",
      "kiche": "Chi jujunal ri patanib'al kuya' jalajoj taq b'e rech kak'utuj ri tzijol k'o ab'e kawetamaj.",
      "qeqchi": "Li junjunq chi rochoch k'anjel naxk'e jalan jalanq chi b'e re naq taak'ul laa wankil chirix li esil.",
      "kaqchikel": "Chikijununal ri rochoch samaj nuya' jalajöj taq b'ey richin nak'utuj ri rutzijol k'o ab'ey natamaj."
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
      "en": "Online request",
      "kiche": "K'utunik pa internet",
      "qeqchi": "Xpatz'b'al sa' internet",
      "kaqchikel": "K'utunïk pa k'amaya'l"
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
      "en": "Proactively published information",
      "kiche": "Tzijol kaq'alajisax pa ujunal",
      "qeqchi": "Esil q'axb'il chiru tenamit",
      "kaqchikel": "Rutzijol niq'alajisäx pa ruyonil"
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
      "en": "In-person service",
      "kiche": "Pa ri patanib'al",
      "qeqchi": "K'ulb'al sa' li rochoch k'anjel",
      "kaqchikel": "Pa rochoch samaj"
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
      "en": "Directory of Access to the Executive",
      "kiche": "Directorio rech okib'al pa ri Ejecutivo",
      "kaqchikel": "Directorio richin okib'äl pa ri Ejecutivo"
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
      "en": "The information shown was provided by the Public Information Access Units of the Executive Branch. Updates are reported by those Units and are made periodically.",
      "kiche": "Ri tzijol kak'utun wawe' xkiya' ri Unidades de Acceso a la Información Pública rech ri Organismo Ejecutivo. Are ri taq Unidades kakib'ij ri uk'ak'arisaxik xuquje' kab'an jantaq.",
      "qeqchi": "Li esil a'in kixk'e eb' li Unidades de Acceso a la Información Pública re li Organismo Ejecutivo. A'an eb' li Unidades neke'xye naq naak'ob'resiman li esil, ut naak'ob'resiman rajlal.",
      "kaqchikel": "Ri rutzijol nk'ut wawe' xkiya' ri Unidades de Acceso a la Información Pública richin ri Organismo Ejecutivo. Are ri taq Unidades nikib'ij ruk'ak'a'risaxik chuqa' nb'an jantape'."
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
      "en": "Search filters",
      "kiche": "Taq filtro rech utzukuxik",
      "qeqchi": "Filtros re Sik'ok",
      "kaqchikel": "Taq filtro richin kanoj",
      "mam": "Chayb'il Kanub'il",
      "tzutujil": "Chayub'al Tzukunem",
      "poqomchi": "Chayleb'al"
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
      "en": "Frequently asked questions",
      "kiche": "Taq k'otb'al chi'aj",
      "qeqchi": "Patz'om li k'iila sut nake'patz'man",
      "kaqchikel": "Taq k'utuj"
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
      "en": "We answer your questions",
      "kiche": "Kaqatzalij ri ak'otb'al chi'aj",
      "qeqchi": "Naqasume laa patz'om",
      "kaqchikel": "Niqatzolij ri ak'utuj"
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
      "en": "Answers to the most common questions about the directory and access to public information.",
      "kiche": "Taq utzalijik ri k'otb'al chi'aj ri kak'utux jantaq chrij ri directorio xuquje' ri okib'al pa ri saqil tzijol.",
      "qeqchi": "Xsumenkil li patz'om li k'iila sut nake'patz'man chirix li directorio ut xk'ulb'al li esil chiru tenamit.",
      "kaqchikel": "Taq rutzolin tzij ri k'utuj ri yek'utüx jantape' chi rij ri directorio chuqa' ri okib'äl pa ri saqil rutzijol."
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
      "en": "What is a request for access to public information?",
      "kiche": "¿Jas ri k'utunik rech okib'al pa ri saqil tzijol?",
      "qeqchi": "K'a'ru jun xpatz'b'al esil chiru tenamit?",
      "kaqchikel": "¿Achike ri k'utunïk richin okïk pa ri saqil rutzijol?"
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
      "en": "It is the right of every person, without having to justify their interest, to request and obtain information held by public institutions, as established in the Law on Access to Public Information (Decree 57-2008). The bodies concerned must provide the requested information, except for the exceptions expressly set out in the law.",
      "kiche": "Are ri b'e k'o chi re chi jujunal winaq, man rajawaxik ta kub'ij jas che, rech kuk'utuj xuquje' kuk'am ri tzijol k'o pa kiq'ab' ri taq patanib'al rech ri amaq', jas ri kub'ij ri Ley de Acceso a la Información Pública (Decreto 57-2008). Ri taq patanib'al rajawaxik kakiya' ri tzijol xk'utux, xa we man are ta ri kub'ij ri ley.",
      "qeqchi": "A'an li xwankil li junjunq chi poyanam, chi ink'a' naq tixye k'a'ut, re xpatz'b'al ut xk'ulb'al li esil li wan rik'ineb' li rochoch k'anjel, jo' naxye li Ley de Acceso a la Información Pública (Decreto 57-2008). Li rochoch k'anjel tento teke'xk'e li esil patz'b'il, ka'ajwi' li ink'a' naxk'e li chaq'rab'.",
      "kaqchikel": "Are ri b'ey k'o chi re chikijununal winäq, man k'atzinel ta nub'ij achike ruma, richin nuk'utuj chuqa' nuk'äm ri rutzijol k'o pa kiq'a' ri taq rochoch samaj richin ri amaq', achi'el nub'ij ri Ley de Acceso a la Información Pública (Decreto 57-2008). Ri taq rochoch samaj k'atzinel nikiya' ri rutzijol xk'utüx, xa we man are ta ri nub'ij ri ley."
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
      "en": "What is proactively published public information?",
      "kiche": "¿Jas ri saqil tzijol ri kaq'alajisax pa ujunal?",
      "qeqchi": "K'a'ru li Esil q'axb'il chiru tenamit (de Oficio)?",
      "kaqchikel": "¿Achike ri saqil rutzijol ri niq'alajisäx pa ruyonil?"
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
      "en": "It is the information that public institutions must publish and keep permanently up to date without any prior request. It includes organizational structure, directories of officials, budget, procurement, programs, management reports and other data defined in article 10 of the Law on Access to Public Information.",
      "kiche": "Are ri tzijol ri rajawaxik kakiq'alajisaj xuquje' kakik'ak'arisaj junelik ri taq patanib'al, man rajawaxik ta kak'utux nab'e. Ri tzijol ri' kuk'ut ri ucholajil ri patanib'al, ri kib'i' ri aj chak, ri pwaq, ri taq loq'oj, ri taq programa, ri taq wuj rech ri chak xuquje' nik'aj chik ri kub'ij ri artículo 10 rech ri Ley de Acceso a la Información Pública.",
      "kaqchikel": "Are ri rutzijol ri k'atzinel nikiq'alajisaj chuqa' nikik'ak'a'risaj junelïk ri taq rochoch samaj, man k'atzinel ta nik'utüx nab'ey. Re rutzijol re' nuk'üt rucholajil ri rochoch samaj, ri kib'i' ri taq samajela', ri pwaq, ri taq loq'oj, ri taq programa, ri taq wuj richin ri samaj chuqa' ch'aqa' chik ri nub'ij ri artículo 10 richin ri Ley de Acceso a la Información Pública."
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
      "en": "How do I find the institution I need?",
      "kiche": "¿Jas kinb'an rech kinriq ri patanib'al kinwaj?",
      "qeqchi": "Chan ru tintaw li rochoch k'anjel li tinraj?",
      "kaqchikel": "¿Achike ninb'än richin ninwïl ri rochoch samaj ninwajo'?",
      "mam": "¿Tza'n jaku tjyet ja te Kavil?"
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
      "en": "Use the search box and the filters in the directory to find the institution you are interested in. You can also browse by category, name or government sector until you find the right unit and check its contact and public information details.",
      "kiche": "Kakwinik kakoj ri tzukub'al xuquje' ri taq filtro k'o pa ri directorio rech kariqo ri patanib'al kawaj. Kakwinik xuquje' kab'in pa ri uwach, ub'i' o ujach ri Q'atb'al Tzij k'a kariqo ri patanib'al xuquje' katzukuj ri utzijol ch'awem xuquje' ri okib'al pa ri saqil tzijol.",
      "qeqchi": "Naru taaroksi li sik'leb'aal ut li filtros sa' li directorio re xtawb'al li rochoch k'anjel li nakaj. Naru ajwi' taasik' rik'in xpaayil, rik'in xk'ab'a' malaj rik'in li xraqal li awab'ejil toj reetal taataw ut taawil b'ar naru taatz'iib'a ut chan ru taak'ul li esil.",
      "kaqchikel": "Yatikïr nawokisaj ri kanob'äl chuqa' ri taq filtro e k'o pa ri directorio richin nawïl ri rochoch samaj nawajo'. Yatikïr chuqa' yatb'iyin pa ri ruwäch, rub'i' o rujach ri Q'atb'al Tzij k'a nawïl ri rochoch samaj chuqa' nakanoj ri rutzijol ch'ab'ej chuqa' ri okib'äl pa ri saqil rutzijol."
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
      "en": "Is the directory information up to date?",
      "kiche": "¿La k'ak' ri tzijol pa ri directorio?",
      "qeqchi": "Ma ak' li esil sa' li directorio?",
      "kaqchikel": "¿La k'ak'a' ri rutzijol pa ri directorio?"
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
      "en": "The information comes from each institution's official sources and is updated periodically. However, because of administrative, organizational or technological changes in public bodies, we recommend confirming directly with the institution any detail that needs immediate verification.",
      "kiche": "Ri tzijol kel pa ri qas taq k'olb'al tzijol rech chi jujunal ri patanib'al xuquje' kak'ak'arisax jantaq. Are k'u, rumal taq k'exoj pa ri chak, pa ri ucholajil o pa ri kematz'ib' rech ri taq patanib'al, utz kachak'atisaj ruk' ri patanib'al xab'achike tzijol rajawaxik kanik'ox anim.",
      "qeqchi": "Li esil nachal rik'in li junjunq chi rochoch k'anjel ut naak'ob'resiman rajlal. Ab'an, xb'aan naq naru nake'jalok li k'a'aq re ru sa' li rochoch k'anjel, us naq taawil chi tz'aqal rik'in li rochoch k'anjel wi tento taanaw jun esil anaqwan.",
      "kaqchikel": "Ri rutzijol nel pa ri qitzij taq ruxe'el rutzijol richin chikijununal ri rochoch samaj chuqa' nk'ak'a'risäx jantape'. Xa k'u, ruma taq jaloj pa ri samaj, pa rucholajil o pa ri kematz'ib' richin ri taq rochoch samaj, ütz natz'ët rik'in ri rochoch samaj xab'achike rutzijol k'atzinel ninik'öx anin."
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
      "en": "Can I submit requests directly from this platform?",
      "kiche": "¿La kinkwinij kinb'an k'utunik pa we plataforma ri'?",
      "qeqchi": "Ma naru tinpatz' esil arin sa' li plataforma?",
      "kaqchikel": "¿Yitikïr ninb'än k'utunïk pa re plataforma re'?"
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
      "en": "No. This platform is for information and lookup only. Its purpose is to make the contact details, links and official channels of public institutions easy to find. Requests for access to public information must be made directly to the Public Information Unit of the institution concerned, through the channels it provides (website, online form, email, in-person service or other official channels).",
      "kiche": "Man. We plataforma ri' xa rech kuya' tzijol xuquje' rech tzukunik. Urayib'al are kuya' b'e chi re ri utzijol ch'awem, ri taq enlace xuquje' ri kib'e ri taq patanib'al. Ri k'utunik rech saqil tzijol kab'an chuwach ri Unidad de Información Pública rech ri patanib'al, ruk' ri taq b'e ri k'o chi re (portal web, formulario, correo electrónico, pa ri patanib'al o nik'aj chik b'e).",
      "kaqchikel": "Manäq. Re plataforma re' xa richin nuya' rutzijol chuqa' richin kanoj. Rurayib'al are nuya' b'ey chi re ri rutzijol ch'ab'ej, ri taq enlace chuqa' ri kib'ey ri taq rochoch samaj. Ri k'utunïk richin saqil rutzijol nb'an chuwäch ri Unidad de Información Pública richin ri rochoch samaj, rik'in ri taq b'ey e k'o chi re (portal web, formulario, correo electrónico, pa rochoch samaj o ch'aqa' chik b'ey)."
     }
    },
    {
     "clave": "footer.brand_phrase",
     "seccion": "footer",
     "etiqueta": "Descripción del pie de página",
     "descripcion": "Párrafo debajo de los logotipos en la primera columna del pie de página.",
     "porDefecto": "Donde hay vigilancia, hay menos corrupción. La integridad del Organismo Ejecutivo empieza con una denuncia bien canalizada.",
     "maximo": 300,
     "multilinea": true,
     "espacio": "comun",
     "traducciones": {
      "en": "Where there is oversight, there is less corruption. Integrity in the Executive Branch starts with a well-channelled complaint.",
      "kiche": "Jawi' k'o chajinik, xa jub'iq ri itzelal. Ri jikomal pa ri Organismo Ejecutivo kamajtaj ruk' jun q'alajisanik ri utz ub'e.",
      "qeqchi": "B'ar wan li k'aak'alenk, ch'inaq li elq'. Li tiikilal sa' li Organismo Ejecutivo naxtikib' rik'in jun yehok maak chaab'il k'ameb'il.",
      "kaqchikel": "Akuchi' k'o chajinïk, jub'a' ri itzelal. Ri jikomal pa ri Organismo Ejecutivo nitikir rik'in jun jikorisaxik ri ütz rub'ey."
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
      "en": "Report irregularities",
      "kiche": "Chaq'alajisaj ri sachoj",
      "qeqchi": "Yehok re li maak",
      "kaqchikel": "Tajikorisaj ri sachoj",
      "mam": "Xpakyab'il ti'j myaw ba'n"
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
      "en": "Explore data",
      "kiche": "Chatz'eta' ri tzijol",
      "qeqchi": "Sik'ok esil",
      "kaqchikel": "Tikanöx rutzijol",
      "mam": "Kano'n tqanil",
      "tzutujil": "Kanoj datos"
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
      "en": "Access information",
      "kiche": "Chatok pa ri tzijol",
      "qeqchi": "Okenk sa' li esil",
      "kaqchikel": "Katok pa ri rutzijol",
      "mam": "Ka'yin tqanil"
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
     "clave": "footer.col5_title",
     "seccion": "footer",
     "etiqueta": "Pie de página — Título de contacto",
     "descripcion": "Encabezado de la columna de contacto y redes sociales.",
     "porDefecto": "Contacto",
     "maximo": 60,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Contact",
      "kiche": "Kojach'ab'ej",
      "kaqchikel": "Tojach'ab'ej"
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
      "en": "© Government of Guatemala 2025. Committed to public integrity.",
      "kiche": "© Gobierno de Guatemala 2025. Kaqaya' qib' rech ri jikomal pa ri patanijik chi kech ri winaq.",
      "qeqchi": "© Gobierno de Guatemala 2025. Xqakuy qib' chirix li tiikilal sa' li k'anjel chiru tenamit.",
      "kaqchikel": "© Gobierno de Guatemala 2025. Niqaya' qi' richin ri jikomal pa ri samaj richin ri winaqi'."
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
      "en": "Access",
      "kiche": "Okib'al",
      "qeqchi": "Okenk",
      "kaqchikel": "Okib'äl"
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
      "en": "Transparency and Accountability",
      "kiche": "Saqilal xuquje' uq'alajisaxik ri chak",
      "qeqchi": "Saqenil ut Xyeeb'al k'a'ru nab'aanuman",
      "kaqchikel": "Saqilal chuqa' ruq'alajisaxik ri samaj"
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
      "en": "Explore",
      "kiche": "Qatinamit",
      "kaqchikel": "Qatinamit",
      "mam": "Ju Tnam",
      "tzutujil": "Qatinamit"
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
      "en": "Tu Gobierno en Números",
      "kiche": "pa Ajlab'al",
      "kaqchikel": "pa Ajlab'al",
      "mam": "sa' Ajlab'il",
      "tzutujil": "pa Ajlab'al"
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
      "en": "Accountability dashboards",
      "kiche": "Taq tablero rech uq'alajisaxik ri chak",
      "qeqchi": "Tableros re Xyeeb'al k'a'ru nab'aanuman",
      "kaqchikel": "Taq tablero richin ruq'alajisaxik ri samaj"
     }
    },
    {
     "clave": "hero.sub",
     "seccion": "hero",
     "etiqueta": "Subtítulo descriptivo (Hero)",
     "descripcion": "Párrafo introductorio debajo del lema en la portada.",
     "porDefecto": "Son herramientas de prevención que buscan favorecer la rendición de cuentas. Centralizan y publican de manera proactiva, información importante sobre la gestión de recursos en las instituciones que conforman el Organismo Ejecutivo.",
     "maximo": 460,
     "multilinea": true,
     "espacio": "tableros",
     "traducciones": {
      "en": "Prevention tools that promote accountability. They centralize and proactively publish key information on how resources are managed by the institutions of the Executive Branch.",
      "kiche": "Are taq chakub'al rech uq'atexik ri kakito' ri uq'alajisaxik ri chak. Kakimol xuquje' kakik'ut ri nimalaj tzijol chrij ri ukojik ri pwaq xuquje' ri taq b'itak pa ri taq patanib'al rech ri Organismo Ejecutivo.",
      "qeqchi": "A'aneb' k'anjelob'aal re xramb'al li elq' li neke'xtenq'a xyeeb'al chiru tenamit k'a'ru nab'aanuman. Neke'xch'utub' ut neke'xq'axtesi chi xjuneseb' li xb'eenil esil chirix chan ru nake'roksiman li k'a'aq re ru re li tenamit sa' li rochoch k'anjel re li Organismo Ejecutivo.",
      "kaqchikel": "Taq samajib'äl richin ruq'atexik ri nikito' ri ruq'alajisaxik ri samaj. Nikimol chuqa' nikik'üt ri nïm rutzijol chi rij rokisaxik ri pwaq chuqa' ri b'eyomal pa ri taq rochoch samaj richin ri Organismo Ejecutivo."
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
      "en": "Browse Dashboards",
      "kiche": "Chatz'eta' ri taq tablero",
      "qeqchi": "Rilb'al li Tableros",
      "kaqchikel": "Kekanöx ri taq tablero",
      "mam": "Q'ol Tzij toj tablero",
      "tzutujil": "Tz'ononik pa tablero"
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
      "en": "Learn More",
      "kiche": "Chawetamaj",
      "kaqchikel": "Tawetamaj",
      "mam": "Ka'yin tqanil"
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
      "en": "Module indicators",
      "kiche": "Taq retal rech we k'olb'al ri'",
      "qeqchi": "Indicadores re li k'anjelob'aal",
      "kaqchikel": "Taq retal richin re k'ojlib'äl re'"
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
      "en": "About the platform",
      "kiche": "Chrij ri plataforma",
      "qeqchi": "Chirix li plataforma",
      "kaqchikel": "Chi rij ri plataforma",
      "mam": "Tqanil ti'j plataforma"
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
      "en": "About",
      "kiche": "Qatinamit",
      "kaqchikel": "Qatinamit"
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
      "en": "Tu Gobierno en Números",
      "kiche": "pa Ajlab'al",
      "kaqchikel": "pa Ajlab'al"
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
      "en": "It makes government information easier to access through clear, accessible and easy-to-understand dashboards, strengthening transparency and accountability.",
      "kiche": "Kuya' b'e chi re ri tzijol rech ri Q'atb'al Tzij ruk' taq tablero ri q'alaj xuquje' lew kach'ob'otaj, rech kachuq'ab'ix ri saqilal xuquje' ri uq'alajisaxik ri chak.",
      "qeqchi": "Naxk'e re naq ch'aab'aq xk'ulb'al li esil re li awab'ejil rik'in tableros saqen ut ch'aab'aq xtawb'al ru, re xkawresinkil li saqenil ut xyeeb'al k'a'ru nab'aanuman.",
      "kaqchikel": "Nuya' b'ey chi re ri rutzijol richin ri Q'atb'al Tzij rik'in taq tablero ri q'alaj chuqa' man k'ayew ta nich'ob'otäj, richin nichuq'ab'ïx ri saqilal chuqa' ri ruq'alajisaxik ri samaj."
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
      "en": "Aimed at citizens, journalists, organizations, academia and authorities who need clear, consolidated information to learn about, analyze and follow up on the management and use of the Executive Branch's public resources.",
      "kiche": "Rech ri winaq, ri aj tz'ib' rech tzijol, ri taq molaj, ri aj tijonel xuquje' ri taq q'atb'al tzij ri kajawaxik chi ke jun q'alaj tzijol rech kakreta'maj, kakinik'oj xuquje' kakitzukuj ri ukojik ri pwaq rech ri amaq' pa ri Organismo Ejecutivo.",
      "qeqchi": "Choq' re li tenamit, eb' li aj tz'iib'esil, eb' li molam, eb' li aj k'utunel ut eb' li awab'ej li neke'raj esil saqen ut ch'utub'anb'il re xnawb'al, rilb'al chi us ut xk'aak'alenkil chan ru nake'roksiman li k'a'aq re ru re li tenamit sa' li Organismo Ejecutivo.",
      "kaqchikel": "Richin ri winaqi', ri taq tz'ib'anela', ri taq molaj, ri taq tijonela' chuqa' ri taq q'atöy tzij ri nik'atzin chi ke jun q'alaj rutzijol richin nikitamaj, nikinik'oj chuqa' nikikanoj rokisaxik ri pwaq richin ri amaq' pa ri Organismo Ejecutivo."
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
      "en": "Up-to-date data",
      "kiche": "K'ak' tzijol",
      "qeqchi": "Ak' esil",
      "kaqchikel": "K'ak'a' rutzijol"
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
      "en": "Share information",
      "kiche": "Chajacha' ri tzijol",
      "qeqchi": "Taak'e re jalan li esil",
      "kaqchikel": "Tikomonïx ri rutzijol"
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
      "en": "Export results",
      "kiche": "Chaqasaj ri xriqitaj",
      "qeqchi": "Taak'am li k'a'ru xtawman",
      "kaqchikel": "Tiqasäx ri xilitäj"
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
      "en": "Proactive transparency",
      "kiche": "Saqilal pa chak",
      "qeqchi": "Saqenil",
      "kaqchikel": "Saqilal pa samaj"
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
      "en": "Key concepts",
      "kiche": "Nimaq taq tzij",
      "qeqchi": "Xb'eenil aatin",
      "kaqchikel": "Nima'q taq tzij"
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
      "en": "Transparency and Accountability Glossary",
      "kiche": "Cholb'al tzij chrij ri saqilal xuquje' ri uq'alajisaxik ri chak",
      "qeqchi": "Xch'olob'ankil li aatin re Saqenil ut Xyeeb'al k'a'ru nab'aanuman",
      "kaqchikel": "Soltzij chi rij ri saqilal chuqa' ri ruq'alajisaxik ri samaj"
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
      "en": "Data and transparency",
      "kiche": "Tzijol xuquje' saqilal",
      "qeqchi": "Esil ut saqenil",
      "kaqchikel": "Rutzijol chuqa' saqilal"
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
      "en": "Accountability Dashboards",
      "kiche": "Taq tablero rech uq'alajisaxik ri chak",
      "qeqchi": "Tableros re Xyeeb'al k'a'ru nab'aanuman",
      "kaqchikel": "Taq tablero richin ruq'alajisaxik ri samaj"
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
      "en": "The information shown has been provided under the responsibility of the Executive Branch offices in charge of access to public information. Each institution is responsible for keeping its links and content up to date.",
      "kiche": "Ri tzijol kak'utun wawe' xya' rumal ri taq patanib'al ri k'o pa kiq'ab' ri saqil tzijol pa ri Organismo Ejecutivo. Chi jujunal ri patanib'al k'o pa uq'ab' uk'ak'arisaxik ri taq enlace xuquje' ri utzijol.",
      "qeqchi": "Li esil a'in kixk'e eb' li rochoch k'anjel li neke'xk'e li esil chiru tenamit sa' li Organismo Ejecutivo. Li junjunq chi rochoch k'anjel tento tixak'ob'resi li enlace ut li esil.",
      "kaqchikel": "Ri rutzijol nk'ut wawe' xya' kuma ri taq rochoch samaj ri k'o pa kiq'a' ri saqil rutzijol pa ri Organismo Ejecutivo. Chikijununal ri rochoch samaj k'o pa ruq'a' ruk'ak'a'risaxik ri taq enlace chuqa' ri rutzijol."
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
      "en": "Search Filters",
      "kiche": "Taq filtro rech utzukuxik",
      "qeqchi": "Filtros re Sik'ok",
      "kaqchikel": "Taq filtro richin kanoj",
      "mam": "Chayb'il Kanub'il",
      "tzutujil": "Chayub'al Tzukunem",
      "poqomchi": "Chayleb'al"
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
      "en": "Frequently asked questions",
      "kiche": "Taq k'otb'al chi'aj",
      "qeqchi": "Patz'om li k'iila sut nake'patz'man",
      "kaqchikel": "Taq k'utuj"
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
      "en": "We answer your questions",
      "kiche": "Kaqatzalij ri ak'otb'al chi'aj",
      "qeqchi": "Naqasume laa patz'om",
      "kaqchikel": "Niqatzolij ri ak'utuj"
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
      "en": "Answers to the most common questions about the platform and the accountability dashboards.",
      "kiche": "Taq utzalijik ri k'otb'al chi'aj ri kak'utux jantaq chrij ri plataforma xuquje' ri taq tablero.",
      "qeqchi": "Xsumenkil li patz'om li k'iila sut nake'patz'man chirix li plataforma ut li tableros.",
      "kaqchikel": "Taq rutzolin tzij ri k'utuj ri yek'utüx jantape' chi rij ri plataforma chuqa' ri taq tablero."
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
      "en": "What information can I find?",
      "kiche": "¿Jas tzijol kinkwinij kintzukuj?",
      "qeqchi": "K'a'ru esil naru tinsik'?",
      "kaqchikel": "¿Achike rutzijol yitikïr ninkanoj?",
      "mam": "¿Ti' tqanil at?"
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
      "en": "Some dashboards show each institution's authorities, current and executed budget, salary payments, progress on priority projects, results or achievements, channels for suggestions and much more.",
      "kiche": "Pa jujun taq tablero kakwinik katzukuj ri taq q'atb'al tzij rech chi jujunal ri patanib'al, ri pwaq yo'om, ri pwaq kojom, ri utojik ri chak, ri ub'eyal ri nimaq taq proyecto, ri xb'an, ri k'olb'al rech ab'ixik xuquje' nik'aj chik.",
      "qeqchi": "Sa' junjunq li tableros naru taawil ani li awab'ej re li junjunq chi rochoch k'anjel, li tumin k'eeb'il, li tumin roksimb'il, xtojb'al li k'anjel, chan ru yookeb' li xb'eenil k'anjel, li k'a'ru xtawman, b'ar naru taak'e laa na'leb' ut k'iila chik.",
      "kaqchikel": "Pa jujun taq tablero yatikïr nakanoj ri taq q'atöy tzij richin chikijununal ri rochoch samaj, ri pwaq ya'on, ri pwaq okisan, rutojik ri samaj, rub'eyal ri nima'q taq proyecto, ri xb'an, ri k'ojlib'äl richin ab'ixik chuqa' ch'aqa' chik."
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
      "en": "Who updates the dashboards?",
      "kiche": "¿Jachin kuk'ak'arisaj ri taq tablero?",
      "qeqchi": "Ani naxak'ob'resi li tableros?",
      "kaqchikel": "¿Achike nik'ak'a'risan ri taq tablero?"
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
      "en": "Each institution is responsible for updating its dashboard and for the quality of the information it publishes. The platform only links to the official sources.",
      "kiche": "Chi jujunal ri patanib'al k'o pa uq'ab' uk'ak'arisaxik xuquje' ri utzilal ri tzijol k'o pa ri utablero. Ri plataforma xa kuya' ri enlace chi ke ri qas taq k'olb'al tzijol.",
      "qeqchi": "Li junjunq chi rochoch k'anjel tento tixak'ob'resi ut tixchaab'ilob'resi li esil sa' li xtablero. Li plataforma ka'ajwi' naxk'am toj sa' li esil re awab'ejil.",
      "kaqchikel": "Chikijununal ri rochoch samaj k'o pa ruq'a' ruk'ak'a'risaxik chuqa' ri rutzil ri rutzijol k'o pa ri rutablero. Ri plataforma xa nuya' ri enlace chi ke ri qitzij taq ruxe'el rutzijol."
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
      "en": "Can I download information?",
      "kiche": "¿La kinkwinij kinqasaj ri tzijol?",
      "qeqchi": "Ma naru tink'am li esil?",
      "kaqchikel": "¿Yitikïr ninqasaj ri rutzijol?"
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
      "en": "Yes, you can export the filtered results as PDF or Excel with the export buttons in the directory section.",
      "kiche": "Je', kakwinik kaqasaj ri xriqitaj ruk' filtro pa PDF o Excel ruk' ri taq botón k'o pa ri directorio.",
      "qeqchi": "Relik chi yaal, naru taak'am li k'a'ru xtawman sa' PDF malaj Excel rik'in li botones wankeb' sa' li directorio.",
      "kaqchikel": "Ja', yatikïr naqasaj ri xilitäj rik'in filtro pa PDF o Excel rik'in ri taq botón e k'o pa ri directorio."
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
      "en": "How do I share a dashboard?",
      "kiche": "¿Jas kinb'an rech kinjach jun tablero?",
      "qeqchi": "Chan ru tink'e re jalan jun tablero?",
      "kaqchikel": "¿Achike rub'eyal ninkomonij jun tablero?"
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
      "en": "Each card has a share button that builds a message with the institution's name and the dashboard link, ready to send by WhatsApp or copy to the clipboard.",
      "kiche": "Chi jujunal ri tarjeta k'o jun botón rech ujachik ri kub'an jun tzijonem ruk' ub'i' ri patanib'al xuquje' ri enlace rech ri tablero, rech kataq pa WhatsApp o kawachib'ej.",
      "qeqchi": "Li junjunq chi tarjeta wan xboton re xk'eeb'al re jalan, ut naxyiib' jun esil rik'in xk'ab'a' li rochoch k'anjel ut li enlace toj sa' li tablero, re xtaqlankil sa' WhatsApp malaj re xkopiankil.",
      "kaqchikel": "Chikijununal ri tarjeta k'o jun botón richin rukomonixik ri nub'än jun tzijonem rik'in rub'i' ri rochoch samaj chuqa' ri enlace richin ri tablero, richin natäq pa WhatsApp o nawachib'ej."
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
      "en": "Does the platform produce its own information?",
      "kiche": "¿La ri plataforma kub'an utzijol?",
      "qeqchi": "Ma li plataforma naxyiib' xjunes li esil?",
      "kaqchikel": "¿La ri plataforma nub'än rutzijol?"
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
      "en": "No. The platform is a directory that links to each institution's official sources. It does not produce or change the published information.",
      "kiche": "Man je' ta. Ri plataforma are jun directorio ri kuya' enlace chi ke ri qas taq k'olb'al tzijol rech chi jujunal ri patanib'al. Man kub'an ta xuquje' man kuk'ex ta ri tzijol.",
      "qeqchi": "Ink'a'. Li plataforma jun directorio li naxk'am toj sa' li esil re li junjunq chi rochoch k'anjel. Ink'a' naxyiib' chi moko naxjal li esil q'axb'il.",
      "kaqchikel": "Manäq. Ri plataforma jun directorio ri nuya' enlace chi ke ri qitzij taq ruxe'el rutzijol richin chikijununal ri rochoch samaj. Man nub'än ta chuqa' man nujal ta ri rutzijol."
     }
    },
    {
     "clave": "footer.brand_phrase",
     "seccion": "footer",
     "etiqueta": "Descripción del pie de página",
     "descripcion": "Párrafo debajo de los logotipos en la primera columna del pie de página.",
     "porDefecto": "Donde hay vigilancia, hay menos corrupción. La integridad del Organismo Ejecutivo empieza con una denuncia bien canalizada.",
     "maximo": 300,
     "multilinea": true,
     "espacio": "comun",
     "traducciones": {
      "en": "Where there is oversight, there is less corruption. Integrity in the Executive Branch starts with a well-channelled complaint.",
      "kiche": "Jawi' k'o chajinik, xa jub'iq ri itzelal. Ri jikomal pa ri Organismo Ejecutivo kamajtaj ruk' jun q'alajisanik ri utz ub'e.",
      "qeqchi": "B'ar wan li k'aak'alenk, ch'inaq li elq'. Li tiikilal sa' li Organismo Ejecutivo naxtikib' rik'in jun yehok maak chaab'il k'ameb'il.",
      "kaqchikel": "Akuchi' k'o chajinïk, jub'a' ri itzelal. Ri jikomal pa ri Organismo Ejecutivo nitikir rik'in jun jikorisaxik ri ütz rub'ey."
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
      "en": "Report irregularities",
      "kiche": "Chaq'alajisaj ri sachoj",
      "qeqchi": "Yehok re li maak",
      "kaqchikel": "Tajikorisaj ri sachoj",
      "mam": "Xpakyab'il ti'j myaw ba'n"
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
      "en": "Explore data",
      "kiche": "Chatz'eta' ri tzijol",
      "qeqchi": "Sik'ok esil",
      "kaqchikel": "Tikanöx rutzijol",
      "mam": "Kano'n tqanil",
      "tzutujil": "Kanoj datos"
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
      "en": "Access information",
      "kiche": "Chatok pa ri tzijol",
      "qeqchi": "Okenk sa' li esil",
      "kaqchikel": "Katok pa ri rutzijol",
      "mam": "Ka'yin tqanil"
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
     "clave": "footer.col5_title",
     "seccion": "footer",
     "etiqueta": "Pie de página — Título de contacto",
     "descripcion": "Encabezado de la columna de contacto y redes sociales.",
     "porDefecto": "Contacto",
     "maximo": 60,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Contact",
      "kiche": "Kojach'ab'ej",
      "kaqchikel": "Tojach'ab'ej"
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
      "en": "© Government of Guatemala 2025. Committed to public integrity.",
      "kiche": "© Gobierno de Guatemala 2025. Kaqaya' qib' rech ri jikomal pa ri patanijik chi kech ri winaq.",
      "qeqchi": "© Gobierno de Guatemala 2025. Xqakuy qib' chirix li tiikilal sa' li k'anjel chiru tenamit.",
      "kaqchikel": "© Gobierno de Guatemala 2025. Niqaya' qi' richin ri jikomal pa ri samaj richin ri winaqi'."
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
      "en": "Access",
      "kiche": "Okib'al",
      "qeqchi": "Okenk",
      "kaqchikel": "Okib'äl"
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
      "en": "Channels for",
      "kiche": "B'e rech",
      "kaqchikel": "B'ey richin",
      "mam": "Be te",
      "tzutujil": "B'ey rech"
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
      "en": "Integrity",
      "kiche": "Jikomal",
      "kaqchikel": "Jikomal",
      "mam": "Jikomal",
      "tzutujil": "Jikomal"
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
      "en": "Your voice strengthens integrity",
      "kiche": "Ri ach'ab'al kuchuq'ab'isaj ri jikomal",
      "qeqchi": "Laa yaab' naxkawresi li tiikilal",
      "kaqchikel": "Ri ach'ab'äl nuchuq'ab'isaj ri jikomal"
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
      "en": "Public, up-to-date list of administrative complaint channels of the Executive Branch. Easily find where and how to report possible irregularities.",
      "kiche": "Ucholajil ri taq b'e rech q'alajisanik pa ri Organismo Ejecutivo, k'ak' xuquje' chi kech ronojel. Chawila' jawi' xuquje' jas kab'an rech kaq'alajisaj jun sachoj.",
      "qeqchi": "Xtz'iib'il chiru tenamit, ak', re li b'e re denuncia administrativa re li Organismo Ejecutivo. Taataw chi ch'aab'aq b'ar ut chan ru taaye li maak.",
      "kaqchikel": "Rucholajil ri taq b'ey richin jikorisaxik pa ri Organismo Ejecutivo, k'ak'a' chuqa' richin ronojel. Tawila' akuchi' chuqa' achike rub'eyal najikorisaj jun sachoj."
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
      "en": "Browse channels",
      "kiche": "Chatz'eta' ri taq b'e",
      "qeqchi": "Xsik'b'al li b'e",
      "kaqchikel": "Ketz'et ri taq b'ey",
      "mam": "Kano'n Be",
      "tzutujil": "Chakanuj B'ey"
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
      "en": "What is Channels for Integrity?",
      "kiche": "¿Jas ri B'e rech Jikomal?",
      "qeqchi": "K'a'ru li Canales por la Integridad?",
      "kaqchikel": "¿Achike ri B'ey richin Jikomal?",
      "mam": "¿Ti'tzan ju Be te Jikomal?",
      "tzutujil": "¿Achike ri B'ey rech Jikomal?"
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
      "en": "Secure and confidential handling:",
      "kiche": "Chajinik xuquje' ewal:",
      "qeqchi": "K'anjel chi kolb'il ut chi muqmu:",
      "kaqchikel": "Chajinïk chuqa' ewäl:"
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
      "en": "Your identity is protected and every complaint report is handled confidentially.",
      "kiche": "Kachajix ri ab'i' xuquje' pa ewal kachakux chi jujunal ri q'alajisanik.",
      "qeqchi": "Kolb'il laa k'ab'a' ut muqmu nak'anjelaman li junjunq chi yehok maak.",
      "kaqchikel": "Nichajïx ri ab'i' chuqa' pa ewäl nisamajïx chikijununal ri jikorisaxik."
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
      "en": "Module indicators",
      "kiche": "Taq retal rech we k'olb'al ri'",
      "qeqchi": "Indicadores re li k'anjelob'aal",
      "kaqchikel": "Taq retal richin re k'ojlib'äl re'"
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
      "en": "Complaint channels",
      "kiche": "B'e rech Q'alajisanik",
      "qeqchi": "B'e re Yehok Maak",
      "kaqchikel": "B'ey richin Jikorisaxik",
      "mam": "Be te Xpakyab'il",
      "tzutujil": "B'ey rech Q'alajisanik",
      "poqomchi": "B'e re Q'orb'al Maak"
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
      "en": "Complaint channels of the Executive Branch",
      "kiche": "Ucholajil ri taq b'e rech q'alajisanik pa ri Organismo Ejecutivo",
      "qeqchi": "Xtz'iib'il li B'e re Yehok Maak re li Organismo Ejecutivo",
      "kaqchikel": "Rucholajil ri taq b'ey richin jikorisaxik pa ri Organismo Ejecutivo",
      "mam": "T-tx'olil Be te Xpakyab'il te Organismo Ejecutivo",
      "tzutujil": "Cholaj B'ey rech Q'alajisanik rech Organismo Ejecutivo"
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
      "en": "Each institution may have one or more of the following channels enabled to receive only",
      "kiche": "Chi jujunal ri patanib'al kakwinik k'o jun o k'i chi ke we taq b'e ri' rech kuk'ul xa",
      "qeqchi": "Li junjunq chi rochoch k'anjel naru wan jun malaj k'iila chi b'e reheb' li naxye a'in re xk'ulb'al ka'ajwi'",
      "kaqchikel": "Chikijununal ri rochoch samaj nitikïr k'o jun o k'iy chi ke re taq b'ey re' richin nuk'ül xa"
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
      "en": "administrative complaints about the Executive Branch",
      "kiche": "q'alajisanik pa ri Organismo Ejecutivo",
      "qeqchi": "denuncias administrativas re li Organismo Ejecutivo",
      "kaqchikel": "jikorisaxik pa ri Organismo Ejecutivo"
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
      "en": "(not for criminal complaints or for institutions outside the Executive Branch).",
      "kiche": "(man rech ta denuncias penales, man rech ta taq patanib'al ri man k'o ta pa ri Organismo Ejecutivo).",
      "qeqchi": "(moko re ta denuncias penales, moko re ta rochoch k'anjel li moko re ta li Organismo Ejecutivo).",
      "kaqchikel": "(man richin ta denuncias penales, man richin ta taq rochoch samaj ri majun pa ri Organismo Ejecutivo)."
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
      "en": "In person",
      "kiche": "Pa ri patanib'al",
      "qeqchi": "Sa' li rochoch k'anjel",
      "kaqchikel": "Pa rochoch samaj"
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
      "en": "Other channel",
      "kiche": "Jun chik b'e",
      "qeqchi": "Jalan b'e",
      "kaqchikel": "Jun chik b'ey",
      "mam": "Txqantl be"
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
      "en": "Search filters",
      "kiche": "Taq filtro rech utzukuxik",
      "qeqchi": "Filtros re Sik'ok",
      "kaqchikel": "Taq filtro richin kanoj",
      "mam": "Chayb'il Kanub'il",
      "tzutujil": "Chayub'al Tzukunem",
      "poqomchi": "Chayleb'al"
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
      "en": "About the platform",
      "kiche": "Chrij ri plataforma",
      "qeqchi": "Chirix li plataforma",
      "kaqchikel": "Chi rij ri plataforma",
      "mam": "Tqanil ti'j plataforma"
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
      "en": "In Guatemala, public integrity is a commitment of",
      "kiche": "Pa Guatemala, ri jikomal are uchak",
      "qeqchi": "Sa' Guatemala, li tiikilal sa' li k'anjel chiru tenamit a'an xk'anjel",
      "kaqchikel": "Pa Guatemala, ri jikomal are kisamaj"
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
      "en": "everyone",
      "kiche": "ronojel",
      "qeqchi": "chixjunil",
      "kaqchikel": "ronojel"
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
      "en": ". That is why Channels for Integrity was created.",
      "kiche": ". Rumal ri' xpe ri B'e rech Jikomal.",
      "qeqchi": ". Sa' xk'ab'a' a'an kiyo'la li Canales por la Integridad.",
      "kaqchikel": ". Ruma ri' xpe ri B'ey richin Jikomal."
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
      "en": "What is Channels for Integrity?",
      "kiche": "¿Jas ri B'e rech Jikomal?",
      "qeqchi": "K'a'ru li Canales por la Integridad?",
      "kaqchikel": "¿Achike ri B'ey richin Jikomal?",
      "mam": "¿Ti'tzan ju Be te Jikomal?",
      "tzutujil": "¿Achike ri B'ey rech Jikomal?"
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
      "en": "An interactive list that brings together the administrative complaint channels of the Executive Branch.",
      "kiche": "Ucholajil ri kumol ri taq b'e rech q'alajisanik pa ri Organismo Ejecutivo.",
      "qeqchi": "Xtz'iib'il li naxch'utub' li b'e re denuncia administrativa re li Organismo Ejecutivo.",
      "kaqchikel": "Rucholajil ri numol ri taq b'ey richin jikorisaxik pa ri Organismo Ejecutivo."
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
      "en": "Why does it matter?",
      "kiche": "¿Jas che nim upatan?",
      "qeqchi": "K'a'ut naq tento?",
      "kaqchikel": "¿Achike ruma k'o rejqalem?"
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
      "en": "It strengthens transparency and citizen participation in public accountability.",
      "kiche": "Kuchuq'ab'isaj ri saqilal xuquje' ri kik'oje'ik ri winaq pa ri uq'alajisaxik ri chak.",
      "qeqchi": "Naxkawresi li saqenil ut xk'anjelak li tenamit sa' xyeeb'al k'a'ru nab'aanuman rik'in li k'a'aq re ru re li tenamit.",
      "kaqchikel": "Nuchuq'ab'isaj ri saqilal chuqa' ri kik'oje'ik ri winaqi' pa ruq'alajisaxik ri samaj."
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
      "en": "Who is it for?",
      "kiche": "¿Chi kech jachin?",
      "qeqchi": "Choq' re ani?",
      "kaqchikel": "¿Richin achike?"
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
      "en": "Everyone interested in reporting irregularities in the Executive Branch.",
      "kiche": "Chi kech ronojel ri winaq xuquje' ri kakaj kakiq'alajisaj jun sachoj pa ri Organismo Ejecutivo.",
      "qeqchi": "Choq' re chixjunil li tenamit ut chixjunil li neke'raj xyeeb'al li maak sa' li Organismo Ejecutivo.",
      "kaqchikel": "Richin ronojel ri winaqi' chuqa' ri nikajo' nikijikorisaj jun sachoj pa ri Organismo Ejecutivo."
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
      "en": "Glossary",
      "kiche": "Cholb'al tzij",
      "qeqchi": "Xch'olob'ankil li aatin",
      "kaqchikel": "Soltzij",
      "mam": "Tx'oltzij",
      "tzutujil": "Soltzij"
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
      "en": "Key definitions",
      "kiche": "Nimaq taq tzij",
      "qeqchi": "Xb'eenil aatin",
      "kaqchikel": "Nima'q taq tzij"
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
      "en": "Learn the basic concepts of administrative complaints and public integrity.",
      "kiche": "Chawetamaj ri nimaq taq tzij rech ri q'alajisanik xuquje' ri jikomal.",
      "qeqchi": "Taanaw li xb'eenil na'leb' chirix li denuncia administrativa ut li tiikilal sa' li k'anjel chiru tenamit.",
      "kaqchikel": "Tawetamaj ri nima'q taq tzij richin ri jikorisaxik chuqa' ri jikomal."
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
      "en": "Administrative complaint",
      "kiche": "Q'alajisanik (denuncia administrativa)",
      "kaqchikel": "Jikorisaxik (denuncia administrativa)",
      "mam": "Xpakyab'il administrativa",
      "tzutujil": "Q'alajisanik administrativa"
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
      "en": "A formal notice about possible irregularities in State institutions that triggers internal investigation mechanisms.",
      "kiche": "Tzij ya'om chrij jun sachoj b'anom pa jun patanib'al rech ri Estado, ri kuchapleb'ej ri utzukuxik pa ri patanib'al.",
      "qeqchi": "Esil li naq'axtesiman chirix jun maak li naru kib'aanuman sa' jun rochoch k'anjel re li Estado, ut naxtikib' li k'anjel re xsik'b'al ru.",
      "kaqchikel": "Tzij ya'on chi rij jun sachoj b'anon pa jun rochoch samaj richin ri Estado, ri nutikirisaj rukanoxik pa ri rochoch samaj."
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
      "en": "Irregularity",
      "kiche": "Sachoj",
      "qeqchi": "Maak sa' li k'anjel",
      "kaqchikel": "Sachoj",
      "mam": "Myaw ba'n"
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
      "en": "An act or omission that departs from the rules, procedures or principles set by law.",
      "kiche": "B'anoj o man b'anoj taj ri kel chuxe' ri taq pixab', ri taq b'eyal o ri nab'e taq tzij rech ri ley.",
      "qeqchi": "K'a'ru nab'aanuman malaj ink'a' nab'aanuman li moko jo' ta naxye li chaq'rab' malaj li na'leb' k'eeb'il.",
      "kaqchikel": "B'anob'äl o man b'anob'äl ta ri nel chi rij ri taq pixa', ri taq rub'eyal o ri nab'ey taq tzij richin ri ley."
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
      "en": "Ethical misconduct",
      "kiche": "Itzel b'anoj pa ri chak",
      "qeqchi": "Maak chiru li tiikilal",
      "kaqchikel": "Itzel b'anob'äl pa samaj"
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
      "en": "Conduct contrary to the principles of integrity, honesty and transparency that govern public service.",
      "kiche": "B'anoj ri man junam ta ruk' ri jikomal, ri qas tzij xuquje' ri saqilal ri kakoj pa ri chak rech ri amaq'.",
      "qeqchi": "Na'leb' li ink'a' naxk'am rib' rik'in li tiikilal, li yaalil ut li saqenil li tento wank sa' li k'anjel chiru tenamit.",
      "kaqchikel": "B'anob'äl ri man junam ta rik'in ri jikomal, ri qitzij chuqa' ri saqilal ri nokisäx pa ri samaj richin ri amaq'."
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
      "en": "Act of corruption",
      "kiche": "Itzelal",
      "qeqchi": "Elq'",
      "kaqchikel": "Itzelal",
      "mam": "Myaw ba'n b'inchb'en",
      "tzutujil": "Itzel b'anob'al"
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
      "en": "Misuse of office, public resources or influence to obtain benefits for oneself or others.",
      "kiche": "Itzel ukojik ri k'ojlib'al, ri upwaq ri amaq' o ri uchuq'ab' rech kuk'am utzil chi re o chi kech nik'aj chik.",
      "qeqchi": "Maak'a'us roksinkil li k'anjel, li k'a'aq re ru re li tenamit malaj li wankilal re xk'ulb'al chaab'ilal choq' re rib' malaj choq' re jalan.",
      "kaqchikel": "Itzel rokisaxik ri k'ojlib'äl, ri rupwaq ri amaq' o ri ruchuq'a' richin nuk'äm utzil chi re o chi ke ch'aqa' chik."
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
      "en": "Complaint channel",
      "kiche": "B'e rech q'alajisanik",
      "qeqchi": "B'e re yehok maak",
      "kaqchikel": "B'ey richin jikorisaxik",
      "mam": "Be te Xpakyab'il",
      "tzutujil": "B'ey rech Q'alajisanik"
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
      "en": "An official mechanism set up by Executive Branch institutions to receive reports of administrative irregularities, promoting transparency and accountability.",
      "kiche": "B'e ya'om kumal ri taq patanib'al rech ri Organismo Ejecutivo rech kakik'ul ri tzijol chrij ri taq sachoj, rech kaya' uchuq'ab' ri saqilal xuquje' ri uq'alajisaxik ri chak.",
      "qeqchi": "B'e k'eeb'il xb'aan li rochoch k'anjel re li Organismo Ejecutivo re xk'ulb'al li esil chirix li maak sa' li k'anjel, re xkawresinkil li saqenil ut xyeeb'al k'a'ru nab'aanuman.",
      "kaqchikel": "B'ey ya'on kuma ri taq rochoch samaj richin ri Organismo Ejecutivo richin nikik'ül ri rutzijol chi rij ri taq sachoj, richin niya' ruchuq'a' ri saqilal chuqa' ruq'alajisaxik ri samaj."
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
      "en": "Transparency and indicators",
      "kiche": "Saqilal xuquje' taq retal",
      "qeqchi": "Saqenil ut Indicadores",
      "kaqchikel": "Saqilal chuqa' taq retal"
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
      "en": "CNC Protocol Compliance Dashboard",
      "kiche": "Tablero rech utz'aqatisaxik ri Protocolo CNC",
      "kaqchikel": "Tablero richin rutz'aqatisaxik ri Protocolo CNC",
      "mam": "Wachb'alil T-k'ulb'en Be CNC",
      "tzutujil": "Wachbalil Tz'aqat Samaj CNC",
      "poqomchi": "Xcha'alil K'anjelil CNC"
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
      "en": "Real-time monitoring of how widely the standard protocol of the National Commission Against Corruption (CNC) has been adopted in the Executive Branch.",
      "kiche": "Uchajixik pa ri ramaj k'o wi jas uk'amik ri protocolo rech ri Comisión Nacional contra la Corrupción (CNC) pa ri Organismo Ejecutivo.",
      "qeqchi": "Rilb'al sa' li hoonal a'an jo' k'iha xk'ulman li protocolo re li Comisión Nacional contra la Corrupción (CNC) sa' li Organismo Ejecutivo.",
      "kaqchikel": "Ruchajixik pa ri ramaj k'o wi achike ruk'amik ri protocolo richin ri Comisión Nacional contra la Corrupción (CNC) pa ri Organismo Ejecutivo."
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
      "en": "Click to show or hide the compliance statistics and metrics",
      "kiche": "Chapitz'a' rech kak'ut o kewaj ri taq ajilab'al rech utz'aqatisaxik",
      "qeqchi": "Taach'e' arin re xk'utb'al malaj xmuqb'al li ajl re xtz'aqob'resinkil",
      "kaqchikel": "Tapitz'a' richin nk'ut o niwäx ri taq ajilab'äl richin rutz'aqatisaxik"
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
      "en": "Adoption detail by institution",
      "kiche": "Uk'amik ri protocolo pa chi jujunal ri patanib'al",
      "qeqchi": "Chan ru xk'ul li junjunq chi rochoch k'anjel",
      "kaqchikel": "Ruk'amik ri protocolo pa chikijununal ri rochoch samaj"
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
      "en": "Verified status of each agency according to the standards of the National Commission Against Corruption",
      "kiche": "Ub'anik chi jujunal ri patanib'al nik'om jas ri kub'ij ri Comisión Nacional contra la Corrupción",
      "qeqchi": "Chan ru wan li junjunq chi rochoch k'anjel jo' naxye li Comisión Nacional contra la Corrupción",
      "kaqchikel": "Rub'anik chikijununal ri rochoch samaj nik'on achi'el nub'ij ri Comisión Nacional contra la Corrupción"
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
      "en": "Official complaints platform",
      "kiche": "Plataforma rech q'alajisanik",
      "qeqchi": "Plataforma re Yehok Maak re Awab'ejil",
      "kaqchikel": "Plataforma richin jikorisaxik"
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
      "en": "Did you spot an",
      "kiche": "¿La xawil",
      "qeqchi": "Ma xawil jun",
      "kaqchikel": "¿La xawilo'"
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
      "en": "irregularity?",
      "kiche": "jun sachoj?",
      "qeqchi": "maak?",
      "kaqchikel": "jun sachoj?"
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
      "en": "Report it",
      "kiche": "Chaq'alajisaj",
      "qeqchi": "Taaye",
      "kaqchikel": "Tajikorisaj",
      "mam": "Xpakyab'il",
      "tzutujil": "Q'alajisanik"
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
      "en": "online",
      "kiche": "pa internet",
      "qeqchi": "sa' internet",
      "kaqchikel": "pa k'amaya'l",
      "mam": "toj internet",
      "tzutujil": "pa internet"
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
      "en": "is the official channel of the Government of Guatemala to receive and manage administrative complaints 24 hours a day. Learn what you can report, how the platform works and the tools available to you.",
      "kiche": "are ri ub'e ri Gobierno de Guatemala rech kuk'ul xuquje' kuchakuj ri taq q'alajisanik pa ronojel q'ij (24 ramaj). Chawetamaj jas kakwinik kaq'alajisaj, jas kachakun ri plataforma xuquje' ri taq chakub'al k'o chawe.",
      "qeqchi": "a'an li b'e re li Gobierno de Guatemala re xk'ulb'al ut xk'anjelankil li denuncias administrativas sa' 24 hoonal. Taanaw k'a'ru naru taaye, chan ru nak'anjelak li plataforma ut li k'anjelob'aal wankeb' choq' aawe.",
      "kaqchikel": "are ri rub'ey ri Gobierno de Guatemala richin nuk'ül chuqa' nusamajij ri taq jikorisaxik ronojel q'ij (24 ramaj). Tawetamaj achike yatikïr najikorisaj, achike rub'eyal nsamäj ri plataforma chuqa' ri taq samajib'äl e k'o chawe."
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
      "en": "Go to report",
      "kiche": "Chaq'alajisaj",
      "qeqchi": "Xik re xyeeb'al li maak",
      "kaqchikel": "Tajikorisaj",
      "mam": "Xpakyab'il"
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
      "en": "Learn more",
      "kiche": "Chawetamaj",
      "qeqchi": "Taanaw chik",
      "kaqchikel": "Tawetamaj",
      "mam": "Ka'yin tqanil"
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
      "en": "100% Confidential",
      "kiche": "100% pa ewal",
      "qeqchi": "100% Muqmu",
      "kaqchikel": "100% pa ewäl"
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
      "en": "Available 24/7",
      "kiche": "K'o ronojel q'ij (24/7)",
      "qeqchi": "Wank 24/7",
      "kaqchikel": "K'o ronojel q'ij (24/7)",
      "mam": "At tkyaqil q'ij (24/7)"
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
      "en": "File your complaint at any time, from any device.",
      "kiche": "Chab'ana' ri aq'alajisanik pa xab'achike ramaj, pa xab'achike dispositivo.",
      "qeqchi": "Taaye laa maak sa' k'a'ru hoonal, chalen sa' k'a'ru k'anjelob'aal.",
      "kaqchikel": "Tab'ana' ri ajikorisaxik pa xab'achike ramaj, pa xab'achike dispositivo."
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
      "en": "Whistleblower protection",
      "kiche": "Chajinik chi re ri aj q'alajisanel",
      "qeqchi": "Xkolb'al li naxye li maak",
      "kaqchikel": "Ruchajixik ri nijikorisan",
      "mam": "T-kolil ajxpakyal"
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
      "en": "Your identity and personal data are protected by law.",
      "kiche": "Ri ab'i' xuquje' ri atzijol chajim jas ri kub'ij ri pixab'.",
      "qeqchi": "Laa k'ab'a' ut laa esil kolb'ileb' jo' naxye li chaq'rab'.",
      "kaqchikel": "Ri ab'i' chuqa' ri atzijol chajin achi'el nub'ij ri pixa'."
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
      "en": "Online follow-up",
      "kiche": "Utzukuxik pa internet",
      "qeqchi": "Rilb'al sa' internet",
      "kaqchikel": "Rukanoxik pa k'amaya'l"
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
      "en": "Check the status of your complaint directly on the platform.",
      "kiche": "Chatz'eta' jas ub'anik ri aq'alajisanik pa ri plataforma.",
      "qeqchi": "Taawil chan ru wan laa yehok maak sa' li plataforma.",
      "kaqchikel": "Titz'et achike rub'anik ri ajikorisaxik pa ri plataforma."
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
      "en": "Institutional handling",
      "kiche": "Uchak ri patanib'al",
      "qeqchi": "K'anjel sa' li rochoch k'anjel",
      "kaqchikel": "Rusamaj ri rochoch samaj"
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
      "en": "Each complaint is received by the corresponding Probity Office.",
      "kiche": "Chi jujunal ri q'alajisanik kuk'ul ri Instancia de Probidad ri k'o pa uq'ab'.",
      "qeqchi": "Li junjunq chi yehok maak naxk'ul li Instancia de Probidad li tento tixk'ul.",
      "kaqchikel": "Chikijununal ri jikorisaxik nuk'ül ri Instancia de Probidad ri k'o pa ruq'a'."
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
      "en": "Frequently asked questions",
      "kiche": "Taq k'otb'al chi'aj",
      "qeqchi": "Patz'om li k'iila sut nake'patz'man",
      "kaqchikel": "Taq k'utuj"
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
      "en": "We answer your questions",
      "kiche": "Kaqatzalij ri ak'otb'al chi'aj",
      "qeqchi": "Naqasume laa patz'om",
      "kaqchikel": "Niqatzolij ri ak'utuj"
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
      "en": "Answers to the most common questions about the platform.",
      "kiche": "Taq utzalijik ri k'otb'al chi'aj ri kak'utux jantaq chrij ri plataforma.",
      "qeqchi": "Xsumenkil li patz'om li k'iila sut nake'patz'man chirix li plataforma.",
      "kaqchikel": "Taq rutzolin tzij ri k'utuj ri yek'utüx jantape' chi rij ri plataforma."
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
      "en": "Can I browse the channels without filing a complaint?",
      "kiche": "¿La kinkwinij kintzukuj ri taq b'e we man kinb'an ta jun q'alajisanik?",
      "qeqchi": "Ma naru tinsik' li b'e chi ink'a' tinye jun maak?",
      "kaqchikel": "¿Yitikïr ninkanoj ri taq b'ey we man ninb'än ta jun jikorisaxik?"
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
      "en": "Yes. The platform lets you freely explore all enabled channels without entering personal data.",
      "kiche": "Je'. Ri plataforma kuya' b'e kawil ronojel ri taq b'e, man rajawaxik ta kaya' ri atzijol.",
      "qeqchi": "Relik chi yaal. Sa' li plataforma naru taawil chixjunil li b'e chi ink'a' taatz'iib'a laa k'ab'a' malaj laa esil.",
      "kaqchikel": "Ja'. Ri plataforma nuya' b'ey nawïl ronojel ri taq b'ey, man k'atzinel ta naya' ri atzijol."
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
      "en": "What can I report?",
      "kiche": "¿Jas kinkwinij kinq'alajisaj?",
      "qeqchi": "K'a'ru maak naru tinye?",
      "kaqchikel": "¿Achike yitikïr ninjikorisaj?"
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
      "en": "Acts that constitute ethical misconduct, corruption, abuse of authority or administrative irregularities in the Executive Branch.",
      "kiche": "Itzel b'anoj pa ri chak, itzelal, ukojik itzel ri uchuq'ab' ri q'atb'al tzij o taq sachoj pa ri Organismo Ejecutivo.",
      "qeqchi": "Li k'a'ru nab'aanuman chiru li tiikilal, li elq', xmaak'a'us roksinkil li wankilal malaj li maak sa' li k'anjel sa' li Organismo Ejecutivo.",
      "kaqchikel": "Itzel b'anob'äl pa samaj, itzelal, itzel rokisaxik ruchuq'a' ri q'atöy tzij o taq sachoj pa ri Organismo Ejecutivo."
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
      "en": "Who receives the complaint?",
      "kiche": "¿Jachin kuk'ul ri q'alajisanik?",
      "qeqchi": "Ani naxk'ul li yehok maak?",
      "kaqchikel": "¿Achike nuk'ül ri jikorisaxik?",
      "mam": "¿Alkye nk'ulin xpakyab'il?"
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
      "en": "The Probity Affairs Office of each institution is responsible for receiving and processing administrative complaints.",
      "kiche": "Ri Instancia de Asuntos de Probidad rech chi jujunal ri patanib'al are kuk'ul xuquje' kuchakuj ri taq q'alajisanik.",
      "qeqchi": "Li Instancia de Asuntos de Probidad re li junjunq chi rochoch k'anjel naxk'ul ut naxk'anjela li denuncias administrativas.",
      "kaqchikel": "Ri Instancia de Asuntos de Probidad richin chikijununal ri rochoch samaj are nuk'ül chuqa' nusamajij ri taq jikorisaxik."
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
      "en": "Do all institutions have channels?",
      "kiche": "¿La ronojel ri taq patanib'al k'o kib'e?",
      "qeqchi": "Ma chixjunil li rochoch k'anjel wankeb' xb'e?",
      "kaqchikel": "¿La ronojel ri taq rochoch samaj k'o kib'ey?",
      "mam": "¿At be te xpakyab'il kye kykyaqil ja te Kavil?"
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
      "en": "Not all yet, but the platform is updated constantly as institutions enable their mechanisms.",
      "kiche": "Man konojel taj, are k'u ri plataforma junelik kak'ak'arisax jas kakiya' ri kib'e ri taq patanib'al.",
      "qeqchi": "Toj ink'a' chixjunil, ab'an li plataforma naak'ob'resiman rajlal naq li rochoch k'anjel neke'xk'e li xb'e.",
      "kaqchikel": "Man konojel ta, xa k'u ri plataforma junelïk nk'ak'a'risäx achi'el nikiya' ri kib'ey ri taq rochoch samaj."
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
      "en": "What if my institution is not listed?",
      "kiche": "¿Jas kinb'an we ri wapatanib'al man k'o ta wawe'?",
      "qeqchi": "K'a'ru tinb'aanu wi ink'a' nak'utun li rochoch k'anjel inre?",
      "kaqchikel": "¿Achike ninb'än we ri nurochoch samaj majun wawe'?"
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
      "en": "Write to us at",
      "kiche": "Chatz'ib'aj chi qe pa",
      "qeqchi": "Taatz'iib'a chaq qe sa'",
      "kaqchikel": "Tatz'ib'aj chi qe pa"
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
      "en": "and we will arrange for it to be added.",
      "kiche": "xuquje' kaqab'an rech kok wawe'.",
      "qeqchi": "ut taqak'e sa' li xtz'iib'il.",
      "kaqchikel": "chuqa' niqab'än richin nok wawe'."
     }
    },
    {
     "clave": "footer.brand_phrase",
     "seccion": "footer",
     "etiqueta": "Descripción del pie de página",
     "descripcion": "Párrafo debajo de los logotipos en la primera columna del pie de página.",
     "porDefecto": "Donde hay vigilancia, hay menos corrupción. La integridad del Organismo Ejecutivo empieza con una denuncia bien canalizada.",
     "maximo": 300,
     "multilinea": true,
     "espacio": "comun",
     "traducciones": {
      "en": "Where there is oversight, there is less corruption. Integrity in the Executive Branch starts with a well-channelled complaint.",
      "kiche": "Jawi' k'o chajinik, xa jub'iq ri itzelal. Ri jikomal pa ri Organismo Ejecutivo kamajtaj ruk' jun q'alajisanik ri utz ub'e.",
      "qeqchi": "B'ar wan li k'aak'alenk, ch'inaq li elq'. Li tiikilal sa' li Organismo Ejecutivo naxtikib' rik'in jun yehok maak chaab'il k'ameb'il.",
      "kaqchikel": "Akuchi' k'o chajinïk, jub'a' ri itzelal. Ri jikomal pa ri Organismo Ejecutivo nitikir rik'in jun jikorisaxik ri ütz rub'ey."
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
      "en": "Report irregularities",
      "kiche": "Chaq'alajisaj ri sachoj",
      "qeqchi": "Yehok re li maak",
      "kaqchikel": "Tajikorisaj ri sachoj",
      "mam": "Xpakyab'il ti'j myaw ba'n"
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
      "en": "Explore data",
      "kiche": "Chatz'eta' ri tzijol",
      "qeqchi": "Sik'ok esil",
      "kaqchikel": "Tikanöx rutzijol",
      "mam": "Kano'n tqanil",
      "tzutujil": "Kanoj datos"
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
      "en": "Access information",
      "kiche": "Chatok pa ri tzijol",
      "qeqchi": "Okenk sa' li esil",
      "kaqchikel": "Katok pa ri rutzijol",
      "mam": "Ka'yin tqanil"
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
     "clave": "footer.col5_title",
     "seccion": "footer",
     "etiqueta": "Pie de página — Título de contacto",
     "descripcion": "Encabezado de la columna de contacto y redes sociales.",
     "porDefecto": "Contacto",
     "maximo": 60,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Contact",
      "kiche": "Kojach'ab'ej",
      "kaqchikel": "Tojach'ab'ej"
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
      "en": "© Government of Guatemala 2025. Committed to public integrity.",
      "kiche": "© Gobierno de Guatemala 2025. Kaqaya' qib' rech ri jikomal pa ri patanijik chi kech ri winaq.",
      "qeqchi": "© Gobierno de Guatemala 2025. Xqakuy qib' chirix li tiikilal sa' li k'anjel chiru tenamit.",
      "kaqchikel": "© Gobierno de Guatemala 2025. Niqaya' qi' richin ri jikomal pa ri samaj richin ri winaqi'."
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
      "en": "Access",
      "kiche": "Okib'al",
      "qeqchi": "Okenk",
      "kaqchikel": "Okib'äl"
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
      "en": "Risk Management - Government of Guatemala · Executive Branch",
      "kiche": "Uq'atexik ri k'ayewal - Gobierno de Guatemala · Organismo Ejecutivo",
      "kaqchikel": "Ruq'atexik ri k'ayewal - Gobierno de Guatemala · Organismo Ejecutivo"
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
      "en": "Risk identification, analysis and presentation to the highest authority",
      "kiche": "Uriqik ri k'ayewal, unik'oxik xuquje' uk'utik chuwach ri nimalaj q'atb'al tzij",
      "qeqchi": "Xtawb'al li riesgos, rilb'al chi us ut xk'utb'al chiru li xnimal awab'ej",
      "kaqchikel": "Rilik ri k'ayewal, runik'oxik chuqa' ruk'utik chuwäch ri nïm q'atöy tzij"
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
      "en": "Public monitoring of proper corruption risk management (CRM) in the institutions of Guatemala's Executive Branch, covering risks that may affect the integrity, transparency and sound management of public resources.",
      "kiche": "Uchajixik chi kiwach ronojel ri utzilaj uq'atexik ri k'ayewal rech itzelal (GRC) pa ri taq patanib'al rech ri Organismo Ejecutivo rech Guatemala, ri kakwinik kakiyojo ri jikomal, ri saqilal xuquje' ri utzilaj ukojik ri upwaq ri amaq'.",
      "qeqchi": "Rilb'al chiru tenamit ma chaab'il nake'k'anjelaman li riesgos re Elq' (GRC) sa' li rochoch k'anjel re li Organismo Ejecutivo re Guatemala, li naru neke'xk'ojob' li tiikilal, li saqenil ut chaab'il roksinkil li k'a'aq re ru re li tenamit.",
      "kaqchikel": "Ruchajixik chi kiwäch ronojel ri ütz ruq'atexik ri k'ayewal richin itzelal (GRC) pa ri taq rochoch samaj richin ri Organismo Ejecutivo richin Guatemala, ri nitikïr nikiyüj ri jikomal, ri saqilal chuqa' ri ütz rokisaxik ri rupwaq ri amaq'."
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
      "en": "Identification",
      "kiche": "Uriqik",
      "qeqchi": "Xtawb'al",
      "kaqchikel": "Rilik"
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
      "en": "Analysis and assessment",
      "kiche": "Unik'oxik",
      "qeqchi": "Rilb'al chi us",
      "kaqchikel": "Runik'oxik"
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
      "en": "Treatment",
      "kiche": "Uq'atexik",
      "qeqchi": "Xk'anjelankil",
      "kaqchikel": "Ruq'atexik"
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
      "en": "Monitoring",
      "kiche": "Uchajixik",
      "qeqchi": "K'aak'alenk",
      "kaqchikel": "Ruchajixik"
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
      "en": "See catalog",
      "kiche": "Chatz'eta' ri cholajil",
      "qeqchi": "Rilb'al li xtz'iib'il",
      "kaqchikel": "Titz'et ri cholajil",
      "mam": "Ka'yin catálogo"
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
      "en": "See data",
      "kiche": "Chatz'eta' ri tzijol",
      "qeqchi": "Rilb'al li esil",
      "kaqchikel": "Titz'et ri rutzijol",
      "mam": "Ka'yin tqanil"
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
      "en": "Compliance status",
      "kiche": "Ub'anik ri utz'aqatisaxik",
      "qeqchi": "Chan ru wan xtz'aqob'resinkil",
      "kaqchikel": "Rub'anik ri rutz'aqatisaxik"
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
      "en": "Compliant",
      "kiche": "Kekitz'aqatisaj",
      "qeqchi": "Neke'xtz'aqob'resi",
      "kaqchikel": "Nikitz'aqatisaj",
      "mam": "B'ant"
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
      "en": "Partial",
      "kiche": "Nik'aj",
      "qeqchi": "Ink'a' tz'aqal",
      "kaqchikel": "Nik'aj"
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
      "en": "In progress",
      "kiche": "Kab'an na",
      "qeqchi": "Yoo chi b'aanunk",
      "kaqchikel": "Nb'an na",
      "mam": "N-b'ant"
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
      "en": "Total institutions",
      "kiche": "Ronojel ri taq patanib'al",
      "qeqchi": "Chixjunil li rochoch k'anjel",
      "kaqchikel": "Ronojel ri taq rochoch samaj",
      "mam": "Kykyaqil ja te Kavil"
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
      "en": "Adoption of CRM good practices",
      "kiche": "Ukojik utzilaj taq b'anikil GRC",
      "qeqchi": "Chaab'il k'anjel re GRC",
      "kaqchikel": "Rokisaxik ütz taq b'anob'äl GRC"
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
      "en": "Advanced level",
      "kiche": "Naj k'o wi",
      "kaqchikel": "Näj k'o wi"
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
      "en": "Data verified by the CNC",
      "kiche": "Tzijol nik'om rumal ri CNC",
      "qeqchi": "Esil ilb'il xb'aan li CNC",
      "kaqchikel": "Rutzijol nik'on ruma ri CNC"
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
      "en": "Module indicators",
      "kiche": "Taq retal rech we k'olb'al ri'",
      "qeqchi": "Indicadores re li k'anjelob'aal",
      "kaqchikel": "Taq retal richin re k'ojlib'äl re'"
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
      "en": "The system",
      "kiche": "Ri chakub'al",
      "qeqchi": "Li k'anjel",
      "kaqchikel": "Ri samajib'äl"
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
      "en": "What does this system measure?",
      "kiche": "¿Jas kuk'ex we chakub'al ri'?",
      "qeqchi": "K'a'ru naxk'aak'ale li k'anjel a'in?",
      "kaqchikel": "¿Achike nuchüp re samajib'äl re'?"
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
      "en": "Learn exactly what the platform does and does not assess, keeping the methodology objective.",
      "kiche": "Chawetamaj jas kunik'oj xuquje' jas man kunik'oj taj ri plataforma, rech jikom ri ub'eyal.",
      "qeqchi": "Taanaw chi tz'aqal k'a'ru narilman ut k'a'ru ink'a' narilman sa' li plataforma, re naq tiik li rilb'al.",
      "kaqchikel": "Tawetamaj achike nunik'oj chuqa' achike man nunik'oj ta ri plataforma, richin jikïl ri rub'eyal."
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
      "en": "✅ What it DOES measure",
      "kiche": "✅ Ri KUNIK'OJ",
      "qeqchi": "✅ K'a'ru NARILMAN",
      "kaqchikel": "✅ Ri NUNIK'OJ"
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
      "en": "Each Executive Branch entity must complete the methodology internally, which consists of the",
      "kiche": "Chi jujunal ri patanib'al rech ri Organismo Ejecutivo rajawaxik kutz'aqatisaj ri ub'eyal chupam, ri are ri",
      "qeqchi": "Li junjunq chi rochoch k'anjel re li Organismo Ejecutivo tento tixb'aanu chixjunil li k'anjel sa' xyanq, a'an li",
      "kaqchikel": "Chikijununal ri rochoch samaj richin ri Organismo Ejecutivo k'atzinel nutz'aqatisaj ri rub'eyal chupam, ri are ri"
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
      "en": "identification, analysis and presentation",
      "kiche": "uriqik, unik'oxik xuquje' uk'utik",
      "qeqchi": "xtawb'al, rilb'al chi us ut xk'utb'al",
      "kaqchikel": "rilik, runik'oxik chuqa' ruk'utik"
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
      "en": "to the highest authority; the latter is what the National Commission against Corruption verifies.",
      "kiche": "chuwach ri nimalaj q'atb'al tzij; we k'isb'al ri' are kunik'oj ri Comisión Nacional contra la Corrupción.",
      "qeqchi": "chiru li xnimal awab'ej; a'in osoq' a'an li narilman xb'aan li Comisión Nacional contra la Corrupción.",
      "kaqchikel": "chuwäch ri nïm q'atöy tzij; re ruk'isib'äl re' are nunik'oj ri Comisión Nacional contra la Corrupción."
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
      "en": "🚫 What it does NOT measure",
      "kiche": "🚫 Ri MAN KUNIK'OJ TAJ",
      "qeqchi": "🚫 K'a'ru INK'A' NARILMAN",
      "kaqchikel": "🚫 Ri MAN NUNIK'OJ TA"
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
      "en": "The implementation of specific internal controls. Risk analysis documents are for each entity's internal use, to keep the process objective and avoid merely formal compliance exercises.",
      "kiche": "Ub'anik ri taq chajinik chupam ri patanib'al. Ri taq wuj rech unik'oxik ri k'ayewal xa rech ri patanib'al kakoj wi, rech kachajix ri jikomal rech ri chak xuquje' man xa ta kab'an rech kab'ix chi xtz'aqatisax.",
      "qeqchi": "Chan ru nake'k'anjelaman li controles sa' xyanq li rochoch k'anjel. Li hu re rilb'al li riesgos re xjunes li junjunq chi rochoch k'anjel, re naq tiik li k'anjel ut re naq moko xaq ta re xtz'aqob'resinkil li hu.",
      "kaqchikel": "Rub'anik ri taq chajinïk chupam ri rochoch samaj. Ri taq wuj richin runik'oxik ri k'ayewal xa richin ri rochoch samaj nokisäx wi, richin nichajïx ri jikomal richin ri samaj chuqa' man xa ta nb'an richin nib'ix chi xtz'aqatisäx."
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
      "en": "Process",
      "kiche": "Ub'eyal",
      "qeqchi": "Li b'e",
      "kaqchikel": "Rub'eyal"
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
      "en": "What does compliance mean?",
      "kiche": "¿Jas kel kub'ij utz'aqatisaxik?",
      "qeqchi": "K'a'ru naxye xtz'aqob'resinkil?",
      "kaqchikel": "¿Achike nub'ij rutz'aqatisaxik?"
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
      "en": "Three verified steps define compliance with the corruption risk management guideline.",
      "kiche": "Oxib' retal nik'om ri kakib'ij we kutz'aqatisaj ri lineamiento rech uq'atexik ri k'ayewal rech itzelal.",
      "qeqchi": "Oxib' b'e ilb'il li neke'xk'ut ma naxtz'aqob'resi li lineamiento re riesgos re elq'.",
      "kaqchikel": "Oxi' retal nik'on ri nikib'ij we nutz'aqatisaj ri lineamiento richin ruq'atexik ri k'ayewal richin itzelal."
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
      "en": "Risk identification",
      "kiche": "Uriqik ri k'ayewal",
      "qeqchi": "Xtawb'al li riesgos",
      "kaqchikel": "Rilik ri k'ayewal"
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
      "en": "A catalog of potential corruption events specific to the institution, by process and critical area.",
      "kiche": "Ub'anik jun cholajil rech ri taq itzelal ri kakwinik kab'antaj pa ri patanib'al, pa chi jujunal chak xuquje' pa ri taq k'olb'al k'o k'ayewal.",
      "qeqchi": "Xtz'iib'ankil li maak re elq' li naru te'k'ulmanq sa' li rochoch k'anjel, sa' li junjunq chi k'anjel ut sa' li na'ajej b'ar wan xnimal riesgo.",
      "kaqchikel": "Rub'anik jun cholajil richin ri taq itzelal ri nitikïr nib'anatäj pa ri rochoch samaj, pa chikijununal samaj chuqa' pa ri taq k'ojlib'äl k'o k'ayewal."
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
      "en": "Core step",
      "kiche": "Nimalaj retal",
      "qeqchi": "Xb'eenil b'e",
      "kaqchikel": "Nïm retal"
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
      "en": "Risk analysis",
      "kiche": "Unik'oxik ri k'ayewal",
      "qeqchi": "Rilb'al chi us li riesgos",
      "kaqchikel": "Runik'oxik ri k'ayewal"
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
      "en": "Assessment of the likelihood and impact of each identified risk to prioritize and focus mitigation efforts.",
      "kiche": "Unik'oxik we kakwinik kub'an chi jujunal ri k'ayewal xuquje' janipa ri uk'ayewal, rech kacha' jas nab'e kab'an rech kaq'atex.",
      "qeqchi": "Rilb'al jo' k'iha naru tixk'ulman ut jo' nim li xyajel li junjunq chi riesgo, re xnawb'al k'a'ru tento xb'een tab'aanumanq.",
      "kaqchikel": "Runik'oxik we nitikïr nub'än chikijununal ri k'ayewal chuqa' jarupe' ri ruk'ayewal, richin nicha' achike nab'ey nb'an richin niq'atëx."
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
      "en": "Prioritization",
      "kiche": "Ri nab'e",
      "qeqchi": "K'a'ru xb'een",
      "kaqchikel": "Ri nab'ey"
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
      "en": "Presentation to the highest authority",
      "kiche": "Uk'utik chuwach ri nimalaj q'atb'al tzij",
      "qeqchi": "Xk'utb'al chiru li xnimal awab'ej",
      "kaqchikel": "Ruk'utik chuwäch ri nïm q'atöy tzij"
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
      "en": "Formal validation before the institution's highest authority, verified by the CNC through documented minutes.",
      "kiche": "Uk'amik chuwach ri nimalaj q'atb'al tzij rech ri patanib'al, nik'om rumal ri CNC ruk' jun acta.",
      "qeqchi": "Xk'eeb'al xwankil xb'aan li xnimal awab'ej sa' li rochoch k'anjel, ilb'il xb'aan li CNC rik'in jun acta.",
      "kaqchikel": "Ruk'amik chuwäch ri nïm q'atöy tzij richin ri rochoch samaj, nik'on ruma ri CNC rik'in jun acta."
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
      "en": "Verified by the CNC",
      "kiche": "Nik'om rumal ri CNC",
      "qeqchi": "Ilb'il xb'aan li CNC",
      "kaqchikel": "Nik'on ruma ri CNC"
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
      "en": "Risk analysis documents are for each entity's internal use, to keep the process objective and avoid merely formal compliance exercises.",
      "kiche": "Ri taq wuj rech unik'oxik ri k'ayewal xa rech ri patanib'al kakoj wi, rech kachajix ri jikomal rech ri chak xuquje' man xa ta kab'an rech kab'ix chi xtz'aqatisax.",
      "qeqchi": "Li hu re rilb'al li riesgos re xjunes li junjunq chi rochoch k'anjel, re naq tiik li k'anjel ut re naq moko xaq ta re xtz'aqob'resinkil li hu.",
      "kaqchikel": "Ri taq wuj richin runik'oxik ri k'ayewal xa richin ri rochoch samaj nokisäx wi, richin nichajïx ri jikomal richin ri samaj chuqa' man xa ta nb'an richin nib'ix chi xtz'aqatisäx."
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
      "en": "Context",
      "kiche": "Ri k'o chi uxo'l",
      "qeqchi": "Xch'olob'ankil",
      "kaqchikel": "Ri k'o chi rij"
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
      "en": "Most frequent corruption risks",
      "kiche": "Ri taq k'ayewal rech itzelal ri kab'antaj jantaq",
      "qeqchi": "Li riesgos re elq' li k'iila sut nake'k'ulman",
      "kaqchikel": "Ri taq k'ayewal richin itzelal ri nb'anatäj jantape'"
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
      "en": "Corruption patterns identified by the CNC in the Executive Branch. Click \"See more\" for details.",
      "kiche": "Taq b'eyal rech itzelal xeriqitaj rumal ri CNC pa ri Organismo Ejecutivo. Chapitz'a' \"Nik'aj chik\" rech kawetamaj ronojel.",
      "qeqchi": "Chan ru nab'aanuman li elq' jo' xtaw li CNC sa' li Organismo Ejecutivo. Taach'e' \"Rilb'al chik\" re xnawb'al chi tz'aqal.",
      "kaqchikel": "Taq rub'eyal itzelal xe'ilitäj ruma ri CNC pa ri Organismo Ejecutivo. Tapitz'a' \"Ch'aqa' chik\" richin natamaj ronojel."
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
      "en": "These patterns are updated periodically based on reported acts of corruption and complaint trends.",
      "kiche": "We taq b'eyal ri' kak'ak'arisax jantaq rumal ri taq itzelal xq'alajisax xuquje' ri kib'e ri taq q'alajisanik.",
      "qeqchi": "A'in naak'ob'resiman rajlal jo' naxye li elq' yeeb'il ut chan ru yookeb' li yehok maak.",
      "kaqchikel": "Re taq rub'eyal re' nek'ak'a'risäx jantape' ruma ri taq itzelal xjikorisäx chuqa' ri kib'ey ri taq jikorisaxik."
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
      "en": "Indicators",
      "kiche": "Taq retal",
      "kaqchikel": "Taq retal"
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
      "en": "📊 Management data",
      "kiche": "📊 Ri tzijol",
      "qeqchi": "📊 Esil re li k'anjel",
      "kaqchikel": "📊 Ri rutzijol"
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
      "en": "Summary of the compliance status of the current cycle, verified against the current guideline.",
      "kiche": "Uch'utinik ri utz'aqatisaxik rech ri junab' kab'an kamik, nik'om jas ri lineamiento k'o kamik.",
      "qeqchi": "Chan ru wan xtz'aqob'resinkil sa' li chihab' a'in, ilb'il jo' naxye li lineamiento.",
      "kaqchikel": "Ruch'utinik ri rutz'aqatisaxik richin ri juna' nb'an wakami, nik'on achi'el ri lineamiento k'o wakami."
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
      "en": "Institution catalog",
      "kiche": "Ucholajil taq patanib'al",
      "qeqchi": "Xtz'iib'il li rochoch k'anjel",
      "kaqchikel": "Rucholajil taq rochoch samaj",
      "mam": "Catálogo te ja te Kavil"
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
      "en": "Corruption risk management compliance status by institution, sector and adoption level.",
      "kiche": "Utz'aqatisaxik ri uq'atexik ri k'ayewal rech itzelal pa chi jujunal patanib'al, sector xuquje' upaj.",
      "qeqchi": "Chan ru wan xtz'aqob'resinkil xk'anjelankil li riesgos re elq' rik'in rochoch k'anjel, sector ut nivel.",
      "kaqchikel": "Rutz'aqatisaxik ri ruq'atexik ri k'ayewal richin itzelal pa chikijununal rochoch samaj, sector chuqa' rupaj."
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
      "en": "\"Adoption of Corruption Risk Management (CRM) good practices\" and \"CGC findings verification\" are additional, non-mandatory indicators.",
      "kiche": "\"Ukojik utzilaj taq b'anikil rech Gestión de Riesgos de Corrupción GRC\" xuquje' \"Unik'oxik ri xuriq ri CGC\" are nik'aj chik taq retal ri man rajawaxik taj.",
      "kaqchikel": "\"Rokisaxik ütz taq b'anob'äl richin Gestión de Riesgos de Corrupción GRC\" chuqa' \"Runik'oxik ri xril ri CGC\" ch'aqa' chik taq retal ri man k'atzinel ta."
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
      "en": "Visualization",
      "kiche": "Rilik",
      "qeqchi": "Rilb'al",
      "kaqchikel": "Rutz'etik"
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
      "en": "📋 Compliance level by institution",
      "kiche": "📋 Upaj ri utz'aqatisaxik pa chi jujunal patanib'al",
      "qeqchi": "📋 Jo' k'iha naxtz'aqob'resi li junjunq chi rochoch k'anjel",
      "kaqchikel": "📋 Rupaj ri rutz'aqatisaxik pa chikijununal rochoch samaj"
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
      "en": "Compare compliance across years. Choose the chart type: bars, lines, areas or pie.",
      "kiche": "Chajunamaj ri utz'aqatisaxik chi kixo'l ri taq junab'. Chacha' uwach ri wachib'al: barras, líneas, áreas o pastel.",
      "qeqchi": "Taajuntaq'eeta xtz'aqob'resinkil sa' jalan jalanq chi chihab'. Taasik' ru li gráfico: barras, líneas, áreas malaj pastel.",
      "kaqchikel": "Tajunamaj ri rutz'aqatisaxik chi kikojol ri taq juna'. Tacha' ruwäch ri wachib'äl: barras, líneas, áreas o pastel."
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
      "en": "For bar/line/area charts: select up to 3 years and use the pagination. The pie chart shows the distribution for the first selected year.",
      "kiche": "Rech barras/líneas/áreas: chacha' k'a 3 junab' xuquje' chakoj ri taq uxaq. Rech pastel: kak'ut ri ujachik ri nab'e junab' xacha'.",
      "qeqchi": "Re li gráfico re barras/líneas/áreas: taasik' toj 3 chihab' ut taaroksi li páginas. Re li gráfico re pastel: nak'utun li xb'een chihab' xasik'.",
      "kaqchikel": "Richin barras/líneas/áreas: tacha' k'a 3 juna' chuqa' tawokisaj ri taq ruxaq. Richin pastel: nk'ut rujachik ri nab'ey juna' xacha'."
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
      "en": "Methodology",
      "kiche": "Ub'eyal",
      "qeqchi": "Chan ru nak'anjelak",
      "kaqchikel": "Rub'eyal"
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
      "en": "Technical approach",
      "kiche": "Ub'eyal ri chak",
      "qeqchi": "Xk'anjelankil",
      "kaqchikel": "Rub'eyal ri samaj"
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
      "en": "The CNC verifies the presentation to the highest authority without disclosing sensitive analytical content, ensuring objectivity and methodological rigor.",
      "kiche": "Ri CNC kunik'oj ri uk'utik chuwach ri nimalaj q'atb'al tzij man kuq'alajisaj ta ri tzijol k'o uk'ayewal, rech jikom xuquje' kow ri ub'eyal.",
      "qeqchi": "Li CNC naril naq xk'utman chiru li xnimal awab'ej chi ink'a' naxq'axtesi li esil li tento muqmu, re naq tiik ut kaw li k'anjel.",
      "kaqchikel": "Ri CNC nunik'oj ruk'utik chuwäch ri nïm q'atöy tzij man nuq'alajisaj ta ri rutzijol k'o ruk'ayewal, richin jikïl chuqa' ko ri rub'eyal."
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
      "en": "Current guideline",
      "kiche": "Lineamiento k'o kamik",
      "qeqchi": "Lineamiento anaqwan",
      "kaqchikel": "Lineamiento k'o wakami"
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
      "en": "Updated regulatory framework for corruption risk management in the Executive Branch.",
      "kiche": "Taq pixab' k'ak'arisam rech uq'atexik ri k'ayewal rech itzelal pa ri Organismo Ejecutivo.",
      "qeqchi": "Chaq'rab' ak' re xk'anjelankil li riesgos re elq' sa' li Organismo Ejecutivo.",
      "kaqchikel": "Taq pixa' k'ak'a'risan richin ruq'atexik ri k'ayewal richin itzelal pa ri Organismo Ejecutivo."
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
      "en": "Methodological guide",
      "kiche": "Wuj rech ub'eyal",
      "qeqchi": "Guía re li k'anjel",
      "kaqchikel": "Wuj richin rub'eyal"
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
      "en": "Technical document to identify, analyze and prioritize risks with verifiable criteria.",
      "kiche": "Wuj rech kariqitaj, kanik'ox xuquje' kacha' ri nab'e taq k'ayewal ruk' criterios ri kakwinik kanik'ox.",
      "qeqchi": "Hu re xtawb'al, rilb'al ut xk'eeb'al sa' xk'ojob'ankil li riesgos rik'in criterios li naru nake'ilman.",
      "kaqchikel": "Wuj richin nilitäj, ninik'öx chuqa' nicha' ri nab'ey taq k'ayewal rik'in criterios ri nitikïr ninik'öx."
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
      "en": "CNC verification",
      "kiche": "Unik'oxik rumal ri CNC",
      "qeqchi": "Rilb'al xb'aan li CNC",
      "kaqchikel": "Runik'oxik ruma ri CNC"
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
      "en": "The CNC validates, through minutes, the formal presentation to the institution's highest authority.",
      "kiche": "Ri CNC kunik'oj ruk' taq acta ri uk'utik chuwach ri nimalaj q'atb'al tzij rech ri patanib'al.",
      "qeqchi": "Li CNC naxk'e xwankil rik'in actas naq xk'utman chiru li xnimal awab'ej sa' li rochoch k'anjel.",
      "kaqchikel": "Ri CNC nunik'oj rik'in taq acta ruk'utik chuwäch ri nïm q'atöy tzij richin ri rochoch samaj."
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
      "en": "Corruption patterns",
      "kiche": "Taq b'eyal rech itzelal",
      "qeqchi": "Chan ru nab'aanuman li elq'",
      "kaqchikel": "Taq rub'eyal itzelal"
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
      "en": "Analysis of historical complaint data to produce early warnings and trends.",
      "kiche": "Unik'oxik ri ojer taq q'alajisanik rech kel nab'e taq retal xuquje' kilitaj ri kib'e.",
      "qeqchi": "Rilb'al li esil re li yehok maak xnume' re xk'eeb'al eetalil sa' xhoonalil ut xnawb'al chan ru yoo.",
      "kaqchikel": "Runik'oxik ri ojer taq jikorisaxik richin yel nab'ey taq retal chuqa' nitz'et ri kib'ey."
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
      "en": "\"We publish corruption risk management compliance and explain the method.\"",
      "kiche": "\"Kaqaq'alajisaj ri utz'aqatisaxik ri uq'atexik ri k'ayewal rech itzelal xuquje' kaqab'ij ri ub'eyal.\"",
      "qeqchi": "\"Naqaq'axtesi chiru tenamit xtz'aqob'resinkil xk'anjelankil li riesgos re elq' ut naqach'olob' chan ru nab'aanuman.\"",
      "kaqchikel": "\"Niqaq'alajisaj rutz'aqatisaxik ri ruq'atexik ri k'ayewal richin itzelal chuqa' niqab'ij ri rub'eyal.\""
     }
    },
    {
     "clave": "footer.brand_phrase",
     "seccion": "footer",
     "etiqueta": "Descripción del pie de página",
     "descripcion": "Párrafo debajo de los logotipos en la primera columna del pie de página.",
     "porDefecto": "Donde hay vigilancia, hay menos corrupción. La integridad del Organismo Ejecutivo empieza con una denuncia bien canalizada.",
     "maximo": 300,
     "multilinea": true,
     "espacio": "comun",
     "traducciones": {
      "en": "Where there is oversight, there is less corruption. Integrity in the Executive Branch starts with a well-channelled complaint.",
      "kiche": "Jawi' k'o chajinik, xa jub'iq ri itzelal. Ri jikomal pa ri Organismo Ejecutivo kamajtaj ruk' jun q'alajisanik ri utz ub'e.",
      "qeqchi": "B'ar wan li k'aak'alenk, ch'inaq li elq'. Li tiikilal sa' li Organismo Ejecutivo naxtikib' rik'in jun yehok maak chaab'il k'ameb'il.",
      "kaqchikel": "Akuchi' k'o chajinïk, jub'a' ri itzelal. Ri jikomal pa ri Organismo Ejecutivo nitikir rik'in jun jikorisaxik ri ütz rub'ey."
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
      "en": "Report irregularities",
      "kiche": "Chaq'alajisaj ri sachoj",
      "qeqchi": "Yehok re li maak",
      "kaqchikel": "Tajikorisaj ri sachoj",
      "mam": "Xpakyab'il ti'j myaw ba'n"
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
      "en": "Explore data",
      "kiche": "Chatz'eta' ri tzijol",
      "qeqchi": "Sik'ok esil",
      "kaqchikel": "Tikanöx rutzijol",
      "mam": "Kano'n tqanil",
      "tzutujil": "Kanoj datos"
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
      "en": "Access information",
      "kiche": "Chatok pa ri tzijol",
      "qeqchi": "Okenk sa' li esil",
      "kaqchikel": "Katok pa ri rutzijol",
      "mam": "Ka'yin tqanil"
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
     "clave": "footer.col5_title",
     "seccion": "footer",
     "etiqueta": "Pie de página — Título de contacto",
     "descripcion": "Encabezado de la columna de contacto y redes sociales.",
     "porDefecto": "Contacto",
     "maximo": 60,
     "multilinea": false,
     "espacio": "comun",
     "traducciones": {
      "en": "Contact",
      "kiche": "Kojach'ab'ej",
      "kaqchikel": "Tojach'ab'ej"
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
      "en": "© Government of Guatemala 2025. Committed to public integrity.",
      "kiche": "© Gobierno de Guatemala 2025. Kaqaya' qib' rech ri jikomal pa ri patanijik chi kech ri winaq.",
      "qeqchi": "© Gobierno de Guatemala 2025. Xqakuy qib' chirix li tiikilal sa' li k'anjel chiru tenamit.",
      "kaqchikel": "© Gobierno de Guatemala 2025. Niqaya' qi' richin ri jikomal pa ri samaj richin ri winaqi'."
     }
    }
   ]
  }
 }
} /* FIN */;
