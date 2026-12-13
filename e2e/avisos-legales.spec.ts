import { test, expect } from './ayudantes';

test('la landing avisa que el puntaje no es oficial ni de admisión, que no hay afiliación y da el contacto', async ({ page }) => {
  await page.goto('/');
  const pie = page.getByRole('contentinfo');
  await expect(pie).toContainText('no significa que estés admitido');
  await expect(pie.getByRole('link', { name: 'admisiones@keyinstitute.edu.sv' })).toHaveAttribute('href', 'mailto:admisiones@keyinstitute.edu.sv');
  await expect(pie).toContainText('no está afiliada al College Board');
});
