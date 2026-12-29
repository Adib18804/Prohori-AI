import { useState, MouseEvent } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';

export type BotAgentRole = 'triage' | 'prosecutor' | 'defender' | 'judge';

export type BotExpression =
  | 'idle'
  | 'scanning'
  | 'prosecuting'
  | 'defending'
  | 'judging'
  | 'verdict_allow'
  | 'verdict_block';

export const AGENT_BOT_META: Record<
  BotAgentRole,
  {
    name: string;
    shortName: string;
    roleLabel: string;
    color: string;
    glow: string;
    bgTint: string;
    borderTint: string;
    textTint: string;
  }
> = {
  triage: {
    name: 'Triage Agent',
    shortName: 'Triage',
    roleLabel: 'Fast Screener',
    color: '#06B6D4',
    glow: 'rgba(6, 182, 212, 0.42)',
    bgTint: 'bg-cyan-50',
    borderTint: 'border-cyan-200',
    textTint: 'text-cyan-700',
  },
  prosecutor: {
    name: 'Prosecutor Agent',
    shortName: 'Prosecutor',
    roleLabel: 'Threat Hunter',
    color: '#FF5A1F',
    glow: 'rgba(255, 90, 31, 0.45)',
    bgTint: 'bg-orange-50',
    borderTint: 'border-orange-200',
    textTint: 'text-orange-700',
  },
  defender: {
    name: 'Defender Agent',
    shortName: 'Defender',
    roleLabel: 'Context Guardian',
    color: '#10B981',
    glow: 'rgba(16, 185, 129, 0.42)',
    bgTint: 'bg-emerald-50',
    borderTint: 'border-emerald-200',
    textTint: 'text-emerald-700',
  },
  judge: {
    name: 'Judge Agent',
    shortName: 'Judge',
    roleLabel: 'Final Verdict',
    color: '#8B5CF6',
    glow: 'rgba(139, 92, 246, 0.42)',
    bgTint: 'bg-violet-50',
    borderTint: 'border-violet-200',
    textTint: 'text-violet-700',
  },
};

interface AgentBotAvatarProps {
  role: BotAgentRole;
  expression?: BotExpression;
  isActive?: boolean;
  lookAt?: 'default' | 'down';
  size?: number;
  className?: string;
  onClick?: () => void;
}

/**
 * Cute, expressive animated robot face based on the Prohori AI bot emblem.
 * Features cursor-tracking eyes, natural blinking, scanner visor, cute blush,
 * happy crescent eyes (^ ^) on ALLOW, stern alert eyes (> <) on BLOCK,
 * and role-specific debate head motions.
 */
export function AgentBotAvatar({
  role,
  expression = 'idle',
  isActive = false,
  lookAt = 'default',
  size = 60,
  className,
  onClick,
}: AgentBotAvatarProps) {
  const reduceMotion = useReducedMotion();
  const [hovered, setHovered] = useState(false);
  const [lookOffset, setLookOffset] = useState({ x: 0, y: 0 });
  const meta = AGENT_BOT_META[role];

  const isBusy =
    isActive ||
    expression === 'scanning' ||
    expression === 'prosecuting' ||
    expression === 'defending' ||
    expression === 'judging';

  const handleMouseMove = (e: MouseEvent<HTMLButtonElement>) => {
    if (reduceMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 5;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 4;
    setLookOffset({ x: nx, y: ny });
  };

  const handleMouseLeave = () => {
    setHovered(false);
    setLookOffset({ x: 0, y: 0 });
  };

  const getHeadAnimation = () => {
    if (reduceMotion) return {};
    switch (expression) {
      case 'scanning':
        return {
          rotate: [-5, 5, -5],
          y: [0, -2.5, 0],
          transition: { repeat: Infinity, duration: 1.2, ease: 'easeInOut' as const },
        };
      case 'prosecuting':
        return {
          rotate: [-6, -1.5, -6],
          y: [0, 2, 0],
          scale: [1, 1.03, 1],
          transition: { repeat: Infinity, duration: 0.85, ease: 'easeInOut' as const },
        };
      case 'defending':
        return {
          rotate: [3.5, -3.5, 3.5],
          y: [0, -2, 0],
          transition: { repeat: Infinity, duration: 1.5, ease: 'easeInOut' as const },
        };
      case 'judging':
        return {
          rotate: [5, -2, 5],
          y: [0, -1.5, 0],
          transition: { repeat: Infinity, duration: 2.1, ease: 'easeInOut' as const },
        };
      case 'verdict_allow':
        return {
          y: [0, 4, -1, 4, 0],
          rotate: [0, -2, 2, 0],
          transition: { duration: 1.0, ease: 'easeInOut' as const },
        };
      case 'verdict_block':
        return {
          x: [0, -4.5, 4.5, -3.5, 3.5, -1.5, 0],
          rotate: [0, -4, 4, -3, 3, 0],
          transition: { duration: 0.75, ease: 'easeInOut' as const },
        };
      default:
        return {
          rotate: [-2, 2, -2],
          y: [0, -2, 0],
          transition: {
            repeat: Infinity,
            duration: 3.6 + (role === 'prosecutor' ? 0.3 : role === 'defender' ? 0.7 : role === 'judge' ? 1.0 : 0),
            ease: 'easeInOut' as const,
          },
        };
    }
  };

  const eyeShiftX = hovered
    ? lookOffset.x
    : expression === 'scanning'
    ? [-3, 3, -3]
    : expression === 'prosecuting'
    ? [1.5, -1.5, 1.5]
    : expression === 'judging'
    ? 2.2
    : 0;

  const eyeShiftY = hovered
    ? lookOffset.y
    : lookAt === 'down'
    ? 3.2
    : expression === 'judging'
    ? -1.5
    : 0;

  const showBlush = expression === 'idle' || expression === 'defending' || expression === 'verdict_allow';

  return (
    <motion.button
      type="button"
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      whileHover={reduceMotion ? undefined : { scale: 1.09 }}
      whileTap={reduceMotion ? undefined : { scale: 0.94 }}
      aria-label={`${meta.name} (${expression.replace('_', ' ')})`}
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
        onClick ? 'cursor-pointer' : 'cursor-default',
        className
      )}
      style={{
        width: size,
        height: size,
        filter: isBusy || hovered ? `drop-shadow(0 0 11px ${meta.glow})` : 'none',
        transition: 'filter 0.25s ease',
      }}
    >
      <motion.svg
        viewBox="0 0 100 100"
        width={size}
        height={size}
        className="overflow-visible"
        animate={getHeadAnimation()}
      >
        {/* Top visor bar */}
        <rect x="33" y="8" width="34" height="6" rx="3" fill={meta.color} />

        {/* Left & Right ear bars */}
        <rect x="7" y="34" width="6" height="32" rx="3" fill={meta.color} />
        <rect x="87" y="34" width="6" height="32" rx="3" fill={meta.color} />

        {/* Main rounded head background & outline */}
        <rect
          x="16"
          y="17"
          width="68"
          height="68"
          rx="16"
          fill="#0B0D12"
          stroke={meta.color}
          strokeWidth="6"
        />

        {/* Cute cheek blush */}
        {showBlush && (
          <g opacity={expression === 'verdict_allow' ? 0.65 : 0.28}>
            <ellipse cx="27" cy="63" rx="4.5" ry="2.6" fill={meta.color} />
            <ellipse cx="73" cy="63" rx="4.5" ry="2.6" fill={meta.color} />
          </g>
        )}

        {/* Scanning laser sweep for Triage */}
        {expression === 'scanning' && !reduceMotion && (
          <motion.rect
            x="22"
            y="36"
            width="56"
            height="3.5"
            rx="1.75"
            fill={meta.color}
            opacity="0.55"
            animate={{ y: [36, 62, 36] }}
            transition={{ repeat: Infinity, duration: 1.1, ease: 'easeInOut' }}
          />
        )}

        {/* Eyes group */}
        <motion.g
          animate={{ x: eyeShiftX, y: eyeShiftY }}
          transition={
            hovered
              ? { type: 'spring', stiffness: 300, damping: 20 }
              : { repeat: expression === 'scanning' || expression === 'prosecuting' ? Infinity : 0, duration: 1.2, ease: 'easeInOut' }
          }
        >
          {expression === 'verdict_allow' ? (
            /* Happy crescent eyes (^ ^) */
            <g stroke="#FFFFFF" strokeWidth="5.2" strokeLinecap="round" fill="none">
              <path d="M29 53 Q37.5 41 46 53" />
              <path d="M54 53 Q62.5 41 71 53" />
            </g>
          ) : expression === 'verdict_block' ? (
            /* Stern alert (> <) eyes */
            <g stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none">
              <path d="M30 43 L44 50 L30 57" />
              <path d="M70 43 L56 50 L70 57" />
            </g>
          ) : (
            /* Standard round cute eyes with blink & role expressions */
            <>
              <motion.circle
                cx="37.5"
                cy="50"
                r="9.5"
                fill="#FFFFFF"
                style={{ originX: '37.5px', originY: '50px' }}
                animate={{
                  scaleY: hovered
                    ? [1, 0.08, 1]
                    : expression === 'judging'
                    ? [0.68, 0.68, 0.08, 0.68]
                    : [1, 1, 1, 0.08, 1],
                }}
                transition={{
                  repeat: hovered ? 0 : Infinity,
                  duration: hovered ? 0.25 : expression === 'scanning' ? 2.2 : 3.8,
                  times: hovered ? [0, 0.5, 1] : [0, 0.86, 0.9, 0.94, 1],
                  ease: 'easeInOut',
                }}
              />
              <motion.circle
                cx="62.5"
                cy="50"
                r="9.5"
                fill="#FFFFFF"
                style={{ originX: '62.5px', originY: '50px' }}
                animate={{
                  scaleY: hovered
                    ? [1, 0.08, 1]
                    : expression === 'judging'
                    ? [1, 1, 0.08, 1]
                    : [1, 1, 1, 0.08, 1],
                }}
                transition={{
                  repeat: hovered ? 0 : Infinity,
                  duration: hovered ? 0.25 : expression === 'scanning' ? 2.2 : 3.8,
                  times: hovered ? [0, 0.5, 1] : [0, 0.86, 0.9, 0.94, 1],
                  ease: 'easeInOut',
                }}
              />

              {/* Prosecutor sharp determined eyebrows */}
              {expression === 'prosecuting' && (
                <>
                  <polygon points="26,37 48,45 48,36" fill="#0B0D12" />
                  <polygon points="74,37 52,45 52,36" fill="#0B0D12" />
                </>
              )}

              {/* Defender soft earnest eyebrows */}
              {expression === 'defending' && (
                <g stroke={meta.color} strokeWidth="2.8" strokeLinecap="round">
                  <path d="M29 37 Q37 33 45 36" fill="none" />
                  <path d="M55 36 Q63 33 71 37" fill="none" />
                </g>
              )}

              {/* Judge raised eyebrow */}
              {expression === 'judging' && (
                <g stroke={meta.color} strokeWidth="2.8" strokeLinecap="round">
                  <line x1="29" y1="39" x2="45" y2="39" />
                  <path d="M55 36 Q63 31 71 35" fill="none" />
                </g>
              )}
            </>
          )}
        </motion.g>

        {/* Bottom-right dual indicator dots (from original emblem) */}
        <motion.circle
          cx="63"
          cy="85"
          r="3.2"
          fill="#0B0D12"
          stroke={meta.color}
          strokeWidth="2.4"
          animate={
            isBusy && !reduceMotion
              ? { opacity: [1, 0.3, 1], scale: [1, 1.2, 1] }
              : { opacity: 1, scale: 1 }
          }
          transition={{ repeat: Infinity, duration: 0.8 }}
        />
        <motion.circle
          cx="73"
          cy="85"
          r="3.2"
          fill="#0B0D12"
          stroke={meta.color}
          strokeWidth="2.4"
          animate={
            isBusy && !reduceMotion
              ? { opacity: [0.3, 1, 0.3], scale: [1, 1.2, 1] }
              : { opacity: 1, scale: 1 }
          }
          transition={{ repeat: Infinity, duration: 0.8 }}
        />
      </motion.svg>
    </motion.button>
  );
}
