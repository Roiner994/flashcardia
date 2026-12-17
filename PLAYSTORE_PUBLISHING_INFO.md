# Flashcardia: ficha de Google Play (actualizada 2026-12-17)

Reemplaza la ficha anterior (app de «tarjetas con IA»). Desde 2026-12-04 Flashcardia es una app para **aprender inglés con tus propias palabras**. Textos listos para pegar en Play Console. Lo de la app (menú, eliminar cuenta, reportar/bloquear, permisos, privacidad) vive en la rama `feature/tiendas-app` (worktree `.worktrees/app-tiendas`), todavía sin mergear ni publicar.

## Identidad

- Nombre: **Flashcardia** (decidido 2026-12-05). Paquete: `com.roiner.flashcardia`.
- Categoría: Educación. Etiquetas: aprender inglés, vocabulario, pronunciación.
- Contacto de soporte: `team.flashcardia@gmail.com`.
- Primeros usuarios: la comunidad «Speak Like a Boss». No nombrarla en la ficha sin su permiso.

## Textos (es-419)

**Nombre (máx. 30):** `Flashcardia`

**Descripción corta (máx. 80):**
```text
Aprende inglés con tus propias palabras: captura, practica y habla con confianza.
```

**Descripción completa (máx. 4000):**
```text
Flashcardia te ayuda a hablar inglés con confianza practicando con las palabras que de verdad te encontraste. No es un curso genérico: lo que capturas se convierte en tu mazo, y todos los ejercicios salen de ahí.

CAPTURA LO QUE TE ENCUENTRAS
• Lecturas con diccionario: toca una palabra o una frase y guárdala.
• Foto: apunta a un texto y saca las palabras que quieres aprender.
• Ver tu serie: sube los subtítulos y aprende mientras miras lo que ya te gusta.
• Escribe una palabra y la IA te da definición, pronunciación y ejemplos.
• Extensión de navegador que guarda palabras desde YouTube y otras series en tu misma cuenta.

PRACTICA CON TU MAZO
• Pronunciación: di la palabra en voz alta y la app te dice cómo te salió.
• Juegos cortos para repasar sin aburrirte.
• Repaso inteligente: las palabras que más te cuestan vuelven más seguido.
• Reto: escribe una frase con la palabra y recibe una nota del 1 al 10 con consejos.
• Dictado: escucha y escribe lo que oíste.

PENSADA PARA SESIONES CORTAS
Cinco minutos en el teléfono bastan. Tu racha, tus tarjetas de hoy y lo último que abriste están en la pantalla de inicio.

COMUNIDAD
Comparte mazos o importa los de otras personas. Puedes reportar contenido y bloquear usuarios.

TUS DATOS
Tu cuenta y tus mazos se sincronizan en todos tus dispositivos. No mostramos publicidad ni vendemos tus datos. Puedes eliminar tu cuenta cuando quieras, desde la app.

La IA puede equivocarse: revisa sus respuestas.
```

## Texts (en-US)

**Short description:**
```text
Learn English with your own words: capture, practice and speak with confidence.
```

**Full description:** traducción de la descripción de arriba. Pendiente de pegar al subirla (Roiner decide si la ficha sale solo en español).

## Declaración de seguridad de datos (corregida)

Cambió respecto de la ficha anterior: **el audio sí se declara**, porque la voz se envía a un proveedor de IA (Groq) y al servicio de voz del sistema para convertirla en texto, aunque no se guarde.

- **Cifrado en tránsito:** sí (HTTPS).
- **Eliminación de datos:** sí. URL de borrado: `<dominio público>/delete-account.html`. Dentro de la app: Perfil › Eliminar cuenta. Por correo: `team.flashcardia@gmail.com`, 7 días hábiles.
- **Política de privacidad:** `<dominio público>/privacy.html` (la URL real se conoce al desplegar la web; hoy no está publicada).
- **Datos recopilados:**
  - Información personal: correo, nombre (Google), ID de usuario.
  - Fotos: foto de perfil y fotos para sacar palabras (se envían para extraer texto; solo se guarda la que adjuntas a una tarjeta).
  - Audio: grabaciones de voz, **recopiladas y compartidas con proveedores** para transcribir; no se guardan salvo la que adjuntas a una tarjeta.
  - Contenido de la app: mazos, tarjetas, lecturas (y los públicos los ve cualquiera).
  - Actividad en la app: resultados de juegos y pronunciación, uso de IA.
- **Compartido con terceros** (solo para generar la respuesta): Groq, Cloudflare Workers AI, OpenRouter, Mistral, Google Gemini.
- **Publicidad:** ninguna. **Compras:** ninguna en la primera versión.

## Otras declaraciones de Play Console

- **Contenido generado por usuarios:** sí. Tiene Reportar y Bloquear, y condiciones de uso aceptadas la primera vez que se publica.
- **IA generativa:** declarar que la app usa IA para generar definiciones, ejemplos y evaluaciones.
- **Público objetivo:** 13 años o más (la política dice que no va dirigida a menores de 13).
- **Permisos:** micrófono (pronunciación y escuchar la serie) y cámara (foto de texto). Cada uno con su explicación.
- **Clasificación de contenido:** cuestionario IARC; el contenido de usuarios públicos puede subir la edad.
- **Acceso de revisores:** cuenta de prueba con correo y contraseña. La de la ficha anterior (`testgoogleplay@gmail.com`) hay que **verificar que siga existiendo** en la base actual; la contraseña no se repite aquí, está en la ficha vieja de Play Console.

## Lo que hay que subir

- Ícono 512×512 y gráfico de funciones 1024×500: los de `assets/images/playstore-*.png` son de la identidad **vieja** (tres tarjetas moradas con brillo). La identidad se está reemplazando entera, hay que regenerarlos con la nueva.
- Capturas de teléfono (mínimo 2, ideal 6): con el menú nuevo (Hoy · Capturar · Practicar · Mazos · Perfil), en español.
- AAB firmado: `eas build -p android --profile production` (EAS firma). Versión: `app.json` dice 1.0.0 y `package.json` 1.1.0; unificar en la rama de tiendas antes de compilar (`appVersionSource: remote` hace que EAS lleve el número de compilación).

## Camino a producción (cuenta personal nueva)

1. Cuenta de desarrollador de Google Play (25 USD, verificación de identidad).
2. Prueba cerrada con 12 testers durante 14 días seguidos.
3. Solicitar acceso a producción, esperar revisión.
