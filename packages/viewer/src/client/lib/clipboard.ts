export async function copyTextToClipboard(text: string) {
  if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
    console.error('Clipboard API is unavailable')
    return
  }
  try {
    await navigator.clipboard.writeText(text)
  } catch (error) {
    console.error('Failed to copy text to clipboard', error)
  }
}
