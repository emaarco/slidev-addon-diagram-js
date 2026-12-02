import type { Message } from '@emaarco/dmn-js-simulation'

/** The message's English text, its `{placeholders}` filled from its replacements. */
export function formatMessage({ template, replacements = {} }: Message): string {
  return template.replace(/{([^{}]+)}/g, (placeholder, key: string) => replacements[key] ?? placeholder)
}
