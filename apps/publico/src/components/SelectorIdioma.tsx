'use client';
// Selector de idioma: cambia el prefijo de la ruta (/es/… → /en/…) y recuerda la elección en
// localStorage para las páginas puente de las rutas heredadas sin idioma.
import { useId } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter } from '@/i18n/navigation';
import { IDIOMAS, INFO_IDIOMAS, esIdioma } from '@/i18n/idiomas';

export const CLAVE_IDIOMA_GUARDADO = 'pia_idioma';

/** Idiomas con catálogos completos; en los demás se avisa que parte del texto sigue en español. */
const IDIOMAS_COMPLETOS: readonly string[] = ['es', 'en'];

export function SelectorIdioma() {
  const t = useTranslations('comun.idioma');
  const idioma = useLocale();
  const ruta = usePathname();
  const router = useRouter();
  const id = useId();
  const idAviso = useId();
  const parcial = !IDIOMAS_COMPLETOS.includes(idioma);

  return (
    <div className="selector-idioma">
      <label htmlFor={id}>
        <i className="fas fa-language" aria-hidden="true" />
        <span className="sr-only">{t('cambiar')}</span>
      </label>
      <select
        id={id}
        aria-describedby={parcial ? idAviso : undefined}
        title={parcial ? t('avisoMaya') : undefined}
        value={idioma}
        onChange={(e) => {
          const nuevo = e.target.value;
          if (!esIdioma(nuevo)) return;
          try { localStorage.setItem(CLAVE_IDIOMA_GUARDADO, nuevo); } catch { /* almacenamiento deshabilitado */ }
          router.replace(ruta, { locale: nuevo });
        }}
      >
        {IDIOMAS.map((cod) => (
          <option key={cod} value={cod} lang={INFO_IDIOMAS[cod].lang}>
            {INFO_IDIOMAS[cod].nombre}
          </option>
        ))}
      </select>
      {parcial && <span id={idAviso} className="sr-only">{t('avisoMaya')}</span>}
    </div>
  );
}
