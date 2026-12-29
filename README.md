# FIBRAZO Forms · v0.8.14

Centro interno de formularios, relevamientos y resultados de FIBRAZO.

## Arquitectura

- **Forms** administra formularios, usuarios, permisos, respuestas originales, evidencias y seguridad.
- **Maestro Territorial Central** es el router geográfico único para ciudad/municipio y para seleccionar el archivo territorial de cada ciudad.
- **Bases territoriales por ciudad** contienen las capas canónicas de barrio, estrato, troncal y límite municipal.
- **Competencia** conserva la fuente maestra de operadores, ISP y presencia competitiva.
- Los **proyectos ciudad** pueden recibir resultados procesados cuando corresponde, sin reemplazar la respuesta original guardada en Forms.

La respuesta enviada por el usuario se conserva en `RESP_*`. El enriquecimiento territorial se registra en columnas independientes con estado, asignación exacta, polígono cercano y distancia.

## Fuente de verdad de las preguntas

Mientras no exista un editor/builder de preguntas en Administración, la configuración productiva de preguntas vive en:

`forms-config.js`

La hoja `PREGUNTAS` de Google Sheets se conserva como referencia histórica/documental y **no modifica el formulario productivo**.

## Formularios activos

- **Churn** — visitas a clientes que dejaron de recargar.
- **Exploración virtual** — Street View, infraestructura, operadores/ISP y enriquecimiento territorial por coordenadas.
- **Exploración presencial** — GPS, infraestructura, operadores/ISP y evidencia fotográfica.

## Geografía · Motor territorial v3.2

El enriquecimiento automático sigue una regla única:

- **DENTRO**: asigna el polígono exacto.
- **FUERA**: no asigna; informa el polígono canónico más cercano y la distancia al borde.
- **SIN_CAPA**: no existe una capa disponible.
- **SIN_CAPA_CANONICA**: existen datos, pero ninguno está habilitado como canónico.

La proximidad es contextual y nunca sustituye una pertenencia exacta.

El frontend consulta `/api/exploration`, y el backend vuelve a resolver la geografía al guardar la respuesta. De esta manera una respuesta offline o manipulada en el navegador no puede reemplazar el resultado territorial del servidor.

La integración usa:
- Maestro Central: `01_CIUDADES`.
- Archivo territorial seleccionado por el Maestro.
- `11_POLIGONOS_CIUDAD` para el ámbito municipal.
- `02_BARRIOS`, `03_ESTRATOS` y `04_TRONCALES` únicamente con `Preferida_Analisis=TRUE` y calidad oficial/validada cuando existe ese campo.

Las capas históricas o candidatas no se presentan como asignaciones automáticas.

## Trazabilidad de respuestas

`RESP_EXPLORACION` conserva las columnas históricas y agrega desde `AK`:
- versión territorial;
- ID de ciudad/catálogo y archivo territorial;
- estado, asignado, cercano y distancia para ciudad;
- estado, asignado, cercano y distancia para barrio;
- estado, asignado, cercano y distancia para estrato;
- estado, asignado, cercano y distancia para troncal.

El proyecto operativo **Bucaramanga-Exploración** se conserva como destino de sincronización para puntos AMB, pero ya no actúa como fuente geográfica.

## Datos y evidencias

- Respuestas: Google Sheets `FIBRAZO Forms - Base de datos`.
- Fotos: Google Drive.
- Máximo configurable: hasta 3 fotos por respuesta.
- Las respuestas offline se almacenan temporalmente en el dispositivo y se sincronizan al recuperar conexión.

## Acceso y seguridad

La configuración se administra desde **Administrar**.

Permisos:
- **Ver**: puede abrir el formulario.
- **Editar configuración**: puede cambiar estado, experiencia y evidencia; no modifica preguntas.
- **Permisos**: puede administrar accesos/publicación.
- **Base**: puede abrir la hoja de respuestas.

Los modos de acceso son `PRIVADO`, `CORREOS`, `DOMINIO` y `PUBLICO`.

## PWA y sesión

- PWA instalable con service worker.
- Cola offline persistente en IndexedDB.
- Firebase usa persistencia local.
- Ante fallas transitorias de red, puede reutilizar permisos previamente validados en el dispositivo durante un período acotado.

## Producción

Vercel: https://fibrazo-forms.vercel.app/

Versión: **0.8.14**

## Flujos

El mapa maestro se mantiene en:

`docs/FIBRAZO_Forms_Flujos.drawio`


## QA preventivo — 14/10/2026 (no publicado en producción)
- Motor territorial v3.3 en rama QA: pertenencia exacta prioritaria; municipio cercano <=20 km, barrio/estrato <=5 km, troncal <=10 km; fallo de fuentes registrado y FUERA_COBERTURA sin suposiciones. Caché V2 con expiración de cinco minutos.
- Dashboard pendientes: GET /api/pending autenticado, única fuente FIBRAZO Forms - Automatizaciones y control / PENDIENTES; servidor 90 s, cliente 120 s; activos se cuentan, pausados se distinguen, cerrados se excluyen. Sin escrituras de estado ni fallback falso. Requiere validación E2E de permisos y lectura de cuenta de servicio.
- Cambios trazados en FO-CHG-030 (capas), FO-CHG-031 (territorial) y FO-CHG-032 (pendientes); documentación ampliada en docs/FLOW_SYNC.md y docs/brand-compliance-audit.md.


### FO-CHG-033 — Panel Capas compactado, estratos predeterminados y controles fijos (15/10/2026)
En QA, Estratos se inicia con 1, 2 y 3 seleccionados (estrato 0 no figura en las opciones). Se oculta el control Leaflet +/− preservando zoom por gestos. El panel se ancla arriba a la izquierda; abierto se cierra con «−» y contraído solo muestra «☰» para abrir. Se elimina arrastre del panel; Barrios/Estratos se representan como listas desplegables compactas con indicador, sin divisores repetidos, manteniendo búsqueda y selección múltiple. Cambios: map-v01.js, map-controls-ui.js, styles.css, index.html y service-worker.js. Solo rama feat/forms-map-qa-20261013; quedan pruebas visuales desktop/móvil y confirmación de publicación Preview READY; producción no tocada.


### FO-CHG-036 — Herramientas, filtros y Troncales (15/10/2026)
- UX QA: lupa se desplaza a la derecha del panel cuando está abierto y queda junto a la hamburguesa cuando se cierra; Mi ubicación se sitúa abajo a la derecha para no tapar botones superiores; los controles de recorrido se identifican en su menú desplegable.
- Cabeceras de Barrios, Estratos y Troncales: control ocular accesible con ojo tachado para «Ocultar todo» (si hay selecciones) y abierto para «Mostrar todo» (si no hay ninguna). Se conservan casillas y búsquedas independientes; un botón por capa, sin repetir «Limpiar».
- El selector de ciudad consulta /api/map-city-catalog con permisos de dashboard y enumera los Municipios_Ambito de las filas ACTIVAS del catálogo corporativo 01_CIUDADES (no solo ciudades con puntos en pantalla). Tipo de formulario, operadores y usuarios quedan condicionados por la selección de ciudad y se presentan como desplegables compactos.
- La capa Troncales cuenta con soporte de API para 04_TRONCALES y líneas WKT; su selector informa «Sin troncales registradas» porque en la fecha de revisión 04_TRONCALES tenía encabezados pero cero filas. No se simulan trazados.
- Las geometrías actualmente servidas por /api/map-polygons son del maestro territorial de Bucaramanga; al seleccionar otras ciudades aparece una advertencia de cobertura, sin asumir disponibilidad nacional de barrios/estratos/troncales. No modificar la fuente geográfica ni reportar capa vacía como error de puntos.
- QA pendiente: validar desplazamiento en móvil/escritorio, controles GPS/recorrido, lectura API con usuario autorizado, casillas y los estados de ojo, todas las ciudades de catálogo, condiciones por ciudad, ausencia de troncales, y visualizar geodatos reales cuando Ingeniería cargue troncales. Rama feat/forms-map-qa-20261013, sin producción.


## PROTOCOLO DE CONTINUIDAD ENTRE CHATS — FIBRAZO Forms (15/10/2026)

Objetivo: prevenir pérdida de contexto, lentitud y reconstrucción innecesaria del trabajo de FIBRAZO Forms al utilizar conversaciones extensas.

Al comenzar un chat nuevo del proyecto: (1) revisar documentación general, README, CHANGELOG/registro de cambios y hoja PENDIENTES, así como la última rama y entorno QA; (2) recuperar el último resumen de continuidad o decisiones pertinentes disponibles; (3) hacer una evaluación cualitativa del volumen y complejidad del chat actual y comunicar si conviene continuar o migrar.

Clasificación orientativa: BAJA, MEDIA, ALTA o MUY ALTA. No implica acceso a un medidor real, porcentaje de tokens/contexto restante, consumo de memoria o rendimiento de la plataforma. No inventar porcentajes ni afirmar que se controla automáticamente en segundo plano. Evaluar por extensión acumulada, número de tareas y cambios, archivos, capturas, consultas a herramientas, riesgo de perder decisiones y señales de latencia observadas; sin medición directa, reconocer incertidumbre.

En carga BAJA/MEDIA, continuar. En ALTA, recomendar preparar traspaso al cerrar la tarea actual. En MUY ALTA, recomendar un nuevo chat y preparar inmediatamente un resumen verificable. Avisar proactivamente cuando el volumen sea significativo durante el trabajo, sin interrumpir innecesariamente tareas críticas.

Resumen mínimo de traspaso: nombre y objetivo del proyecto, estado exacto y fecha de revisión, decisiones aprobadas, cambios efectivamente aplicados versus propuestas o pruebas pendientes, enlaces oficiales QA y producción, rama/commits relevantes, documentación maestra, Changelog y tickets/pendientes con IDs, dependencias, próximos pasos y precauciones. No confundir READY con QA funcional validado ni decir que producción cambió si solo se actualizó la rama de prueba. Priorizar referencias corporativas y verificar su estado actual.

Esta es una instrucción operativa documentada para futuras conversaciones del proyecto, no una función automática de medición de contexto o notificación autónoma. En el nuevo chat corresponde consultar este protocolo y aplicarlo.


### FO-CHG-037 — Alineación visual corporativa y contraste (15/10/2026)
La guía de estilo FIBRAZO establece verde #43FFA5, negro #000000, gris #58595B, Montserrat para comunicaciones y Poppins en tablas. Se adapta el tratamiento de superficies del Dashboard de Impacto Social a un sistema oscuro de alto contraste: superficies opacas y diferenciadas (#0B110F, #101B15, #14231B, #172820), texto principal blanco, bordes discretos, campos claramente distinguibles y color de marca como acento. La guía de marca documental no define tokens exactos de interfaz; estos fondos son adaptaciones de UI y no nuevos colores oficiales.
Impacto Social: rama independiente feat/brand-solid-contrast-20261015, sin modificar GitHub Pages productivo. Forms: rama feat/forms-map-qa-20261013, estilos de todas las superficies comunes, formularios, filtros, tablas y ventanas emergentes del mapa; se mantienen estados de alerta, leyendas geográficas y colores semánticos cuando su función lo exige. No se modifican datos ni reglas de negocio. Pendiente de aprobación: inspección real en escritorio/móvil, estados de inputs y modales, leyendas/contrastes de gráficos, contraste AA, PWA y login antes de producción.


## Cierre documental y traspaso — FO-CHG-038/039 (15/10/2026)
**FO-CHG-038 — Jerarquía visual de fondos (QA):** grandes paneles y encabezados conservan verde oscuro sólido (#101B15); controles pequeños, filas, tarjetas y acordeones internos, campos y popups del mapa adoptan oscuro sólido (#090F0C) con texto blanco. Cambios en brand-alignment.css, index.html y service-worker.js. Sin cambios de negocio ni producción.
**FO-CHG-039 — Controles del mapa (QA):** referencia con superficies oscuras y letras blancas; menú de iniciar/limpiar/seguir recorrido presentado verticalmente; listados de filtros con casillas como las capas; Barrios y Estratos sin marcos internos decorativos, menos márgenes y sin puntos verdes en el listado de barrios. Cambios en map-controls-ui.js, brand-alignment.css, index.html y service-worker.js.
**Validación pendiente:** el código y el registro corporativo están actualizados, pero hace falta comprobar en navegador la compilación más reciente de QA, la legibilidad y funcionalidad en escritorio/móvil, GPS/recorrido, selectores múltiples, capas y modos de mapa. No afirmar que la última revisión se ve en el enlace QA hasta que el alias apunte a un despliegue READY con los cambios; producción sigue sin autorización.
**Continuidad:** seguir el PROTOCOLO DE CONTINUIDAD ENTRE CHATS de README; consultar FO-CHG-030 a 039 y FO-PEN-013 a 016; usar rama feat/forms-map-qa-20261013, el Manual corporativo y el Changelog como fuente de verdad; no repetir trabajos ya cerrados.


### FO-CHG-047 · Piloto QA de disolución de estratos (16/10/2026)
- Se habilita **solo en la rama QA**, con casilla «Prueba QA: unificar polígonos por estrato» en los controles de Estratos; desactivada por defecto. No modifica el maestro territorial `03_ESTRATOS`, ni la clasificación de puntos, ni producción.
- La API `/api/map-polygons?mode=geometry&layer=estratos&qaDissolve=1` usa `polygon-clipping` para una unión topológica por valor de estrato en las geometrías efectivamente recibidas para la vista; ante fallas de unión, retorna las entidades originales de ese estrato.
- El estado visual indica cantidad de geometrías originales y optimizadas y advierte si la vista está incompleta por el límite/muestreo existente (650 con una ciudad). Reducir objetos de dibujo **no garantiza disminuir vértices transferidos ni completar zonas omitidas**. Las superficies separadas permanecen como componentes de una multiparte.
- **No se aplican buffers, cierres de huecos ni tolerancias**. Un espacio real sin cobertura sigue sin estrato; la corrección de asignación de puntos próximos a límites debe estudiarse como cambio independiente sobre el motor territorial, con distancia máxima, mismo estrato a ambos lados, exclusión de superposiciones y pruebas de precisión.
- QA pendiente: despliegue Vercel READY y pruebas autorizadas con geometrías reales, medición de tiempos/peso GeoJSON/vértices, comparación original/optimizada a diferentes zooms, geometría válida y controles de selección. Mantener desactivado si da errores o hay truncamiento significativo.


### FO-CHG-049 · Mapa estratos Neiva, Villavicencio e Ibagué (16/10/2026, QA)
- Fuentes: KMZ por ciudad, paquetes originales SHP y polígonos disueltos por estrato (EPSG:4326), conservados en la unidad compartida Growth / Exploracion, archivo `ESTRATOS_Neiva_Villavicencio_Ibague_QA_2026-10-16.zip`, ID `1iLbZP5F-xJB2DRbXTDM9Mu5IoxvvRmro`. Conteos: Neiva 4.021; Villavicencio 5.065; Ibagué 4.578. Estratos 1/2/3.
- Catálogo corporativo `01_CIUDADES`: NVA, VVC e IBG en estado `QA_ESTRATOS`, habilitados para **selección de ciudad únicamente en el mapa QA**, no en producción. El estado de Estratos es `QA_CAPA_ESTRATOS_GEOMETRIA`, **no** significa clasificación territorial canónica.
- Una planilla territorial por carpeta de ciudad: `RESUMEN_ESTRATOS` (cantidades, bbox y vínculo a artefacto completo); `03_ESTRATOS` con encabezado canónico sin las filas WKT todavía; `02_BARRIOS`, `04_TRONCALES` y `11_POLIGONOS_CIUDAD` reservadas sin datos. Las geometrías completas están en SHP/GeoJSON, **no** en las hojas de resumen.
- Adapter QA `api/_estratos-precalc.js`: usa `adm-zip` para leer de Drive el GeoJSON previamente disuelto, filtra los componentes multipolígono por intersección de bbox y entrega los visibles con compresión gzip; sin muestreo truncado. Ruta `/api/map-polygons` respeta autenticación y permisos. `qaDissolve` sigue siendo el experimento de Bucaramanga; estas tres ciudades presentan la capa precalculada por defecto.
- Mapa: al seleccionar Neiva, Villavicencio o Ibagué sin puntos registrados, centra su extensión y actualiza cabecera y botón «Ver ciudad». No cambia reglas de puntos/territorial ni producción.
- **Límite**: el router de asignación de municipio/barrio/estrato/troncal a puntos aún no dispone de las filas originales WKT ni polígonos municipales en las planillas nuevas. No afirmar precisión o cobertura canónica; requiere validación adicional antes del trabajo de campo.
- Pendiente: confirmar despliegue Vercel READY; E2E autenticado con cuenta de servicio sobre ZIP; comparar respuesta/index/zoom/pan, métricas transferencia y el estado del control QA en móvil/escritorio. No publicar producción sin autorización.


### FO-CHG-050 · Cobertura completa de estratos de Bucaramanga y recarga QA (17/10/2026)
- Diagnóstico: API anterior dibujaba una muestra espacial de hasta 650 de los polígonos visibles de Bucaramanga, creando huecos artificiales. La disolución previa se aplicaba **después** del muestreo y, por lo tanto, no podía recuperar los omitidos. Neiva/Villavicencio/Ibagué no tienen ese problema porque consultan multipolígonos precalculados.
- Solución de transporte (rama QA): `/api/map-polygons?layer=estratos&fullCoverage=1&page=N` permite recorrer todos los polígonos visibles de Bucaramanga en lotes de hasta 300 sin muestreo. El frontend pide hasta tres lotes en paralelo, los agrega y dibuja el resultado completo; durante la recarga preserva lo que ya estaba en pantalla. Se admite un máximo defensivo de 40 páginas por vista; la fuente actual de 9.570 polígonos cabe en 32 páginas como máximo.
- Modo unificado QA: usa `polygon-clipping` para disolver polígonos contiguos del mismo estrato **dentro de cada lote**. Esto reduce objetos visuales, pero todavía no equivale a un SHP consolidado completo sin fronteras entre lotes. Las geometrías no se expanden y los pequeños huecos reales permanecen. No se modifica ni se sustituye el maestro de Bucaramanga ni la clasificación de puntos.
- UI: botón permanente `Unificar estratos (QA)` en la cabecera del mapa, a la derecha de `Actualizar`; al seleccionar Bucaramanga activa por defecto la comparación optimizada y permite volver a la vista original completa. En Neiva/Villavicencio/Ibagué indica que los estratos precalculados ya están unificados.
- `Actualizar`: reconsulta puntos y capas visibles, invalida la caché del cliente, añade identificador de recarga a las peticiones y fuerza recarga de metadatos del servidor para los índices; mantiene las capas renderizadas hasta recibir sustitutos y muestra estado de progreso.
- Validaciones de código: sintaxis JS (map-v01 y map-polygons), ID único del nuevo control, paginación y caché. Pendiente QA autenticada, medición de latencia/errores, comparación visual de zoom/pan y verificación de despliegue Vercel READY antes de promover cambios. `main` y producción **no modificados**.
- Mejora definitiva posterior sugerida: disolución completa **offline** de la fuente de 9.570 geometrías de Bucaramanga, derivado versionado y servicio por teselas o ventanas. Paginar completa cobertura resuelve el muestreo pero puede aumentar solicitudes y coste de dibujo respecto a la capa ya precalculada de las otras ciudades.


### FO-CHG-051 · QA: botón de unión visible en mapa fullscreen (17/10/2026)
- Causa del control invisible: el botón `mapQaOptimizeToolbar` estaba ubicado en la cabecera externa del mapa, mientras que la vista fullscreen usa exclusivamente la barra interna `.map-quick-actions`. Además, `map-controls-ui.js` oculta explícitamente algunos botones de cabecera.
- Se incorpora `mapQuickEstratoUnion` en la barra realmente visible, junto a «Satélite» y «Actualizar», conectado al único estado `qaDissolveEstratos` y al checkbox `mapEstratoOptimizePilot`. Se muestra solo cuando el selector contiene una única ciudad del AMB (Bucaramanga, Floridablanca, Girón o Piedecuesta); informa activo/inactivo con `aria-pressed`.
- El piloto arranca en modo **original, sin unión activada por defecto**, para poder comparar con la unión QA por lotes tras pulsar el botón. En otras ciudades la visualización ya está precalculada y unificada; no se presenta una comparación falsa.
- Alcance de rendimiento: una disolución por página de respuesta no elimina las solicitudes al maestro ni reduce necesariamente el total de vértices; la mejora definitiva requiere un derivado completo precalculado, simplificado por zoom y versionado. No usar el número de objetos finales como única métrica: medir bytes, vértices, tiempo API y tiempo de dibujo.
- Código, sintaxis, unicidad de botón, binding y caché de cliente comprobados; pendientes publicación READY y prueba funcional visual autenticada.


### FO-CHG-052 · Capa AMB disuelta offline, entregada por separado (17/10/2026 · QA)
- Se exportó el maestro territorial **corporativo** `FIBRAZO_Territorial_Bucaramanga_AMB / 03_ESTRATOS`, 9.570 filas de origen, sin alterar ese Sheet. **6.901** filas poseen estrato clasificado (1 a 6), **2.669** son «Sin información» y no forman parte de la capa cromática. Una geometría clasificada inválida (`BGFP_POL_06206`, estrato 4, Floridablanca) se reparó topológicamente con `make_valid`; no se rellenaron vacíos.
- Dissolve exacto por **municipio y estrato** y tres niveles visuales: `full` (sin simplificación), `medio` (tolerancia aprox. 1,5×10^-5°), `general` (4×10^-5°). Los niveles reducido y medio son solo para render, nunca para clasificación de puntos; pequeñas diferencias de área por simplificación son esperables. La unión global por estrato produciría 6.808 componentes, pero la versión realmente publicada, separada por municipio, conserva **6.877 componentes** (Bucaramanga 3.923, Floridablanca 1.270, Girón 893 y Piedecuesta 791). La reducción geométrica física es pequeña; se transfieren como máximo seis objetos GeoJSON multiparte por municipio y se evitan miles de consultas al maestro.
- Derivado archivado en **unidad compartida Growth / Exploracion**: [FIBRAZO_AMB_estratos_precalculados_por_municipio_QA_20261017.zip](https://drive.google.com/file/d/11T-x0QBB9W1GYUf0AaAvB9f5yvsLIGfJ/view), ID `11T-x0QBB9W1GYUf0AaAvB9f5yvsLIGfJ`. Archivo ZIP comprueba capas `AMB/<ciudad>/<nivel>.geojson`, manifiesto con hash SHA-256 y cantidades. Versión anterior agregada en un solo mapa también archivada solo como copia QA.
- La rama `feat/forms-map-qa-20261013` añade `api/_estratos-amb-precalc.js`. Únicamente si `layer=estratos`, hay una ciudad del AMB seleccionada y `qaDissolve=1`, `/api/map-polygons` consulta el ZIP precomputado, **sin leer las 9.570 filas del Sheet ni disolver geometrías por solicitud**. Autenticación y autorización de dashboard permanecen. Se filtran componentes por bbox y estratos seleccionados y se comprime GeoJSON con gzip, cacheando ZIP y datos por 10 minutos por instancia. A zoom ≥15 usa `full`, a 13–14 `medio`, a 11–12 `general`.
- La opción «Estratos unidos (QA)» en la barra flotante superior derecha activa esta nueva ruta. Apagarla mantiene el modo original paginado sin muestreo, para comparación. El modo no modifica la interpretación territorial de puntos y no afecta producción.
- Medidas offline (una ciudad, seis estratos, pantalla potencialmente completa): Bucaramanga `full` 2,34 MB JSON / ~739 KB gzip; `medio` 1,05 MB / ~340 KB gzip; `general` 861 KB / ~276 KB gzip. No equivalen a benchmarks reales de latencia: medir en navegador, ya que conservar miles de partes renderizadas todavía puede ralentizar Leaflet.
- Pendiente: Vercel READY para último commit; QA autenticada con cuenta de servicio, lectura de ZIP nuevo y respuesta 200 de `index`/geometría; alternar con original y visualizar 1–6 estratos y zoom/pan, evaluar latencia y rendering; documentar hallazgos. Ningún despliegue a `main`/producción sin aprobación.


### FO-CHG-053 · Estratos sin clasificación excluidos del procesamiento (17/10/2026)
- El maestro `FIBRAZO_Territorial_Bucaramanga_AMB / 03_ESTRATOS` conserva íntegros sus 9.570 registros (6.901 estratos 1–6 y 2.669 «Sin información»). No se borró ni alteró ningún registro.
- La capa AMB precalculada de Growth **ya excluía** los 2.669 sin clasificación. Además, la carga original en `api/map-polygons.js` ahora descarta filas cuyo estrato no es exactamente 1–6 antes de indexarlas por límites o solicitar su WKT, tanto para la vista original como para el índice.
- Como la hoja sigue siendo la fuente de la vista original, `loadMeta` aún lee sus columnas de metadatos en bloque para localizar las filas; excluirlas de la red por completo requeriría usar un índice territorial derivado o una consulta materializada. La vista **unificada precalculada** no carga esos metadatos en cada solicitud.
- No se puede convertir áreas **separadas** de un estrato en un Polygon geométricamente conectado sin inventar corredores o rellenar áreas de otras categorías. El formato MultiPolygon ya agrupa partes desconectadas en un único Feature por estrato/municipio (hasta 24 Features en todo el AMB) sin alterar límites; siguen existiendo 6.877 componentes y muchos vértices para Leaflet.
- Optimización posterior para QA: teselas vectoriales por zoom con simplificación y geometrías recortadas por zona; evaluar rendimiento por bytes, vértices y renderizado, no solo Features. No modificar clasificación territorial canónica ni producción.


### FO-CHG-054 · Prueba comparativa con MultiPolygon completo, sin filtro por viewport (17/10/2026 · QA)
- Pedido: **antes de intentar teselas o recorte geográfico**, utilizar solo las geometrías multiparte ya disueltas, completas, en lugar de volver a pedirlas por cada zona visible. Se conserva el original como control de comparación.
- Conteos verificados del manifiesto del derivado Growth `FIBRAZO_AMB_estratos_precalculados_por_municipio_QA_20261017.zip` (ID `11T-x0QBB9W1GYUf0AaAvB9f5yvsLIGfJ`):
  - Bucaramanga 1: **348** originales → **344** componentes → **1 Feature MultiPolygon**; 2: **774** → **774** → **1**; 3: **1.251** → **1.249** → **1**. Total 1–3: **2.373** originales → **2.367** componentes → **3 Features**.
  - AMB 1: **661** originales → **650** componentes → **4 Features**; 2: **1.796** → **1.792** → **4**; 3: **2.475** → **2.470** → **4**. Total 1–3: **4.932** originales → **4.912** componentes → **12 Features**. Cada municipio se mantiene separado para no mezclar sus límites.
- Backend QA `api/_estratos-amb-precalc.js`: devuelve íntegro el `full.geojson` de la ciudad/estratos seleccionados, una Feature MultiPolygon por estrato, **sin filtrar componentes por bbox ni simplificar por zoom**. Evita calcular bboxes de cada parte y reconstruir las coordenadas; realiza unión cero veces durante la consulta.
- Cliente QA `map-v01.js`: en el AMB, el modo `Estratos unidos (QA)` es ahora el inicial, solicita datos completos con bbox/zoom normalizados solo para estabilidad de la clave (`-180,-90,180,90`, zoom 15). La API no filtra por esos parámetros. Guarda clave de ciudad+estratos cargada/en curso y evita reconsultar o redibujar durante desplazamientos y zoom. Cambiar selección, ciudad, modo o presionar **Actualizar** sí permite recargar. El modo original continúa cargando todos los polígonos vía páginas, para comparación.
- El estado del mapa informa **número de estratos, superficies y segundos de carga+dibujo**; se compara con el original, que muestra el mismo tiempo. No declarar aceleración verificada sin comparar mediciones de navegador autenticado; el dibujo de miles de componentes todavía puede ser costoso.
- El maestro sigue íntegro, se excluyen los **2.669 sin clasificación** de las capas de estratos, y no se generan corredores/huecos artificiales. No se afecta al motor de clasificación territorial de puntos.
- QA pendiente: despliegue Vercel READY de la última revisión, consulta API autenticada al archivo Growth, prueba de todos los estratos 1–6, alternancia original/unificado, observar segundos de carga+dibujo, desplazamiento y zoom, sin deformaciones. Producción sin cambios.


### FO-CHG-055 · Estratos completos en todas las ciudades QA y agrupación Bucaramanga + AMB (17/10/2026)
- Se extiende la **carga completa por municipio y selección de estratos**, sin recorte de bbox ni solicitud nueva durante pan/zoom, a Neiva (4.021 originales), Villavicencio (5.065) e Ibagué (4.578). `api/_estratos-precalc.js` envía íntegros sus MultiPolygon ya procesados (estratos 1–3), igual que la carga QA actual del AMB; `map-v01.js` conserva la capa por clave ciudad+estratos, no la redibuja al navegar. La fuente completa y sus SHP originales siguen versionados en Growth.
- Una **única opción visible «Bucaramanga + AMB»** sustituye Bucaramanga, Floridablanca, Girón y Piedecuesta por separado en el selector del **mapa Forms QA**. `api/_map-city-catalog.js` agrupa nombres de municipios, y `map-v01.js` agrupa puntos, usuarios, tipos, operadores, KPI de ciudades y el encuadre territorial. Alias geográfico interno: `bucaramanga-amb`.
- `api/map-polygons.js` expande esa selección a los cuatro municipios para **Estratos originales, Barrios y Troncales**, sin modificar sus filas maestras; los originales se descargan por páginas para evitar muestreo espacial. No se mezclan ni reetiquetan sus identificadores internos, y la disponibilidad concreta de barrios/troncales depende de los datos originales y del filtro de la vista.
- En modo QA **unificado**, `api/_estratos-amb-precalc.js` toma las capas `full` existentes por municipio y agrupa todas las partes de un mismo estrato en **hasta seis Features MultiPolygon para todo el AMB** (una por estrato). No rellena huecos, no genera corredores, ni aplica una nueva unión topológica en la solicitud; solo agrupa las partes ya precalculadas. Incluye **6.901 polígonos clasificados originales**, sin procesar los **2.669 sin clasificación**. El modo original sigue disponible con el botón «Estratos unidos (QA)».
- `map-controls-ui.js` ya no muestra la advertencia obsoleta de que las otras ciudades no tienen estratos. Para Neiva/Villavicencio/Ibagué aclara que Barrios/Troncales siguen pendientes; en «Bucaramanga + AMB» la cobertura territorial corresponde a la fuente completa.
- **Cartagena** tiene 81 polígonos históricos (2022), `HISTORICO_2022` y `Preferida_Analisis=FALSE`. No se habilitan como capa actual ni se confunden con geometrías vigentes hasta que se valide su procedencia/vigencia. Otros municipios del catálogo sin estratos mantienen la indicación de falta de cobertura.
- Este cambio es **solo QA**. Criterios de aceptación: que aparezca una sola opción «Bucaramanga + AMB» y ningún municipio separado; estratos 1–6 AMB visibles en la misma selección; barrios/troncales y puntos de los cuatro municipios accesibles; Neiva/Ibagué/Villavicencio cargan y conservan estratos al desplazarse; comparar 3 y 6 estratos/tiempos, cambio de ciudad, Actualizar, permisos y autenticación. Validación visual E2E y Vercel READY pendientes antes de declararlo permanente o aplicar a producción.


### FO-CHG-056 · Inspección de cobertura y piloto histórico Cartagena (17/10/2026)
- Fuente de verdad: catálogo corporativo `FIBRAZO_Territorial_MASTER / 01_CIUDADES` (spreadsheet `1cVAEv60ZdDTcQoPmmiSbJV_gfhAXKwywbzf0F0WDp_0`) y pestaña `03_ESTRATOS` de cada archivo. La verificación de solo lectura mostró que **Montería, Sincelejo, Barranquilla, Santa Marta y Turbaco tienen únicamente la cabecera, cero geometrías de estratos**. El nombre **Turbo** usado en la solicitud no existe como ciudad territorial registrada y **no debe interpretarse automáticamente como Turbaco**.
- Se examinó `data.gpkg` en `2024-12 Monteria/QGIS - Monteria/Monteria` de Drive: contiene capas de operadores, zonas, scoring, NPS y encuestas, ninguna capa de estratos. No es una fuente equivalente. Búsquedas por KMZ/categoría en Drive corporativo tampoco localizaron capas de estratos para esas cinco ciudades. No fabricar cobertura ni publicar zonas sin estrato.
- Cartagena sí tiene 81 registros históricos de 2022 en `FIBRAZO_Territorial_Cartagena / 03_ESTRATOS`, fuente pública GIS GeoInformador (2022) con `Preferida_Analisis=FALSE`. De esos, 65 están clasificados 1–6 (1:22, 2:14, 3:14, 4:10, 5:4, 6:1); **16 = No residencial**, excluidos de la representación por estrato. Registro `HIST_CTG_EST_0049` requirió `make_valid` y quedó registrado en manifiesto. Se conservó intacto el Sheet original y se disolvió por estrato sin inventar áreas. El derivado QA tiene seis Features MultiPolygon completos y es **histórico, no apto para clasificación operativa de puntos ni para anunciar cobertura vigente**.
- Derivado auditado en Growth / Exploracion: [Cartagena_Estratos_Historicos_2022_QA_20261017.zip](https://drive.google.com/file/d/1iM1ClOL205PTpPekbn3apTpGCiPTGJe5/view), ID `1iM1ClOL205PTpPekbn3apTpGCiPTGJe5`, GeoJSON individual de 65 registros, GeoJSON unificado con seis grupos, SHA256 y manifiesto que registra 16 exclusiones.
- Rama QA `feat/forms-map-qa-20261013`: nuevo adaptador `api/_estratos-ctg-historic.js`, conectado en `api/map-polygons.js` solo cuando hay una ciudad «Cartagena» seleccionada. Mantiene autenticación/permisos del mapa; entrega `index` y `geometry` completos y comprimidos desde Growth, sin bbox ni zoom y sin leer filas WKT por solicitud. Frontend enfoca la ciudad, conserva la capa en pan/zoom, y muestra la advertencia visible **«HISTÓRICO 2022 · SOLO QA · vigencia no validada»**; panel advierte explícitamente el uso exclusivo de referencia visual.
- Montería/Sincelejo/Barranquilla/Santa Marta/Turbaco/Turbo: **PENDIENTE DE KMZ, SHP o GeoJSON de estratos correctamente atribuidos, procedencia y vigencia**, antes de generar uniones y enlazar la API. No añadir falsos índices por estrato. Los archivos territoriales existentes y reglas de negocio del motor de clasificación continúan sin cambios.
- Criterios QA pendientes: despliegue READY del commit funcional, respuesta index/geometry 200 con cuenta de servicio, validación visible de advertencia, integridad de 65 geometrías y selección 1–6, latencia, no clasificación de puntos. Producción sin cambios y estado permanente pendiente de aceptación.


### FO-CHG-057 · Texto de fichas y auditoría de puntos Bucaramanga + AMB (17/10/2026, QA)
- Las fichas de puntos y el panel de consulta por coordenadas emplean `territorialDisplay` para Barrio/Estrato. **DENTRO** se muestra como `Estrato 2` o `NARIÑO`; **FUERA** como `Estrato 2 (cercano) · a 8 m del polígono` o `NARIÑO (cercano) · a 8 m del polígono`; `SIN_CAPA` y `FUERA_COBERTURA` no inventan una asignación. Las distancias positivas menores a un metro conservan un decimal. Regla crítica: «cercano» **no equivale** a pertenencia al polígono.
- Se realizó auditoría espacial independiente sobre los **157 registros de RESP_EXPLORACION** de Bucaramanga, Floridablanca, Girón y Piedecuesta en la fuente corporativa Forms (ID `1E66QjQVPT61j-2MdyL3V6s9iXKaX15wBKOujga8p4SY`). Referencias originales: `FIBRAZO_Territorial_Bucaramanga_AMB / 02_BARRIOS` con 641 geometrías y `03_ESTRATOS` con 6901 polígonos numéricos 1–6, con reconstrucción espacial independiente de pertenencia y polígono cercano.
- Resultado tras correcciones: **Barrio 133 DENTRO / 24 FUERA**; **Estrato 42 DENTRO / 115 FUERA**. FUERA representa áreas sin inclusión exacta en polígono, no registros perdidos. 113 estratos FUERA se habían registrado de forma consistente, uno `DENTRO / Sin información` provenía de una regla heredada anterior a exclusión de estratos sin dato y uno tenía `ERROR_RESOLUCION`; ambas excepciones se corrigieron.
- Corrección acotada **solo de columnas territoriales calculadas**, preservando coordenadas, respuesta original, usuario, evidencia y clasificación de operadores: fila **14** de `RESP_EXPLORACION`: estado de estrato FUERA, estrato 2 cercano a **44,5 m**, barrio exacto NARIÑO intacto; fila **155**: municipio BUCARAMANGA DENTRO, barrio CHORRERAS DE DON JUAN DENTRO, estrato FUERA con cercano 2 a **10,3 m**, troncal SIN_CAPA. Ambas correcciones fueron releídas y verificadas en Google Sheets.
- Dos casos (filas **49 y 51**) presentan alternativas de barrio cercano a distancias casi idénticas según el cálculo métrico independiente; se dejaron como FUERA sin sustituir nombre por uno no confirmado. Todo el resto de pertenencias exactas fue consistente con la fuente original, salvo las dos excepciones corregidas.
- Auditoría fila por fila y detalle de fuente: [FIBRAZO Forms · Auditoría territorial Bucaramanga + AMB · 2026-10-17](https://docs.google.com/spreadsheets/d/1mOwB5__zAgpNomjDTIW7r8TzkeOanOzIcj4lJ2MokPo/edit), en unidad compartida Growth / Exploracion.
- Este ajuste **no interpola** ni asigna automáticamente estrato a los 115 FUERA. Una mejora operativa futura necesita validar vacíos reales entre polígonos y calidad del dato geográfico. Los 2669 polígonos «Sin información» se mantienen excluidos de la clasificación y se conservan en el maestro para auditoría.
- Código solo en rama QA; prueba sintáctica y siete casos de formateo validados. Pendiente validación en navegador autenticado, Vercel READY y aceptación visual antes de promover el UI a producción.
- Catálogo de servicio de FIBRAZO: el municipio registrado en Bolívar es **Turbaco**, no Turbo, Antioquia. No abrir cobertura de estratos de Turbaco sin el archivo geográfico de origen validado.


### FO-CHG-070 · Fuente territorial única por ciudad y reducción de cuota (19/10/2026, QA)
- Diagnóstico en registros Vercel: `/api/exploration` devolvía `429` por cuota de lecturas de Google Sheets y luego `504` por timeout. La consulta abría archivos de todas las ciudades, tres índices de capa por separado y un segundo resolvedor QA de municipio/barrio.
- Solución: el catálogo maestro `01_CIUDADES` enruta por ciudad a un único archivo territorial; municipio, barrios, estratos y troncales se leen en un solo `batchGet`. Solo se solicita el WKT candidato necesario para resolver el punto. El guardado reutiliza el mismo enrutamiento.
- Neiva, Villavicencio e Ibagué se detectan localmente antes del primer pedido para evitar el barrido nacional. El resolvedor QA duplicado queda únicamente como fallback de Preview si no existe catálogo canónico.
- La capa de estratos 1–3 continúa en el ZIP precalculado versionado de Growth, porque copiar miles de WKT a Sheets incrementaría carga y cuota. Se integra como referencia QA dentro de la misma respuesta `/api/exploration`; barrio procede del archivo territorial de la ciudad. Troncales queda `SIN_CAPA` cuando el archivo de ciudad no contiene registros: no se fabrican trazados.
- Prueba automatizada `check-territorial-central-source.cjs`: una lectura de catálogo, un lote núcleo (municipio+barrio), un lote opcional (estrato+troncal) y una lectura WKT exacta; valida municipio y barrio `DENTRO`, y ausencia honesta de estrato/troncal canónicos. Un error de permisos en capas opcionales ya no bloquea municipio/barrio. Producción no modificada.
- Las tres planillas canónicas se copiaron, sin borrar los originales, a la misma unidad compartida Growth usada por las capas precalculadas. `01_CIUDADES` apunta a las copias runtime de Neiva (`1NmwvF_xK8B9RL0QTNfjCxKvnyKmGkBxxdZUc2QKvi_s`), Villavicencio (`1h3laFrxtU595D9c2FsUyLgB-745_Yuyxf80QYQ-fLZs`) e Ibagué (`1KRYGUH2zYGAaxvdmZ2l_G9cLyQKho9gcEy9DD15B0cM`). No se cambiaron permisos ni respuestas.
- Verificación autenticada QA: `/api/exploration` respondió `200` para `4.1412127, -73.614958`, con Villavicencio `DENTRO`, barrio `POPULAR` y estrato referencial QA `3`; `/api/map-polygons` respondió `200`, cargó 554 barrios de Villavicencio y dibujó la selección. Troncales permanece `SIN_CAPA` porque los tres libros no contienen esa geometría.

### FO-CHG-071 · Reinicio visual de capas al cambiar de ciudad (19/10/2026, QA)
- Al cambiar de ciudad con Barrios abierto, el DOM conservaba temporalmente las opciones de la ciudad anterior aunque el estado interno ya estuviera vacío. Se cierran los desplegables territoriales y se renderizan los índices vacíos inmediatamente; al abrir una capa se consulta el índice de la nueva ciudad.
- El aviso del mapa ahora indica que Estratos y Barrios están disponibles para Neiva, Villavicencio e Ibagué, y que Troncales no tiene capa cargada. Producción no modificada.


### FO-CHG-075 · Mapa automático y jerarquía de campos (19/10/2026)
- Publicación en producción autorizada por Edu: integrar `feat/map-autolocate-form-ux-20261020` en `main`; PR #26. No requiere nueva validación del usuario en QA.
- Al abrir el mapa se contraen los filtros y se solicita GPS nuevamente. La ciudad se identifica mediante `/api/exploration` con pertenencia DENTRO; se selecciona ciudad y estratos 1/2/3 para las capas disponibles, manteniendo foco en la ubicación. AMB se agrupa con sus municipios. Si no se logra ubicar o resolver ciudad se informa y permite ajuste manual. Una selección de ciudad modificada mientras se espera la consulta no se reemplaza.
- Las respuestas generales de desplegables editables aparecen primero y permanecen accesibles aun al editar una respuesta existente. ISP conserva Sin ISP / Sin Identificar al comienzo. Ambos menús se despliegan debajo del campo, con la opción general inmediatamente adyacente. Se conservan valores almacenados y opciones específicas.
- Fotos dependientes y calidad de ISP se presentan como subcampos con sangría, guía lateral y flecha, sin el punto verde de pregunta principal.
- Caché PWA v0.8.130 y referencias de CSS/JS actualizadas. Cartagena conserva la advertencia histórica 2022; no implica validación de vigencia ni clasificación operativa. No se modifican datos, permisos, APIs ni reglas territoriales.
- La propuesta de guardar con enriquecimiento territorial pendiente continúa EN PAUSA por decisión del usuario. Mantener la cola existente sin cambios.
- Verificación: revisión del diff contra producción, comprobaciones sintácticas de JS, regresión de controles del mapa y siete casos simulados de GPS (ciudad, AMB, ausencia de capa, ausencia de asignación, selección manual durante espera y error de red), todos aprobados. El estado de publicación y las comprobaciones en navegador quedan trazados en el despliegue y PR #26; READY no equivale a validación GPS en todos los dispositivos.

#### Cierre verificado FO-CHG-075 · 19/10/2026 (America/Bogota)
- Producción READY: `dpl_7coZiyGTzhgyUwJ4cxANPCdvvtmG`, commit `43302be0abc3e10760e26b412ad75b328abd00dc`; alias `https://fibrazo-forms.vercel.app/` asignado sin error. Compilación: 207 segundos aprox.
- Navegador corporativo autenticado (`eduardo@fibrazo.com`): recursos CSS/JS con versiones nuevas; apertura de mapa detectó Villavicencio, seleccionó 1/2/3 y mostró el panel completo contraído. Puntos de la ciudad cargados. No se envió ninguna encuesta de prueba.
- Formulario Inteligencia de operadores: seis fotos dependientes con flecha y sangría. Marquilla despliegue: Sin marquilla primera opción, menú ubicado debajo del input y selección comprobada. Exploración presencial: los cuatro campos isp_N_calidad renderizan la flecha secundaria.
- El panel flotante completo inicia contraído y se contrae cada vez que recibe `fibrazo:view-change` hacia mapa. Sintaxis de map-controls-ui.js verificada.
- La revisión en este navegador confirma la ubicación actual; otras ciudades y dispositivos se cubrieron parcialmente mediante simulaciones, sin afirmar pruebas físicas de todos los casos. La propuesta de sincronización territorial pendiente sigue pausada.

### FO-CHG-076 · Exportación My Maps (19/10/2026)
- Sheet corporativo de salida: https://docs.google.com/spreadsheets/d/1KQH2itLwl5Z5pBOwoZMt0NNDnKJBZ7nHfyRzus825Z8/edit . Pestañas MYMAPS_VILLAVICENCIO, MYMAPS_NEIVA, MYMAPS_IBAGUE y GUIA_MYMAPS.
- Derivados WKT del mismo ZIP unificado de Forms; todas las partes y huecos conservados. Simplificación exclusiva para orientación visual My Maps: Neiva 1 m, Ibagué/Villavicencio 2 m; originales y fuentes operativas intactos. Un mapa por ciudad para no superar 50.000 vértices.
- VVC: 36 filas / 44.314 vértices; NVA: 34 / 41.364; IBG: 23 / 42.446. Relectura completa idéntica a los derivados generados. El usuario confirmó que My Maps quedó bien; no atribuir esa prueba a ejecución automática, cuyo selector Drive quedó en blanco.
### FO-CHG-077 · Formularios y operadores en filas compactas (19/10/2026)
- Catálogo: nombre y botón pequeño Abrir en el mismo renglón, con Ver detalles conservado; detalles abiertos expanden el contenido bajo la fila.
- Operadores TIGO HFC/FTTH, CLARO HFC/FTTH y Movistar: etiqueta y único botón Sí/No contiguos, sin barra ancha ni texto repetido Toca para cambiar. Estado verde discreto para Sí y neutro para No; lectura por texto y aria-pressed, sin depender solo del color.
- Interacción nativa click para ratón, tacto y activación de teclado; valores exactos Sí/No y validaciones conservados. Pintado centralizado al abrir, editar, limpiar o reutilizar operadores para evitar valores visuales obsoletos.
- CSS circunscrito al catálogo y operadores, filas sobrias y sin sombras nuevas. Controles táctiles de 44 px con pointer:coarse; nombres legibles y adaptables. Sin cambiar APIs, permisos, fotos, preguntas, respuestas ni geografía.
- Caché PWA v0.8.132 y versiones de app/UX/access/CSS renovadas. Sintaxis JavaScript y casos de inicialización, alternancia, retorno, repintado y nombre accesible PASS antes de publicar. Publicación autorizada por Edu directamente a producción. Cierre: commit 3d441fc55d3244cdddad816488d63d68eef2862b, deployment dpl_7HyWgoCaeMF4uZonP72rMWQCEBME READY y alias fibrazo-forms.vercel.app asignado sin error; Manual/Changelog centrales actualizados. Navegador autenticado: cuatro accesos correctos, Abrir → breve después de permisos, detalles preservados; operadores 56 px y alternancia por clic/Espacio confirmadas. Sin enviar respuestas de prueba. Verificación visual de escritorio; teléfono físico no certificado.
- Fuentes documentales centrales: Manual https://docs.google.com/document/d/1aecxyjjAMQuZ-cGfnkFiZ3ECgB56vnnxY2Xh_pUog6M/edit ; Registro https://docs.google.com/spreadsheets/d/1InVJe0iR0-GAebf-SB5sa9fZRcNmm8N1ShU62Pu-YAc/edit . Mantener historia QA y agregar cierre real de producción; guardar con enriquecimiento pendiente sigue EN PAUSA.


### FO-CHG-100 · Recuperación de ciudades y Administración (23/10/2026)
Fallas transitorias de red ya no se interpretan como revocación de Administración. Consultas con límite de tiempo y recuperación al volver conexión/foco, con reintentos acotados cada 30 segundos mientras la página está visible. Catálogo de ciudades conserva copia por cuenta durante hasta siete días y vuelve a consultar; un rechazo 401/403 elimina la copia. Actualizar también reintenta catálogo y GPS si falta ciudad; las respuestas de otra cuenta se descartan. Permisos y endpoints siguen validados en servidor. No modifica capturas, colas, fotos ni reglas territoriales. Build visible y SW 0.8.155 / 20261023-recovery100. Ver docs/fo-chg-100-network-recovery.md.


### FO-CHG-101 · Rescate local de pendientes
Ruta /api/public?rescue=1: respaldo JSON local por cuenta antes de reparar la aplicación antigua. No sube datos, no borra IndexedDB ni cambia registros. Ver docs/fo-chg-101-local-rescue.md. Requiere que Edu descargue y verifique el respaldo en el mismo Chrome que conserva sus pendientes.


### FO-CHG-102 · Contención de lecturas Sheets durante campo
Configuración de formularios/usuarios/permisos se consulta en un batch compartido con vigencia máxima15s por instancia; al expirar, fallo cerrado sin usar permisos vencidos. Escrituras deAdministración invalidan la copia local antes de releer. Cargas territoriales concurrentes comparten lecturas sin cambiar las cachés geográficas existentes ni las reglas de asignación. Backend únicamente: no cambia SW0.8.155, preguntas ni mapa visual. Ver docs/fo-chg-102-sheets-quota.md.

FO-CHG-103 (0.8.156): [field synchronization and closure references](docs/fo-chg-103-fieldwork.md). Optional lookup no longer blocks receipt on transient failure, competition consolidates by received batch, and autocomplete remembers confirmed names. Neiva closure references retain method/distance and observed-stratum priority separately from exact geometry.

FO-CHG-104 (0.8.157): [full operator catalogue preload](docs/fo-chg-104-operator-preload.md). Restore the same-account catalogue before rendering, refresh independently of GPS, and repaint an open suggestion list without changing the field value.

FO-CHG-105 (0.8.158): [recover lost acknowledgements](docs/fo-chg-105-receipt-recovery.md). Confirm original receipt before retrying mobile uploads; retain originals when uncertain and keep edit recovery separate.

FO-CHG-106 (0.8.159): [numeric operational stratum with status/distance](docs/fo-chg-106-stratum-field.md). Display and retain the nearest valid stratum in the field, preserve FUERA and distance separately, and respect observed-stratum priority in analysis.


## Actualización de navegación del mapa — 2026-11-06

- El selector **Ciudades** mantiene selección múltiple: cada fila tiene una flecha independiente para ir a la extensión de esa ciudad sin cambiar las capas seleccionadas.
- Con exactamente una ciudad seleccionada, incluido el caso de deseleccionar otras hasta dejar una, el mapa se ajusta automáticamente a su extensión; esto no depende de puntos o capas cargadas.
- Los límites territoriales en formato SHP `[oeste,sur,este,norte]` se convierten a `[[sur,oeste],[norte,este]]` antes de invocar Leaflet; corrige Montería y Sincelejo y conserva ciudades con límites ya normalizados.
- Los controles de selección de ciudades, operadores y capas territoriales utilizan apariencia circular; sigue siendo posible seleccionar varias opciones.
- Archivos modificados: `map-v01.js`, `map-controls-ui.js`, `styles.css`, `index.html`. **Validación visual autenticada pendiente**; verificar navegación por flechas, cambios de selección, capas visibles y comportamiento en móvil.


## FO-CHG-121 · Selectores unificados (2026-11-06)

Cambio visual aprobado para `Capas y filtros` (no altera las fuentes territoriales ni reglas de selección):

- Ciudades y Operadores muestran sus opciones **dentro del acordeón**, con scroll interno y sin superponerse con Estratos, Barrios o la barra del panel.
- Controles circulares uniformes en Ciudades, Operadores y capas territoriales, manteniendo estratos diferenciados por color.
- Encabezados con contadores de selección en **amarillo FIBRAZO `#ffcf40` y texto negro**, en vez de verde.
- Filas con espaciado, tipografía y alineación consistentes; flechas independientes para navegar a cada ciudad se mantienen a la derecha.
- Archivos: `ajustes-visuales-20261106.css`, `index.html` (versión de caché `FO-CHG-121`).
- **QA pendiente en sesión autenticada:** apertura/cierre sin superposición, scroll en Ciudades/Operadores/Barrios, selección múltiple y flechas, contadores y móvil estrecho. El despliegue solo puede considerarse operativo cuando Vercel reporte READY.

## FO-CHG-122 · Ajuste visual tras revisión de producción

- Corrección de la discrepancia detectada en capturas de producción: Ciudades y Operadores aún mostraban casillas nativas cuadradas. Ahora `map-controls-ui.js` dibuja marcadores circulares `map-filter-round` sin depender del estilo nativo del navegador.
- Se refuerzan estilos en `ajustes-visuales-20261106.css` para conservar contadores amarillos `#ffcf40` con texto negro, alinear flechas, radios de estratos (colores en un único indicador) y selección de barrios.
- El desplegable permanece en el flujo del acordeón, con desplazamiento vertical interno, para evitar la superposición con otros grupos de capas.
- `index.html` renueva las versiones de los recursos estáticos a `FO-CHG-122` / `selector122`.
- QA requerido con sesión autenticada: contrastar las cuatro secciones con la referencia aprobada, confirmar scroll en móvil, navegación por flecha, persistencia de selección y ausencia de superposición. No modificar reglas territoriales.


## FO-CHG-123 · Estilos definitivos del panel y renovación de caché (2026-11-07)

### Diagnóstico
Las capturas móviles posteriores a FO-CHG-122 aún mostraban ciudades y operadores sin indicador circular y contadores con letras verdosas. Se detectaron dos causas: (1) overrides FO-CHG-121 y 122 duplicados, y (2) Service Worker con `CACHE=fibrazo-forms-v0.8.176-20261106-nav`, que intercepta los recursos del app shell por **ruta**, ignorando los nuevos parámetros de versión en el HTML.

### Implementación
- `map-controls-ui.js`: los selectores de Ciudades y Operadores muestran el círculo como pseudo-elemento del botón, derivado del atributo `aria-selected`, sin depender de `input[type=checkbox]` ni de un `span` que pueda quedar oculto; el control de selección original continúa siendo `select[multiple]`.
- `ajustes-visuales-20261106.css`: se reemplazan las reglas FO-CHG-121/122 superpuestas por un bloque **FO-CHG-123** único y aislado bajo `#mapCanvasWrap #mapFloatingTools`. Incluye círculos uniformes, puntos de color por estrato, badges amarillo `#ffcf40` con texto negro y `-webkit-text-fill-color`, tarjetas oscuras, lista dentro del acordeón, scroll interno y espaciados responsivos.
- `index.html`: recursos de estilos y selector con versiones `FO-CHG-123` y `panel123`.
- `service-worker.js`: `CACHE=fibrazo-forms-v0.8.177-20261107-panel-123`. El nuevo caché se instala como una unidad y el worker elimina las versiones previas al activarse, sin modificar las colas offline de IndexedDB.
- Conservados: navegación individual por flechas, selección múltiple y centrado automático de una ciudad, filtros territoriales, operadores, colores de estrato, permisos y datos.

### Criterios de aceptación y QA
- En móvil y escritorio, Ciudades, Operadores, Estratos, Barrios y Troncales exhiben radios del mismo tamaño y estados distinguibles.
- Los contadores amarillos utilizan texto **negro** legible incluso cuando no hay elementos seleccionados.
- Una sección expandida desplaza el contenido inferior sin superponerse al encabezado o a otras secciones; cada lista larga puede desplazarse internamente.
- Pulsar la flecha de una ciudad nunca cambia la selección. Marcar/desmarcar sí cambia las capas; al quedar una ciudad, el mapa la centra.
- Refrescar la aplicación con el nuevo Service Worker debe mostrar los recursos nuevos incluso si existía una versión anterior instalada.
- La comprobación visual en navegador autenticado y el estado READY de Vercel deben verificarse antes de declarar completamente publicado el cambio.


## FO-CHG-125 · Compactación, estratos sin buscador y ojos reversibles (2026-11-07)

Se incorporan los cambios acordados después de revisar la captura de producción y la referencia de filas compactas, sin recuadros por desplegable.

- **Estratos**: se elimina `mapEstratoSearch` del HTML y su lógica de filtrado; se muestran siempre los seis estratos.
- **Densidad visual**: cabeceras y filas más bajas, menor espaciado y padding, se eliminan bordes interiores de los acordeones, conservando el panel y la separación de controles interactivos.
- **Indicadores de estrato**: se centra el checkbox circular en su columna; el punto cromático se superpone centrado sobre el mismo círculo.
- **Ojos reversibles, ciudades y operadores**: el ojo cambia la visibilidad de las selecciones en el mapa sin borrar el `select[multiple]`; el listado y contador reflejan el estado oculto, y al reactivar recuperan exactamente los valores previos. Al cambiar una opción con la capa oculta, esta vuelve a hacerse visible.
- **Ojos reversibles, estratos, barrios y troncales**: se conserva el mecanismo existente `polygonSavedSelections` que registra las opciones y el modo de barrios `all/excluded` antes de ocultarlas y las recupera al mostrar.
- **PWA**: versión de app-shell `fibrazo-forms-v0.8.178-20261107-compact-eye-125`. No se limpia IndexedDB ni la cola de registros offline.
- **Archivos**: `index.html`, `map-controls-ui.js`, `map-v01.js`, `ajustes-visuales-20261106.css`, `service-worker.js`.

QA de aceptación: sin buscador de Estratos, seis círculos centrados; cabeceras planas y filas compactas, sin superposiciones en móvil; al pulsar el ojo dos veces la capa recupera las mismas selecciones; cambiar una opción con el ojo apagado vuelve a mostrar la capa; al navegar entre ciudades se conservan flechas y centrado automático. Verificación visual autenticada y despliegue READY pendientes de confirmar en cada release.


## FO-CHG-126/127 · Estratos y Troncales con selección multiciudad (2026-11-07)

### Requerimiento
Permitir que el usuario seleccione dos o más ciudades (por ejemplo, Cartagena, Montería y Villavicencio), active Estratos 1–6 y visualice sus polígonos en todas las ciudades seleccionadas. Habilitar el mismo esquema para Troncales, sin cambiar el modo de trabajo de Barrios.

### Implementación
- `map-v01.js` permite 1+ ciudades en Estratos y Troncales; **Barrios conserva el requisito de exactamente una ciudad**. Estratos mantiene la selección de valores 1–6 al agregar o quitar ciudades (por defecto 1–3 al iniciar una nueva selección). Troncales mantiene las opciones que siguen perteneciendo a ciudades seleccionadas.
- **Estratos multiciudad**: consulta `/api/map-polygons` una vez por ciudad, manteniendo el adaptador de origen, versión y calidad de cada ciudad. Se solicita la cobertura completa mediante bbox global y se combina solo en el renderizador. Si hay paginación (incluida Barranquilla), se valida la continuidad y se recuperan todas las páginas. Las capas históricas, municipales o DANE 2018 conservan sus atributos de procedencia.
- **Troncales multiciudad**: solicita el índice territorial de cada ciudad por separado (`mode=index&scope=all`), muestra el municipio en cada fila y utiliza un ID visual compuesto `ciudad::ID_Troncal` para evitar colisiones entre fuentes. Al dibujar, separa la selección por ciudad y solicita `mode=geometry&fullCoverage=1` con paginación completa. Los IDs originales se envían exclusivamente al origen de su ciudad.
- Se limita la simultaneidad a dos consultas por lote para reducir carga de APIs. Los abortos y validaciones de selección impiden dibujar respuestas de una selección anterior. Un fallo parcial se informa y no se interpreta como cobertura inexistente.
- El ojito de cada capa continúa guardando/restaurando las opciones previas. Las flechas de navegación mantienen las ciudades seleccionadas y no se fuerza recentrado en Bucaramanga al activar capas multiciudad.
- No se modifica `api/map-polygons.js`, los datos de Google Sheets, los GeoJSON, las reglas de asignación territorial a puntos, los permisos ni la sincronización móvil. La API sigue recibiendo **exactamente una ciudad por consulta**, para no activar el fallback de origen de Bucaramanga cuando el parámetro `cities` contiene varias ciudades.
- Las Troncales solo se listan si su fuente territorial las tiene; la selección multiciudad no crea cobertura donde no existe.
- `map-controls-ui.js` explica que Estratos y Troncales admiten varias ciudades y que Barrios requiere una sola.

### Verificación pendiente de producción
- Cartagena + Montería + Villavicencio: estratos 1–3 visibles en las tres; seleccionar/deseleccionar un estrato debe afectar las tres ciudades.
- Dos o más ciudades con troncales disponibles: índice con nombres y municipios, ID sin colisiones, selección individual y "Seleccionar todos", cargando únicamente los polígonos elegidos.
- Alternar flechas de navegación, añadir/quitar ciudades y usar los ojos sin perder las opciones conservadas.
- Barrios continúa restringido a una ciudad. Probar una fuente sin troncales (lista vacía correcta), errores parciales, móvil y conexión intermitente.
- No declarar QA autenticada ni publicación final completa sin verificar Vercel READY y el comportamiento con sesión de usuario.


## FO-CHG-128 · Operadores multiciudad y ciudades elegidas primero (2026-11-07)

### Comportamiento
- **Operadores:** se habilita `mapOperatorFilter` cuando hay al menos una ciudad seleccionada, no solo cuando hay exactamente una. Su catálogo de incumbentes e ISP se obtiene de la unión de los puntos de exploración cargados para **todas las ciudades seleccionadas**. Al filtrar por operador se muestran los puntos que cumplen simultáneamente ciudad, operador y demás filtros actuales; **no** se interpreta como geometría de cobertura de un operador ni como fuente territorial nueva.
- Al agregar/quitar ciudades, la reconstrucción asíncrona del listado de operadores conserva las opciones seleccionadas, incluso mientras no hayan llegado nuevos puntos. Las opciones con presencia en las ciudades activas se actualizan al terminar la consulta. Enlaces compartidos con varios valores de `cities` y `operators` continúan funcionando.
- **Ciudades:** el menú de selección ubica primero las seleccionadas **en orden cronológico de selección**, separadas de facto de las restantes, que permanecen en orden alfabético en español. Al desmarcar una, vuelve al conjunto alfabético. «Todas las ciudades» sigue disponible y aparece al comienzo si no hay selecciones. El orden se mantiene tras recargar los puntos, renovar el catálogo o reconstruir el `select[multiple]`, sin cambiar las selecciones reales ni los parámetros de la API.
- Se conservan las flechas de centrado de ciudad, los contadores, Estratos y Troncales multiciudad, Barrios de una sola ciudad, los ojitos y la estética compacta.
- Archivos: `map-v01.js`, `map-controls-ui.js`, `index.html`, `service-worker.js`. No se modifican Sheets, fuentes geográficas, reglas de negocio de clasificación, formularios ni bases.

### Criterios de aceptación
1. Activar Cartagena + Montería + Villavicencio; abrir Operadores sin bloqueo y comprobar catálogo de las tres según puntos cargados.
2. Filtrar por un incumbente y por un ISP; los puntos mostrados deben cumplir filtro y ciudades seleccionadas. Al añadir/quitar una ciudad, mantener el filtro elegido sin borrarlo.
3. Orden del menú: Cartagena primero, Montería segunda, Villavicencio tercera. Desmarcar Montería → vuelve a su lugar alfabético bajo las elegidas; desmarcar todas → abecedario normal.
4. Recargar el catálogo/puntos, cerrar y abrir secciones, comprobar que el orden de selección se mantiene durante la sesión y que las flechas navegan correctamente.
5. Vista escritorio/móvil, sin superposiciones, estados de filtro coherentes y sin alterar capas territoriales.
6. Nota: el servidor de puntos `/api/map` limita el conjunto transmitido a un máximo configurado; no atribuir ausencia de un operador a cobertura inexistente cuando no hay relevamientos cargados.

Verificación técnica estática: orden de ciudades probado en siete transiciones; QA autenticada móvil y publicación READY deben comprobarse por separado.

## FO-CHG-129 · Alineación de lupas en filtros (2026-11-07)

- Corrección visual puntual de los campos de búsqueda de Ciudades y Operadores: icono SVG de lupa centrado verticalmente a 10 px del borde izquierdo, tamaño de 15 px, y texto de búsqueda con 34 px de padding izquierdo para evitar superposición.
- Se desactiva el ornamento nativo del campo `search` para mantener la misma apariencia entre Chrome de escritorio y Android.
- Cambios solo en `ajustes-visuales-20261106.css`, actualización de caché en `service-worker.js` e invalidación de estilos en `index.html`. Sin cambios de filtros, selección, datos o navegación.
- QA pendiente: comprobar visualmente en móvil y escritorio que la lupa no se superpone al placeholder ni al texto introducido, y que los filtros y la navegación permanecen funcionales.

## FO-CHG-130 · Retiro de lupa anterior duplicada (2026-11-07)

- Las capturas posteriores a FO-CHG-129 muestran una lupa antigua superpuesta con el icono SVG nuevo en los campos de búsqueda de Ciudades y Operadores.
- **Causa:** las reglas `.map-filter-disclosure .map-typeahead::before` de `brand-alignment.css` y `executive-density.css` todavía inyectaban el carácter de lupa `⌕`. Ambas reglas se eliminaron en origen, sin agregar un override adicional.
- Se mantiene la lupa SVG alineada, el padding izquierdo del input y los estilos del sistema visual FO-CHG-129. Se renuevan las versiones de las dos hojas de estilo en `index.html` y la caché PWA en `service-worker.js`.
- Sin cambios de selección de ciudades, operadores, estratos, troncales, barrios, navegación ni datos.
- Verificación: comprobar que aparece una única lupa en Ciudades y Operadores, con el placeholder alineado, tanto en Chrome de escritorio como Android; publicación final exige Vercel READY.

## FO-CHG-131 · Popup mapa: operadores compactos (2026-11-10)

- Solicitud visual aprobada: en el detalle del punto de Exploración, sección «Operadores», mostrar una lista compacta; los operadores enlazados ya no se presentan como botones con borde ni cápsulas. Se representan como **texto verde FIBRAZO con flecha ↗**, manteniendo el enlace funcional a la ficha de Competencia cuando esté disponible. Los nombres sin enlace se representan también en verde pero sin flecha falsa.
- Se retiran los mensajes explicativos del catálogo debajo del nombre (ejemplo: «Sin información registrada...» para Tigo HFC y «Hay varias fichas...» para Claro FTTH). Se conserva el nombre con su tecnología y los rótulos Incumbente/ISP, sin alterar el proceso de resolución de enlaces ni borrar datos de origen.
- Espaciado entre renglones reducido, tipografía homogénea y enlace accesible con foco visible; los enlaces a Foto 1, Foto 2, etc., y la información restante del popup no se modifican.
- Archivos: `map-v01.js`, `territorial-map.css`, referencias de versión en `index.html` y caché PWA en `service-worker.js`.
- QA requerida: revisar puntos con operador enlazado y sin ficha inequívoca, asegurar que enlaces ↗ continúan abriendo la misma ficha, verificar móvil y escritorio, ausencia de texto secundario, sin cambios en fotos. No declarar verificación visual de producción hasta confirmar despliegue.

## FO-CHG-132 · Interfilado de operadores del mapa (2026-11-10)

- Ajuste de densidad en el popup de puntos explorados: las filas Incumbente / ISP pasan a tener separación de 1 px entre elementos, padding vertical de 2 px por renglón y altura adaptable al texto, comparable a las líneas Barrio / Estrato / Coordenadas.
- Enlaces verdes con flecha y nombres sin ficha conservados: se elimina la altura mínima artificial de 24–25 px tanto en escritorio como en el ajuste móvil. Se alinean etiqueta y nombre por línea base y se fija interlineado uniforme.
- **Sin cambios** en contenido, fuentes, listas de operadores, enlace a Competencia, fotografías, filtros, navegación o reglas de negocio.
- Modificado: `territorial-map.css`; invalidación de versión en `index.html` y renovación de Service Worker para Chrome/PWA.
- Criterio de aceptación: filas compactas, sin separación excesiva entre Incumbentes ni ISPs, sin texto superpuesto y con enlaces/fotos operativos en móvil y escritorio. Verificación visual de producción pendiente de despliegue final READY.

## FO-CHG-133 · Corregir regla de espaciado sobrescrita (2026-11-10)

- **Diagnóstico:** pese a FO-CHG-132, el popup mostraba huecos excesivos entre Incumbentes e ISPs. `executive-shell.css` se carga después de `territorial-map.css` y redefine `.map-operators ul{gap:7px}`, anulando el `gap:1px` de FO-CHG-132. La captura de producción confirma la diferencia frente a las filas Barrio, Estrato y Coordenadas.
- **Corrección en origen:** `executive-shell.css` y `territorial-map.css` se armonizan con `gap:0` en la lista de operadores y `padding:3px 0`, `min-height:0`, `align-items:baseline` por fila. Es el mismo padding y la misma alineación de las filas de detalle; ya no hay un espacio extra entre Incumbentes e ISPs. Se conserva el interlineado compacto.
- No cambian textos, enlaces, fotos, colores, datos ni lógica de navegación. Se incrementan versiones de los dos CSS en `index.html` y caché PWA para evitar estilos antiguos en Chrome.
- **QA:** cotejar separación de los 6 operadores con las filas del detalle en móvil y escritorio; comprobar enlaces verde ↗ y fotografías. Validación estática y despliegue READY no sustituyen inspección visual autenticada.

## FO-CHG-134 · Altura uniforme para operadores vinculados (2026-11-11)

**Diagnóstico de la diferencia que persistía tras FO-CHG-133:** el popup mostraba filas más altas exclusivamente cuando el nombre del operador tenía enlace a Competencia. Aunque se normalizó el `gap` de la lista, `executive-shell.css` todavía aplicaba `min-height:36px` a `.map-operator-link` y `min-height:44px` en móviles. Al cargarse después de `territorial-map.css`, esos valores sobrescribían el `min-height:0` ya aprobado. Además, la presentación `inline-flex` creaba una caja de línea distinta de la de los nombres sin enlace.

**Corrección en origen:** retirar los dos mínimos de altura en `executive-shell.css`; usar `display:inline`, `line-height:1.35` y `vertical-align:baseline` en los enlaces y nombres no vinculados de `territorial-map.css`. El contenido de cada renglón utiliza el mismo interlineado, `gap:0` entre filas y `padding:3px 0` que Fecha, Usuario, Ciudad, Barrio y Estrato. Se preservan los enlaces externos, las flechas ↗, el color verde, el orden de operadores y las fotografías.

**Distribución:** invalidar las versiones de las dos hojas de estilo en `index.html` y renovar caché del Service Worker. Validar sintaxis y ausencia de mínimos 36/44px específicos del enlace; inspección visual en sesión autenticada del popup móvil y de escritorio pendiente. No cambiar datos ni lógica territorial.


## FO-CHG-135 · Numeración uniforme de operadores y patrón de popup aprobado (2026-11-11)

### Regla funcional definitiva de visualización
- Todas las filas del popup territorial se construyen mediante `FIBRAZO_OPERATOR_NAV.entries` en `operator-navigation.js`. **No numerar manualmente registros** ni depender de la ciudad o del nombre del ISP.
- **Incumbentes** (Tigo, Claro y Movistar con sus tecnologías HFC/FTTH): filas `Incumbente 1, 2, 3...` con contador independiente.
- **ISPs locales/regionales**: filas `ISP 1, 2, 3, 4...` para todos los valores registrados, incluido `Sin identificar`. La palabra `Sin identificar` es el **nombre mostrado en la columna derecha**, no la etiqueta de la izquierda; se conserva como `ISP N`.
- `Sin ISP` es el valor por defecto que significa **no hay ISP registrado**. No constituye una fila ni consume un número. Esto coincide con la extracción del backend `api/map.js`.
- Orden de visualización: incumbentes primero, seguidos de ISPs en el orden registrado. Al faltar identificaciones o existir varios incumbentes, los números permanecen consecutivos dentro de cada categoría. Los formularios y registros históricos no se modifican.

**Ejemplo aprobado, Villavicencio:** Incumbente 1 — Tigo HFC; Incumbente 2 — Claro FTTH; Incumbente 3 — Movistar; ISP 1 — Promovisión; ISP 2 — HS Networks; ISP 3 — JECBSOLUTIONS SAS; ISP 4 — Sin identificar.

### Patrón visual reusable del popup (aprobado)
- Base: fondo negro/gris oscuro neutro, títulos y datos blancos, nombres de operadores en verde `#43FFA5`; flecha ↗ **solo si existe enlace a la ficha de Competencia**. No envolver nombres en botones o cápsulas.
- Dos columnas alineadas (etiqueta y valor); separación uniforme **sin dependencia de si el nombre tiene hipervínculo**. Aplicar `padding:3px 0`, `min-height:0`, `line-height:1.35`, `gap:0` entre filas y enlaces de texto en `display:inline`, idénticos al ritmo vertical de Fecha/Usuario/Ciudad/Barrio/Estrato. Véanse `executive-shell.css` y `territorial-map.css` (FO-CHG-134). Mantener contraste y foco accesible.
- Sin notas explicativas bajo Tigo, Claro u otros operadores en este popup; el detalle de coincidencias ambiguas pertenece a Competencia. Los enlaces a fotos permanecen debajo en botones pequeños.
- **Este patrón es referencia para próximos cuadros/popup del mapa y visualizaciones similares**, bajo el estándar visual transversal VIS-021 de FIBRAZO; adaptar los tamaños con criterio al soporte, sin copiar estilos contraproducentes a otras secciones. Cualquier nueva excepción se registra y revisa antes de replicarla.

### Proceso para aplicar cambios desde el chat
- Cuando el usuario solicite `aplica`, `implementa` o `publica`, **preferir la ejecución directa desde el chat** con conectores GitHub/Vercel disponibles y permisos suficientes: revisar fuente/decisiones, editar código, ejecutar verificaciones, documentar, desplegar y confirmar `READY`. **No obligar a pasar a Work** cuando las herramientas directas permitan realizar el cambio.
- Esta preferencia es un método de trabajo, **no una promesa de permisos permanentes**: si en alguna sesión faltan conectores o autorizaciones, explicar la limitación real sin afirmar que el cambio se realizó.
- En esta actualización, `operator-navigation.js` contiene la regla compartida; `index.html` versiona el script y `service-worker.js` rota caché. No se modifican fuentes de datos ni fichas de Competencia.

### QA
- Probar un punto con 3 incumbentes y 4 ISPs, donde el cuarto sea `Sin identificar`; probar orden mezclado, solo desconocidos, `Sin ISP` y ausencia de operadores.
- Comprobar que todas las ciudades usan la misma función de filas, que los enlaces y fotos siguen funcionando y que los espacios continúan idénticos en escritorio y móvil.
- Las pruebas unitarias de la función no reemplazan la comprobación visual autenticada ni el despliegue de producción `READY`.

## FO-CHG-142 · Nuevo formulario Impacto Social (24/11/2026)

Formulario \`IMPACTO_SOCIAL\`, solo instituciones educativas públicas, basado en la exportación exacta de Google Forms. 16 etapas configuradas y 96 campos UI para inscripción, novedades y actualización; evidencias condicionadas y contactos completos; validación colombiana de celulares y correos también en el servidor. Respuestas aisladas en \`RESP_IMPACTO_SOCIAL\`. Sin importar respuestas históricas. Ícono igual al favicon de Impacto Social. Definición \`forms-config.js\`, esquema \`impacto-social-schema.json\`, mapa \`docs/FIBRAZO_Forms_Flujos.drawio\`. Detalle y QA: [docs/IMPACTO_SOCIAL_INSTITUCIONES_20261124.md](docs/IMPACTO_SOCIAL_INSTITUCIONES_20261124.md).

### FO-CHG-177 · Impacto Social (25/11/2026)

Se añadieron las tres rutas dentro del mismo formulario: inscripción de institución pública; reporte de novedades (con evidencias por categoría, incluido estado de placa); actualización de institución o contactos. Paso inicial para confirmar el correo corporativo, modo test compacto, historial desde «Ver detalles», GPS/manual alternativos, salto de conectividad y descripciones de sección visibles. Actualizaciones institucionales previsualizan campos actuales desde `Base_Esc-Fund.` mediante el endpoint autenticado `api/social-schools.js` y guardan propuestas de revisión sin escritura automática a la base maestra. Fuente de respuestas: `RESP_IMPACTO_SOCIAL` (97 columnas); no importar históricos. La UI de Socializadores se desarrolla en el repositorio independiente del Dashboard Impacto Social. Ver [manual de Impacto Social](docs/IMPACTO_SOCIAL_INSTITUCIONES_20261124.md).


## 25/11/2026 — Consolidación de rutas de mapas

Se agrupan búsqueda y catálogo de ciudades en `api/map.js` mediante rewrites, conservando las URLs públicas y los handlers originales como módulos privados. Polígonos permanece separado para aislar carga geométrica y pruebas de regresión. Recuento estático previsto: 13 → 11 funciones. No cambia Impacto Social, permisos ni datos. Despliegue automático permanece deshabilitado. Pendiente ejecutar suite, build y aceptación en entorno autorizado. Ver `docs/check-map-router.cjs`.

## GF-12 · Constructor privado por secciones (29/12/2026)
- Fondo negro sin contenedor gris exterior; paneles de información, índice y preguntas en gris neutro con títulos verdes. Los controles de texto y navegación se integran como líneas, sin recuadros anidados.
- Índice plegable de secciones con título y cantidad de preguntas, enlace al grupo correspondiente y edición de nombre en tiempo real. Cada sección contiene sus preguntas y su destino al terminar; se pueden plegar grupos sin modificar datos.
- Barra contextual lateral (en móvil, horizontal fija dentro de la zona de preguntas): agrega preguntas a la sección activa, después de la pregunta seleccionada si corresponde; agrega secciones al final, y duplica preguntas conservando opciones, teléfono y rutas. Los botones subir/bajar reordenan solo dentro de la sección; «Mover a sección» cambia la pertenencia y mantiene la validación de destinos hacia adelante.
- Selector local de emojis para título de formulario, títulos de sección, enunciados y opciones de respuesta; inserta en el cursor y respeta longitudes. No se añade biblioteca externa.
- Conserva el laboratorio privado existente, versión y control de concurrencia de borrador, validación de teléfonos y rutas, vista previa y prueba sin enviar respuestas. No cambia API, permisos, fuentes, esquema ni formularios productivos.
- Archivos: `form-lab.js`, `form-lab.css`, `index.html`, `service-worker.js`. Las pruebas locales usan un borrador simulado; la prueba autenticada con cuenta corporativa permanece como aceptación final.

## GF-13 · Preguntas compactas, formato y prioridad de saltos (29/12/2026)
- Vista plegada: cada enunciado se identifica en verde; solo la pregunta seleccionada muestra tipo, opciones, emojis, formato, obligatoriedad, movimiento, orden y eliminación. Una pregunta abierta a la vez; al pulsarla de nuevo se contrae. Se conservan el índice y la selección de sección.
- Títulos de formulario y sección, preguntas y opciones tienen B/I/U por selección o para texto nuevo y vista del texto formateado. Se guarda texto plano acompañado de rangos opcionales validados en servidor; nunca HTML. Los borradores anteriores siguen siendo compatibles y las rutas conservan su identidad de texto. Las listas desplegables nativas muestran sus opciones como texto plano, con vista formateada de la selección.
- Se habilita «Ir a la sección según la respuesta» en selección única, selección múltiple y lista desplegable. Cada opción tiene un destino independiente. Varias preguntas de la misma sección pueden contener saltos. Al continuar, se toma la **primera pregunta en el orden de la sección** con una respuesta marcada que tenga destino; dentro de selección múltiple, la primera opción marcada con destino según el orden de opciones. Si no coincide ninguna, se usa el destino de la sección o la siguiente sección. Se mantienen destinos hacia adelante y finalizar formulario, validación de preguntas obligatorias y prueba sin envío.
- Archivos: `form-lab.js`, `form-lab.css`, `api/admin.js` (validación y persistencia del laboratorio), `index.html`, `service-worker.js`. Sin cambio de permisos, hoja histórica ni formularios productivos. QA autenticada final pendiente.

## GF-14 · Menú compacto, validación y laboratorio de inscripción (29/12/2026)
- Solapas verdes diferenciadas en secciones y preguntas; los controles de obligatoriedad, rutas, movimiento, orden y eliminación quedan en «Opciones de pregunta», plegado por defecto. El destino por opción sigue junto a cada respuesta cuando se activa la condición; se muestra el destino heredado real y los destinos numerados. Se conserva el orden de prioridad GF-13 y los saltos hacia adelante.
- Nuevos tipos: correo electrónico, solo letras (incluye tildes, espacios, guiones y apóstrofos), y número. Número admite entero/decimal, cualquier valor, rango inclusivo, mayor/menor estricto o inclusivo; requiere límites válidos para guardar y probar. La API valida y conserva la configuración numérica y la prueba local valida las respuestas. No hay publicación de respuestas desde el laboratorio.
- Selector de borrador privado: «Formulario prueba» mantiene la hoja y revisiones existentes; «Impacto Social · prueba» usa exclusivamente `LAB_IMPACTO_SOCIAL_PRUEBA` en la misma base corporativa operativa. Revisiones independientes. El límite del laboratorio pasa de 50 a 120 preguntas (20 secciones, 40.000 caracteres serializados).
- Borrador de inscripción de instituciones educativas: 9 secciones, 62 preguntas; fuente `impacto-social-schema.json`, semilla auditada en `docs/impacto-social-lab-gf14.json`. Incluye identidad institucional, NIT/DANE como texto, sede, contactos, conectividad, matrícula y dispositivos numéricos, fotos y salto de internet previo. No incluye reporte de novedades ni actualización. Se conserva la configuración operativa existente.
- Pendientes para equiparar al formulario operativo: descripciones/instrucciones de sección, contenido informativo y ejemplo de placa; GPS y mapa, directorio institucional y comparador de actualización (fuera del alcance de inscripción); reglas de visibilidad/obligatoriedad en una misma sección para «Otro» (en este borrador se deja aclaración opcional), foto individual/limitación por campo, autenticación del correo y envío a destino real. Foto y coordenadas se simulan localmente/manual. No se publican respuestas ni se modifican indicadores.
- QA: `node docs/check-lab-gf13.cjs`, `node docs/check-lab-gf14.cjs`; verifica prioridad, persistencia/versiones, reglas numéricas, aislamiento de borradores y carga del esquema de inscripción. Aceptación autenticada pendiente.
