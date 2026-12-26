# True Audit

Un modelador para auditorías de sistemas. Así como en un modelador de bases de datos se dibujan tablas y sale el SQL, aquí se conectan evidencias, hallazgos y criterios de COBIT, COSO y RGSI, y salen la matriz de hallazgos y el informe.

**[Abrir la demo](https://cesarveraa.github.io/true-audit/)**, con un caso inventado que se puede editar. También se instala con su servidor, para que un equipo trabaje sobre los mismos expedientes.

![Modelador con la estructura, el diagrama, los problemas y la matriz](docs/tablero.png)

## Qué hace

- **Modelo:** cada pieza del diagrama es un registro del expediente. Unir una evidencia con un hallazgo la vincula de verdad, y cada relación puede llevar su justificación. El diagrama se ordena solo y se exporta en SVG.
- **Matriz en vivo:** se escribe mientras se dibuja, y también se puede editar encima, con el riesgo y su color calculados.
- **Problemas:** revisa el modelo con cada cambio y señala lo que falta, como una evidencia, un criterio o la respuesta del auditado. Al tocar un aviso, lleva a la pieza.
- **Documentos:** la matriz en Excel con sus fórmulas, el informe y la ficha del equipo en Word, y el informe y las fichas de hallazgo en PDF.
- **Hallazgos:** cada ficha reúne condición, criterio, causa, efecto, conclusión y recomendación, y calcula cuánto sustento tiene.
- **Defensa:** prepara una hoja por hallazgo para presentarlo.
- **Seguimiento:** Kanban por estado y línea de tiempo del trabajo.
- **Equipo:** cada expediente tiene sus miembros. Varias personas pueden editar a la vez, y cada una ve los cambios de las demás en unos segundos.
- **Archivos:** guarda la evidencia con su huella SHA-256 y la comprueba en cada descarga.
- **Movimientos:** registra quién cambió qué y cuándo.

| Matriz de hallazgos | Ficha de un hallazgo |
| :---: | :---: |
| ![Matriz editable con el formato de la materia](docs/matriz.png) | ![Ficha con su cadena de trazabilidad](docs/hallazgo.png) |
| **Kanban** | **Informe** |
| ![Tarjetas ordenadas por estado](docs/kanban.png) | ![Informe final listo para descargar](docs/informe.png) |
| **Usuarios y roles** | **Movimientos** |
| ![Miembros de un expediente con su rol](docs/usuarios.png) | ![Bitácora de cambios por persona](docs/movimientos.png) |

## Instalarlo

Con Docker:

```bash
git clone https://github.com/cesarveraa/true-audit.git
cd true-audit
docker compose up --build
```

Abre `http://localhost:3000`. Trae un expediente de ejemplo y una cuenta por rol; se entra a cada una con un clic.

| Rol | Qué puede hacer |
| --- | --- |
| Auditor líder | Todo: también maneja usuarios, ve los movimientos y cierra, reabre o elimina el expediente |
| Auditor | Edita evidencias, hallazgos y el modelo, y decide sobre las respuestas |
| Auditado | Lee el expediente y responde a los hallazgos |
| Lector | Solo lee |

Para usarlo con datos propios, crea un archivo `.env` antes del primer arranque:

```bash
EJEMPLOS=0             # sin las cuentas de ejemplo, que tienen una contraseña conocida
CLAVE_BASE=una-clave   # contraseña de PostgreSQL, con letras, números y guiones
REGISTRO=1             # ponlo en 0 cuando ya tengas tu cuenta: las demás las crea cada líder
```

El servidor solo escucha en la propia computadora. Con `DIRECCION=0.0.0.0` se abre a la red; si va a internet, pon delante un proxy con HTTPS.

## Cómo está hecho

Next.js, React, TypeScript y PostgreSQL. La API está escrita una sola vez y no sabe dónde corre: en el servidor guarda en PostgreSQL, y en la demo corre dentro de la página y guarda en el navegador. Los PDF, los Word y el Excel se arman siempre en el navegador.

Los permisos se comprueban en el servidor con cada pedido. Si dos personas guardan a la vez, la segunda recibe la versión nueva y sus cambios se vuelven a aplicar encima.

| Carpeta | Contenido |
| --- | --- |
| [`app/`](app/) | Las páginas y la entrada de la API |
| [`components/`](components/) | Las pantallas. El modelador está en [`modelador/`](components/modelador/) |
| [`nucleo/`](nucleo/) | La API: cuentas, permisos, archivos y movimientos, y las reglas que unen el diagrama con el expediente |
| [`servidor/`](servidor/) | Lo que guarda en PostgreSQL |
| [`lib/audit-analysis/`](lib/audit-analysis/) | Reglas que miden sustento, cobertura y vacíos |
| [`lib/exports/`](lib/exports/) | Los documentos en Excel, Word y PDF |
| [`tests/`](tests/) | Pruebas de reglas, API, componentes y recorridos completos |

Para desarrollar hace falta Node.js 22 o más nuevo:

```bash
npm install
npm run dev:demo   # la demo, sin base de datos
npm test           # reglas, API en memoria, componentes y archivos exportados
npm run build:demo && npx playwright test   # recorridos de la demo en Chrome
```

Con una base PostgreSQL de prueba en `PRUEBA_PG`, `npm test` repite las pruebas de la API sobre ella. Después de `npm run build`, los recorridos incluyen el servidor.

## Los formatos

La matriz de hallazgos, las fichas y la estructura del informe siguen los formatos de la **Mgr. Ing. Lourdes Peredo Quiroga**, docente de Auditoría de Sistemas en la carrera de Ingeniería de Sistemas de la Universidad Católica Boliviana "San Pablo", La Paz.

Son de su propiedad intelectual y su uso está autorizado solo para estudiantes de la UCB. Cada documento generado lleva esa nota.

## Historia

True Audit nació en mayo de 2026 en la materia de Auditoría de Sistemas de la Ing. Peredo, hecho en equipo. Yo trabajé en los reportes en PDF y Excel, la conexión con Firebase, las pruebas, los criterios de COBIT y RGSI y parte del diseño. La [versión original](https://github.com/ChristianMendozaa/true-audit) está en la cuenta de Christian.

En esta versión se agregó el modelador, la matriz editable, los documentos en Word, un servidor propio con PostgreSQL, el guardado de archivos con su huella, la edición entre varias personas, la demo sin instalar nada, la vista para celular y pruebas de recorridos completos.

## Límites

- El porcentaje de sustento mide si el expediente está completo. No dice si un hallazgo es cierto ni reemplaza el criterio del auditor.
- Las sugerencias para redactar hallazgos usan palabras clave, no inteligencia artificial.
- Si dos personas editan el mismo registro a la vez, queda lo último que se guardó.
- El auditado y el lector ven el expediente completo, también las evidencias confidenciales.
- No envía correos: una contraseña olvidada no se recupera sola.
- Los archivos llegan hasta 20 MB y se guardan en la base de datos. Las copias de seguridad corren por cuenta de quien lo instala.
- En la demo todo queda en tu navegador, y los roles solo muestran cómo se ve cada uno.
- Incluye una selección de criterios de cada marco, no los marcos completos.

El banco, las personas y los documentos del caso son inventados.

## Equipo

- Cesar Vera
- Christian Mendoza
- Jhulianna Tarqui

## Contacto

Cesar Vera: [LinkedIn](https://www.linkedin.com/in/cesar-mateo-vera) o [cesar.vera.andrade@gmail.com](mailto:cesar.vera.andrade@gmail.com).
