const SEPARATORS = ['\n\n', '\n', '. ', ' ', '']

export function splitText(text, chunkSize = 512, chunkOverlap = 64) {
  const chunks = []
  _splitRecursive(text, SEPARATORS, chunkSize, chunkOverlap, chunks)
  return chunks.filter(c => c.trim().length > 0)
}

function _splitRecursive(text, separators, chunkSize, chunkOverlap, result) {
  if (text.length <= chunkSize) {
    result.push(text)
    return
  }

  const [separator, ...remaining] = separators

  if (separator === '') {
    for (let i = 0; i < text.length; i += chunkSize - chunkOverlap) {
      result.push(text.slice(i, i + chunkSize))
    }
    return
  }

  const splits = text.split(separator)
  let current = ''

  for (const split of splits) {
    const candidate = current ? current + separator + split : split

    if (candidate.length <= chunkSize) {
      current = candidate
    } else {
      if (current) {
        if (current.length > chunkSize) {
          _splitRecursive(current, remaining, chunkSize, chunkOverlap, result)
        } else {
          result.push(current)
        }
      }
      current = split
    }
  }

  if (current) {
    if (current.length > chunkSize) {
      _splitRecursive(current, remaining, chunkSize, chunkOverlap, result)
    } else {
      result.push(current)
    }
  }

  // add overlap: prepend tail of previous chunk to next chunk
  for (let i = 1; i < result.length; i++) {
    const prev = result[i - 1]
    const overlap = prev.slice(-chunkOverlap)
    if (!result[i].startsWith(overlap)) {
      result[i] = overlap + ' ' + result[i]
    }
  }
}
