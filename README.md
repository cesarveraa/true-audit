# True Audit

Espacio de trabajo para una auditoría de sistemas: une evidencias, hallazgos y criterios de COBIT, COSO y RGSI en un mismo tablero, y muestra qué le falta a cada hallazgo para poder defenderlo.

**[Abrir la demo](https://cesarveraa.github.io/true-audit/)**, con un caso inventado que se puede editar.

![Tablero que conecta evidencias, hallazgos, criterios y respuestas](docs/tablero.png)

## Qué hace

- **Tablero:** conecta documentos, entrevistas, pruebas, hallazgos y criterios. Cada relación puede llevar su justificación.
- **Hallazgos:** cada ficha reúne condición, criterio, causa, efecto, conclusión y recomendación, con su riesgo.
- **Aseguramiento:** calcula cuánto sustento tiene cada hallazgo y señala lo que falta, como una evidencia, un criterio o la respuesta del auditado.
- **Defensa:** prepara una hoja por hallazgo para presentarlo.
- **Seguimiento:** Kanban por estado y línea de tiempo del trabajo.
- **Entrega:** genera el informe y las fichas en PDF, y la matriz de riesgos en Excel con sus fórmulas.

| Aseguramiento | Ficha de un hallazgo |
| :---: | :---: |
| ![Sustento de cada hallazgo y lo que le falta](docs/aseguramiento.png) | ![Ficha con su cadena de trazabilidad](docs/hallazgo.png) |
| **Kanban** | **Informe** |
| ![Tarjetas ordenadas por estado](docs/kanban.png) | ![Informe final listo para descargar](docs/informe.png) |

## Probarlo

Con Node.js 22 o más nuevo:

```bash
git clone https://github.com/cesarveraa/true-audit.git
cd true-audit
npm install
npm run dev
```

Abre `http://localhost:3000`. No hace falta crear cuentas ni configurar nada.

Arriba a la derecha se cambia de rol: el **auditor** edita todo, el **auditado** solo responde y la **demo** es de solo lectura. Los cambios se guardan en el navegador, y «Restaurar demo original» vuelve al caso inicial.

## Cómo está hecho

Next.js, React y TypeScript. Se publica como archivos estáticos: los PDF y el Excel se arman en el navegador, así que los datos del caso no salen de la computadora.

| Carpeta | Contenido |
| --- | --- |
| [`app/`](app/) | Las páginas |
| [`components/`](components/) | Tablero, fichas, Kanban y demás piezas |
| [`lib/audit-analysis/`](lib/audit-analysis/) | Reglas que miden sustento, cobertura y vacíos |
| [`lib/exports/`](lib/exports/) | Informe, fichas y matriz de Excel |
| [`tests/`](tests/) | Pruebas de reglas, componentes y recorridos completos |

```bash
npm test                           # reglas, datos y archivos exportados
npm run build && npm run test:e2e  # recorridos en Chrome
```

## Historia

True Audit nació en mayo de 2026 en la materia de auditoría de sistemas de la universidad, hecho entre dos. Yo trabajé en los reportes en PDF y Excel, la conexión con Firebase, las pruebas, los criterios de COBIT y RGSI y parte del diseño. La [versión original](https://github.com/ChristianMendozaa/true-audit) está en la cuenta de Christian.

Esta versión conserva las funciones principales y el diseño, y se abre sin servidor ni cuentas. Se agregó el guardado en el navegador, la generación de los archivos sin servidor, la vista para celular y pruebas de recorridos completos.

## Límites

- El porcentaje de sustento mide si el expediente está completo. No dice si un hallazgo es cierto ni reemplaza el criterio del auditor.
- Las sugerencias para redactar hallazgos usan palabras clave, no inteligencia artificial.
- Los roles sirven para mostrar el flujo; no son un control de acceso.
- Trabaja con un solo caso y en un solo navegador, sin copias de seguridad.
- De los archivos adjuntos guarda el nombre y los datos, no el contenido.
- Incluye una selección de criterios de cada marco, no los marcos completos.

El banco, las personas y los documentos del caso son inventados.

## Equipo

- Cesar Vera
- Christian Mendoza

## Contacto

Cesar Vera: [LinkedIn](https://www.linkedin.com/in/cesar-mateo-vera) o [cesar.vera.andrade@gmail.com](mailto:cesar.vera.andrade@gmail.com).
