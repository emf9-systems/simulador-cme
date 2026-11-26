# Simulador de laboratorio · Control de Máquinas Eléctricas

Simulador web de la mesa del laboratorio de CME (contactores K1-K3, temporizador TEM estrella-triángulo, relé térmico, automáticos, botoneras, luces piloto y ampolletas en lugar de motores), para preparar la interrogación con los **Ejercicios CADe_SIMU – Lab de CME (V1)**.

**Usarlo en línea:** https://emf9-systems.github.io/simulador-cme/

## Qué tiene
- **Banco de trabajo** con todos los equipos de la mesa y sus bornes, dibujados según las fotos reales (botón 📷 en cada equipo para ver la foto).
- **Cables** entre bornes (varios por borne, como las bananas apilables). La simulación calcula qué bobinas y ampolletas quedan con fase y neutro; si unes fase con neutro salta el automático.
- Selector de la fuente, automáticos, pulsadores START/STOP, parada de emergencia enclavable, perilla del temporizador, botón **FALLA** y **RESET** del relé térmico.
- **Probador de tensión**: al pasar el mouse por un borne dice si llega fase, neutro o nada.
- **Prueba práctica**: circuito al azar (o elegido), tiempo límite y corrección automática que prueba el funcionamiento (requisitos A, B, C y D de la guía). Después, preguntas del profesor. Si se acaba el tiempo (o terminas el intento) sin lograrlo, ofrece la **resolución animada**: arma los cables solo, uno por uno (×2 por defecto), explicando cada paso, y al final hace una demostración del funcionamiento.
- **Estudio**: explicación de cada componente, diagrama de mando (escalera) y lista de conexiones de los 4 circuitos, preguntas probables y cómo hacerlo en CADe_SIMU.
- **Equipos**: fotos reales de la mesa con lo que hace cada equipo.

## Uso local
Abre `index.html` en el navegador. No necesita instalar nada.

## Estructura
| Archivo | Qué hace |
|---|---|
| `js/sim.js` | Motor eléctrico: une bornes por cables y contactos cerrados, enciende las cargas que quedan entre fase y neutro, detecta cortocircuitos y maneja el temporizador. |
| `js/exercises.js` | Los 4 circuitos: enunciado, guion de prueba automática, solución de referencia, diagrama y preguntas. |
| `js/layout.js` | Posición y descripción de cada equipo y borne. |
| `js/bench.js` | Dibujo interactivo del banco (SVG), cables y controles. |
| `js/study.js` | Diagramas escalera, contenido de estudio y fichas de equipos. |
| `js/app.js` | Pestañas, panel lateral y prueba práctica. |
| `tests/run.js` | Pruebas: `node tests/run.js` verifica que las soluciones de referencia pasan y que circuitos incorrectos fallan. |

## Fidelidad
Ver la pestaña **Ayuda → "Qué tan fiel es"**: qué sale de las fotos y qué es supuesto (por ejemplo, los bornes rotulados K3 13-14 están cableados al 97-98 del relé térmico, igual que en la mesa real).
