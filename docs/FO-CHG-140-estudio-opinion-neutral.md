# FO-CHG-140 — Estudio de opinión: convocatoria neutral

Fecha: 2026-11-18. Estado: implementación en repo (producción requiere verificación READY y envío E2E).

## Alcance y continuidad
- **No reemplazar** `/focus-group`, API ni base originales.
- Crear segunda invitación pública en `/estudio-opinion` mediante archivo `estudio-opinion.html`.
- Identidad exclusivamente «Estudio de opinión» en encabezado/título, sin logos comerciales ni paleta de operadores. Tema lavanda grisáceo `#b9afcf` y fondos antracita violáceos, favicon `estudio-opinion-icon.svg`.
- Se mantienen requisitos, convocatoria de Cartagena del 28–29 de noviembre de 2026, incentivo de COP $100.000, sede propuesta Las Gaviotas, cuestionario de cuatro etapas, celular colombiano repetido, correo opcional, aviso de confirmación telefónica, botones de copiar/compartir, GPS opcional y validación de datos.
- La lista de proveedores no exhibe FIBRAZO; posibles coincidencias de clientes FIBRAZO deberán filtrarse durante selección telefónica. No modificar la encuesta original.
- Única identificación necesaria del organizador en la página neutral: **responsable del tratamiento FIBRAZO S.A.S.**, en el consentimiento de datos personales, con vínculo a su política. La URL de alojamiento `fibrazo-forms.vercel.app` también revela el operador; neutralidad plena de dominio requeriría una URL/dominio distinto y configuración adicional.

## Backend y separación
- Reutiliza `api/public.js` (sin añadir Serverless Functions al plan Hobby) por rewrite `/api/estudio-opinion → /api/public?opinion=1`.
- Módulo independiente `api/_estudio-opinion.js`. Datos almacenados en pestaña distinta `RESP_ESTUDIO_OPINION_2026` de la base operativa corporativa; prefijo de identificación `EO-`.
- Estado independiente de publicación en `Y1:Y2` de la hoja de respuestas, con `PUBLIC_ENABLED`. Se crea al primer acceso si la pestaña no existe.
- Consultar estado `GET /api/estudio-opinion?config=1`; cambiar estado mediante `POST /api/estudio-opinion?manage=1`, solo administrador base verificado con token Firebase. El backend rechaza envíos cuando la versión neutral está cerrada.
- Nuevo acceso en la lista de formularios del dashboard y tarjeta propia de publicación en «Administrar». No cambiar permisos, datos o acceso del Focus Group original.
- La investigación debe preservar privacidad, minimización, transparencia de consentimiento y acceso restringido a respuestas.

## Comprobaciones necesarias
1. Confirmar Vercel READY en el commit final y alias de producción.
2. Abrir URL pública en móvil/escritorio; revisar contenidos, textos legales, navegación y colores.
3. Probar la creación de la pestaña nueva mediante consulta pública y confirmar que la original no cambió.
4. Probar inscripción sintética marcada de prueba, comprobar hoja separada y evitar conservar datos falsos en reclutamiento.
5. Probar activar/desactivar desde Admin, verificar cierre de página y rechazo POST.
6. Verificar eventuales alertas por correo por separado. El script anterior de correo de Focus Group no cubre automáticamente esta nueva pestaña.

## Incidencia corregida — 2026-11-19
- Síntoma: al abrir `/estudio-opinion`, algunos navegadores con PWA previamente instalada mostraban el dashboard en vez del formulario.
- Causa identificada: `service-worker.js` interceptaba todas las navegaciones locales salvo `/focus-group`, y resolvía otras rutas como `/` desde el caché de la aplicación.
- Solución: agregar `/estudio-opinion` a las rutas que el Service Worker no intercepta y renovar la versión del caché a `v0.8.193-20261119-opinion-navigation141`.
- No se modificaron la encuesta original, el almacenamiento ni el control de publicación.
- QA de publicación: comprobar Vercel READY para el commit de código; realizar prueba real de apertura en navegador con PWA antigua y en sesión nueva.

## FO-CHG-142 — Ampliación de perfil y estratos (19/11/2026)

**Alcance:** solo versión neutral `/estudio-opinion`. Se conserva sin cambios la versión original `/focus-group`.

- Estrato declarado de la vivienda: nueva pregunta obligatoria `estratoVivienda`, valores 2 a 6.
- Estrato en la factura de energía eléctrica de Afinia: pregunta obligatoria `estrato`, valores 2 a 6; se mantiene en la columna histórica J «Estrato factura energía».
- Tipo de ingresos: nueva pregunta voluntaria `tipoIngresos` en paso 3, opciones Fijos, Variables, Mixtos o vacío («Prefiero no responder»); no se solicitan ingresos en dinero ni documentación económica.
- Introducción actualizada a estrato 2 o superior.
- API valida por separado ambos estratos y acepta tipo de ingresos vacío.
- Base `RESP_ESTUDIO_OPINION_2026`: nuevas columnas Z «Estrato declarado de vivienda» y AA «Tipo de ingresos (opcional)». Se mantienen A:W; X queda libre; Y1:Y2 se preserva para `PUBLIC_ENABLED`. Se amplía la cuadrícula a 27 columnas al inicializar, si hace falta.
- Se mantienen las inscripciones anteriores; los campos nuevos de filas previas permanecen vacíos, sin inventar datos.

**Pruebas:** se validó sintaxis JS de frontend y backend. Pendiente comprobar despliegue Vercel READY, ingreso de ejemplo y persistencia de ambos campos en las columnas Z y AA.

**Dominio:** se recomendó contratar un dominio neutral independiente y añadirlo en Vercel (Settings > Domains); el dominio por sí solo apuntaría a la raíz del dashboard actual. Para usar la raíz del dominio como landing page de la encuesta, realizar un despliegue/proyecto aislado que sirva el formulario como página inicial y conserve la API y el almacenamiento corporativos, con transparencia del responsable legal en consentimiento. Ningún dominio fue comprado ni configurado.

## FO-CHG-143 — Título y dominio neutral (19/11/2026)
- Título de campaña actualizado a **«Estudio de opinión · Tu voz, tu hogar»**, con encabezado visible «Tu voz, tu hogar», metadatos HTML y encabezado para compartir.
- Se conserva la identidad cromática neutral y el formulario de FIBRAZO original intacto.
- Consulta de dominios mediante Vercel (solo lectura): estudioopinion.co, estudiodeopinion.co, tuvoztuhogar.co y tuvozytuhogar.co disponibles al momento de consulta; compra inicial USD 29,99 y renovación USD 24,80 según respuesta del registrador, sujetos a modificación. estudioopinion.com.co no disponible.
- Recomendación: **estudioopinion.co**. Sin compra ni cambios de DNS/propiedad del dominio; debe aprobarse el gasto y registrar el dominio antes de asignarlo. Separar la landing de la raíz del dashboard requiere configurar un despliegue/proyecto neutral o routing por host para que el dominio apunte directamente a la encuesta.

## FO-CHG-144 — Cabecera restaurada y portal público neutral gratuito (19/11/2026)

**Título visual aprobado**
- Marca superior: ESTUDIO DE OPINIÓN · CARTAGENA 2026.
- Etiqueta: TU EXPERIENCIA IMPORTA.
- Título principal: «Tu hogar, tu voz.»
- Se mantienen colores neutrales lavanda/gris, sin logos comerciales en el encabezado.
- Metadatos HTML/Open Graph y Web Share actualizados a «Estudio de opinión · Tu hogar, tu voz».
- No se modifica `/focus-group` ni sus datos.

**Arquitectura para encuestas neutrales reutilizables**
- Vercel: proyecto separado `estudios-de-opinion` con ID `prj_uQhe8G5LterXxvxjyctfiLSYvvIu` en la cuenta personal de Vercel aprobada para el proyecto.
- URL gratuita, sin pago de registro: `https://estudios-de-opinion.vercel.app/`. Dominio `verified: true`, despliegue `READY` ID `dpl_DSDhbzCG7ozJZ5hTA5rRA27gt6HC`.
- Fuente GitHub: `Femacchi12/fibrazo-forms`, carpeta `neutral-site/`, configurada como raíz del nuevo proyecto Vercel. Despliega cambios desde `main`.
- `neutral-site/index.html`: copia pública de la versión neutral que sirve en raíz. `neutral-site/estudio-opinion-icon.svg`: ícono neutral.
- `neutral-site/vercel.json`: proxy de `/api/estudio-opinion` hacia `https://fibrazo-forms.vercel.app/api/estudio-opinion`. La solicitud del navegador permanece same-origin frente al proyecto público, mientras que la validación y persistencia siguen en el backend corporativo. No se duplicaron secretos, roles ni credenciales Firebase.
- Protección Vercel SSO deshabilitada **solo en este proyecto público**; la administración y base corporativa originales permanecen con sus controles.
- El dominio neutral `*.vercel.app` es gratuito en la configuración vigente del plan. Un dominio propio `.co` **no** es gratuito y exigiría registro/pago.
- Futuras encuestas: incorporar nuevas rutas estáticas en `neutral-site/`, publicar mediante GitHub/Vercel y añadir, si requieren guardado, reglas backend/API y consentimiento correspondientes. Mantener control de publicación por encuesta y fuentes corporativas.
- No se compraron dominios ni se configuraron DNS externos.

**Verificación**
- Vercel confirmó `READY` para el despliegue del proyecto neutral y el dominio `verified: true`.
- Pendiente QA real de carga en navegador externo, `GET /api/estudio-opinion?config=1` a través del proxy y envío/post a la base. El verificador web no pudo conectarse a la URL desde este entorno; eso no demuestra una caída del sitio.
- Al modificar `estudio-opinion.html` del proyecto original en el futuro, sincronizar los cambios relevantes en `neutral-site/index.html`, o introducir build compartido para evitar divergencias.

## FO-CHG-145 — URL neutral única en dashboard (19/11/2026)
- En la tarjeta «Estudio de opinión · Convocatoria neutral» del dashboard FIBRAZO Forms, acciones **Abrir**, **Ver detalles → enlace público** y **Copiar** usan únicamente `https://estudios-de-opinion.vercel.app/`.
- En «Administrar → Estudio de opinión», el enlace y botón **Copiar** muestran exactamente la misma URL neutral. El control activar/desactivar continúa usando la API corporativa y conserva permisos.
- La ruta heredada `/estudio-opinion` en `fibrazo-forms.vercel.app` se conserva operativamente como compatibilidad, pero no debe difundirse ni aparecer como enlace público del dashboard; sigue existiendo la API `/api/estudio-opinion` necesaria para el nuevo sitio neutral.
- Se actualizan versiones de scripts en `index.html` y caché PWA para evitar enlaces anteriores retenidos en el navegador.
- QA: validar que el botón «Abrir», el enlace «Ver detalles», «Copiar» y el campo de Administrar coincidan, así como el despliegue Vercel READY; sin alterar el Focus Group original.

## FO-CHG-146 — Sede y agenda definitiva de convocatoria (19/11/2026)
- Formulario neutral `/estudio-opinion` y página pública `neutral-site/index.html` sincronizados.
- **Institución Educativa Las Gaviotas, Sede Niño Jesús**, Cartagena; coordenadas especificadas por usuario: `10.40173, -75.49147`. Enlace directo a Google Maps por coordenadas, sin inventar dirección postal.
- **Única fecha** disponible: sábado **28 de noviembre de 2026**.
- Horarios de inicio disponibles: **09:00, 14:00 y 17:00**, hora local de Cartagena; cada sesión de 90 minutos, sujeto a confirmación telefónica de participación.
- El formulario mantiene fecha fija `disponibilidad="Sábado 28"` y pregunta obligatoria `horaSesion` con los tres horarios.
- Backend `api/_estudio-opinion.js` valida ambas dimensiones; rechaza domingo 29, alternativas antiguas y horas diferentes. No afecta el Focus Group original.
- Fuente corporativa `RESP_ESTUDIO_OPINION_2026`: conserva columna O «Disponibilidad» con fecha, columna **AB** «Horario sesión 28-11-2026» con hora. Expande las columnas de la hoja hasta AB (28) si es necesario, conservando Y2 «PUBLIC_ENABLED»; Z y AA siguen como estrato vivienda y tipo de ingresos.
- Link canónico público: `https://estudios-de-opinion.vercel.app/`. La ruta heredada corporativa permanece para compatibilidad técnica, no se presenta como URL del dashboard ni se considera una base de datos adicional.
- Estado QA al iniciar: hoja tenía encabezados A:AA, ninguna inscripción visible; por lo tanto **no existía evidencia de un envío real exitoso** desde el dominio neutral. Confirmar estructura AB y realizar una prueba E2E separadamente sin introducir candidatos falsos en la convocatoria.

## FO-CHG-147 — Retiro de URL duplicada (19/11/2026)
- Eliminado físicamente del repositorio el antiguo `estudio-opinion.html` ubicado en la raíz de FIBRAZO Forms.
- Agregado redirect permanente en `vercel.json` desde `https://fibrazo-forms.vercel.app/estudio-opinion` a `https://estudios-de-opinion.vercel.app/`, para evitar duplicar formularios y preservar enlaces compartidos anteriormente.
- La API corporativa `/api/estudio-opinion` permanece activa porque **es la única fuente de persistencia** para la encuesta del nuevo proyecto neutral. No se eliminó la pestaña `RESP_ESTUDIO_OPINION_2026` ni ningún registro.
- El sitio canónico se mantiene exclusivamente en `neutral-site/index.html` y el proyecto `estudios-de-opinion`.
- Este bloque reemplaza como estado vigente las notas previas que proponían conservar el HTML heredado por compatibilidad.

## FO-CHG-148 — Ajustes de preinscripción (20/11/2026)

**Único formulario intervenido:** `neutral-site/index.html` y API corporativa `api/_estudio-opinion.js`. No modificar `/focus-group`.

- Bloque «Lugar de encuentro»: cuatro líneas visibles (título, Institución Educativa Las Gaviotas, Sede Niño Jesús, Barrio Las Gaviotas), con botón de Google Maps a la derecha en escritorio y debajo en móviles. El enlace sigue usando las coordenadas exactas 10.40173, -75.49147, sin exponerlas en el texto del bloque.
- Perfil admisible: **30 a 55 años inclusive**, validado por formulario y servidor.
- Indicaciones del teléfono: solo los 10 dígitos colombianos, sin mencionar prefijo internacional +57 en etiquetas o mensajes. Backend conserva normalización de +57 para compatibilidad.
- Etiqueta de barrio: «¿En qué barrio vivís?».
- Tipo de ingresos: selector **obligatorio** con opción inicial «Seleccioná una opción» y respuestas Fijos / Variables / Mixtos / Prefiero no responder. Elegir «Prefiero no responder» cumple la obligación de responder sin revelar información financiera.
- Horario de sábado 28/11: selección múltiple (09:00, 14:00, 17:00) y alternativa excluyente «Puedo en cualquiera de los horarios». Envío como array; servidor valida exclusivamente valores conocidos y normaliza a una única celda `AB` separada por coma o «Cualquiera».
- Consentimiento de datos: se quita el hipervínculo a la política corporativa y la frase específica de permiso GPS solicitada; se conserva la identificación de FIBRAZO S.A.S. como responsable del tratamiento. **Revisar cumplimiento de transparencia para ubicación y datos personales antes de difusión masiva**.
- En el chequeo del 20/11, la hoja `RESP_ESTUDIO_OPINION_2026` tenía encabezados A:AB pero ninguna respuesta con ID. La inscripción reportada por el usuario **no fue corroborada** en la base corporativa. Se requiere prueba de envío de extremo a extremo y revisar fallas por mensaje de interfaz/servidor si persiste.

## QA del 20/11/2026 — resultado real
- Vercel confirma READY en ambos proyectos (neutral `dpl_AQTpMUuSZLUUaT9oSJHmMPeEh6Rp` y corporativo `dpl_FUMVjETtLgB9sJtUzCNk4ALbeczt`), commit de código `92f89518`.
- Navegador de prueba abrió `https://estudios-de-opinion.vercel.app/` y completó con datos sintéticos los 4 pasos hasta la acción «Enviar preinscripción». Comprobó edad, estratos, elección «Prefiero no responder» y dos horarios simultáneos (09:00 y 14:00).
- El ensayo de navegador se agotó antes de pulsar Enviar. **No hubo solicitud de inscripción ni ID de referencia, por lo que no se afirma éxito E2E.**
- Consulta a `RESP_ESTUDIO_OPINION_2026!A1:AB18`: encabezados presentes y **0 inscripciones con ID**, incluida la prueba declarada por usuario. Verificación posterior del primer POST real obligatoria.
- No se insertaron registros de QA en la hoja corporativa, evitando datos falsos entre los posibles candidatos.

## FO-CHG-149 — Resumen protegido y cierres manuales (20/11/2026)
- Denominación interna: **Focus Group · Estratos 2 y 3+**. El público sigue viendo «Estudio de opinión · Tu hogar, tu voz».
- Tarjeta del dashboard FIBRAZO Forms: acceso «Resumen de inscriptos» desplegando detalles. Enlace compartible `https://fibrazo-forms.vercel.app/?resumen=focus-group`, con autenticación Firebase y autorización de servidor.
- **Permisos:** usuarios autenticados con correo verificado `@fibrazo.com` y administradores base pueden consultar; solo administrador base puede modificar estado, sesión asignada, aplicar sugerencias y cerrar/reabrir manualmente horarios. No se presentan contactos en el sitio neutral.
- Backend `api/_opinion-admin.js` integrado a la función existente `/api/estudio-opinion?summary=1`: GET lectura (datos, cupos, propuestas); POST acción `update`, `applySuggestions` y `setSlot`, restringidas. No se creó función serverless adicional.
- Campaña actual `ESTUDIO_OPINION_2026`: filtros por encuesta, fecha del evento, día, horario, estado y búsqueda por nombre/celular. Estructura preparada para campañas futuras, aunque solo la campaña actual tiene fuente implementada.
- **Estados:** Preinscrito; Contactado a confirmar; Confirmado; No asistirá. Se conserva el estado de cada inscripción en la columna R, y se registra la sesión única asignada en AC, fecha de cambio en AD, usuario gestor en AE, campaña en AF y sesiones declaradas en AG.
- **Datos y configuración:** nueva hoja `CONFIG_ESTUDIO_OPINION_2026` para cuatro horarios y su estado abierto/cerrado; por defecto todos abiertos. Fuente canónica de inscriptos: `RESP_ESTUDIO_OPINION_2026`. El frontend público carga únicamente las combinaciones manualmente abiertas, con mensaje de disponibilidad y opción de seleccionar varias sesiones. El servidor comprueba la lista de sesiones activas en cada POST y rechaza selecciones cerradas.
- **Cierre:** exclusivamente manual por el administrador. Alcanzar 12, 13, 14 o 15 candidatos NO bloquea automáticamente el horario. Cerrar sáb 9:00 no cierra sáb 14:00; cerrar ambos elimina el sábado de la encuesta; cerrar las cuatro sesiones deja la convocatoria sin opciones.
- **Indicadores de interesados** (disponibilidad, no personas asignadas): 0–2 blanco; 3–7 verde; 8–11 amarillo; 12 naranja; 13–14 rojo; 15 o más rojo intenso. Cada tarjeta muestra disponibles, asignados, confirmados, contactados, preinscritos asignados y no asistirán. Ayuda flotante en indicadores y estados.
- **Sugerencia de distribución:** mantiene fijos a los confirmados, prioriza a personas con menos alternativas, distribuye las demás entre sesiones de capacidad objetivo 12 y sugiere reubicaciones de personas no confirmadas; necesita revisión y confirmación explícita antes de aplicar. Cada participante conserva sus preferencias originales en AG. Pueden existir más de 12 interesados por horario.
- **Acceso moderadores:** enlace a resumen corporativo bajo Firebase. Lectura solo de personas con dominio habilitado; operaciones de gestión limitadas a admin base. Evitar enlaces públicos directos a la hoja con PII.
- **Compatibilidad:** filas antiguas sin AG se interpretan según fecha/días O y horarios AB. No se borran ni se duplican datos anteriores.
- **QA requerido:** verificar HTTP/configuración por dominio neutral, comprobación no autenticada 401 para resumen, autenticación con usuario corporativo, filtros, cambios de estado, cierres manuales, sugerencias y envío real de formulario hasta Sheets; documentar cualquier fallo antes de considerarlo terminado.

## FO-CHG-149-B — Corrección de persistencia y rescate de inscripción (20/11/2026)
- Hallazgo: Google Sheets `values.append` con `A:AG`, combinando encabezados no contiguos con un indicador de publicación en Y2, permitió insertar la primera respuesta a partir de Z2 en lugar de A2. Esta desviación explicaba por qué no figuraba en los resultados de lectura.
- Se identificó el registro de prueba con referencia `EO-MWP1WN4T-SCX7T` desplazado 25 columnas. Se migró a la fila 3, columnas A:AG, conservando su identificador, fecha y valores; se eliminó la copia desplazada Z2:BA2. La fila 2 no se usará para registros de inscripción.
- Se cambió el guardado en `api/_estudio-opinion.js` a `spreadsheets.batchUpdate.appendCells`: escritura atómica de una fila desde columna A, sin depender de la detección automática de la tabla. Commit `733392ab`.
- Se confirmó por lectura corporativa que la fila 3 tiene el ID original en B, la campaña en AF y la sesión seleccionada en AG; la columna Z2 ya no contiene la fecha de respuesta desplazada.
- Pendiente: prueba de una inscripción posterior al nuevo despliegue para verificar la escritura en A:AG y lectura desde la vista de resumen con autenticación.

## QA de inscripción completa — 20/11/2026
- Despliegue de corrección de persistencia `733392ab` en Vercel `READY`, alias corporativo `fibrazo-forms.vercel.app`.
- Se realizó una inscripción sintética por navegador externo desde `https://estudios-de-opinion.vercel.app/`, con dos sesiones seleccionadas, sin GPS. El navegador recibió respuesta de éxito e identificador `EO-MWPFYGFE-QT6HS`.
- Lectura de Sheets confirmó que el registro se guardó en **A4:AG4** con ID en B4, fechas en O4/AB4 y sesiones precisas en AG4. No quedó desplazado a otras columnas.
- Una vez comprobado el resultado, se eliminó **exclusivamente el registro sintético de QA**, identificado por nombre/apellido de prueba e ID; se verificó que solo persistiera la preinscripción original `EO-MWP1WN4T-SCX7T` en la fila 3. No se borraron registros reales ni se alteró el control de publicación.
- API `GET /api/estudio-opinion?config=1`: respondió las cuatro sesiones activas desde el dominio público y el corporativo.
- API privada `GET /api/estudio-opinion?summary=1` sin token: HTTP 401, comportamiento esperado.
- **Pendiente:** prueba interactiva autenticada de edición de estado, sugerencias y cierre/reapertura desde el dashboard. No se asume superada por existir código y endpoints.
- Regla adicional `6a19cf52`: el POST compara teléfonos normalizados con la base para impedir duplicar preinscripciones de una misma persona (HTTP 409). La vista de resumen considera únicos los registros asociados a un ID de inscripción.

## FO-CHG-150 — Pulido visual y navegación del resumen de Focus Groups (20/11/2026)
- Tarjeta neutral en el listado principal de formularios: nombre público interno abreviado a **Focus Group**. No se modifica el título genérico de la convocatoria pública ni se fusionan fuentes de datos.
- El botón «Resumen de inscriptos» ahora abre **nueva pestaña** `/?resumen=focus-group` sin reemplazar el dashboard original; el acceso conserva autenticación Firebase y permisos del backend.
- Título interno del resumen **Focus Groups** (plural), independiente de la denominación específica de la campaña.
- Filtro **Encuesta** con opción «Todas las encuestas» y etiqueta **Focus Group** para la campaña actual. Las opciones se generan de las campañas autorizadas que devuelva la API; no se inventan campañas ni se mezclan respuestas de fuentes futuras hasta integrar sus APIs.
- Botón superior simplificado: **Copiar enlace**.
- Diseño consistente con tokens de `styles.css` corporativo: fondo negro, paneles verde oscuro, verde FIBRAZO `#00f29a`, bordes neutros; mantienen la gradación funcional por afluencia (blanco, verde, amarillo, naranja, rojo, rojo intenso).
- Signos de ayuda convertidos de botones con contornos a **signos ? discretos** (sin caja ni globo permanente), con explicación breve flotante mediante hover y foco de teclado.
- Compactadas tarjetas, tabla, dropdowns de asignación/estado y botones Ver inscriptos, Cerrar/Reabrir y Guardar. Preservadas funciones, restricciones y validación de servidor.
- Actualizados los scripts en `index.html` y versión de caché del service worker para forzar la recarga de estilos.
- QA: verificar despliegue READY y, con cuenta corporativa autenticada, apertura en pestaña nueva, filtros, visualización responsive y ayuda flotante. Sin cambios en filas de participantes ni cierres de sesiones.

## FO-CHG-151 — Legibilidad de indicadores, colores de controles y ayuda (20/11/2026)
- Vista protegida `focus-resumen.js`: los indicadores por sesión «Asignados», «Confirmados», «Contactados a confirmar», «Preinscritos asignados» y «No asistirán» muestran ahora su cantidad **inmediatamente junto al título**, sin justificarla al extremo derecho; cifras tabulares en chips compactos.
- Colores semánticos y consistentes con tokens de FIBRAZO: filtros de encuesta/búsqueda verdes, fecha/día verde agua, horario azul verdoso y estado ámbar; todos con texto claro de contraste. Selectores de sesión asignada verdes y de estado con indicación visual según Preinscrito (verde neutro), Contactado a confirmar (ámbar), Confirmado (verde intenso), No asistirá (rojo), actualizada al cambiar la opción.
- Botones compactos con color de función: Ver inscriptos verde, Cerrar ámbar, Reabrir verde, Guardar verde. Se conserva el gradiente de cantidad de interesados 0–2 blanco, 3–7 verde, 8–11 amarillo, 12 naranja, 13–14 rojo, 15+ rojo intenso.
- El botón «Sugerir distribución» suma un signo de ayuda flotante, que describe que propone asignaciones sin aplicarlas hasta la confirmación expresa.
- Solo cambios de UI y PWA cache-busting: sin modificar inscripciones, datos, estados, permisos, asignaciones, servidores ni apertura/cierre de sesiones.

## FO-CHG-152 — Control cruzado de duplicados y recordatorio de asistencia (20/11/2026)
- En `neutral-site/index.html`, primer paso del formulario, se agrega **Número de cédula** obligatorio (6 a 10 dígitos, solo números), con explicación de su uso para detectar inscripciones repetidas. La persona sigue informando teléfono y confirmación.
- En `api/_estudio-opinion.js`, validación en servidor y **rechazo HTTP 409** si el **mismo celular** ya consta en `RESP_ESTUDIO_OPINION_2026` o `RESP_FOCUS_GROUP_2026`; o si el **mismo número de cédula** ya consta en una inscripción previa de `RESP_ESTUDIO_OPINION_2026`. Respuesta pública genérica: «Estos datos ya fueron cargados en una inscripción anterior. No es necesario volver a registrarse.»; no se divulga la causa concreta ni datos de otro candidato.
- Comprobación recíproca en el endpoint del Focus Group corporativo: evita que el mismo teléfono vuelva a inscribirse allí o en el estudio neutral. No altera las preguntas ni reglas de perfil del Focus Group original.
- Identificador de cédula almacenado como **texto** en la columna **AH** de la pestaña `RESP_ESTUDIO_OPINION_2026`, con encabezado «Número de cédula». `api/_opinion-admin.js` asegura la extensión de la hoja a 34 columnas. La cédula **no se envía en la respuesta JSON ni se muestra en el dashboard de moderadores**; se mantiene en la fuente corporativa restringida.
- **Límite de información histórica:** el formulario original `RESP_FOCUS_GROUP_2026` no solicitaba cédula, por lo que solo se puede verificar coincidencia de teléfono sobre sus registros previos. No se intentó inferir o reconstruir documentos inexistentes. La comprobación se limita a las **dos bases de convocatorias** pertinentes, no a relevamientos o registros operativos sin consentimiento específico para esta finalidad.
- Pantalla de éxito: «¡Gracias por inscribirte!»; recuerda actividad **sábado 28 y domingo 29 de noviembre de 2026** y, **si su participación queda confirmada**, la obligación de presentarse el día y horario asignados con documento de identificación y una factura de servicio público.
- No se modifican los estados, las asignaciones, el cierre manual de las cuatro sesiones ni la distribución de participantes ya registrados.
- QA: validar extensión/encabezado AH, rechazo 409 por teléfono de ambos formularios, coincidencia por documento de nueva encuesta y un envío exitoso no duplicado; verificar que no se filtren valores personales en errores. La comprobación solo por lectura del código o despliegue READY no sustituye las pruebas POST.

## FO-CHG-153 — Validación de duplicados antes de continuar (20/11/2026)
- En el formulario público neutral, el paso 1 comprueba en el servidor el par **cédula + celular** contra la fuente de verdad **RESP_ESTUDIO_OPINION_2026**; además busca el celular en **RESP_FOCUS_GROUP_2026**. La cédula solo puede verificarse donde haya sido previamente recopilada.
- Endpoint `POST /api/estudio-opinion?check=1`: requiere ambos valores sintácticamente válidos; únicamente devuelve booleanos `cedulaRegistrada` y `telefonoRegistrado`, sin identidades ni valores almacenados. Accesos limitados a 12 consultas por IP en 10 minutos mediante `SECURITY_LOG`, con errores genéricos en fallos operativos.
- La comprobación se inicia cuando se completaron ambos campos y se sale de cédula o confirmación de celular, y se exige **siempre** al presionar «Continuar» desde el paso 1. Ante fallo de red/servidor, **no avanza**.
- Mensaje de cédula duplicada: «Este número de cédula ya se encuentra registrado. No es necesario volver a inscribirte.»
- Mensaje de celular duplicado: «Este número de celular ya se encuentra registrado. Si necesitás actualizar tu contacto, comunicate con el equipo organizador.» Se señalan los campos correspondientes y no se permite pasar al paso 2.
- Se mantiene una segunda comprobación completa en el POST final para evitar guardar duplicados ante carreras de registro; con mensajes separados y HTTP 409.
- Para seguridad se reutilizan las bases de convocatorias autorizadas, sin difundir información de otros registros. Registros de prueba **no eliminados** por indicación del usuario; la limpieza se realizará al terminar el desarrollo.
- Pruebas de aceptación: primer paso no permite continuar con cédula duplicada ni celular duplicado; permite continuar con ambos nuevos; servidor no devuelve PII en verificación; POST final sigue rechazando duplicados; errores de red detienen el avance.

### QA y corrección final FO-CHG-153 (20/11/2026)
- Prueba automatizada inicial descubrió un doble escape del patrón de celular (`\\d` literal), que generaba el error «Revisá la cédula y el número de celular antes de continuar» incluso con números válidos. Se corrigió en **formulario neutral y servidor** (commits `f0bdb03c` y `1e8f36f8`) y se verificó la sintaxis.
- Despliegues Vercel **READY** del mismo código `1e8f36f8` en ambas aplicaciones: FIBRAZO Forms corporativo y dominio neutral.
- Prueba aislada del endpoint con respuestas de Google Sheets simuladas, sin exponer ni alterar datos reales: 4/4 casos correctos: teléfono duplicado en estudio neutral, cédula duplicada en estudio neutral, teléfono duplicado en Focus Group anterior, y combinación de ambos identificadores sin registro.
- La simulación no sustituye un POST final real con cédula y teléfono repetidos. La segunda prueba visual con el número registrado estuvo restringida por el entorno de navegación; no se falsea un resultado exitoso. El formulario sigue **bloqueando el avance** cuando el servidor no completa la consulta.
- Registros de prueba conservados según decisión del usuario; no se eliminan hasta cierre de desarrollo.

## FO-CHG-154 — Contacto WhatsApp en mensajes de duplicado (20/11/2026)
- Para intentos de avanzar con **cédula o celular registrado**, el paso 1 mantiene el bloqueo, mostrando la indicación «Si necesitás actualizar tus datos, escribinos por WhatsApp al **312 460 2853**».
- El número es un enlace interactivo a `https://wa.me/573124602853`, que abre una conversación con el equipo organizador en una pestaña nueva, sin enviar mensajes automáticamente.
- Si el servidor detecta el duplicado recién al enviar, la pantalla de error incorpora el mismo acceso por WhatsApp.
- Mensajes de error del backend ajustados para recomendar contacto por WhatsApp; no devuelven documentos ni teléfonos de participantes.
- No se modifican los registros de prueba, controles de cierre, criterios de participación ni asignaciones.


## FO-CHG-155 — Contacto WhatsApp visible para cédula duplicada (20/11/2026)
- Se refuerza la alerta de **número de identificación registrado**: el mensaje en el campo de cédula indica expresamente que **no es posible continuar** y remite al WhatsApp de asistencia **312 460 2853** (https://wa.me/573124602853). El número es clicable.
- El resumen de errores del primer paso ahora incluye también el enlace clicable cuando la cédula ya existe; se conserva el enlace en el campo. Se muestra el mismo acceso desde el resumen cuando el teléfono está duplicado para mantener la experiencia consistente.
- El backend devuelve un mensaje claro de bloqueo en el caso de cédula duplicada, con indicación de contactar al equipo organizador. Si la coincidencia se detecta durante el envío final, la interfaz mantiene el enlace WhatsApp del error de inscripción.
- Sin cambios en las reglas de cotejo de cédulas/celulares, protección de datos, bloqueo de avance, administración ni registros almacenados; no se borran registros de prueba.
- QA requerido: verificar en el navegador, contra un registro de prueba autorizado, que la cédula duplicada presenta el mensaje y enlace tanto junto al campo como en el aviso general, y que no permite pasar al paso 2. Repetir para teléfono y comprobar rechazo HTTP 409 al envío.


## FO-CHG-156 — Focus Groups / Estratos 2 y 3+ · UI, perfil y preinscripciones (20/11/2026)
- **Nombre**: el resumen corporativo continúa mostrando **Focus Groups**; la encuesta `ESTUDIO_OPINION_2026` aparece seleccionada por defecto como **Estratos 2 y 3+**. Se conserva el identificador y el valor interno histórico de campaña para no romper filtros ni datos existentes.
- **UI aprobada**: adopción de VIS-021 v1.6 en el resumen protegido: fondo negro, paneles gris carbón neutro, texto blanco, selectores y botones pastilla, acción primaria verde #43FFA5 con letras negras, tipografía Montserrat y Poppins en la tabla. Sin fondos verde oscuro en filtros, búsqueda ni encabezados.
- **Tabla de inscriptos**: buscador independiente por tipeo; columnas base Participante (fija), Celular, Barrio, Estrato vivienda, Operadores, Disponibilidad, Sesión asignada, Estado, Coordenadas y Acciones. Cédula, Correo y Dirección no aparecen de forma predeterminada, pero pueden habilitarse con «Ver más columnas», junto con otros campos efectivamente capturados. Sin ID técnico bajo el nombre. Encabezado y primera columna fijos, desplazamiento horizontal y vertical internos. Máximo 20 filas al abrir; botón «Ver más (N)» agrega hasta 20 filas por vez, sin desplegarlas todas de golpe; altura interior máxima 550px. Las coordenadas autorizadas abren Google Maps mediante vínculo directo y no son inferidas si falta autorización.
- **Privacidad**: la API del resumen protegido devuelve datos sensibles de identificación, correo, dirección y GPS exacto solo cuando el actor es administrador base; el dominio corporativo en lectura no los recibe. La cédula sigue almacenada restringida en AH; no se convierte en campo público.
- **No decisores**: la opción «No, otra persona decide» ya no bloquea el avance ni es rechazada por la API de inscripción; se registra íntegra. El resumen calcula condición «No elegible», filtro y KPI propios. Esas personas permanecen visibles en la lista, pero no suman al conteo de candidatos, disponibilidad, asignaciones, confirmaciones ni sugerencias automáticas. No es posible asignarlas o confirmarlas desde la ruta administrativa. No se altera retrospectivamente el estado original en la hoja.
- **Encuesta pública**: advertencias al inicio y al finalizar indican que se seleccionará una sola persona por hogar y que esta deberá tomar o compartir decisiones sobre servicios. Se adapta lenguaje de la interfaz a Colombia; el texto de horarios se separa en párrafos; se elimina la fecha duplicada en agradecimiento, conservando documento de identidad y factura; se añade invitación a compartir la convocatoria.
- **Preservación**: permanecen inalterados los horarios, datos de candidatos, sesión abierta/cerrada, permisos, reglas de duplicados de cédula/celular, contacto WhatsApp, registros de prueba y estados operativos ya almacenados. No eliminar inscripciones hasta que el usuario ordene la limpieza de cierre.
- **QA de aceptación**: cédula y celular duplicados se bloquean; opción No se registra; No elegible excluida de KPIs/slots/sugerencias y bloqueo de asignación en API; columnas expandibles, buscador, máximo 20 filas visibles inicialmente, incrementos de 20, scroll interior y primera columna fija; mapa solo con GPS autorizado; exportación CSV mantiene trazabilidad. Estado de compilación Vercel y prueba E2E autenticada deberán anotarse separadamente, sin declarar como realizadas pruebas no ejecutadas.


## FO-CHG-157 — Precisión GPS visible en Coordenadas (20/11/2026)
- En el tablero protegido Focus Groups, la columna **Coordenadas** muestra la posición autorizada con su precisión de captura en metros al lado: `latitud, longitud (± 183 m) ↗` para un registro cuya precisión almacenada es 183 metros.
- El valor procede exclusivamente de `geoAccuracy` del registro, se presenta redondeado a metros enteros y permanece dentro del hipervínculo a Google Maps. Se muestra únicamente cuando es un valor finito entre 0 y 100.000 metros; no se inventa una precisión si el dato falta o es inválido.
- Si no hay coordenadas autorizadas se mantiene **Sin coordenadas**; si el usuario no tiene autorización administrativa se mantiene **Restringido**. No se alteran registros, lecturas de la hoja, permisos, API, filtros, enlaces ni cálculos.
- QA: validar ubicación autorizada con precisión, ubicación autorizada sin precisión, estado GPS rechazado, rol lector no administrador, y validación sintáctica JS. Prueba visual autenticada en producción permanece separada del estado de despliegue.


## FO-CHG-158 — Jerarquía visual de fechas y horarios en encuesta (20/11/2026)
- En el **paso 4**, cada fecha (Sábado 28 / Domingo 29 de noviembre) se destaca como encabezado de 17px, blanco, negrita y con un ícono de calendario 📅 antes del texto. Los horarios quedan visualmente subordinados debajo de su fecha.
- Las casillas de horarios se compactan con `min-height:42px`, padding `8px 11px`, casilla de verificación 18px y separación de 8px. Se conserva tamaño táctil razonable, contraste, fondo oscuro y estado visual de selección. La opción «Puedo asistir en cualquiera...» sigue disponible, ligeramente compactada.
- No cambian fechas, horas, opciones disponibles, selección múltiple, validaciones, API, datos, controles de elegibilidad, permisos ni registros de prueba.
- QA: comprobar que el JS inline conserva sintaxis, que solo se añadieron estilos de `#slotsList` y que siguen presentes los controles de selección por fecha, selección global y cambio de estado. Revisión visual en navegador y móvil pendiente de ejecución real.


## FO-CHG-159 — Disponibilidad por día y controles compactos en la tabla de Focus Groups (20/11/2026)
- **Disponibilidad:** la celda se representa en dos líneas cuando existen horarios de sábado y domingo: `Sáb 28: 9:00 · 14:00` y `Dom 29: 9:00 · 14:00`. Si solo hay un día, se muestra solo ese día; si faltan horarios, `Sin disponibilidad`. Se respeta el orden cronológico y la selección real de cada persona, sin afectar los datos guardados ni el valor exportado del CSV.
- Se acota la celda a **185 px** y cada día queda en su propia línea, evitando que el texto toque la columna «Sesión asignada». Las columnas de sesión, estado y acciones usan anchos compactos y padding horizontal reducido; el desplazamiento lateral y la columna Participante fija permanecen operativos.
- Los selectores de sesión y estado y el botón **Guardar** pasan a **26 px de altura**, con tipografía de 10 px, bordes redondeados y la misma altura de «No elegible» y «Revisión». El estado largo «Contactado a confirmar» dispone de más ancho para conservar la legibilidad; el color semántico sigue vigente.
- Únicamente modifica presentación en `focus-resumen.js` y cache bust en `index.html`. No altera opciones, estados, validaciones, cupos, roles, API, almacenamientos, permisos, enlaces ni registros de prueba.
- QA: comprobar sintaxis, horarios uno/dos días, orden, disponibilidad vacía y render con valores sintéticos; controles de 26 px y clases de columnas. Prueba visual autenticada en navegador pendiente por separado de Vercel READY.


## FO-CHG-160 — Selector compacto de columnas con aplicación inmediata (20/11/2026)
- El desplegable «Ver más columnas» utiliza casillas de 14 px y filas compactas de mínimo 26 px, con 1 px de separación, tipografía 11 px y esquema negro/gris carbón con verde FIBRAZO.
- Marcar o desmarcar una columna actualiza su visibilidad de inmediato, sin confirmar ni cerrar el menú. Se elimina solamente el botón «Aplicar» de este selector; «Aplicar sugerencias» sigue disponible para la distribución de participantes.
- «Restablecer» es el único botón del selector; vuelve de inmediato a las columnas preseleccionadas y sincroniza las casillas, manteniendo el desplegable abierto.
- Las columnas «Participante» y «Acciones» permanecen fijas, se conservan permisos, restricciones sobre datos sensibles, paginación, búsqueda, filtros, exportación y registros de prueba; sin cambios en API ni datos.
- QA: verificación de sintaxis JS, marcado/desmarcado instantáneo, restablecimiento, estado visual de casillas y respeto de permisos con casos simulados. Validación visual autenticada en navegador por separado.


## FO-CHG-161 — Registro de observaciones de participantes desde Focus Groups (20/11/2026)
- **Fuente de verdad:** pestaña corporativa `OBS_ESTUDIO_OPINION_2026`, dentro del Sheet operativo de FIBRAZO Forms, con encabezados `Creado el`, `ID inscripción`, `Autor`, `Observación`. Los registros originales en `RESP_ESTUDIO_OPINION_2026` no se modifican; cada observación añade una fila con fecha UTC, ID estable de la inscripción, correo de quien escribe y nota textual. Se conserva historial, sin sobrescribir observaciones anteriores.
- **Tablero:** nueva columna opcional **Observaciones** en «Ver más columnas». El administrador ve «Agregar nota» para participantes sin comentarios o «Ver notas (N)» cuando ya existen. Se abre un editor en el mismo tablero con nombre del participante, historial (fecha, autor y texto), campo para nueva observación (máximo 1500 caracteres) y botones Guardar observación / Cancelar. El historial y el editor son accesibles incluso para participantes **No elegibles**, sin afectar su exclusión de cupos o asignaciones.
- **Permisos:** el acceso de escritura a observaciones se limita al administrador base mediante la misma autenticación Firebase de la API existente. Los lectores corporativos no reciben notas en el JSON ni pueden elegir su columna; la API rechaza la escritura sin permiso. Las observaciones no aparecen en el formulario público ni en el CSV actual. Los comentarios se representan mediante escape de HTML para evitar ejecución de código o marcado.
- **Seguridad/consistencia:** se valida ID real, texto no vacío de hasta 1500 caracteres y que la inscripción siga en la misma fila antes de escribir. Se almacena como texto RAW, conservando fecha/autor; se confirma la acción antes de actualizar la visualización. No se cambian estado, cédula, celular, sesión, GPS, horarios, validaciones ni inscripciones de prueba.
- **QA:** casos simulados aprobados para lectura admin, ocultamiento a lectores, rechazo 403, rechazo de nota vacía, creación sin mutación de inscripción, historial, persona No elegible, columna opcional y escape HTML. Comprobación autenticada de navegador y operación real contra la hoja quedan pendientes hasta ejecutarse y verificarse; no usar datos de participantes reales como pruebas destructivas.


## FO-CHG-162 — Campo de observaciones rectangular (21/11/2026)
- Corrección exclusivamente visual del área de texto **Nueva observación** del modal de Focus Groups: contorno rectangular de esquinas discretamente redondeadas (radio 5 px), eliminando la apariencia ovalada que provocaban estilos heredados.
- Al enfocar el campo se mantiene un borde y contorno verde FIBRAZO `#43FFA5` bien definido, conservando texto, tamaño, padding, contador y capacidad de cambiar la altura del textarea.
- El selector CSS específico `#fq-root #fq-note-input` con `!important` evita que reglas generales para entradas/selectores impongan un radio de borde tipo píldora. No se modifican el editor funcional, notas, permisos, base, API ni inscripciones.
- QA: sintaxis del JavaScript, comprobación del radio de 5 px en estado normal y foco, y verificación estática de alcance solo al textarea. Revisión visual autenticada en navegador pendiente.


## FO-CHG-163 — Columnas permanentes y orden fijo de Focus Groups (21/11/2026)
- En la tabla de inscritos quedan visibles de forma permanente (dentro de los permisos vigentes) **Edad** inmediatamente a la derecha de Barrio y **Estrato factura** inmediatamente a la derecha de Estrato vivienda. El encabezado Estrato vivienda y el de Estrato factura se alimentan de los campos originales de la base.
- Después de **Estado** aparecen consecutivamente **Acciones**, **Observaciones** y **Coordenadas**, en ese orden. Las columnas Acciones y Participante continúan obligatorias. Observaciones y Coordenadas se muestran siempre al administrador, conservando las restricciones: los lectores sin permiso administrativo no reciben notas ni datos GPS exactos, por lo que esas columnas siguen ocultas para ellos.
- Estas seis columnas (Participante, Edad, Estrato factura, Acciones, Observaciones y Coordenadas) ya no aparecen como opciones desmarcables en «Ver más columnas». Las demás permanecen configurables y Restablecer devuelve a la vista predeterminada.
- El cambio fija **visibilidad y posición**, sin bloquear horizontalmente todas estas columnas durante el desplazamiento: se mantiene anclada a la izquierda únicamente Participante para conservar espacio útil en pantallas pequeñas. El resto se consulta mediante la barra horizontal existente.
- No se modifican registros, notas, sesiones, estados, permisos, API ni fuentes. QA requerido: validación sintáctica, orden, selección predeterminada, restablecimiento, permisos de lectura y toggles de columnas opcionales. Revisión visual en navegador autenticado pendiente.


## FO-CHG-164 — Celular nacional sin prefijo +57 en la tabla (21/11/2026)
- La celda **Celular** de la tabla de Focus Groups muestra únicamente los diez dígitos locales cuando el valor corresponde a un móvil colombiano válido almacenado con el prefijo de país (por ejemplo `+573001234567` → `3001234567`). Si el dato ya contiene diez dígitos se conserva; si tiene un formato desconocido o de otro país no se trunca indebidamente.
- El ajuste es **solo de presentación del tablero**. En Google Sheets, la API, las validaciones de duplicados, el buscador de participantes y las exportaciones CSV se conserva el teléfono original. No cambia la posibilidad de contactar a los inscritos.
- Se mantienen los cambios FO-CHG-163 en visibilidad y orden de columnas, con permisos y restricciones de datos sin variaciones. No se modifican inscripciones ni observaciones.
- QA: sintaxis de JavaScript y casos simulados con `+57`, `57`, diez dígitos, otro país y cadena vacía. Prueba visual autenticada pendiente.


## FO-CHG-165 — Jerarquía visual de tarjetas KPI y sesiones (21/11/2026)
- Se aplicó la vista previa aprobada a los títulos de **Inscritos únicos**, **Confirmados**, **Contactados a confirmar**, **Preinscritos**, **No asistirán** y **No elegibles**: tipografía Montserrat en blanco, peso 750 y tamaño adaptativo de 12–15 px (14 px en anchos intermedios y 13 px en móviles), con separaciones compactas. El número y las ayudas informativas originales permanecen.
- En cada tarjeta de sesión, se añadió un ícono vectorial de calendario de trazo verde FIBRAZO (`#43FFA5`) y se destacó su título **Sáb 28 - 9:00**, **Sáb 28 - 14:00**, **Dom 29 - 9:00**, **Dom 29 - 14:00** en blanco/negrita adaptativa 15–18 px. El ícono es decorativo y no modifica accesibilidad de los datos ni comportamiento del tooltip.
- La estructura y datos de los KPI, cantidad disponible, cupos, barras, botones, sugerencia de distribución y sesiones permanecen inalterados. Cambio únicamente visual en `focus-resumen.js` y versión de caché en `index.html`.
- QA: sintaxis de JS, render de seis KPIs con títulos diferenciados, cuatro sesiones con ícono, preservación de textos de ayuda y cifras, y ausencia de cambios en datos/funciones. Revisión visual con navegador corporativo pendiente después de confirmar Vercel READY.


## FO-CHG-166 — Resaltar mensaje de agradecimiento (21/11/2026)
- En la pantalla final de la encuesta pública «Estudio de opinión / Estratos 2 y 3+», el texto **«Tu voz puede ayudarnos a mejorar los servicios del hogar.»** pasa a negrita (peso 700) y tamaño 17 px, conservando el color vigente `#b9afcf` y su posición actual.
- Modificación exclusivamente visual de un elemento `<p>` en `neutral-site/index.html`; no se altera ningún otro texto, contenido, campo, validación, botón, formulario, API, base o inscripción.
- QA: comprobación de reemplazo único, integridad del JavaScript inline y comparación del HTML restante. Revisión visual real en navegador pendiente.


## FO-CHG-167 — Pregunta de vínculo laboral telecom y prioridad de estratos en portada (21/11/2026)
- En el paso 3 de la **encuesta pública Estratos 2 y 3+** se incluye una pregunta obligatoria: «¿Tú o algún familiar cercano (pareja, padres, hijos o hermanos) trabajan actualmente en una empresa de telecomunicaciones, como Claro, Tigo, Movistar u otra similar?». Opciones: **Sí** o **No**. Se guarda exactamente la respuesta elegida; nunca se sugiere contestar de determinada manera. Ambos casos pueden completar el formulario.
- La nueva columna **AI** de `RESP_ESTUDIO_OPINION_2026`, con encabezado «Vínculo laboral telecomunicaciones», almacena esa respuesta. La cédula continúa en AH y no se mueve ningún campo existente. La API pública valida obligatoriamente Sí/No antes de guardar y mantiene las verificaciones actuales de cédula/celular, GPS, autorización, disponibilidad y cupos.
- **Elegibilidad:** solo son candidatos seleccionables quienes respondieron **Decido** o **Compartimos** y **No** en el vínculo laboral. **Sí** en telecom provoca **No elegible** aunque la persona participe en las decisiones; quienes no contestaron en inscripciones anteriores se clasifican preventivamente como **Pendiente de verificar vínculo** y no pueden asignarse sin comprobar el dato. No se bloquea la inscripción. Se mantiene la exclusión de los no elegibles en los KPI, cupos, sugerencias, asignación y confirmación tanto en UI como en servidor.
- El tablero añade columnas opcionales **Vínculo laboral telecom** y **Motivo no elegible** en «Ver más columnas»; el filtro No elegibles y el conteo existente incluyen ambas causales. Las columnas permanentes, permisos, notas y datos de pruebas anteriores se conservan.
- **Portada:** se anuncia que buscamos **preferentemente hogares de estrato 3 en adelante**, aclarando que los de **estrato 2 también pueden inscribirse**. Ambos controles del formulario —estrato declarado de la vivienda y estrato de la factura de Afinia— siguen aceptando **2, 3, 4, 5 y 6**; el estrato 2 no excluye ni descalifica.
- **QA requerido:** Sí/No/omisión desde API, persistencia columna AI sin desplazar AH, registros antiguos sin valor, elegibilidad mixta con ambos criterios, exclusión en sugerencias y bloqueo de asignaciones no elegibles, lectura correcta en tablero, permisos, y selección de estrato 2 en ambos campos. Verificar despliegue del sitio público y dashboard corporativo antes de usar la nueva pregunta con participantes reales. Evitar crear inscripciones sintéticas en la base corporativa.


## FO-CHG-168 — Ajuste exacto de textos de portada y vínculo telecomunicaciones (21/11/2026)
- **Portada**: el párrafo comienza «Estamos invitando a personas de 30 a 55 años, preferentemente de hogares de estrato 3 en adelante, que participen en las decisiones sobre los servicios del hogar.» Se elimina solamente la oración final «Si tu hogar es de estrato 2, también puedes inscribirte.» de la portada. **No cambia la elegibilidad**: estrato 2 sigue siendo aceptado y seleccionable cuando se cumplen los demás requisitos tanto en vivienda como en factura.
- **Pregunta obligatoria de vínculo laboral**: texto aprobado «¿Tú o algún familiar trabajan actualmente en una empresa de telecomunicaciones, como Claro, Tigo, Movistar, Fibrazo u otra similar?»; se elimina la especificación de familiares cercanos y se añade Fibrazo como ejemplo. Conserva respuestas Sí/No y su efecto de elegibilidad establecido en FO-CHG-167.
- Cambio restringido a estos dos textos de `neutral-site/index.html`. No se modifican los controles, opciones, validaciones, API, almacenamiento, administración ni las inscripciones. QA: dos reemplazos exactos, integridad JS y preservación de selección de estrato 2.


## FO-CHG-169 — Incorporar Fibrazo como operador y limpiar registros de prueba (21/11/2026)
- En paso 3, «¿Qué proveedor de internet fijo tiene actualmente tu hogar?», se agrega **Fibrazo** como opción explícita entre Movistar y Proveedor local. Se conserva el resto del desplegable, incluido No tengo internet fijo y Otro operador. La API `api/_estudio-opinion.js` permite guardar `operador="Fibrazo"` con el mismo flujo actual y registra el valor en la columna M (Operador); para un operador válido con internet fijo la columna L queda Sí. El dashboard ya muestra el valor mediante el campo Operadores sin cambios visuales adicionales.
- Limpieza final solicitada antes de formularios reales: vaciado de las inscripciones de prueba existentes en las hojas `RESP_ESTUDIO_OPINION_2026`, `RESP_FOCUS_GROUP_2026` y `OBS_ESTUDIO_OPINION_2026`, conservando encabezados, esquema AI de vínculo telecomunicaciones, la marca de publicación Y2 y `CONFIG_ESTUDIO_OPINION_2026` con sus cuatro sesiones y permisos. El conteo específico y su verificación se documentan en el Changelog corporativo.
- QA: comprobación sintáctica de JS, Fibrazo presente como opción única y permitido por la API, conservación de opciones previas, validación y guardado simulado que no toca la base corporativa. Verificación posterior de ausencia de registros y Vercel READY en el dominio público. La limpieza no borra código, configuraciones ni formularios.


## FO-CHG-174 — Eliminación puntual de prueba y motivo de no elegibilidad al final (24/11/2026)
- Se eliminó exclusivamente la inscripción de prueba **Prueba Prueba** con ID `EO-MWTEA2GC-DTHOB` de `RESP_ESTUDIO_OPINION_2026`, registro único previamente verificado en la fila 3, sin observaciones asociadas. Después se verificó ausencia del ID y **21 inscripciones** restantes. Se conservaron encabezados, celdas de configuración, las cuatro sesiones y demás participantes.
- El tablero Focus Groups hace **Motivo no elegible** una columna fija y visible por defecto, siempre la última. Para administradores se muestra inmediatamente después de **Coordenadas**, incluso cuando se muestran otras columnas opcionales. Para quienes no pueden consultar Coordenadas, es la última columna visible. Se aprovecha la propiedad `eligibilityReason` preexistente, que muestra guion para participantes elegibles. No cambian elegibilidad, cupos, datos, estados ni permisos.
- Archivos: `focus-resumen.js` y `index.html` (versión de caché). QA: sintaxis JS y pruebas de orden con columnas predeterminadas, ampliadas y lectura restringida. Verificación visual autenticada pendiente.


## FO-CHG-176 — Ordenamiento por encabezados de inscriptos (25/11/2026)
- Todos los encabezados visibles de la tabla Focus Groups pasan a ser controles de ordenamiento por clic: primer clic **ascendente** y segundo clic **descendente**, con flecha de dirección y `aria-sort` accesible. Se usan botones de cabecera accesibles por teclado y un estilo consistente con FIBRAZO (negro/blanco y verde `#43FFA5`).
- El orden se calcula en memoria, sobre el **conjunto completo de participantes filtrados y buscados**, antes de recortar a las primeras 20 filas del control «Ver más». Se conservan búsqueda, filtros, columnas opcionales y permisos. Al cambiar el criterio se reinicia la visualización a 20 filas, sin tocar las inscripciones ni su orden en Google Sheets.
- Orden natural en español para nombres, apellidos, barrios, operadores, motivos de ineligibilidad y demás campos textuales; numérico para edad, estratos, precisión GPS y cantidad de notas; cronológico para fechas ISO y primera disponibilidad de horario. Sin datos se ordenan al final; empates conservan el orden previo de fuente. Las columnas de acciones, observaciones y coordenadas también admiten orden contextual sin alterar sus botones, notas ni vínculos.
- La columna «Motivo no elegible» permanece visible y fija al final (FO-CHG-174); el encabezado es interactivo pero no afecta elegibilidad, estados, asignación ni guardado. Cambio restringido a `focus-resumen.js`, versión de caché en `index.html` y esta documentación. QA funcional de ascendente/descendente, acentos, números, vacíos, tablas filtradas, 20 filas, encabezados ARIA, rol de lectura y extras; revisar Vercel READY y navegador autenticado.


## FO-CHG-179 — Reprogramación sábado 14:00 → domingo 11:00, preservando inscripciones (26/11/2026)
- **Agenda nueva de cuatro sesiones:** sábado 28/11/2026 a las **09:00**; domingo 29/11/2026 a las **09:00**, **11:00** y **14:00**. La sesión del sábado 28 a las 14:00 ya no se ofrece a nuevas inscripciones. El formulario público anuncia cada día y horas correctos, muestra la opción **11:00 a. m.**, y recuerda que cada persona asiste solo a una sesión.
- La API y la hoja `CONFIG_ESTUDIO_OPINION_2026` mantienen el mismo orden de índices: 28@09, 29@09, 29@11, 29@14. Las cuatro sesiones conservan sus controles de apertura manual. No se cambia la capacidad de 12 por sesión ni duración de 90 minutos.
- **Inscripciones existentes:** no modificar `RESP_ESTUDIO_OPINION_2026` (disponibilidad AG, asignaciones AC, estado R, identidad ni demás campos). Auditoría previa: 26 inscripciones, **11 con disponibilidad para el sábado 28 a las 14:00**, y ninguna asignada todavía a una sesión. Todas sus preferencias históricas quedan intactas; no se asigna automáticamente la nueva fecha. En el resumen se muestra el horario antiguo como «horario anterior, por reubicar» y un aviso con el recuento. Los inscritos que solo tenían disponible el horario anterior no se incorporan por defecto a cupos o propuestas del domingo.
- Reubicación posterior: administración puede elegir manualmente la nueva sesión domingo 29 a las 11:00 para quienes habían seleccionado el horario antiguo, solo después de confirmar expresamente que el participante acepta el cambio. El tablero solicita confirmación y la API exige `confirmLegacyMove=true`; otras restricciones de disponibilidad, rol y elegibilidad se preservan. Otras opciones ya disponibles para cada inscrito siguen funcionando.
- Actualizaciones: `neutral-site/index.html`, `api/_opinion-admin.js`, `focus-resumen.js`, `index.html` (nuevo bust de caché), hoja de configuración, Manual y Changelog. QA: validación de cuatro sesiones y estados, guardado simulado de registro nuevo a las 11, conservación de las 11 preferencias, bloqueo de cambios automáticos, controles y despliegues. No crear registros de prueba en la base productiva.

- **QA posterior de FO-CHG-179:** si más adelante una persona con disponibilidad histórica del sábado 14:00 es reubicada manualmente a domingo 11:00 con confirmación explícita, el resumen contabiliza esa sesión como disponible y asignada para esa persona y el algoritmo de sugerencias respeta el cupo ya ocupado. La hoja conserva su preferencia original y el horario nuevo queda solo como asignación explícita. Sin autorización de cambio ni asignación, las personas siguen excluidas de la nueva disponibilidad.


## FO-CHG-180 — Optimización mínima del estado público ante cuota de Google Sheets (27/11/2026)
- **Incidente:** la página pública indicó «Formulario temporalmente no disponible / No pudimos comprobar que la convocatoria esté habilitada». Los logs corporativos registraron varios `GET /api/estudio-opinion` con `Quota exceeded ... Read requests per minute per user` (429), simultáneos a fallas de lectura en otras APIs del mismo proyecto. Se comprobó en ambos dominios que la convocatoria seguía habilitada y que las cuatro sesiones nuevas estaban abiertas; no era un cambio de disponibilidad ni pérdida de datos.
- **Mitigación de bajo impacto:** `GET /api/estudio-opinion?config=1` usa una sola consulta `spreadsheets.values.batchGet` para `PUBLIC_ENABLED` (Y1:Y2) y `CONFIG_ESTUDIO_OPINION_2026` (A2:E5), en lugar de repetidas llamadas a configuración, creación de estructuras, encabezados y datos de disponibilidad. Los cuatro identificadores de sesión se verifican antes de responder. No cambia ninguna regla de inscripción.
- Se cachea la última respuesta válida durante **45 segundos por instancia**; en caso de 429 se puede reutilizar durante un máximo de **180 segundos**. El GET público envía `Cache-Control: public, max-age=20, s-maxage=60, stale-while-revalidate=180`, y el formulario deja de forzar `fetch(cache:no-store)` sobre esa URL. Ningún dato personal ni respuesta de participante se cachea. Si un servidor nuevo no dispone de un estado ya verificado y Google falla, mantiene el mensaje de error en lugar de inventar el estado.
- `readPublication` ya no ejecuta `ensureTab` para cada verificación pública; lee la política en Google Sheets directamente. **Cada POST continúa comprobando el valor real de publicación** y no se habilita el registro contra una convocatoria cerrada. Tras un cambio administrativo de publicación se invalida el caché en memoria.
- Se conservan las cuatro sesiones del FO-CHG-179 (sábado 09:00; domingo 09:00, 11:00 y 14:00), todos los registros existentes y las reglas de elegibilidad, roles y cupos. No se cambia el manejo general de Google Sheets en otros dashboards. El límite de lecturas de Google es compartido: para evitar 429 en todos los sistemas se requiere un análisis transversal separado.
- Archivos: `api/_estudio-opinion.js` y `neutral-site/index.html`. QA con stubs de Sheets: configuración y apertura, lectura batch única, caché, preservación de no-escritura y política real en POST; verificar después ambos despliegues READY y respuesta API real sin crear inscripciones sintéticas.


## FO-CHG-181 — Cierre sábado 28 09:00 y disponibilidad exclusiva domingo (27/11/2026)
- **Alcance pedido:** dejar cerrada a nuevas preinscripciones la sesión de **sábado 28/11/2026 a las 09:00**. Las tres opciones seleccionables del domingo 29/11/2026 son **09:00, 11:00 y 14:00**; no se modifican sus estados abiertos, cupos, reglas de elegibilidad ni duración.
- **Fuente operativa:** en `CONFIG_ESTUDIO_OPINION_2026`, sesión `2026-11-28@09:00` pasa de `TRUE` a **`FALSE`** en columna D (fila 2), con trazabilidad en E2. Las otras tres sesiones continúan `TRUE`. El backend existente utiliza `open` de esa misma hoja para validar selecciones y rechaza solicitudes a una sesión cerrada. Se conserva el ID y el historial del sábado para consultar las disponibilidades existentes en el dashboard; no se alteran preferencias, asignaciones ni participantes.
- **Formulario público:** portada y paso de selección anuncian solamente **domingo 29 de noviembre**, horarios **09:00 / 11:00 / 14:00**. Se adecuan rótulo e instrucciones de selección, manteniendo la aclaración de que cada persona participa en una sola sesión. La lista de casillas muestra solamente sesiones **abiertas del domingo**: barrera puntual para impedir que el caché temporal introducido por FO-CHG-180 haga reaparecer la casilla del sábado al consultar una configuración antigua. No se cambia el caché ni la estructura de la API.
- **Tablero Focus Groups:** conserva el sábado como tarjeta histórica marcada **Cerrado**, y mantiene la disponibilidad original de quienes lo habían indicado. No se reubica nadie automáticamente; para nuevas asignaciones, la coordinación deberá usar la disponibilidad real de cada participante y los controles de la UI. No se hicieron escrituras en las hojas de inscripciones.
- **Archivos:** `neutral-site/index.html`, documentación funcional y técnica, Changelog y Manual. Verificaciones: tabla de configuración con sábado FALSE/domingos TRUE; cliente con casillas de domingo únicamente, incluidos valores antiguos en caché; sintaxis JS y renderización; API pública `?config=1`, Vercel READY y revisión de formulario en vivo. Los demás formularios y dashboards permanecen fuera de alcance.


## FO-CHG-182 — Gestión manual de no elegibles y filtro de disponibilidad (27/11/2026)
- En el Dashboard Focus Groups, **Sesión asignada**, **Estado** y **Guardar** son accesibles al administrador también para inscriptos **No elegible**. La columna **Motivo no elegible** permanece visible y su clasificación sigue calculada exclusivamente a partir de las respuestas de decisión del hogar y vínculo laboral en telecomunicaciones. Las cuentas de solo lectura no pueden editar.
- Se permite guardar `Contactado a confirmar` / `No asistirá` sin asignación. Para guardar una sesión asignada o estado `Confirmado` de un no elegible, se requiere confirmación explícita en UI y `overrideIneligible=true` validado por API. Se conservan las validaciones de horarios disponibles, roles, estados permitidos, y confirmación del cambio histórico sábado 14:00 → domingo 11:00.
- Las personas no elegibles asignadas manualmente consumen cupo en **asignados/confirmados/contactados** y en la reserva de la sugerencia automática, que no las redistribuye ni las cambia a elegibles. Los KPI de personas elegibles disponibles y la lista de propuestas automáticas siguen excluyendo los no elegibles sin asignación.
- Bajo la cabecera **Disponibilidad** se incorpora un filtro exacto por sesión, con todas las sesiones (incluso sábado 09:00 cerrado e histórico sábado 14:00), y `Todas las disponibilidades`. Muestra cada persona que seleccionó el horario elegido en su lista de disponibilidad, **aunque también seleccionó otros**; incluye no elegibles. Filtra antes de ordenar y paginar y se respeta en CSV. Al usar este filtro se limpian filtros de fecha/día/hora anteriores; al entrar desde la tarjeta **Ver inscriptos** se limpia el selector. Los filtros de campaña, estado, búsqueda y demás columnas siguen disponibles; los estados filtrados incluyen no elegibles contactados.
- Ningún participante, disponibilidad, estado, asignación ni configuración de sesiones se modificó durante la implementación. Sábado 28 09:00 permanece cerrado para inscripción pública y domingos 29 09:00/11:00/14:00 abiertos. Se tocaron únicamente `focus-resumen.js`, `api/_opinion-admin.js`, `index.html` (caché) y documentación. Pruebas API simuladas, controles de rol, datos históricos, filtro y paginación; verificación de despliegue Vercel y navegador autenticado.


## FO-CHG-183 — Corrección de solapamiento en la columna Disponibilidad (27/11/2026)
- Motivo: el texto «Sáb 28: 14:00 (horario anterior, por reubicar)» no cabía en la columna Disponibilidad de ancho fijo (185 px) y su estilo `white-space:nowrap` lo pintaba encima de Sesión asignada.
- En la visualización de la disponibilidad histórica `2026-11-28@14:00`, mostrar únicamente **«Horario por reubicar»**; conservar la referencia «Horario anterior: sábado 28, 2:00 p. m.» como tooltip HTML para quien necesite conocerla. No modificar ni borrar el ID original de la disponibilidad o los registros.
- En la celda de Disponibilidad, utilizar `min-width:0`, `max-width:100%`, `white-space:normal` y `overflow-wrap:anywhere` para permitir que el contenido permanezca dentro de su columna sin tapar la sesión asignada. Otros horarios siguen mostrándose por fecha. Mantener filtro de disponibilidad, sesiones, asignaciones, botones, permisos, datos y reglas de negocio intactos.
- Archivos modificados: `focus-resumen.js`, `index.html` (versión de asset para refrescar caché) y documentación; sin cambios en backend, Google Sheets de participantes ni configuración de convocatorias. Validación: sintaxis JS, salida de disponibilidad histórica y mixta, CSS, preservación de filtro y Vercel READY; verificación visual autenticada pendiente si no hay acceso al navegador.


## FO-CHG-184 — Asignación manual de cualquier sesión y horario histórico legible (27/11/2026)
- En **Sesión asignada**, el administrador puede elegir cualquiera de las **cuatro sesiones oficiales**: sábado 28/11 09:00 y domingo 29/11 09:00, 11:00 o 14:00, incluso si la disponibilidad declarada por la persona no incluía ese horario. El sábado a las 09:00 permanece **cerrado para nuevas inscripciones públicas**, sin impedir una asignación administrativa por acuerdo telefónico. La sesión sustituida de sábado 28 14:00 no reaparece para nuevas asignaciones; si ya existe como asignación histórica, se conserva en la selección para no perder información.
- Para cambiar a un horario no declarado, la interfaz pide confirmar el acuerdo por teléfono y la API exige `confirmDifferentAvailability=true`. Para el caso específico sábado 28 14:00 histórico → domingo 29 11:00 sigue siendo obligatorio `confirmLegacyMove=true`; no puede eludirse mediante la confirmación genérica. No se repite la confirmación de disponibilidad cuando se mantiene una asignación previamente guardada y solo cambia el estado. La gestión de no elegibles conserva la exigencia independiente `overrideIneligible=true` y **no altera la clasificación**.
- Toda persona ya **asignada manualmente** ocupa su cupo en los contadores y queda protegida frente a **Sugerir distribución**, incluso si su estado es Preinscrito o Contactado a confirmar; los participantes sin asignación se siguen sugiriendo según su disponibilidad declarada. Al asignar a un horario no declarado se modifica únicamente la sesión asignada y los metadatos de actualización; la disponibilidad original en Sheets permanece intacta.
- La disponibilidad histórica del sábado 28 14:00 ahora se visualiza como **«Sáb 28 · 14:00 (horario a reubicar)»**, con ajuste de líneas en su propia columna (FO-CHG-183), y conserva detalle en tooltip. El filtro de disponibilidad histórica también utiliza esa etiqueta. No cambia el identificador de sesión guardado.
- Archivos: `focus-resumen.js`, `api/_opinion-admin.js`, `index.html` (actualización de caché) y esta documentación. QA: sintaxis JS, cuatro opciones por fila, reubicaciones con y sin confirmación, caso histórico especial, rol y elegibilidad, bloqueo de redistribución, cupos y texto de columna. No se editan respuestas de producción ni se reactivan despliegues automáticos; publicar mediante despliegue controlado corporativo.


## FO-CHG-185 — Cierre de domingo 29 09:00 y selección pública exclusiva 11:00/14:00 (27/11/2026)
- Se cerró **únicamente** la sesión `2026-11-29@09:00` para nuevas preinscripciones en la configuración oficial `CONFIG_ESTUDIO_OPINION_2026`, fila 3, columna **D**: `FALSE` (con trazabilidad en E3). Las dos sesiones abiertas del domingo 29/11/2026 son `2026-11-29@11:00` y `2026-11-29@14:00` con valor `TRUE`. El sábado 28 09:00 permanece cerrado; la sesión histórica sustituida de sábado 28 14:00 sigue sin ofrecerse a nuevos inscritos.
- En el formulario público `neutral-site/index.html`, la portada indica solo **domingo 29, 11:00 a. m. o 2:00 p. m.**. El selector de disponibilidad muestra únicamente los horarios del domingo 11:00 y 14:00 que figuran abiertos en la API. Además de `slot.open`, la interfaz limita explícitamente las horas a `11:00` y `14:00` para evitar que una versión de la configuración pública en caché (FO-CHG-180) reintroduzca el horario 09:00.
- **Registros existentes:** no se eliminan ni reescriben las disponibilidades, asignaciones, estados u observaciones de los participantes que previamente marcaron el domingo 09:00. El Dashboard Focus Groups sigue mostrando las cuatro sesiones oficiales (las de 09:00 marcadas como cerradas) con posibilidad de coordinación manual según FO-CHG-184. Se preservan permisos, cupos, reglas de elegibilidad, estado de convocatoria, API de inscripción y restantes dashboards. No se modifica el backend corporativo ni se reactivan despliegues automáticos pausados.
- QA: readback de las cuatro filas de configuración, sintaxis JS del formulario, texto de horario público, exclusión de 09:00 incluso con `open=true` cacheado, inclusión de 11:00 y 14:00; verificación de publicación Vercel READY y API real `?config=1`. No crear registros de prueba en producción.


## FO-CHG-191 — Cierre de convocatoria y consulta protegida (29/11/2026)
- Se bloquean los POST públicos de inscripción y verificación de duplicados, independientemente de la configuración almacenada o cacheada. Se conserva el acceso administrativo.
- La portada pública muestra agradecimiento y aviso de futuras sesiones en el mismo enlace. Las preguntas originales se sirven exclusivamente tras validar la clave de consulta en el servidor mediante OPINION_PREVIEW_PASSWORD (variable sensible de producción); se limita la frecuencia de intentos. No se incluye la clave en el repositorio.
- Consulta de solo lectura: campos deshabilitados, sin envío, sin geolocalización y sin verificación de datos personales. No se modifican registros históricos.
- QA: sintaxis de scripts validada. Pendiente confirmar variable de entorno y comprobar publicación, acceso autorizado/no autorizado y rechazo de inscripciones en producción.
