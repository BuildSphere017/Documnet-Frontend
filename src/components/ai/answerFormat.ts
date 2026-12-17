/** **bold** spans (non-greedy, single line). */
const BOLD_RE = /\*\*([^*\n]+?)\*\*/g

/**
 * Split text into plain and **bold** runs. An unclosed "**" (e.g. while
 * streaming) stays as plain text until its closing marker arrives.
 */
export function splitBold(text: string): Array<{ text: string; bold: boolean }> {
  const runs: Array<{ text: string; bold: boolean }> = []
  let last = 0
  for (const match of text.matchAll(BOLD_RE)) {
    const index = match.index ?? 0
    if (index > last) runs.push({ text: text.slice(last, index), bold: false })
    runs.push({ text: match[1], bold: true })
    last = index + match[0].length
  }
  if (last < text.length) runs.push({ text: text.slice(last), bold: false })
  return runs
}
