import { z } from 'zod'

export const projectInputSchema = z.object({
  name: z.string().trim().min(1, 'Give the project a name.').max(60, 'Keep the name under 60 characters.'),
  path: z.string().trim().min(1, 'Choose a project folder.').max(1000),
  packageManager: z.enum(['npm', 'pnpm', 'yarn', 'bun']),
  script: z.string().trim().max(120).nullable(),
  command: z
    .string()
    .trim()
    .min(1, 'A launch command is required.')
    .max(500, 'Keep the command under 500 characters.'),
  port: z.number().int().min(1).max(65535).nullable(),
  url: z.string().trim().max(500),
  autoOpen: z.boolean()
})

export const settingsPatchSchema = z
  .object({
    launchOnLogin: z.boolean().optional(),
    autoOpenBrowser: z.boolean().optional(),
    notifyOnReady: z.boolean().optional(),
    startCollapsed: z.boolean().optional()
  })
  .strict()

export const hotkeySchema = z.object({
  hotkey: z.string().trim().min(1, 'Choose a shortcut.').max(64),
  enabled: z.boolean()
})

export const idSchema = z.string().trim().min(1).max(64)

export function firstZodMessage(error: z.ZodError): string {
  return error.issues[0]?.message ?? 'That input is not valid.'
}
