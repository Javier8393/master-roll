# Master Roll · Reglas iniciales de combate

**Versión de prueba 1 · 27 de diciembre de 2026**

[Volver a la hoja de ruta](roadmap-combate.md)

Las funciones de las ocho estadísticas y las fórmulas iniciales se aceptan como punto de partida para medir el equilibrio. La [implementación actual](../backend/characters/rules.py) calcula los valores de la ficha, los desbloqueos, las bonificaciones y el límite de nivel. Las tiradas, el combate y los multiplicadores de dificultad siguen pendientes.

## Estadísticas

| Atributo | Primera aplicación | Ampliaciones previstas |
|---|---|---|
| Fuerza | Daño cuerpo a cuerpo | Capacidad de carga |
| Resistencia | Vida máxima y reducción del daño | Requisitos de equipo |
| Destreza | Daño a distancia, iniciativa y esquiva | Precisión |
| Agilidad | Iniciativa y esquiva | Movimiento |
| Inteligencia | Daño mágico y curación | Maná máximo |
| Percepción | Pruebas de detección | Precisión y críticos |
| Carisma | Pruebas de persuasión e intimidación | Comercio y apoyo |
| Suerte | Esquiva y reducción del daño | Críticos y recompensas |

La estadística de un personaje parte de **raza + oficio + puntos asignados**. Se suman las pasivas de atributo desbloqueadas. El equipo se añadirá en el hito 5. Para los enemigos se parte de familia, arquetipo, nivel y rango. Ambos usan las mismas reglas de resolución. El servidor calcula los resultados a partir de los datos de origen y devuelve el desglose a la interfaz.

## Cálculos para la primera prueba

| Magnitud | Regla |
|---|---|
| Vida máxima | `máximo(10, Resistencia × 10)`, como en la ficha actual. |
| Bonificación de iniciativa | `Agilidad + suelo(Destreza / 2)`. Se descarta la fracción hacia abajo. |
| Iniciativa | `1d20 + bonificación`. Se tira una vez por encuentro. Gana el valor más alto. Desempatar por Agilidad, Destreza y, si persiste, otra tirada. |
| Daño básico | `5 + 2 × atributo principal`. Usar Fuerza, Destreza o Inteligencia según el tipo de ataque. El ataque básico es ilimitado. |
| Esquiva | `2 × Agilidad + Destreza + Suerte` como porcentaje, limitado al intervalo 0–60 %. El defensor esquiva si su D100 es menor o igual al porcentaje. |
| Defensa | `Resistencia + Suerte / 2`. Se conserva la fracción. |
| Reducción | `Defensa / (15 + Defensa)`. Multiplicar por 100 para mostrarla como porcentaje. |
| Daño recibido tras impactar | `daño potencial × 15 / (15 + Defensa)`. Restarlo a la vida actual sin bajar de cero. |

**Convenciones propuestas para los casos límite.** Los modificadores pueden ser negativos. Conservar su desglose en la ficha y limitar a cero el daño base y la defensa si el resultado fuera negativo. Usar dados desde 1 hasta el número de caras. Redondear el daño al entero más próximo una sola vez al final, con mitades hacia arriba. Medir si los golpes que se redondean a cero provocan combates interminables.

### Resolución de un ataque básico

1. Comprobar turno, atacante y objetivo. Calcular el daño base y tirar un D20.
2. Aplicar el multiplicador del dado. Una pifia termina el ataque. Para un enemigo se aplica además el multiplicador de daño de la campaña una sola vez.
3. Tirar el D100 del defensor. Si esquiva, recibe cero. En esta primera prueba también se puede esquivar un crítico.
4. Si hay impacto, aplicar la defensa, redondear y actualizar los PV. Registrar tiradas, modificadores, daño efectivo y vida restante. Con 0 PV, un personaje queda inconsciente.

| D20 | 1 | 2–5 | 6–10 | 11–15 | 16–19 | 20 |
|---|---:|---:|---:|---:|---:|---:|
| Resultado | Pifia | Débil | Normal | Bueno | Excelente | Crítico |
| Multiplicador | ×0 | ×0,50 | ×0,75 | ×1 | ×1,25 | ×2 |

Los efectos de precisión y los críticos adicionales por atributos se podrán contrastar después con esta referencia.

### Dos ataques de referencia

Un guerrero con Fuerza 10 saca **14 en el D20**. Su daño potencial es `(5 + 2 × 10) × 1 = 25`. Ambos defensores empiezan con la vida completa y la dificultad es Normal.

| Defensor | Resistencia / Agilidad / Destreza / Suerte | Esquiva | Defensa | D100 | Resultado |
|---|---|---:|---:|---:|---|
| Zombi acorazado | 10 / 1 / 1 / 0 | 3 % | 10 | 42 | Recibe 15 de daño. Queda en 85/100 PV. |
| Asesino goblin | 3 / 10 / 8 / 5 | 33 % | 5,5 | 24 | Esquiva. Conserva 30/30 PV. |

Para comprobar el límite, repetir el segundo ataque con 33 y 34 en el D100. Con 33 esquiva. Con 34 recibe `25 × 15 / 20,5 ≈ 18,29`, es decir, 18 puntos, y queda en 12/30 PV.

## Especializaciones de jugador

Se mantienen 10 puntos iniciales y 5 adicionales por nivel. Pasar de nivel N al siguiente cuesta `N × 100` XP. La experiencia sobrante avanza dentro del siguiente nivel. El tope de nivel 10 supone 4.500 XP acumulados y 55 puntos asignables. No se pierde el progreso al cambiar de campaña.

| Nivel | Desbloqueo inicial de prueba | Ejemplo de guerrero |
|---|---|---|
| 1 | Habilidad racial y activa de oficio | Golpe poderoso |
| 2 | Pasiva | Constitución de hierro |
| 3 | Solo puntos | — |
| 4 | Activa | Provocación |
| 5 | Pasiva | Piel de acero |
| 6 | Solo puntos | — |
| 7 | Activa | Torbellino |
| 8 | Pasiva | Espíritu indomable |
| 9 | Solo puntos | — |
| 10 | Definitiva | Última batalla |

Los niveles 1, 2 y 4 son comunes al oficio. A partir del 5, solo el dueño puede confirmar una especialización en la ficha. Puede esperar y desbloquear después todas las habilidades de esa rama hasta su nivel actual. La elección es permanente, se comparte entre campañas y solo se aplica a los personajes de jugadores. Los enemigos usarán arquetipos independientes.

| Oficio | Habilidades comunes en niveles 1, 2 y 4 | Ramas |
|---|---|---|
| Guerrero | Golpe poderoso, Constitución de hierro, Provocación | Guardián, Berserker |
| Mago | Misil mágico, Sabiduría arcana, Barrera arcana | Mago de fuego, de hielo, de tierra o de viento |
| Pícaro | Ataque furtivo, Reflejos felinos, Bomba de humo | Asesino, Saboteador |
| Clérigo | Curación divina, Fe inquebrantable, Escudo sagrado | Sacerdote, Paladín |
| Explorador | Disparo certero, Ojo de halcón, Trampa de cazador | Francotirador, Maestro de bestias |

El [catálogo inicial](../backend/game/progression.py) contiene 5 habilidades raciales, 15 comunes y 48 de especialización. Las 12 ramas aportan dos pasivas, una activa y una definitiva cada una. En el ejemplo de arriba, los niveles 5 a 10 corresponden al Guardián.

### Configuración por el administrador

1. Abrir **Administración → Especializaciones → Añadir especialización** y entrar en Django si se solicita. Elegir el oficio, nombre y estilo de juego.
2. En la misma página, añadir habilidades a la rama con niveles entre 5 y 10. Las definitivas corresponden al 10. Para una pasiva automática elegir atributo y modificador. Para los efectos de mesa dejar el atributo vacío y el modificador a cero.
3. Guardar y comprobar la progresión en **Compendio → Oficios**. Cada oficio ofrece entre dos y cuatro ramas activas. Una sola queda en preparación. Para reemplazar una de cuatro, se puede preparar una quinta desactivada, desactivar la anterior y habilitar la nueva. Las fichas que eligieron una rama retirada la conservan.
4. En **Administración → Habilidades** se pueden editar las raciales (nivel 1), comunes (1 a 4) y de especialización (5 a 10). Los cambios de una pasiva se reflejan al volver a cargar la ficha. Los textos antiguos de raza y oficio se conservan como referencia.

La ficha aplica los modificadores de atributo y muestra el resto de los efectos para resolverlos en mesa. Los usos, objetivos y duraciones son descriptivos hasta implementar las sesiones y el combate.

**Ejemplos de habilidades**

- **Constitución de hierro** añade 2 de Resistencia mientras esté desbloqueada. Debe recalcular los PV máximos y la defensa sin duplicar la bonificación.
- **Golpe poderoso** multiplica por 1,5 el daño físico del ataque antes de aplicar la defensa. Se proponen tres usos por sesión.
- **Curación divina** recupera `10 + 2 × Inteligencia` PV de un aliado, hasta su máximo. Con Inteligencia 8 y un aliado a 90/100 PV se registran 10 recuperados de los 26 posibles.
- **Adaptable** permite a un humano sumar 1 a una tirada por sesión. Sirve para comprobar que los usos se recuperan al cambiar de sesión.

## Dificultad y equilibrio

La dificultad modifica la vida y el daño de los enemigos. El tipo de enemigo, sus habilidades y su comportamiento se eligen por separado. Estos valores son una propuesta de ensayo. El ajuste de recompensas se evaluará aparte.

| Dificultad | Vida | Daño | XP opcional | Ejemplo con 20 PV y daño base 8 |
|---|---:|---:|---:|---|
| Fácil | ×0,75 | ×0,75 | ×0,75 | 15 PV y 6 de daño |
| Normal | ×1 | ×1 | ×1 | 20 PV y 8 de daño |
| Difícil | ×1,50 | ×1,25 | ×1,50 | 30 PV y 10 de daño |
| Mortal | ×2,50 | ×1,75 | ×2,50 | 50 PV y 14 de daño |

El ejemplo usa 8 como dato de prueba para aislar el multiplicador, antes de la tirada y la defensa. Calcular los PV del enemigo al crear el ejemplar y aplicar el factor de daño al resolver cada ataque. Conservar la plantilla original al modificar la dificultad o volver a abrir el combate.

### Cómo evaluar un cambio de reglas

1. Fijar versión, grupo, nivel, enemigos, dificultad y semilla de tiradas. Empezar sin equipo. Incluir un duelo y el encuentro de tres guerreros goblin, un arquero esqueleto y un chamán goblin.
2. Repetir con perfiles que inviertan los mismos puntos en Resistencia, Agilidad o ataque. Comparar porcentaje de victorias, rondas, daño medio, esquivas y encuentros sin resolución. Vigilar la doble ventaja de la Resistencia y el límite de esquiva.
3. Cambiar un parámetro por vez, repetir los mismos escenarios y anotar qué mejoró o empeoró. Guardar la referencia para repetir la prueba al introducir equipo.

| Fecha | Versión | Cambio | Evidencia y decisión |
|---|---|---|---|
| 27/12/2026 | 1 | Primera propuesta de estadísticas aceptada para probar | Valores de ficha y progresión verificados en el hito 1. Simulación de ataques pendiente. |
