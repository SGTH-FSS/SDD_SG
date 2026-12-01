# SDD con Claude: portal de la sesión

Portal de apoyo para la sesión de Spec-Driven Development (SDD) con Claude en SG Tech. Explica qué es SDD, por qué importa, en qué consiste el reto, qué se construye y con qué, por qué Claude encaja con el método y cómo se activan sus agentes.

Publicado en https://sdd-sgtech.vercel.app

El reto que acompaña a este portal está en [SGTH-FSS/Reto_SDD_SGTECH](https://github.com/SGTH-FSS/Reto_SDD_SGTECH).

## Cómo está hecho

Sitio estático, sin dependencias ni paso de compilación.

```
index.html        las doce hojas de la presentación
css/styles.css    estilos
js/app.js         datos y comportamiento de las partes interactivas
fonts/            tipografías alojadas en el propio sitio
```

Tres voces tipográficas, cada una con un papel: la serif para lo que decide una persona, la monoespaciada sobre fondo oscuro para lo que ejecuta el agente y la sans condensada para la estructura del documento.

## Verlo en local

```bash
python3 -m http.server 4173
```

Después abre `http://localhost:4173`.

## Navegación

- Flechas izquierda y derecha, o Re Pág y Av Pág: cambiar de hoja.
- Tecla F: pantalla completa.
- Números de la regla superior: saltar a una hoja.

## Despliegue

El repositorio está enlazado a un proyecto de Vercel. Cada push a `main` publica una versión nueva.

## Contenido y fuentes

Los datos del reto son ficticios (Cordillera Tech S.A.S.). Las afirmaciones sobre SDD y sobre Claude Code están tomadas de las fuentes enlazadas en la última hoja del portal.

Tipografías: Encode Sans, Source Serif 4 e IBM Plex Mono, las tres bajo licencia SIL Open Font License 1.1.
