# Especificación de desarrollo: DermAI

Versión: 1.0  
Estado: lista para implementar  
Idioma de interfaz y documentación: español neutro-mexicano

## 1. Propósito

Construir DermAI como un prototipo móvil funcional para L'Oréal Brandstorm 2027.

DermAI ofrece orientación educativa sobre piel mediante:

- Captura guiada de fotografías.
- Cuestionario adaptativo.
- Recomendaciones explicables.
- Tarjetas tipo match para rutinas y productos.
- Evaluación de compatibilidad.
- Reglas de seguridad.
- Fuentes revisadas y versionadas.
- Derivación a profesionales.
- Seguimiento básico de cambios.

La app nunca debe diagnosticar, recomendar medicamentos recetados ni indicar cambios de tratamiento.

## 2. Alcance decidido

Estas decisiones cierran ambigüedades para el prototipo:

- Construir la app móvil, no solamente la capa conversacional DermaSource.
- Trabajar en el Playing field 2: apoyo y educación personalizados.
- Usar el alcance de la División L'Oréal Dermatological Beauty.
- Mantener marcas como referencias futuras o datos de contenido; no asumir integración comercial real en el MVP.
- Limitar el prototipo inicial a educación sobre protector solar y retinol.
- Omitir la farmacogenómica del MVP.
- Evitar cambios médicos sin datos clínicos validados.
- Crear una demostración completamente funcional sin herramientas privadas ni pagos obligatorios.

## 3. Requisitos para el MVP

### 3.1 Registro y consentimiento

Implementar:

- Registro mediante correo o OAuth 2.0.
- Consentimiento separado para fotos.
- Consentimiento separado para datos de salud.
- Consentimiento separado para datos genéticos.
- Consentimiento para entrenamiento del modelo.
- Revocación desde Ajustes.
- Explicación visible de que DermAI no diagnostica ni reemplaza a un dermatólogo.
- Política de eliminación de datos y cuenta.

Los datos genéticos no se implementan en el MVP.

El consentimiento para mejorar el modelo debe ser opt-in.

### 3.2 Captura de fotografías

Implementar una cámara guiada con:

- Encadre facial.
- Indicaciones de distancia.
- Indicaciones de iluminación.
- Validación local de desenfoque.
- Validación local de iluminación.
- Permitido reintentar.
- Mensajes claros para cada problema.
- Zonas: rostro, cuello y dorso de la mano.

La app no debe enviar una foto hasta que se verifique el consentimiento correspondiente y el control de calidad local.

Las fotos originales deben ser temporales. Solo se pueden conservar para seguimiento si existe consentimiento específico.

### 3.3 Cuestionario adaptativo

Preguntar por:

- Tipo de piel percibido.
- Sensibilidad.
- Reacciones previas.
- Alergias declaradas.
- Medicamentos relevantes.
- Embarazo o anticonceptivos, si aplica.
- Productos usados actualmente.
- Rutina actual.
- Hábitos de alimentación.
- Exposición solar.

Si el usuario reporta una reacción, agregar preguntas sobre:

- Producto asociado.
- Fecha aproximada.
- Tipo de reacción.
- Severidad.
- Atención médica previa.

Usar una pregunta por pantalla para mantener el flujo rápido.

Permitir omitir preguntas no esenciales sin bloquear el resultado.

### 3.4 Resultados educativos

Cada resultado debe mostrar:

- Nivel de confianza.
- Explicación breve.
- Factores que influyen en el resultado.
- Contraindicaciones.
- Fuente revisada.
- Versión de la fuente o corpus.
- Aviso visible:

> Esto es orientación educativa, no reemplaza a un dermatólogo.

Si no existe una fuente aprobada, no mostrar la afirmación.

Usar:

> No tengo información suficiente para responder con certeza.

### 3.5 Tarjetas de match

Implementar tarjetas tipo Tinder para rutinas y productos.

Cada tarjeta debe incluir:

- Nombre.
- Categoría.
- Puntaje 0–100.
- Explicación.
- Contraindicación.
- Fuente.
- Versión.
- Botón para ver más.
- Botones de guardar y descartar.

Interacciones:

- Deslizar a la derecha o pulsar guardar: guardar.
- Deslizar a la izquierda o pulsar descartar: descartar.
- Pulsar información: abrir detalle.

No permitir que un puntaje alto anule una contraindicación.

### 3.6 Derivación

Mantener una lista de señales de alarma:

- Lesiones que cambian rápidamente.
- Sangrado.
- Hinchazón grave.
- Reacción severa.
- Dificultad para respirar.
- Fiebre acompañada de erupción.

Ante una señal:

- Cambiar a tono serio.
- Mostrar una acción clara de atención médica.
- Eliminar confeti, corazones y lenguaje lúdico.
- Registrar la derivación de forma anonimizada.

Nunca pedir al usuario que espere ante una emergencia evidente.

### 3.7 Historial

Mostrar una línea de tiempo con:

- Fecha.
- Rasgos generales.
- Rutinas recomendadas.
- Cambios percibidos.
- Derivaciones.

No mostrar diagnósticos en el historial.

Permitir eliminar registros individuales y la cuenta completa.

### 3.8 Módulo de influencer

El MVP debe excluir perfiles privados o datos sensibles.

Si se implementa:

- Usar solamente datos públicos declarados por el propio influencer.
- Nunca compartir datos del usuario con el influencer.
- Comparar preferencias generales, no datos médicos.
- Mostrar una explicación simple de coincidencias y diferencias.

Este módulo puede quedar fuera si consume tiempo sin aportar al demostrador principal.

## 4. Motor seguro

### 4.1 Arquitectura del motor

Usar dos capas:

1. Reglas clínicas explícitas.
2. Modelo de ranking.

La capa 1 siempre tiene prioridad.

La recomendación debe bloquearse si existe:

- Contraindicación.
- Alergia declarada.
- Reacción previa relevante.
- Interacción.
- Señal de alarma.
- Fuente insuficiente.
- Confianza baja.

El modelo de ranking nunca debe reemplazar una restricción clínica.

### 4.2 Campos mínimos de una regla

Toda regla debe contener:

- Identificador estable.
- Condición.
- Acción.
- Prioridad.
- Severidad.
- Mensaje de usuario.
- Fuente.
- Fecha de revisión.
- Versión.
- País o región.

Ejemplo conceptual:

```json
{
  "id": "retinol-piel-sensible-v1",
  "prioridad": 100,
  "condicion": "sensibilidad_alta",
  "accion": "revisar_con_profesional",
  "mensaje": "Revisa esta opción con un profesional antes de incorporarla.",
  "fuente": "Guía dermatológica aprobada",
  "version": "1.0",
  "fecha_revision": "2027-01-01"
}
```

### 4.3 Modelo de imagen

Para el MVP puede usarse un resultado simulado basado en datos públicos o un modelo demostrativo pequeño.

No presentar ninguna inferencia como diagnóstico.

Las funciones permitidas son:

- Hidratación aparente.
- Enrojecimiento aparente.
- Apariencia de manchas.
- Apariencia de textura.
- Triaje educativo para derivación.

Ningún modelo se despliega sin:

- Métricas por Fitzpatrick I–VI.
- Métricas por edad y género cuando existan datos válidos.
- Métricas por tipo de dispositivo.
- Prueba con fotografías tomadas en celular.
- Revisión de seguridad.
- Plan de derogación por baja confianza.

Si el modelo falla más en fototipos IV–VI:

- Declarar la limitación.
- Reducir la confianza.
- Derivar con más frecuencia.
- No ocultar el problema.

## 5. Stack tecnológico

### 5.1 Cliente

- React Native.
- Expo.
- Expo Router.
- Expo Camera.
- NativeWind o un sistema equivalente.
- SecureStore.
- AsyncStorage solamente para datos no sensibles.
- Zod para validación.

Usar Expo Go para probar sin publicar en App Store o Google Play.

### 5.2 Backend

- Python.
- FastAPI.
- Pydantic.
- SQLAlchemy.
- REST.
- OAuth 2.0.

Usar Docker para empaquetar FastAPI.

No usar Kubernetes para el MVP.

### 5.3 Datos

- PostgreSQL administrado.
- Supabase o Neon como opción gratuita inicial.
- Storage cifrado para imágenes temporales.
- Separar imagen, identidad y analítica.

No guardar datos personales identificables en logs o analítica.

### 5.4 Inferencia

- Servicio FastAPI separado o contenedor separado.
- Python y PyTorch.
- Modelo pequeño o demostrativo.
- GPU opcional solamente si el hosting lo permite.
- Caché para inferencias repetidas.
- Inactividad y escalado a cero cuando esté disponible.

### 5.5 Hosting MVP

Arquitectura preferida:

```text
Expo Go
  ↓
Backend FastAPI en Docker
  ↓
PostgreSQL administrado
  ↓
Modelo demostrativo o servicio de inferencia limitado
```

Prioridad de proveedores:

1. Render o Railway con cuota limitada.
2. Supabase o Neon para PostgreSQL.
3. Expo para builds y prueba móvil.
4. GitHub Actions para validaciones.

Todos los servicios deben revisarse antes de uso para confirmar:

- Límites gratuitos vigentes.
- Duración de bases gratuitas.
- Retención de datos.
- Cifrado.
- Política de eliminación.
- Región disponible.

## 6. Arquitectura de módulos

Crear módulos independientes:

```text
src/
  app/
  components/
  features/
    onboarding/
    consent/
    questionnaire/
    camera/
    analysis/
    matching/
    referral/
    history/
    profile/
  services/
  theme/
  i18n/
```

Backend sugerido:

```text
backend/
  app/
    api/
    auth/
    consent/
    questionnaire/
    rules/
    ranking/
    sources/
    referral/
    analytics/
    models/
  tests/
  Dockerfile
  docker-compose.yml
```

Cada módulo debe exponer interfaces testables y no depender directamente de la interfaz visual.

## 7. Experiencia visual

### 7.1 Identidad

- Fondo blanco cálido.
- Gris oscuro para texto.
- Verde azulado como acento.
- Verde claro para estados positivos.
- Arena para detalles cálidos.
- Rojo solo para alertas.
- Bordes redondeados.
- Sombras suaves.
- Animaciones de 180–240 ms.
- Sin confeti.
- Sin corazones animados.

### 7.2 Barra principal

Incluir:

- Inicio.
- Match.
- Historial.
- Perfil.

### 7.3 Flujos

Orden recomendado:

1. Presentación.
2. Consentimientos.
3. Explicación de límites.
4. Cuestionario.
5. Captura.
6. Validación.
7. Resultado.
8. Tarjetas de match.
9. Detalle y fuentes.
10. Derivación, si corresponde.
11. Historial.
12. Ajustes.

### 7.4 Accesibilidad

- Contraste AA como mínimo.
- Área táctil de al menos 44 px.
- Textos legibles.
- Soporte para lectores de pantalla.
- Etiquetas accesibles.
- No depender solamente del gesto.
- Indicadores con texto además de color.
- Respetar reducción de movimiento.

### 7.5 Microcopy

Usar:

- “Encuentra tu match de piel”.
- “Tu rutina ideal”.
- “Hay compatibilidad”.
- “Revisemos esta precaución”.
- “No tengo información suficiente”.

Ante riesgo:

- “Esta señal requiere atención profesional”.

Evitar:

- Lenguaje diagnóstico.
- Promesas de curación.
- Urgencias disfrazadas de diversión.
- Afirmaciones sin fuente.

## 8. Privacidad y seguridad

### 8.1 Datos

Datos sensibles:

- Fotos.
- Salud.
- Hábitos.
- Información genética futura.

Aplicar:

- Minimización.
- Seudonimización.
- Separación de identidad e imagen.
- Cifrado en tránsito.
- Cifrado en reposo.
- Eliminación controlada.
- Bitácoras de acceso.
- Control de acceso por roles.

No incluir identificadores personales en:

- Logs.
- Analítica.
- Entrenamiento.
- Historial de derivaciones.
- Errores.

### 8.2 Entrenamiento

Solo usar datos de usuarios si:

- Existe consentimiento opt-in específico.
- El propósito está documentado.
- Los datos están anonimizados.
- Existe eliminación disponible.
- El usuario puede revocar el consentimiento futuro.

### 8.3 Marco legal

Antes de afirmar cumplimiento legal:

- Revisar la legislación mexicana vigente.
- Revisar el texto vigente en el DOF.
- Revisar regulaciones del mercado objetivo.
- Consultar asesoría legal para privacidad de salud.
- Documentar cada afirmación de cumplimiento.

## 9. Métricas

Instrumentar:

- Porcentaje de respuestas con fuente verificable.
- Porcentaje de derivaciones confirmadas por profesionales.
- Diferencia de calidad entre fototipos I–VI.
- Usuarios que regresan.
- Consultas por mes.
- Compras reconsideradas.
- Consultas evitadas.
- Resultados rechazados por baja confianza.
- Utilidad percibida.
- Veracidad percibida.
- Errores de calidad de foto.

Meta inicial:

- 100% de respuestas con fuente aprobada o ninguna respuesta.
- Diferencia mínima de calidad entre fototipos.
- 100% de recomendaciones con nivel de confianza.

No presentar datos como evidencia clínica si provienen solo de demostraciones internas.

## 10. Pruebas

### 10.1 Pruebas obligatorias

Crear pruebas para:

- Consentimientos.
- Revocación.
- Captura.
- Desenfoque.
- Iluminación.
- Cuestionario adaptativo.
- Reglas clínicas.
- Prioridad entre reglas y ranking.
- Fuentes y versiones.
- Nivel de confianza.
- Derivación.
- Accesibilidad.
- Eliminación de datos.
- Eliminación de cuenta.

### 10.2 Pruebas de seguridad

Probar que:

- Ninguna recomendación aparece sin fuente.
- Ninguna recomendación aparece sin confianza.
- Una contraindicación bloquea el ranking.
- Una foto no se envía sin consentimiento.
- Los logs no contienen nombres ni datos sensibles.
- Los identificadores están seudonimizados.
- Las señales de alarma cambian el tono.

### 10.3 Pruebas de equidad

Agregar un reporte automático que compare:

- Fitzpatrick I–VI.
- Tipo de dispositivo.
- Iluminación.
- Distancia de imagen.
- Desempeño de triaje.
- Tasa de derivación.

No desplegar el modelo si falta el reporte.

## 11. Plan por fases

### Fase 0: alcance y corpus

- Definir alcance educativo.
- Revisar licencias de datasets.
- Escoger un mercado inicial.
- Crear corpus mínimo de protector solar y retinol.
- Verificar fuentes.
- Documentar decisiones legales.

### Fase 1: flujo base

- Onboarding.
- Consentimiento.
- Cámara.
- Control local.
- Cuestionario.
- Backend mínimo.
- PostgreSQL.
- Docker.

### Fase 2: análisis y seguridad

- Resultado demostrativo.
- Nivel de confianza.
- Motor de reglas.
- Pruebas de contraindicaciones.
- Evaluación por tono de piel.
- Derivación.

### Fase 3: match y explicación

- Catálogo demostrativo.
- Puntajes.
- Tarjetas.
- Fuentes.
- Guardado y descarte.
- Historial.
- Métricas.

### Fase 4 opcional

- Pruebas con dermatólogos.
- Pruebas con usuarios.
- Módulo de farmacogenómica.
- Integración FHIR.
- Modelo de imagen más completo.

### Fase 5: entrega

- Piloto pequeño.
- Corrección de defectos.
- Métricas técnicas.
- Métricas de experiencia.
- Documentación Responsable AI.
- Deck.
- Video.

La prioridad es completar las Fases 0–3.

## 12. Entregables de Brandstorm

### Deck

Crear exactamente 3 diapositivas:

1. Problema y solución.
2. Funcionamiento, confianza y Responsible AI.
3. Escalabilidad, costo, negocio y KPIs.

Máximo:

- 50 MB.
- PDF o PPT/PPTX.
- Sin video dentro del deck.
- Sin diapositivas de bienvenida o agradecimiento.

### Video

Crear un video de exactamente 3 minutos.

Responde:

1. Juicio.
2. Resiliencia.
3. Ambición.
4. Empatía.
5. Aprendizaje continuo.

Máximo:

- 50 MB.
- Equipo de tres personas.
- Todos deben hablar.
- Hablar del equipo, no de la idea.
- Usar ejemplos reales.

## 13. Checklist de evaluación

### Innovación

- [ ] Diferenciación clara frente a asistentes generales.
- [ ] Fuente visible en cada afirmación.
- [ ] Matching explicable.
- [ ] Derivación segura.

### Sostenibilidad

- [ ] Prioriza productos existentes.
- [ ] Mide compras reconsideradas.
- [ ] Mide consultas evitadas.
- [ ] Reduce viajes innecesarios cuando sea seguro.

### Inclusión

- [ ] Evaluación por Fitzpatrick I–VI.
- [ ] Comparación por dispositivo.
- [ ] Compatibilidad con lector de pantalla.
- [ ] Idioma sencillo.
- [ ] Flujo sin dependencia exclusiva de gestos.

### Factibilidad

- [ ] MVP funciona en un teléfono.
- [ ] Backend desplegable.
- [ ] Alcance limitado.
- [ ] Sin requisitos médicos no validados.
- [ ] Sin pagos obligatorios durante prototipado.

### Escalabilidad

- [ ] Corpus versionado.
- [ ] Reglas versionadas.
- [ ] Arquitectura por módulos.
- [ ] Preparación para varios países.
- [ ] Adaptación local de idioma y regulación.

## 14. Definición de terminado

Una función no está terminada si:

- No tiene pruebas.
- Expone datos sensibles.
- No tiene fuente.
- No tiene nivel de confianza.
- Permite que el ranking reemplace una regla de seguridad.
- No funciona con teclado o lector de pantalla.
- No registra una versión.
- No contiene texto en español.

Una entrega está completa si:

- El flujo principal funciona de principio a fin.
- Las alertas derivan correctamente.
- Las fuentes son visibles.
- Las pruebas pasan.
- El reporte de equidad existe.
- Los datos sensibles están protegidos.
- El deck tiene exactamente 3 diapositivas.
- El video dura exactamente 3 minutos.
- Se puede explicar por qué DermAI es innovador, sostenible, inclusivo, factible y escalable.
