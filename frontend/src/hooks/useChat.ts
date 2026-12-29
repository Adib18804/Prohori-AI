import { useState, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '@/config/api';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp?: string;
}

interface DebateData {
  triage?: any;
  prosecutor?: any;
  defender?: any;
  verdict?: any;
  processingTimeMs?: number;
}

interface TrustStatus {
  action: 'ok' | 'warning' | 'banned';
  warnings_count?: number;
  warnings_left?: number;
  banned_until?: string;
  reason?: string;
  hours_left?: number;
}

export function useChat(sessionId: string) {
  const { token, logout } = useAuth();
  const navigate = useNavigate();
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [debate, setDebate] = useState<DebateData | null>(null);
  const [trustStatus, setTrustStatus] = useState<TrustStatus | null>(null);

  const sendMessage = useCallback(
    async (content: string) => {
      if (!token) return;

      const userMessage: Message = {
        id: Date.now().toString(),
        role: 'user',
        content,
        timestamp: new Date().toLocaleTimeString(),
      };

      setMessages((prev) => [...prev, userMessage]);
      setIsLoading(true);
      setDebate(null);

      try {
        const response = await fetch(`${API_BASE_URL}/protect`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            message: content,
            session_id: sessionId,
            enable_rag: true,
            enable_ml: false,
          }),
        });

        const data = await response.json().catch(() => ({}));

        // Access tokens expire. Previously a JSON 401 response fell through
        // silently, leaving the user's message with no assistant reply.
        if (response.status === 401) {
          logout();
          navigate('/login', {
            replace: true,
            state: { notice: 'Your session expired. Sign in again to continue.' },
          });
          return;
        }

        // If the user is banned (either by admin or auto-ban), surface it immediately.
        if (response.status === 403) {
          const detail = data.detail;
          if (detail?.code === 'account_suspended' || detail === 'user_banned' || data.code === 'user_banned') {
            setTrustStatus({
              action: 'banned',
              banned_until: detail?.ends_at ?? detail?.banned_until ?? data.banned_until,
              reason: detail?.reason ?? data.reason ?? 'Security policy violation',
            });
            return;
          }
        }

        if (!response.ok) {
          const detail = typeof data.detail === 'string' ? data.detail : '';
          throw new Error(detail || `Request failed (${response.status})`);
        }

        // Use real backend trust_status when available.
        if (data.trust_status && data.trust_status.action && data.trust_status.action !== 'ok') {
          setTrustStatus({
            action: data.trust_status.action,
            warnings_count: data.trust_status.warnings_count,
            warnings_left: data.trust_status.warnings_left,
            banned_until: data.trust_status.banned_until,
            reason: data.trust_status.reason || data.reason,
            hours_left: data.trust_status.hours_left,
          });
        } else if (data.verdict === 'BLOCK') {
          setTrustStatus({
            action: 'warning',
            warnings_count: 1,
            warnings_left: 2,
            reason: data.reason,
          });
        }

        // Set debate data if available
        if (data.debate_triggered || data.verdict) {
          setDebate({
            processingTimeMs: data.processing_time_ms,
            triage: {
              classification: data.risk_level || 'UNKNOWN',
              risk_score: data.confidence || 0,
              confidence: data.confidence || 0,
            },
            verdict: {
              verdict: data.verdict,
              confidence: data.confidence,
              reason: data.reason,
              debate_id: data.debate_id,
              attack_types: data.attack_types,
            },
          });
        }

        // Add assistant response if available
        if (data.assistant_response) {
          const assistantMessage: Message = {
            id: (Date.now() + 1).toString(),
            role: 'assistant',
            content: data.assistant_response,
            timestamp: new Date().toLocaleTimeString(),
          };
          setMessages((prev) => [...prev, assistantMessage]);
        } else if (data.verdict === 'BLOCK') {
          const assistantMessage: Message = {
            id: (Date.now() + 1).toString(),
            role: 'assistant',
            content: 'I cannot process that request due to security concerns. Please rephrase your message.',
            timestamp: new Date().toLocaleTimeString(),
          };
          setMessages((prev) => [...prev, assistantMessage]);
        }
      } catch (error) {
        console.error('Failed to send message:', error);
        const errorMessage: Message = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: 'Sorry, there was an error processing your message. Please try again.',
          timestamp: new Date().toLocaleTimeString(),
        };
        setMessages((prev) => [...prev, errorMessage]);
      } finally {
        setIsLoading(false);
      }
    },
    [token, sessionId, logout, navigate]
  );

  const clearTrustStatus = useCallback(() => {
    setTrustStatus(null);
  }, []);

  return {
    messages,
    isLoading,
    debate,
    trustStatus,
    sendMessage,
    clearTrustStatus,
  };
}
