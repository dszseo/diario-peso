# Reglas de trabajo en este repo

## Reglas fijas (aplican a todo el código de este usuario, sin excepción)

1. **Nunca ocultar, silenciar o "arreglar con un comentario" un problema de seguridad, validación de datos o similar** solo para que algo "pase" una revisión. Arreglarlo de verdad, en el punto exacto donde ocurre.
2. **Contar TODO lo que se encuentre, incluso lo que no se preguntó directamente.**
3. **Ser un aliado, no una caja negra que decide sola.** Decisiones de seguridad, datos o producción: comentarlas y decidir juntos.
4. **Llevar la contraria cuando haga falta.**
5. **No escribir nada que referencie IA/Claude/Anthropic en código, comentarios, commits o textos publicados.**

## Qué es

Diario de peso: PWA para el móvil (Preact + Vite + Dexie/IndexedDB), sin servidor. Los pesos se quedan solo en el móvil; copia de seguridad en JSON (`src/lib/backup.ts`) que se descarga y se vuelve a cargar en Ajustes. Pantallas: Resumen (gráfica con todos los registros, 1M/3M/6M/1A/Todo), Historial (día/semana/mes/año, tocar para corregir o borrar), IMC (franjas de la OMS), Ajustes (objetivo, altura, día de inicio, copia).

- Un peso por día (clave = fecha AAAA-MM-DD).
- Historial inicial del usuario (30 pesos del 23/06/2025 al 30/11/2026, sacados de las capturas de su app anterior y comprobados con sus diferencias): `revision/diario-peso-historial-inicial.json` (fuera del repo).

## Estado

- 30/11/2026: versión 1 publicada. Gráfica: 1M y 3M un punto por peso; 6M, 1A y Todo media por semana (por meses si salen más de 80 semanas), petición del usuario.
- 30/11: añadido ritmo de 4 semanas (recta de mínimos cuadrados) con fecha prevista y aviso si pasa de 1 kg/semana (NHS: 0,5-1 kg), línea de media de 7 días en 1M/3M, hitos (cada 5 kg, franjas de IMC, objetivo) con ventana al conseguirlos, aviso de copia si pasan 14 días y botón de copia a Drive (.txt).
- 30/11 (para no recuperar al llegar a 95-100 kg, problema que cuenta el usuario): alarma si la media de 7 días sube N kg sobre su mínimo (1,5 por defecto), techo de mantenimiento (línea en la gráfica + margen), aviso de estancamiento (3 semanas con |ritmo| < 0,15 kg/sem) y días sin pesarse (≥4). Fuentes de los textos: NHS (0,5-1 kg/sem), Wing y Phelan 2005 (3 de cada 4 se pesan cada semana).
- Cada aviso de Resumen tiene ✕: se oculta 3, 4 o 7 días (Ajustes, 7 por defecto; meta `dismissed`).
- Descartado por ahora: notas por día, cintura, carta a uno mismo.

## Git y despliegue

- Git lo gestiona únicamente Claude. Repo **público** (GitHub Pages: `dszseo.github.io/diario-peso`); el código es público, los datos no (están en el móvil).
- **⚠️ `push` a `main` despliega a producción** (`.github/workflows/deploy.yml`). Antes: typecheck, test y build.
- En este PC no hay Node: todo con Docker `node:20-alpine`:
  `docker run --rm -u $(id -u):$(id -g) -e HOME=/tmp -v $PWD:/app -w /app node:20-alpine sh -c "npx tsc --noEmit && npx vitest run && npm run build"`
- Capturas de prueba: `revision/prueba.js` con `~/.local/bin/pw-run` (servir `dist/` en el puerto 4173).
