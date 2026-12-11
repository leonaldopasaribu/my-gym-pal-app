import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CoachMessageContent } from './CoachMessageContent';
import { parseCoachBlocks } from './parse-coach-blocks';

describe('CoachMessageContent', () => {
  it('should parse headings paragraphs bullets and numbered steps into structured blocks when markdown is provided', () => {
    const markdown = [
      '### Cardio Plan',
      'Pace treadmill kamu stabil di **9:26 min/km**.',
      '',
      '- **Interval**: 4x2 menit lebih cepat',
      '- **Recovery**: 1 menit jalan santai',
      '',
      '1. Pemanasan 5 menit',
      '2. Lanjut interval utama',
    ].join('\n');

    const blocks = parseCoachBlocks(markdown);

    expect(blocks).toEqual([
      { type: 'heading', text: 'Cardio Plan' },
      {
        type: 'paragraph',
        text: 'Pace treadmill kamu stabil di **9:26 min/km**.',
      },
      {
        type: 'bullets',
        items: [
          '**Interval**: 4x2 menit lebih cepat',
          '**Recovery**: 1 menit jalan santai',
        ],
      },
      {
        type: 'numbered',
        items: [
          { number: '1', text: 'Pemanasan 5 menit' },
          { number: '2', text: 'Lanjut interval utama' },
        ],
      },
    ]);
  });

  it('should render bold highlights bullet items and numbered badges cleanly when displayed in chat', () => {
    const content = [
      'Progress **Bench Press** naik ke `80 kg`.',
      '',
      '1. **Tambah repetisi** di set pertama',
      '2. Istirahat **2 menit** antar set',
    ].join('\n');

    render(<CoachMessageContent content={content} />);

    expect(screen.getByText('Bench Press').tagName).toBe('STRONG');
    expect(screen.getByText('80 kg').tagName).toBe('CODE');
    expect(screen.getByText('1')).toBeInTheDocument();
    expect(screen.getByText('Tambah repetisi').tagName).toBe('STRONG');
    expect(screen.getByText('2 menit').tagName).toBe('STRONG');
  });
});
