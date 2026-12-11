export type ContentBlock =
  | { type: 'heading'; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'bullets'; items: string[] }
  | { type: 'numbered'; items: { number: string; text: string }[] };

export function parseCoachBlocks(raw: string): ContentBlock[] {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const blocks: ContentBlock[] = [];

  let paragraphBuffer: string[] = [];
  let bulletBuffer: string[] = [];
  let numberedBuffer: { number: string; text: string }[] = [];

  const flushParagraph = () => {
    if (paragraphBuffer.length > 0) {
      blocks.push({ type: 'paragraph', text: paragraphBuffer.join(' ') });
      paragraphBuffer = [];
    }
  };

  const flushBullets = () => {
    if (bulletBuffer.length > 0) {
      blocks.push({ type: 'bullets', items: bulletBuffer });
      bulletBuffer = [];
    }
  };

  const flushNumbered = () => {
    if (numberedBuffer.length > 0) {
      blocks.push({ type: 'numbered', items: numberedBuffer });
      numberedBuffer = [];
    }
  };

  const flushAll = () => {
    flushParagraph();
    flushBullets();
    flushNumbered();
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line || /^-{3,}$/.test(line)) {
      flushAll();
      continue;
    }

    const headingMatch = line.match(/^#{1,3}\s+(.+)$/);
    if (headingMatch) {
      flushAll();
      blocks.push({
        type: 'heading',
        text: headingMatch[1].replace(/\*\*/g, '').trim(),
      });
      continue;
    }

    const bulletMatch = line.match(/^[-*•]\s+(.+)$/);
    if (bulletMatch) {
      flushParagraph();
      flushNumbered();
      bulletBuffer.push(bulletMatch[1].trim());
      continue;
    }

    const numberedMatch = line.match(/^(\d+)[.)]\s+(.+)$/);
    if (numberedMatch) {
      flushParagraph();
      flushBullets();
      numberedBuffer.push({
        number: numberedMatch[1],
        text: numberedMatch[2].trim(),
      });
      continue;
    }

    flushBullets();
    flushNumbered();
    paragraphBuffer.push(line);
  }

  flushAll();
  return blocks;
}
