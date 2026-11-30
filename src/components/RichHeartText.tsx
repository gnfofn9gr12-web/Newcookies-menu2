import { splitHeartEmojiSegments } from '../utils/menuHelpers';

interface RichHeartTextProps {
  text: string;
  className?: string;
}

export function RichHeartText({ text, className }: RichHeartTextProps) {
  const segments = splitHeartEmojiSegments(text);

  return (
    <span className={className}>
      {segments.map((seg, idx) =>
        seg.type === 'red-heart' ? (
          <span key={idx} className="emoji-red-heart" role="img" aria-label="قلب أحمر">
            <svg
              className="emoji-red-heart-svg"
              viewBox="0 0 24 24"
              aria-hidden="true"
              focusable="false"
            >
              <path
                fill="#E53935"
                d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
              />
              <path
                fill="#FF8A80"
                opacity="0.45"
                d="M7.5 5.2c-1.45 0-2.6 1.15-2.6 2.6 0 .45.35.8.8.8s.8-.35.8-.8c0-.56.44-1 1-1 .45 0 .8-.35.8-.8s-.35-.8-.8-.8z"
              />
            </svg>
          </span>
        ) : (
          <span key={idx}>{seg.value}</span>
        ),
      )}
    </span>
  );
}
