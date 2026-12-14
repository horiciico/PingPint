/** The languages of the site and of its emails (D-004, D-029). */
export const LANGUAGES = ['ro', 'en'] as const

export type Language = (typeof LANGUAGES)[number]
