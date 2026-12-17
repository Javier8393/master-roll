import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { execSync } from 'node:child_process'
import path from 'node:path'

const SHOTS = process.env.E2E_SCREENSHOTS
const backend = path.resolve(import.meta.dirname, '../../backend')

test.beforeEach(() => {
  // Every test starts from the same demo data.
  execSync(`${process.env.E2E_PYTHON ?? '.venv/bin/python'} manage.py seed_demo`, { cwd: backend, stdio: 'ignore' })
})

function watchConsole(page: Page) {
  const errors: string[] = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(e.message))
  return errors
}

async function demoLogin(page: Page, label: string) {
  await page.goto('/entrar')
  await page.getByRole('button', { name: new RegExp(`Entrar como ${label}`) }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Hola')
}

async function shot(page: Page, name: string) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-${test.info().project.name}.png`, fullPage: false })
}

async function noA11yViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([])
}

test('redirects to the login page and shows the demo accounts', async ({ page }) => {
  const errors = watchConsole(page)
  await page.goto('/personajes')
  await expect(page).toHaveURL(/\/entrar$/)
  await expect(page.getByRole('button', { name: /Entrar como/ })).toHaveCount(3)
  await shot(page, '01-login')
  await noA11yViolations(page)
  expect(errors).toEqual([])
})

test('wrong password shows an error', async ({ page }) => {
  await page.goto('/entrar')
  await page.getByLabel('Usuario').fill('jugadora')
  await page.getByLabel('Contraseña').fill('incorrecta')
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(page.getByRole('alert')).toHaveText('Usuario o contraseña incorrectos.')
})

test('player creates a character and joins a campaign', async ({ page }) => {
  const errors = watchConsole(page)
  await demoLogin(page, 'Jugadora')
  await expect(page.getByRole('link', { name: /Elandra Vientoalto/ })).toBeVisible()
  await shot(page, '02-dashboard')
  await noA11yViolations(page)

  await page.getByRole('link', { name: '+ Nuevo personaje' }).first().click()
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await expect(page.getByText('Escribe un nombre')).toBeVisible()
  await page.getByLabel('Nombre').fill('Brisa Albadorada')
  await page.getByLabel('Edad').fill('24')
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByText('Enano', { exact: true }).click()
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByText('Clérigo', { exact: true }).click()
  await page.getByRole('button', { name: 'Siguiente' }).click()
  for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'Añadir un punto a Resistencia' }).click()
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Añadir un punto a Carisma' }).click()
  // Dwarf +3, Cleric +1, 6 points: Endurance 10 -> 100 HP.
  await expect(page.getByLabel('Vista previa')).toContainText('100 PV')
  await expect(page.getByRole('button', { name: 'Añadir un punto a Fuerza' })).toBeDisabled()
  await shot(page, '03-crear-personaje')
  await page.getByRole('button', { name: 'Crear personaje' }).click()

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Brisa Albadorada')
  await expect(page.getByRole('status')).toContainText('Personaje creado')
  await expect(page.getByRole('meter', { name: 'Vida' })).toHaveAttribute('aria-valuenow', '100')
  await noA11yViolations(page)

  await page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Campañas' }).click()
  await page.getByRole('link', { name: /Torneo de Altoroble/ }).click()
  await page.getByLabel('Personaje', { exact: true }).selectOption({ label: 'Brisa Albadorada (Nv. 1)' })
  await page.getByRole('button', { name: 'Unirse' }).click()
  await expect(page.getByText('Brisa Albadorada se une a la campaña.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Grupo' }).locator('..')).toContainText('Brisa Albadorada')
  expect(errors).toEqual([])
})

test('player spends level-up points', async ({ page }) => {
  await demoLogin(page, 'Jugadora')
  await page.getByRole('link', { name: /Elandra Vientoalto/ }).click()
  await expect(page.getByText('5 puntos por gastar')).toBeVisible()
  await shot(page, '04-ficha')
  await page.getByRole('button', { name: 'Añadir un punto a Inteligencia' }).click()
  await page.getByRole('button', { name: 'Añadir un punto a Inteligencia' }).click()
  await page.getByRole('button', { name: 'Asignar 2 puntos' }).click()
  await expect(page.getByRole('status')).toContainText('Puntos asignados')
  await expect(page.getByText('3 puntos por gastar')).toBeVisible()
})

test('master damages, heals and levels up a character', async ({ page }) => {
  const errors = watchConsole(page)
  await demoLogin(page, 'Máster')
  await page.getByRole('link', { name: /La cripta de Valdren/ }).first().click()
  await expect(page.getByText('panel del máster')).toBeVisible()
  const kael = page.getByRole('region', { name: 'Grupo' }).getByRole('listitem').filter({ hasText: 'Kael Sombrafría' })
  await kael.getByLabel('Cantidad para Kael Sombrafría').fill('500')
  await kael.getByRole('button', { name: 'Daño' }).click()
  await expect(kael.getByText('Inconsciente', { exact: true })).toBeVisible()
  await expect(page.getByRole('complementary').getByText(/Kael Sombrafría recibe \d+ de daño y cae inconsciente/)).toBeVisible()
  await kael.getByRole('button', { name: 'Curar' }).click()
  await expect(kael.getByText('Inconsciente', { exact: true })).toHaveCount(0)
  await kael.getByLabel('Cantidad para Kael Sombrafría').fill('150')
  await kael.getByRole('button', { name: 'XP' }).click()
  await expect(kael.getByText('Nv. 3')).toBeVisible()
  await expect(page.getByText('Kael Sombrafría sube a nivel 3 (+5 puntos)')).toBeVisible()
  await shot(page, '05-panel-master')
  await noA11yViolations(page)
  expect(errors).toEqual([])
})

test('player cannot see the master panel and admin can manage users', async ({ page }) => {
  await demoLogin(page, 'Jugadora')
  await page.goto('/campanas')
  await page.getByRole('link', { name: /La cripta de Valdren/ }).click()
  await expect(page.getByRole('button', { name: 'Daño' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Administración' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Salir' }).click()
  await expect(page).toHaveURL(/\/entrar$/)

  await demoLogin(page, 'Administrador')
  await page.getByRole('link', { name: 'Administración' }).click()
  const bruno = page.getByRole('row').filter({ hasText: 'bruno' })
  await bruno.getByLabel('is_master de bruno').check()
  await expect(page.getByText('bruno actualizado.')).toBeVisible()
  await shot(page, '06-admin')
})

test('compendium explains the rules', async ({ page }) => {
  await demoLogin(page, 'Jugadora')
  await page.getByRole('link', { name: 'Compendio' }).click()
  await expect(page.getByRole('heading', { name: 'Razas' })).toBeVisible()
  await expect(page.getByText('Dragón antiguo')).toHaveCount(0)
  await shot(page, '07-compendio')
  await noA11yViolations(page)
})

test('the layout does not overflow horizontally', async ({ page }) => {
  await demoLogin(page, 'Máster')
  for (const url of ['/', '/personajes', '/campanas', '/compendio']) {
    await page.goto(url)
    await page.waitForLoadState('networkidle')
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow, url).toBeLessThanOrEqual(0)
  }
})
