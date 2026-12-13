/**
 * Versión vigente de los Términos y de la Política de privacidad (docs/legal/). Si cambia el texto
 * de cualquiera de los dos, se cambia esta fecha y K-Test vuelve a pedir la aceptación a todos.
 * La usan el servidor y el navegador. ADR general/0012.
 */
export const VERSION_LEGAL = '2026-12-12';

/** Meses que se conserva la cuenta de un estudiante desde que se crea (decisión de Soham, 9 dic 2026). */
export const MESES_DE_CONSERVACION = 4;

/** Fecha desde la que se pide aceptar al entrar: cuentas anteriores solo siguen la regla de 4 meses. */
export const INICIO_DEL_CONSENTIMIENTO = '2026-12-12T00:00:00Z';

/** Lo que declara un estudiante sobre su edad al aceptar (ADR general/0012). */
export type EdadDeclarada = 'mayor' | 'menor-con-permiso';
export const EDADES_DECLARADAS: readonly EdadDeclarada[] = ['mayor', 'menor-con-permiso'];

