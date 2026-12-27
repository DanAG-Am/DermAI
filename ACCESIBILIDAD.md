# Auditoría de accesibilidad de DermAI

## Alcance

Se revisaron las especificaciones locales `app-final-submission-agent.md` y el flujo implementado de DermAI.
El archivo `prompt-modulos-pendientes.md` no existe en el workspace, por lo que no pudo consultarse.

## Criterios aplicados

| Criterio WCAG | Pantalla | Severidad | Corrección |
|---|---|---|---|
| 1.3.1 Información y relaciones | Autenticación y formulario genético | A | Se agregaron etiquetas visibles y `accessibilityLabel` a los campos. |
| 1.4.1 Uso del color | Captura de fotos y selección | A | Los estados muestran texto e icono además de color. |
| 1.4.3 Contraste mínimo | Botones y navegación | AA | Los textos principales usan tinta oscura sobre coral y blanco sobre rojo oscuro según el estado. |
| 1.4.4 Cambio de tamaño del texto | Todas | AA | Los contenedores principales usan ancho máximo y sin anchuras fijas internas incompatibles con reflujo. |
| 1.4.10 Reflujo | Tarjetas y contenido | AA | La tarjeta de match usa ancho relativo y se probó el reflujo a 320 px. |
| 1.4.11 Contraste no textual | Controles y campos | AA | Campos y botones conservan bordes oscuros visibles. |
| 2.3.3 Animación por interacción | Bienvenida | AAA, buena práctica | La entrada respeta `isReduceMotionEnabled` y no requiere movimiento para comprender el contenido. |
| 2.4.3 Orden del foco | Web | A | Se conservó el orden visual de encabezado, controles y acciones principales. |
| 2.5.1 Gestos de puntero | Match | A | Guardar y descartar tienen botones equivalentes. |
| 2.5.7 Movimientos de arrastre | Match | AA | Los botones "Me interesa" y "No me sirve" ofrecen acciones sin arrastre. |
| 2.5.8 Tamaño objetivo | Match y botones | AA | Las acciones de match usan botones de 62×62 px y todos los controles principales superan 24×24 px. |
| 3.1.1 Idioma de la página | App web | A | El documento web se declara como `es-MX`. |
| 3.3.1 Identificación de errores | Autenticación y carga genética | A | Los errores se muestran con texto explícito e icono. |
| 3.3.2 Etiquetas o instrucciones | Formularios | A | Cada campo tiene etiqueta visible y ayuda accesible. |
| 4.1.3 Mensajes de estado | Match, cámara y derivación | AA | Se añadieron regiones de estado, alertas y anuncios de cambio de tarjeta. |

## Resultado por pantalla

| Pantalla | Resultado |
|---|---|
| Onboarding y autenticación | Etiquetas, errores, foco visual y contraste revisados. Falta prueba manual con lector de pantalla. |
| Consentimiento | Casillas con nombre y estado accesible; requiere prueba manual adicional. |
| Captura guiada | Texto alternativo, galería y región de estado añadidos; el control real de desenfoque sigue dependiente de implementación nativa futura. |
| Cuestionario | Opciones como botones con estado seleccionado y nombre accesible. |
| Tarjetas match | Acciones equivalentes, nombres y anuncios implementados. |
| Derivación y alarma | Región assertiva, lenguaje serio y acción clara. |
| Directorio y comparación | Contenido vacío o de ejemplo claramente marcado. |

## Problemas abiertos

| Problema | Severidad | Estado |
|---|---|---|
| VoiceOver no ha sido probado manualmente en esta sesión | AA | Abierto |
| TalkBack no ha sido probado manualmente en esta sesión | AA | Abierto |
| El modo oscuro todavía no existe como preferencia configurable | AA | Pendiente |
| La calidad real de desenfoque e iluminación necesita visión local y pruebas físicas | A | Pendiente |

## Pruebas

- Playwright + axe-core revisan niveles WCAG 2.2 A/AA críticos y reflujo a 320 px.
- Ejecutar:
  - `npm run test:a11y`
  - `npm run typecheck`

**No se declara conformidad completa ni se afirma prueba con lectores de pantalla sin haberla realizado manualmente.**
