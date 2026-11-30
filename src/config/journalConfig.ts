/**
 * Personal, gift-specific content lives here so the diary can be customised
 * without touching the handwriting engine or the components.
 */
export const journalConfig = {
  /** Shown in the masthead and the browser tab. */
  appName: "Saba's Personal Diary",
  /** Small line under the name. */
  tagline: 'a personal diary · every thought deserves to be written beautifully',
  /** Optional recipient name. Leave empty ('') to omit it everywhere. */
  recipientName: 'Saba',
  /**
   * The dedication shown in the masthead and (optionally) in the PDF.
   * Leave empty ('') to hide it. Example: 'For you, a little place to keep the things that matter.'
   */
  dedication: '' as string,
  includeDedicationInPdf: true,
  /** Placeholders on the page. */
  titlePlaceholder: 'Dear diary…',
  bodyPlaceholder: 'Touch the page and begin to write… the cats are listening.',
  /**
   * The hidden note revealed by the wax seal. It is shown in its own card and
   * is never written into the diary.
   */
  loveNote: {
    enabled: true,
    heading: 'A note, sealed in wax',
    paragraphs: [
      'Wherever this little book goes, may it keep your softest days, your bravest thoughts, and all the quiet things you would only tell a page.',
      'Write freely. Every word here is yours, and it stays right here with you.',
    ],
    signature: 'with love',
  },
  /** How big the cats are drawn (1 = the original size). */
  catSize: 2,
  /**
   * The cats on the desk. coat: 'tabby' | 'tuxedo' | 'ginger'; persona: 'gentle' | 'sweet' |
   * 'rascal' (quick, naughty, never still for long). Labels are read by screen readers.
   */
  cats: [
    { coat: 'tabby', label: 'The cream tabby with the pink ribbon', persona: 'gentle' },
    { coat: 'tuxedo', label: 'The little tuxedo cat with the bell', persona: 'sweet' },
    { coat: 'ginger', label: 'The fluffy ginger rascal with the heart charm', persona: 'rascal' },
  ] as { coat: 'tabby' | 'tuxedo' | 'ginger'; label: string; persona: 'gentle' | 'sweet' | 'rascal' }[],
  /** Which cat (index in `cats`) picks up the quill and writes when you type; null for none. */
  writerCat: 0 as number | null,
  /** LocalStorage document key (versioned). */
  storageKey: 'the-scribe:v1',
  /** File name stem for exports. */
  exportFileStem: 'sabas-personal-diary',
} as const;

export type JournalConfig = typeof journalConfig;
