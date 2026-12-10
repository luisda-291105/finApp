# UI compartida

Esta carpeta reúne componentes visuales y accesibles que usan varias áreas de FinApp. Las funcionalidades deben importar desde `src/components/ui`, usando el `index.js` como entrada pública.

## Componentes

- `Card`: superficie visual reutilizable para agrupar contenido.
- `BotonCerrar`: control accesible de cierre para modales y paneles.
- `BotonServicioExterno`: botón blanco a ancho completo, con la marca de Google por defecto y opción de icono para otro proveedor. Conserva el mismo formato entre inicio de sesión y conexiones externas.
- `Favicon`: icono automático de un sitio a partir de su dominio o URL.

Mantén aquí solo piezas realmente compartidas. Los controles específicos de una funcionalidad van en su propio `src/features/<feature>/components`.

## Favicon

Obtiene el favicon desde Icon Horse para dominios públicos. Para IP privadas y nombres locales muestra un icono genérico sin consultar servicios externos. Si el proveedor falla, también muestra el genérico y almacena el resultado para evitar repetir la solicitud. La utilidad vive en `src/utils/favicon.js` y la caché se comparte por dominio y tamaño.

```jsx
import { Favicon } from "../../components/ui";

<Favicon url="https://comfama.airavirtual.com/login" tamano={48} />

// También acepta el dominio ya normalizado.
<Favicon dominio="google.com" tamano={32} />
```

Props:

- `url`: dominio o URL completa.
- `dominio`: alternativa a `url` cuando ya se conoce el dominio.
- `tamano`: tamaño en píxeles para la solicitud y el render (16–256, por defecto 128).
- `alt`: texto alternativo; por defecto `Favicon de <dominio>`.
- `className`: clases adicionales para el contenedor.

Utilidades públicas: `normalizarDominio`, `esDominioPrivado`, `urlFaviconProveedor` y `limpiarCacheFavicons` desde `src/utils/favicon.js`.
