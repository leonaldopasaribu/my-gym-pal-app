import type { ReactNode } from 'react';
import { parseCoachBlocks } from './parse-coach-blocks';

function renderInline(text: string): ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={idx} className="text-foreground font-semibold">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      return (
        <code
          key={idx}
          className="bg-background/80 border-border/60 text-foreground rounded-md border px-1.5 py-0.5 font-mono text-[12px]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{token}</span>;
  });
}

export function CoachMessageContent({ content }: { content: string }) {
  const blocks = parseCoachBlocks(content);

  return (
    <div className="text-foreground/90 space-y-2.5 text-[14px] leading-relaxed">
      {blocks.map((block, idx) => {
        if (block.type === 'heading') {
          return (
            <h4
              key={idx}
              className="font-display text-foreground pt-1 text-[13px] font-bold tracking-tight"
            >
              {block.text}
            </h4>
          );
        }

        if (block.type === 'bullets') {
          return (
            <ul key={idx} className="space-y-2">
              {block.items.map((item, itemIdx) => (
                <li
                  key={itemIdx}
                  className="bg-background/55 border-border/50 flex items-start gap-2.5 rounded-xl border px-3 py-2"
                >
                  <span
                    aria-hidden="true"
                    className="bg-foreground mt-2 h-1.5 w-1.5 shrink-0 rounded-full"
                  />
                  <span className="min-w-0 flex-1">{renderInline(item)}</span>
                </li>
              ))}
            </ul>
          );
        }

        if (block.type === 'numbered') {
          return (
            <ol key={idx} className="space-y-2">
              {block.items.map((item, itemIdx) => (
                <li
                  key={itemIdx}
                  className="bg-background/55 border-border/50 flex items-start gap-2.5 rounded-xl border px-3 py-2"
                >
                  <span className="bg-foreground text-background mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full font-mono text-[10px] font-bold tabular-nums">
                    {item.number}
                  </span>
                  <span className="min-w-0 flex-1">
                    {renderInline(item.text)}
                  </span>
                </li>
              ))}
            </ol>
          );
        }

        return <p key={idx}>{renderInline(block.text)}</p>;
      })}
    </div>
  );
}
