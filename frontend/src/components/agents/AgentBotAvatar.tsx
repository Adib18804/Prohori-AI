import { useState } from 'react';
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
    glow: 'rgba(6, 182, 212, 0.35)',
    bgTint: 'bg-cyan-50',
    borderTint: 'border-cyan-200',
    textTint: 'text-cyan-700',
  },
  prosecutor: {
    name: 'Prosecutor Agent',
    shortName: 'Prosecutor',
    roleLabel: 'Threat Hunter',
    color: '#FF5A1F',
    glow: 'rgba(255, 90, 31, 0.38)',
    bgTint: 'bg-orange-50',
    borderTint: 'border-orange-200',
    textTint: 'text-orange-700',
  },
  defender: {
    name: 'Defender Agent',
    shortName: 'Defender',
    roleLabel: 'Context Guardian',
    color: '#10B981',
    glow: 'rgba(16, 185, 129, 0.35)',
    bgTint: 'bg-emerald-50',
    borderTint: 'border-emerald-200',
    textTint: 'text-emerald-700',
  },
  judge: {
    name: 'Judge Agent',
    shortName: 'Judge',
    roleLabel: 'Final Verdict',
    color: '#8B5CF6',
    glow: 'rgba(139, 92, 246, 0.35)',
    bgTint: 'bg-violet-50',
    borderTint: 'border-violet-200',
    textTint: 'text-violet-700',
  },
};

interface AgentBotAvatarProps {
  role: BotAgentRole;
  expression?: BotExpression;
  isActive?: boolean;
  size?: number;
  className?: string;
  onClick?: () => void;
}

/**
 * Minimalist animated robot face matching the Prohori AI bot emblem.
 * Supports 4 agent colors, natural eye blinking, head sway/nod/shake,
 * and debate-driven facial expressions.
 */
export function AgentBotAvatar({
  role,
  expression = 'idle',
  isActive = false,
  size = 56,
  className,
  onClick,
}: AgentBotAvatarProps) {
  const reduceMotion = useReducedMotion();
  const [hovered, setHovered] = useState(false);
  const meta = AGENT_BOT_META[role];

  const isBusy =
    isActive ||
    expression === 'scanning' ||
    expression === 'prosecuting' ||
    expression === 'defending' ||
    expression === 'judging';

  // Head motion according to expression
  const getHeadAnimation = () => {
    if (reduceMotion) return {};
    switch (expression) {
      case 'scanning':
        return {
          rotate: [-4, 4, -4],
          y: [0, -2, 0],
          transition: { repeat: Infinity, duration: 1.3, ease: 'easeInOut' as const },
        };
      case 'prosecuting':
        return {
          rotate: [-5, -1, -5],
          y: [0, 1.5, 0],
          transition: { repeat: Infinity, duration: 0.9, ease: 'easeInOut' as const },
        };
      case 'defending':
        return {
          rotate: [3, -2, 3],
          y: [0, -2, 0],
          transition: { repeat: Infinity, duration: 1.6, ease: 'easeInOut' as const },
        };
      case 'judging':
        return {
          rotate: [4, -4, 4],
          transition: { repeat: Infinity, duration: 2.0, ease: 'easeInOut' as const },
        };
      case 'verdict_allow':
        return {
          y: [0, 3.5, 0, 3.5, 0],
          rotate: [0, 0, 0],
          transition: { duration: 1.1, ease: 'easeInOut' as const },
        };
      case 'verdict_block':
        return {
          x: [0, -3.5, 3.5, -2.5, 2.5, 0],
          rotate: [0, -3, 3, -2, 2, 0],
          transition: { duration: 0.75, ease: 'easeInOut' as const },
        };
      default:
        return {
          rotate: [-1.8, 1.8, -1.8],
          y: [0, -1.5, 0],
          transition: {
            repeat: Infinity,
            duration: 3.8 + (role === 'prosecutor' ? 0.4 : role === 'defender' ? 0.8 : role === 'judge' ? 1.1 : 0),
            ease: 'easeInOut' as const,
          },
        };
    }
  };

  // Eye horizontal look & vertical blink
  const getEyeLookX = () => {
    if (reduceMotion) return 0;
    if (expression === 'scanning') return [-2.5, 2.5, -2.5];
    if (expression === 'prosecuting') return [1.5, -1, 1.5];
    if (expression === 'defending') return [-1.2, 1.2, -1.2];
    if (hovered) return [1.2, -1.2, 0];
    return 0;
  };

  const getEyeScaleY = (side: 'left' | 'right') => {
    if (reduceMotion) return 1;
    if (hovered) return [1, 0.08, 1];
    if (expression === 'prosecuting') return [0.76, 0.76, 0.08, 0.76];
    if (expression === 'judging') return side === 'left' ? [0.7, 0.7, 0.1, 0.7] : [1, 1, 0.1, 1];
    if (expression === 'verdict_allow') return [1, 0.82, 1];
    if (expression === 'verdict_block') return [0.72, 0.72, 0.08, 0.72];
    return [1, 1, 1, 0.08, 1];
  };

  const blinkDuration =
    hovered ? 0.28 : expression === 'scanning' ? 2.2 : expression === 'prosecuting' ? 2.6 : 4.2;

  return (
    <motion.button
      type="button"
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      whileHover={reduceMotion ? undefined : { scale: 1.07 }}
      whileTap={reduceMotion ? undefined : { scale: 0.96 }}
      aria-label={`${meta.name} (${expression.replace('_', ' ')})`}
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
        onClick ? 'cursor-pointer' : 'cursor-default',
        className
      )}
      style={{
        width: size,
        height: size,
        filter: isBusy || hovered ? `drop-shadow(0 0 10px ${meta.glow})` : 'none',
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

        {/* Eyes group */}
        <motion.g
          animate={{ x: getEyeLookX() }}
          transition={{ repeat: expression === 'scanning' || expression === 'prosecuting' || expression === 'defending' ? Infinity : 0, duration: 1.5, ease: 'easeInOut' }}
        >
          {/* Left eye */}
          <motion.circle
            cx="37.5"
            cy="51"
            r="9.5"
            fill="#FFFFFF"
            style={{ originX: '37.5px', originY: '51px' }}
            animate={{ scaleY: getEyeScaleY('left') }}
            transition={{
              repeat: hovered ? 0 : Infinity,
              duration: blinkDuration,
              times: hovered ? [0, 0.5, 1] : expression === 'idle' ? [0, 0.86, 0.9, 0.94, 1] : undefined,
              ease: 'easeInOut',
            }}
          />

          {/* Right eye */}
          <motion.circle
            cx="62.5"
            cy="51"
            r="9.5"
            fill="#FFFFFF"
            style={{ originX: '62.5px', originY: '51px' }}
            animate={{ scaleY: getEyeScaleY('right') }}
            transition={{
              repeat: hovered ? 0 : Infinity,
              duration: blinkDuration,
              times: hovered ? [0, 0.5, 1] : expression === 'idle' ? [0, 0.86, 0.9, 0.94, 1] : undefined,
              ease: 'easeInOut',
            }}
          />

          {/* Expressive brow overlays for Prosecutor (sharp) and Verdict Block */}
          {(expression === 'prosecuting' || expression === 'verdict_block') && (
            <>
              <polygon points="26,38 48,45 48,37" fill="#0B0D12" />
              <polygon points="74,38 52,45 52,37" fill="#0B0D12" />
            </>
          )}

          {/* Expressive lower cheek smile curve for Verdict Allow */}
          {expression === 'verdict_allow' && (
            <>
              <path d="M27 56 Q37.5 51 48 56 L48 63 L27 63 Z" fill="#0B0D12" />
              <path d="M52 56 Q62.5 51 73 56 L73 63 L52 63 Z" fill="#0B0D12" />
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
              ? { opacity: [1, 0.35, 1], scale: [1, 1.15, 1] }
              : { opacity: 1, scale: 1 }
          }
          transition={{ repeat: Infinity, duration: 0.9 }}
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
              ? { opacity: [0.35, 1, 0.35], scale: [1, 1.15, 1] }
              : { opacity: 1, scale: 1 }
          }
          transition={{ repeat: Infinity, duration: 0.9 }}
        />
      </motion.svg>
    </motion.button>
  );
}
