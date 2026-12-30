import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { execSync } from 'node:child_process'
import path from 'node:path'

const SHOTS = process.env.E2E_SCREENSHOTS
const backend = path.resolve(import.meta.dirname, '../../backend')

const database = process.env.E2E_DATABASE_URL
if (!database) throw new Error('Define E2E_DATABASE_URL: la base de datos de la API que se prueba (se restauran sus datos de demo).')

test.beforeEach(() => {
  // Every test starts from the same demo data. --reset only touches the demo accounts.
  execSync(`${process.env.E2E_PYTHON ?? '.venv/bin/python'} manage.py seed_demo --reset`, {
    cwd: backend,
    stdio: 'ignore',
    env: { ...process.env, DATABASE_URL: database, DEMO_MODE: 'True' },
  })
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

test('registration allows a shared alias and uses the unique username for login', async ({ page }) => {
  const username = `viajero${Date.now()}`
  const alias = 'Luna Azul'
  const password = 'Pass-de-prueba-47'
  for (const name of [username, `${username}b`]) {
    await page.goto('/registro')
    await expect(page.locator('form input')).toHaveCount(3)
    await page.getByLabel('Nombre de usuario').fill(name)
    await page.getByLabel('Alias').fill(alias)
    await page.getByLabel('Contraseña').fill(password)
    await page.getByRole('button', { name: 'Crear cuenta' }).click()
    await expect(page.locator('h1')).toHaveText(`Hola, ${alias}`)
    await page.getByRole('button', { name: 'Salir' }).click()
    await expect(page).toHaveURL(/\/entrar$/)
  }
  await page.getByLabel('Nombre de usuario').fill(username)
  await page.getByLabel('Contraseña').fill(password)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(page.locator('h1')).toHaveText(`Hola, ${alias}`)
})

test('role colors follow the active account and reset on logout', async ({ page }) => {
  const badgeColors = new Set<string>()
  const buttonColors = new Set<string>()
  for (const [login, role] of [['Jugadora', 'player'], ['Máster', 'master'], ['Administrador', 'admin']]) {
    await demoLogin(page, login)
    await expect(page.locator('[data-role]')).toHaveAttribute('data-role', role)
    const action = page.getByRole('link', { name: '+ Nuevo personaje' }).first()
    buttonColors.add(await action.evaluate((el) => getComputedStyle(el).backgroundColor))
    const badge = page.locator('header .text-role')
    badgeColors.add(await badge.evaluate((el) => getComputedStyle(el).color))
    await page.getByRole('button', { name: 'Salir' }).click()
    await expect(page).toHaveURL(/\/entrar$/)
    await expect(page.locator('[data-role]')).toHaveCount(0)
  }
  expect(badgeColors.size).toBe(3)
  expect(buttonColors.size).toBe(1)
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
  await expect(page.getByRole('region', { name: 'Personajes de la campaña' })).toContainText('Brisa Albadorada')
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

test('only the player chooses a mage path and keeps it at the level cap', async ({ page }) => {
  await demoLogin(page, 'Máster')
  await page.getByRole('link', { name: /La cripta de Valdren/ }).first().click()
  const mage = page.getByRole('region', { name: 'Personajes de la campaña' }).getByRole('listitem').filter({ hasText: 'Elandra Vientoalto' })
  await mage.getByLabel('Cantidad para Elandra Vientoalto').fill('850')
  await mage.getByRole('button', { name: 'XP' }).click()
  await expect(mage.getByText('Nv. 5')).toBeVisible()
  await page.getByRole('button', { name: 'Salir' }).click()
  await expect(page).toHaveURL(/\/entrar$/)
  await demoLogin(page, 'Jugadora')
  await page.getByRole('link', { name: /Elandra Vientoalto/ }).first().click()
  await expect(page.getByRole('button', { name: /Elegir Mago/ })).toHaveCount(4)
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Elegir Mago de fuego' }).click()
  await expect(page.getByRole('status')).toContainText('Mago de fuego')
  await page.reload()
  await expect(page.getByText('Misil mágico', { exact: true })).toBeVisible()
  await expect(page.getByText('Ascuas vivas')).toBeVisible()
  await expect(page.getByText('Prisión de hielo')).toHaveCount(0)
  await page.getByRole('button', { name: 'Salir' }).click()
  await expect(page).toHaveURL(/\/entrar$/)
  await demoLogin(page, 'Máster')
  await page.getByRole('link', { name: /La cripta de Valdren/ }).first().click()
  await mage.getByLabel('Cantidad para Elandra Vientoalto').fill('9999')
  await mage.getByRole('button', { name: 'XP' }).click()
  await expect(mage.getByText('Nivel máximo')).toBeVisible()
  await expect(mage.getByRole('button', { name: 'XP' })).toBeDisabled()
  await expect(mage).toContainText('Mago de fuego')
})

test('master damages, heals and levels up a character', async ({ page }) => {
  const errors = watchConsole(page)
  await demoLogin(page, 'Máster')
  await page.getByRole('link', { name: /La cripta de Valdren/ }).first().click()
  await expect(page.getByLabel('Mesa de campaña').getByText('master (tú)')).toBeVisible()
  const kael = page.getByRole('region', { name: 'Personajes de la campaña' }).getByRole('listitem').filter({ hasText: 'Kael Sombrafría' })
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
  await page.getByRole('checkbox', { name: 'Máster de bruno' }).check()
  await expect(page.getByText('bruno actualizado.')).toBeVisible()
  // Every permission is reachable on mobile too.
  await expect(page.getByRole('checkbox', { name: 'Activo de bruno' })).toBeInViewport({ ratio: 0 })
  await shot(page, '06-admin')
  // The React page has its own path: reloading does not land on Django admin.
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Administración' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Django admin/ })).toHaveAttribute('href', '/admin/')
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

test('the session survives a reload after the access token expires', async ({ page }) => {
  await demoLogin(page, 'Jugadora')
  await page.evaluate(() => localStorage.setItem('mr.access', 'expired.token.value'))
  await page.goto('/personajes')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Personajes')
  expect(await page.evaluate(() => localStorage.getItem('mr.access'))).not.toBe('expired.token.value')
})

test('an unreachable API on load keeps the session and offers a retry', async ({ page }) => {
  await demoLogin(page, 'Jugadora')
  await page.route('**/api/v1/auth/me/', (route) => route.abort())
  await page.goto('/personajes')
  await expect(page.getByRole('alert')).toContainText('No se puede conectar')
  expect(await page.evaluate(() => localStorage.getItem('mr.refresh'))).not.toBeNull()
  await page.unroute('**/api/v1/auth/me/')
  await page.getByRole('button', { name: 'Reintentar' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Personajes')
})

test('logging out with an expired access token revokes the refresh token', async ({ page }) => {
  await demoLogin(page, 'Jugadora')
  const refresh = await page.evaluate(() => localStorage.getItem('mr.refresh'))
  await page.evaluate(() => localStorage.setItem('mr.access', 'expired.token.value'))
  await page.getByRole('button', { name: 'Salir' }).click()
  await expect(page).toHaveURL(/\/entrar$/)
  const res = await page.request.post('/api/v1/auth/refresh/', { data: { refresh } })
  expect(res.status()).toBe(401)
})

test('campaign keeps the master and distinct players visible while reading the log', async ({ page }) => {
  await demoLogin(page, 'Jugadora')
  await page.goto('/campanas')
  const table = page.getByLabel('Mesa de campaña')
  await expect(table).toHaveCount(0)
  await page.getByRole('link', { name: /La cripta de Valdren/ }).click()
  await expect(table.getByText('En campaña')).toBeVisible()
  await expect(table.getByRole('heading')).toHaveText('La cripta de Valdren')
  await expect(table.getByText('master', { exact: true })).toBeVisible()
  await expect(table.getByText('Jugadores (3)')).toBeVisible()
  await expect(table.getByRole('listitem')).toHaveText(['jugadora (tú)', 'bruno', 'carla'])
  const characters = page.getByRole('region', { name: 'Personajes de la campaña' })
  await expect(characters.getByRole('listitem')).toHaveCount(4)
  await expect(characters.getByText('Jugador · bruno')).toHaveCount(2)
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await expect(table).toBeInViewport({ ratio: 1 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => innerWidth))
  await table.getByRole('link', { name: 'Todas las campañas' }).click()
  await expect(page).toHaveURL(/\/campanas$/)
  await expect(table).toHaveCount(0)
})

test('shared aliases stay distinct and admin access does not make the viewer the master', async ({ page }) => {
  await demoLogin(page, 'Administrador')
  await page.goto('/campanas')
  await page.route(/\/api\/v1\/campaigns\/\d+\/$/, async (route) => {
    const response = await route.fetch()
    const campaign = await response.json()
    campaign.master_name = 'Luna'
    for (const p of campaign.participants) p.owner = 'Luna'
    await route.fulfill({ response, json: campaign })
  })
  await page.getByRole('link', { name: /La cripta de Valdren/ }).click()
  const table = page.getByLabel('Mesa de campaña')
  await expect(table.getByText(/^Luna #\d+$/)).toHaveCount(4)
  expect(new Set(await table.getByText(/^Luna #\d+$/).allTextContents()).size).toBe(4)
  await expect(table).not.toContainText('(tú)')
  await expect(page.getByRole('button', { name: 'Editar campaña' })).toBeVisible()
})

test('a player joins a campaign with two characters in a row', async ({ page }) => {
  await demoLogin(page, 'Jugadora')
  await page.goto('/campanas')
  await page.getByRole('link', { name: /Torneo de Altoroble/ }).click()
  const party = page.getByRole('region', { name: 'Personajes de la campaña' })
  const table = page.getByLabel('Mesa de campaña')
  await expect(table.getByText('Sin jugadores todavía')).toBeVisible()
  await page.getByRole('button', { name: 'Unirse' }).click()
  await expect(page.getByText(/se une a la campaña\./)).toBeVisible()
  await page.getByRole('button', { name: 'Unirse' }).click()
  await expect(party.getByRole('listitem')).toHaveCount(2)
  await expect(table.getByRole('listitem')).toHaveText(['jugadora (tú)'])
})

test('admins only get playable, active races in the character wizard', async ({ page }) => {
  await demoLogin(page, 'Administrador')
  await page.goto('/personajes/nuevo')
  await page.getByLabel('Nombre').fill('Prueba')
  await page.getByLabel('Edad').fill('30')
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await expect(page.getByText('Elfo', { exact: true })).toBeVisible()
  await expect(page.getByText('Dragón antiguo')).toHaveCount(0)
})

test('the master edits a campaign and removes a participant; the owner edits a character', async ({ page }) => {
  page.on('dialog', (dialog) => dialog.accept())
  await demoLogin(page, 'Máster')
  await page.getByRole('link', { name: /Sal y acero/ }).first().click()
  await page.getByRole('button', { name: 'Editar campaña' }).click()
  await page.getByLabel('Plazas').fill('1')
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(page.getByText(/no puedes dejar menos plazas/)).toBeVisible()
  await page.getByLabel('Plazas').fill('6')
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(page.getByText('2/6 plazas')).toBeVisible()
  await page.getByRole('button', { name: 'Retirar a Grukka de la campaña' }).click()
  await expect(page.getByText('Grukka ya no está en la campaña.')).toBeVisible()
  await expect(page.getByText('1/6 plazas')).toBeVisible()

  await page.getByRole('button', { name: 'Salir' }).click()
  await expect(page).toHaveURL(/\/entrar$/)
  await demoLogin(page, 'Jugadora')
  await page.getByRole('link', { name: /Mira Piesligeros/ }).first().click()
  await page.getByRole('button', { name: 'Editar datos' }).click()
  await page.getByLabel('Nombre').fill('Mira la Rápida')
  await page.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mira la Rápida')
})
