import { test, expect } from './ayudantes';

test('la landing avisa que el puntaje es estimado y que no hay afiliación', async ({ page }) => {
  await page.goto('/');
  const pie = page.getByRole('contentinfo');
  await expect(pie).toContainText('no es oficial ni significa que estés admitido');
  await expect(pie).toContainText('no está afiliada al College Board');
});
