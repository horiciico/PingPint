import { expect, type Page } from '@playwright/test'

// Created by apps/server/e2e/seed.ts.
export const PASSWORD = 'E2e-Password-1'
export const HOST = 'host@e2e.invalid'
export const ADMIN = 'admin@e2e.invalid'
export const DISABLED = 'disabled@e2e.invalid'

export async function fillLogin(page: Page, email: string, password = PASSWORD) {
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('main').getByRole('button', { name: 'Log in' }).click()
}

export async function logIn(page: Page, email: string) {
  await page.goto('/login')
  await fillLogin(page, email)
  await expect(page.getByRole('heading', { level: 1, name: 'Host dashboard' })).toBeVisible()
}
