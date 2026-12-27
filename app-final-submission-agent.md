# AGENT.md — DermAI: especificación para la entrega final (Brandstorm 2027)

> Documento de especificación para GitHub Copilot. Léelo completo antes de escribir código.
> Estado: borrador para discusión del equipo. Los puntos marcados como **[DECIDIR]** requieren confirmación humana antes de implementarse.

---

## 1. Contexto del reto

- **Reto:** L'Oréal Brandstorm 2027.
- **Misión:** "Pioneer AI-powered skin health and beauty".
- **Playing field principal:** 2. *Design personalized support & education*. El brief pide "re-establecer la ciencia como fuente universal de verdad" frente a la desinformación.
- **División objetivo:** L'Oréal Dermatological Beauty (marcas de referencia: La Roche-Posay, CeraVe, Vichy, SkinCeuticals, SkinBetter Science).
- **Entregables del brief:**
  - Un deck de **exactamente 3 diapositivas**, sin video dentro del deck.
  - Un **video de 3 minutos** sobre el equipo (no sobre la idea).
  - Una **sección obligatoria de Responsible AI** dentro del deck.

### Idea central (en una frase)

DermAI es una app móvil que ofrece orientación personalizada sobre la piel combinando fotos tomadas con el celular, un cuestionario de hábitos y, de forma opcional, datos farmacogenómicos. Entrega recomendaciones **explicables, con fuentes y derivación a profesionales**. Nunca diagnostica.

> **[DECIDIR]** Existen dos borradores con enfoques distintos:
> - *DermaSource* (documento de idea): una capa de respuestas con corpus curado y citas para asistentes de IA.
> - *DermAI: Implementación técnica*: una app móvil con captura de fotos, cuestionario y motor de reglas.
>
> Este AGENT.md toma la **app móvil (DermAI)** como base, porque es la que se va a construir. Incorpora el enfoque de fuentes revisadas y citas de DermaSource como requisito transversal del motor de recomendaciones.

---

## 2. Tono y experiencia de marca

**Referencia de tono:** vibe de matchmaker / Tinder. Divertido y creativo, pero **no invasivo ni exagerado**.

Reglas de tono:
- La experiencia se siente como "encontrar tu match de piel", no como un examen médico.
- Usa metáforas de emparejamiento con moderación: "match", "compatibilidad", "tu rutina ideal", tarjetas para deslizar. Nada de corazones animados en cada pantalla ni de lenguaje de citas explícito.
- Microcopy cálido, en español neutro-mexicano, sin jerga médica sin explicación.
- Animaciones sutiles (transiciones de tarjetas, puntuación de compatibilidad que sube). Sin confeti ni efectos intrusivos.
- Cada pantalla de resultados termina con un aviso breve y visible: "Esto es orientación educativa, no reemplaza a un dermatólogo".
- La diversión nunca oculta una derivación. Si hay señales de alarma, el tono cambia a serio y directo.

---

## 3. Funcionalidades (requisitos)

### 3.1 Onboarding y consentimiento
- Registro con correo o cuenta OAuth 2.0.
- **Consentimiento granular** en casillas separadas: fotos, datos de salud, datos genéticos, uso de datos para mejorar el modelo (opt-in). Revocación desde ajustes.
- Explicación clara de qué no hace la app (no diagnostica, no recomienda recetados).

### 3.2 Captura guiada de fotos
- Guía en pantalla (encuadre, distancia, luz) y **control de calidad local** antes de enviar: desenfoque e iluminación.
- Si la foto no pasa el control, se explica el motivo con un mensaje amable y se permite reintentar.
- Zonas: rostro, cuello, dorso de la mano, etc.

### 3.3 Cuestionario adaptativo
- Tipo de piel percibido, sensibilidad, alergias conocidas **y no diagnosticadas** (reacciones previas a productos).
- Medicamentos y hormonas (ciclo, anticonceptivos, embarazo, si aplica).
- Dieta y rutina actual; productos en uso.
- Las preguntas se adaptan: si el usuario reporta una reacción, se profundiza en ese tema.
- Pregunta preliminar de hábitos "360" (alimentación, productos, rutina).

### 3.4 "Match de piel": tarjetas para deslizar
- Tarjetas de **rutinas y productos** (máscaras, protectores solares, retinol, etc.) que el usuario desliza:
  - Deslizar a la derecha: "me interesa" (guarda en favoritos).
  - Deslizar a la izquierda: "no me sirve" (aprende preferencias).
- Cada tarjeta muestra un **puntaje de compatibilidad** (0–100) con su explicación, sus fuentes y sus contraindicaciones.
- Un puntaje alto nunca reemplaza una contraindicación: las reglas de seguridad tienen prioridad.

### 3.5 Compatibilidad con influencers y productos
- Perfil de piel de un influencer (datos públicos y declarados por el propio influencer). Se calcula compatibilidad con el perfil del usuario.
- **Nunca** exponer datos sensibles de terceros ni datos de salud del usuario al influencer.
- Explicaciones amigables: "Coinciden en piel mixta; tu sensibilidad es mayor, así que revisa la concentración".

### 3.6 Explicación de tratamientos
- Mascarillas, láseres, microcorrientes y radiofrecuencia: qué hacen, cómo funcionan a nivel técnico y sus contraindicaciones.
- Lenguaje simple, con una sección "¿por qué?" expandible.

### 3.7 Alertas de derivación
- Si el análisis o las respuestas sugieren una condición que requiere atención, la app recomienda consultar a un dermatólogo o farmacéutico.
- Lista de **señales de alarma** (lesiones que cambian, sangrado, reacción severa, fiebre con erupción): mensaje serio, sin tono de juego, con ruta clara a atención médica.
- Cada derivación queda registrada de forma anonimizada para revisión humana.

### 3.8 Historial y seguimiento
- Línea de tiempo de fotos y cambios de la piel. Las fotos originales se eliminan tras extraer rasgos, salvo consentimiento para seguimiento.

### 3.9 Módulo farmacogenómico (opcional, fase 4)
- Ingesta de resultados en formato estructurado (por ejemplo HL7 FHIR).
- Se muestra como **información de riesgo educativa**, no como diagnóstico ni cambio de tratamiento.
- Ejemplo de regla: portadores de HLA-B*58:01 con alopurinol generan alerta para consultar al médico.
- Cada regla guarda su fuente y versión.

---

## 4. Motor de IA

### 4.1 Análisis de imagen
- Modelo de visión preentrenado y afinado (transfer learning), con dos tareas:
  - (a) Rasgos generales: hidratación aparente, enrojecimiento, manchas, textura.
  - (b) Triaje de lesiones que requieren referencia médica. **Siempre triaje, nunca diagnóstico.**
- Servicio de inferencia separado, en GPU bajo demanda.

### 4.2 Equidad (diferenciador obligatorio)
- Evaluación **estratificada por tono de piel** (Fitzpatrick I–VI o Monk).
- Reporte de métricas por subgrupo y por tipo de dispositivo.
- Validación con fotos de celular, no solo con imágenes clínicas.
- Si el desempeño en Fitzpatrick IV–VI es menor, la app **lo declara** y reduce la confianza mostrada, en lugar de ocultarlo.

### 4.3 Motor de reglas y recomendaciones
- Capa 1 (prioridad): reglas clínicas explícitas: contraindicaciones, interacciones con medicamentos, alergias declaradas.
- Capa 2: modelo de ranking para ordenar rutinas y productos según el perfil.
- Regla de oro: **si la capa 1 bloquea, la capa 2 no puede recomendar**.

### 4.4 Fuentes revisadas (requisito transversal)
- Cada recomendación muestra **de dónde viene**: guía, literatura o contenido revisado por dermatólogos.
- Si no hay fuente aprobada que respalde una afirmación, el sistema no la muestra. Mejor una respuesta honesta de "no tengo información suficiente" que una respuesta sin respaldo.
- Versionado del corpus; revisión trimestral.

### 4.5 Confianza
- Cada resultado incluye un nivel de confianza visible. Si la confianza es baja, la app deriva en lugar de responder con certeza.
- Se mide y reporta la tasa de respuestas rechazadas por baja confianza.

---

## 5. Privacidad y datos

- Fotos faciales, datos de salud, genéticos y hábitos alimenticios son **datos sensibles**: nivel de protección máximo.
- **Minimización:** guardar solo lo necesario; separar imagen de identidad; seudonimizar identificadores genéticos.
- **Seguridad:** TLS 1.2 o superior en tránsito, cifrado en reposo, control de acceso por roles, bitácoras de acceso.
- **Marco legal:** Ley Federal de Protección de Datos Personales en Posesión de los Particulares (reforma 2024). Verificar el texto vigente en el DOF antes de afirmar cumplimiento.
- No guardar identificadores personales en registros de análisis. Las consultas se anonimizan antes de cualquier revisión humana.
- Entrenamiento con datos de usuarios: **solo opt-in y documentado**.

---

## 6. Arquitectura técnica

| Capa | Tecnología sugerida |
|---|---|
| Cliente móvil | React Native (o Flutter), iOS y Android. Cámara con guía y validación local. |
| Backend | FastAPI (Python) o Node.js. API REST o GraphQL. OAuth 2.0. |
| Inferencia | Contenedor separado con modelo de visión. GPU bajo demanda. |
| Reglas y ranking | Motor de reglas explícitas + modelo de ranking. |
| Datos | PostgreSQL (perfiles, cuestionarios, recomendaciones); almacenamiento de objetos cifrado para imágenes; catálogo versionado de productos y tratamientos. |
| Farmacogenómica | Ingesta FHIR (opcional). |

Reglas de implementación:
- Interfaces claras entre cliente, API, inferencia y motor de reglas. Cada servicio se puede probar por separado.
- Las pruebas de equidad son parte del pipeline de evaluación, no un extra manual.
- Ningún modelo se despliega sin su reporte de métricas por tono de piel.

---

## 7. Criterios de evaluación del jurado (aplicar en cada decisión)

### 7.1 Criterios del proyecto

| Criterio | Qué debe demostrar la app | Cómo se cubre en el código y el producto |
|---|---|---|
| **Innovador** | Algo que los asistentes generales no hacen: respuestas con fuentes revisadas, derivación y matching de piel. | Motor de fuentes (4.4), tarjetas de match (3.4), derivación (3.7). |
| **Sostenible** | Impacto real: menos compras erróneas, menos viajes innecesarios a clínica. | Métrica de compras reconsideradas o consultas evitadas (KPI). Rutinas que priorizan productos ya en uso. |
| **Inclusivo** | Funciona para todos los tonos de piel y para usuarios sin acceso fácil a dermatología. | Evaluación por Fitzpatrick (4.2), captura en celular, lenguaje simple, accesibilidad (contraste, lectores de pantalla). |
| **Factible** | Un prototipo real y un camino claro a producción. | Fases de implementación (sección 8), stack maduro, alcance de un solo mercado y tipo de consulta. |
| **Escalable** | Aplicable en otros países de la división. | Reglas y corpus versionados por país; adaptación de idioma y regulación local. |

### 7.2 Criterios del equipo (preparar en el video de 3 minutos)

El video responde cinco preguntas. Cada una necesita un **ejemplo real del equipo**, no frases genéricas:

1. **Juicio:** ¿qué guió una decisión difícil del proyecto? (ejemplo: alcance División vs. marca, o app vs. asistente).
2. **Resiliencia:** ¿qué obstáculo enfrentaron y cómo lo superaron?
3. **Ambición:** ¿cuál es la visión a largo plazo?
4. **Empatía:** ¿cómo se apoyan entre ustedes?
5. **Agilidad de aprendizaje:** ¿qué tema desconocido enfrentaron (por ejemplo farmacogenómica) y cómo lo abordaron?

> Dato para el código y la documentación: el repositorio debe tener un historial de commits que muestre el aprendizaje y las decisiones tomadas. Sirve de evidencia para la agilidad de aprendizaje y la resiliencia.

---

## 8. Fases de implementación

1. **Fase 0 (1 semana):** definir alcance de triaje vs. educación; revisión legal de consentimiento; elegir dataset público inicial y revisar licencias.
2. **Fase 1 (2–3 semanas):** captura de fotos con control de calidad; cuestionario; backend mínimo; panel de métricas.
3. **Fase 2 (3–4 semanas):** modelo de rasgos generales con fine-tuning; evaluación por tono de piel; motor de reglas de contraindicaciones.
4. **Fase 3 (2–3 semanas):** tarjetas de match; recomendaciones de rutina y productos; explicaciones; alertas de derivación.
5. **Fase 4 (opcional):** ingesta farmacogenómica; pruebas con usuarios y dermatólogos.
6. **Fase 5:** piloto con grupo pequeño; medición de métricas técnicas y de experiencia; documentación para el jurado.

**Prioridad para la entrega:** Fases 0–3 completas y funcionando. Fase 4 solo si el tiempo lo permite.

---

## 9. Métricas (KPIs) a instrumentar

- **Precisión de fuentes:** % de respuestas con cita verificable (meta: 100%).
- **Derivaciones correctas:** % de derivaciones que un profesional confirma como apropiadas.
- **Equidad:** diferencia de calidad entre fototipos I–VI (meta: mínima).
- **Adopción:** consultas por mes; usuarios que regresan.
- **Impacto en farmacia:** derivaciones que terminan en compra o seguimiento.
- **Confianza:** calificación de utilidad y veracidad por el usuario.
- **Rechazo por baja confianza:** % de respuestas no emitidas por baja confianza.

---

## 10. Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| Diagnóstico percibido como médico | Lenguaje de apoyo, avisos visibles, derivación automática. |
| Sesgo por tono de piel | Evaluación estratificada, recolección propia con consentimiento. |
| Fuga de datos sensibles | Cifrado, minimización, auditorías, seudonimización. |
| Recomendaciones con interacciones peligrosas | Motor de reglas con prioridad sobre el ranking. |
| Regulación de software médico | Empezar con un mercado y un tipo de consulta (protector solar y retinol). |
| Costo de inferencia | Caché, modelos cuantizados, inferencia por lotes. |

---

## 11. Reglas para GitHub Copilot

- **No** generes diagnósticos, recomendaciones de medicamentos recetados ni cambios de tratamiento.
- **Siempre** incluye fuente y versión en cada regla o recomendación.
- **Siempre** aplica las reglas de seguridad antes que el ranking.
- **Nunca** guardes identificadores personales en logs, analítica ni entrenamiento sin opt-in.
- **Nunca** muestres una recomendación sin nivel de confianza.
- Textos de interfaz en español neutro-mexicano, con el tono de la sección 2.
- Cada módulo nuevo incluye pruebas, incluidas pruebas por tono de piel cuando toque el modelo.
- Si una tarea requiere decidir algo marcado **[DECIDIR]**, detente y pregunta; no lo asumas.

---

## 12. Pendientes antes de entregar

- [ ] Confirmar el enfoque: app móvil (DermAI) o capa de fuentes (DermaSource). **[DECIDIR]**
- [ ] Confirmar si se menciona a las cinco marcas o solo a la división. **[DECIDIR]**
- [ ] Revisar el **reglamento oficial de Brandstorm 2027** y verificar requisitos del deck y del video.
- [ ] Buscar estadísticas nacionales de dermatólogos en México. El estudio global de referencia no reporta datos de México.
- [ ] Validar el marco legal vigente de datos personales y de salud.
- [ ] Validar los puntajes iniciales de autoevaluación contra los criterios del jurado.
- [ ] Preparar ejemplos reales del equipo para las cinco preguntas del video.
- [ ] Definir el stack final y estimar costos de nube.
