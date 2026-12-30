# Master Roll · Hoja de ruta de combate y progresión

**27 de diciembre de 2026 · Hito 1 completado · Próximo paso C04**

**Objetivo** · Jugar un combate por turnos dentro de una campaña, con las mismas reglas para personajes y enemigos. El máster prepara el encuentro y conserva el control manual de la partida.

La ficha ya incluye [estadísticas derivadas](reglas-combate.md), nivel máximo 10, habilidades y [especializaciones de jugador](reglas-combate.md#especializaciones-de-jugador). La dificultad sigue siendo informativa. Los efectos de mesa y las activas se resuelven manualmente hasta implementar el combate.

Esta ruta continúa el [plan original](development-roadmap.md). C04 desarrolla los enemigos de la fase 14. C05–C12 concretan el combate de la fase 15. C13–C14 recuperan el inventario de la fase 12 y la entrega de objetos pendiente de la 13.

## Cómo avanzar

| Hito | Pasos | Qué podremos probar al terminar |
|---|---|---|
| Una ficha que explica sus números | C01–C03 | Subir de nivel y ver qué habilidad y qué bonificación se ganan. |
| Primer duelo reproducible | C04–C07 | Comparar a un enemigo resistente con uno ágil usando las mismas tiradas. |
| Primera partida compartida | C08–C10 | Jugar desde dos dispositivos con un máster y guardar el resultado. |
| Combate asistido | C11–C12 | Delegar turnos enemigos, aplicar estados y repartir recompensas. |
| Equipo y publicación | C13–C15 | Comparar el equilibrio con y sin equipo y probar el despliegue. |

Cada paso se puede entregar por separado. Marcarlo cuando pase su prueba de cierre, se hayan actualizado las pruebas automáticas pertinentes y se pueda enseñar el resultado. Si cambia una fórmula, anotar el motivo y los resultados en el [reglamento](reglas-combate.md).

## Hito 1 · Ficha y progresión

- [x] **C01 · Calcular y mostrar las estadísticas derivadas.** Empezar por las reglas puras de [personajes](../backend/characters/rules.py), probarlas con valores fijos y exponer los resultados en la API. Añadir a la ficha daño base por tipo, bonificación de iniciativa, esquiva y reducción de daño. Mostrar el desglose al repartir puntos y actualizar el compendio.
  - **Prueba de cierre.** Con Fuerza 10 se ven 25 de daño base. Con Resistencia 10 y Suerte 0 se ven 100 PV y 40 % de reducción. La vista previa coincide con la ficha guardada. Consultarla nunca lanza dados ni cambia la vida.
- [x] **C02 · Limitar la progresión al nivel 10.** Mantener los 10 puntos iniciales, los 5 por subida y el coste de nivel × 100 XP. Mostrar «Nivel máximo» en fichas y campañas. Revisar si hay personajes que ya superen el tope antes de migrar datos.
  - **Prueba de cierre.** Desde nivel 1, conceder 4.500 XP de golpe o en varias sesiones lleva a nivel 10 con 55 puntos totales. Más XP no concede niveles, puntos ni entradas de subida duplicadas.
- [x] **C03 · Configurar habilidades desde la administración.** Separar origen (raza, oficio o especialización), tipo (activa o pasiva), nivel, objetivo, efecto, valor, duración y usos. Marcar las definitivas. Conservar los textos actuales durante la transición. Empezar con una pasiva de atributo, una activa y una racial. Mostrar en la ficha lo disponible y lo pendiente, y en el compendio la progresión completa.
  - **Prueba de cierre.** Un guerrero alcanza el nivel 2 y recibe una sola vez el efecto de Constitución de hierro (+2 Resistencia). La ficha refleja el cambio al recargar. Al nivel 5 solo su dueño puede elegir Guardián o Berserker. Los bonos futuros y de la rama descartada nunca se aplican.

## Hito 2 · Probar el combate sin equipo

- [ ] **C04 · Crear el bestiario y generar variantes.** El administrador define familias, estadísticas base, arquetipos reutilizables, rangos y habilidades. Habilitar selección, vista previa, exclusiones y retoques individuales. Separar familia, variante y ejemplar de combate.
  - **Prueba de cierre.** Generar guerrero, arquero y chamán goblin. Crear un esqueleto arquero y un lich personalizado dentro de No muertos. Al repetir la generación se conservan los cambios manuales y no aparecen duplicados.
- [ ] **C05 · Resolver tiradas en el servidor.** Empezar con D20 y D100. Separar la generación de números de la aplicación de reglas para poder probar resultados conocidos. Mostrar dado, modificadores y resultado. Ampliar a D4, D6, D8, D10, D12 y pruebas de atributos cuando se necesiten.
  - **Prueba de cierre.** Un D20 de 12 más 6 de Percepción supera dificultad 15. Se prueban extremos y empates. El jugador no puede elegir el resultado enviado al servidor.
- [ ] **C06 · Resolver ataques y rondas.** Compartir iniciativa, ataque básico ilimitado, esquiva, mitigación, vida y orden de turnos entre ambos bandos. Empezar con un duelo, una activa de daño y otra de curación. Registrar el cálculo de cada acción.
  - **Prueba de cierre.** Reproducir los [dos ataques de referencia](reglas-combate.md#dos-ataques-de-referencia). Una esquiva evita todo el daño. Los PV nunca bajan de cero ni superan el máximo. Se omite al combatiente inconsciente.
- [ ] **C07 · Medir el equilibrio.** Ejecutar duelos y enfrentamientos de grupo con el mismo motor, sin afectar a campañas reales. Empezar por una herramienta de pruebas y ofrecer después un simulador al administrador. Comparar niveles 1, 5 y 10, perfiles de defensa y dificultades.
  - **Prueba de cierre.** Repetir un lote con la misma semilla reproduce los resultados. Guardar tasas de victoria, rondas, daño, esquivas y combates sin resolución. Revisar especialmente la doble ventaja de Resistencia sobre vida y mitigación antes de añadir equipo.

## Hito 3 · Jugar dentro de una campaña

- [ ] **C08 · Dar efecto a la dificultad.** Asociar familias y nivel recomendado a la campaña. Aplicar los multiplicadores de vida y daño al enemigo una sola vez. Los jugadores ven las familias. La composición preparada queda reservada al máster y administradores hasta revelarla.
  - **Prueba de cierre.** El mismo enemigo base de 20 PV y 8 de daño de referencia pasa a 30 y 10 en Difícil. Recargar no multiplica de nuevo. La API del jugador no revela variantes ocultas.
- [ ] **C09 · Preparar sesiones y encuentros.** El máster abre una sesión, elige participantes, variantes, niveles y cantidades, revisa el resumen e inicia el combate. Distinguir los usos por sesión de los usos por combate. Mantener el progreso del personaje entre campañas.
  - **Prueba de cierre.** Preparar tres guerreros goblin, un arquero esqueleto y un chamán goblin. Herir a uno solo cambia sus PV. Un segundo combate de la sesión conserva los usos gastados. Abrir la sesión siguiente repone los usos previstos.
- [ ] **C10 · Jugar por turnos desde varios dispositivos.** Mostrar iniciativa, ronda, objetivo, vida, acciones y registro. Empezar por atacar, usar habilidad, defender y pasar. El jugador controla sus personajes y el máster a los enemigos. Permitir pausar, corregir vida o XP y finalizar. Sincronizar desde el servidor y recuperar el estado tras una desconexión.
  - **Prueba de cierre.** Dos clientes ven el mismo turno tras reconectar. Una acción repetida o enviada fuera de turno no causa daño adicional. Un jugador no puede controlar a otro, ni un máster intervenir en una campaña ajena. Las correcciones quedan en el diario.

## Hito 4 · Automatizar sin quitar control al máster

- [ ] **C11 · Añadir comportamientos y aprobación.** Ofrecer control manual, asistido y automático por enemigo. Definir prioridades por arquetipo y una acción alternativa válida. Para las habilidades que requieran aprobación, permitir al máster aceptar, ajustar o rechazar antes de consumir usos.
  - **Prueba de cierre.** El chamán cura al aliado más herido si cumple el umbral y quedan usos. Si no puede curar, elige otra acción. El máster puede intervenir. Rechazar una solicitud no gasta usos ni aplica efectos.
- [ ] **C12 · Completar habilidades, estados y desenlaces.** Incorporar efectos temporales y de área, huida, victoria, derrota y reparto de XP. Ampliar el catálogo inicial a los cinco oficios. Mantener la inconsciencia a 0 PV hasta decidir las reglas de muerte y resurrección.
  - **Prueba de cierre.** Un efecto de tres turnos expira en el momento previsto. Al cerrar dos veces el mismo combate se guarda un único resultado y se concede la recompensa una sola vez.

## Hito 5 · Equipar y publicar

- [ ] **C13 · Incorporar inventario y equipo.** Equipar y retirar armas, armaduras, escudos y accesorios en personajes y enemigos. Añadir consumibles como acción de combate y permitir al máster entregar o retirar objetos. Recalcular bonificaciones, penalizaciones y límites de vida.
  - **Prueba de cierre.** Una espada de +1 Fuerza añade 2 de daño físico base. Un escudo de +2 Resistencia cambia vida y mitigación. Equipar y retirar repetidamente no duplica atributos ni permite curarse gratis.
- [ ] **C14 · Generar calidades y volver a equilibrar.** Separar material de calidad. Permitir a TrueMaster configurar rangos, previsualizar variantes de una plantilla y conservar excepciones. Probar desde Común hasta Mítico. Repetir los escenarios de C07 con y sin equipo.
  - **Prueba de cierre.** Crear espadas de hierro y acero de distintas calidades sin duplicados. Comparar las métricas con la referencia sin equipo y registrar los ajustes necesarios.
- [ ] **C15 · Preparar repositorio y despliegue.** Revisar cambios, migraciones y documentación. Ejecutar pruebas de API, concurrencia, interfaz y accesibilidad en escritorio y móvil. Configurar el remoto acordado, publicar la versión revisada y ensayar el despliegue con secretos propios, una cuenta administrativa real y la demo desactivada.
  - **Prueba de cierre.** Verificar copia y restauración, salud de la API, registro, inicio de sesión, campaña y combate completo en el entorno de destino. Confirmar que no se han publicado credenciales ni datos locales.

## Decisiones que conviene tomar al probar

| Antes de | Decisión | Propuesta para empezar |
|---|---|---|
| C06 | ¿Cómo intervienen precisión, críticos adicionales, defensa y costes? | Medir primero el ataque básico y dos activas con tiradas fijas. |
| C09 | ¿Qué pasa si el mismo personaje entra en dos combates simultáneos? | Mantener varias campañas permitidas y limitar a un combate activo por personaje para evitar conflictos de vida. |
| C10 | ¿Qué requiere confirmación del máster? | Resolver directamente el ataque básico y reservar la aprobación para efectos configurados o narrativos. |
| C12 | ¿Cómo se reparte la XP? ¿Hay muerte definitiva? | Probar el reparto entre participantes y conservar la inconsciencia hasta acordar estas reglas. |
