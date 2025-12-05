import { useEffect, useState, useRef } from "react";
import { useConversation } from "@elevenlabs/react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PhoneOff, Loader2, Mic, MicOff, AlertCircle } from "lucide-react";
import { 
  getSessionState, 
  setSessionState, 
  setEndSessionFn, 
  endCurrentSession, 
  canStartNewSession 
} from "@/lib/voice-session";

type Level = "level1" | "level2" | "level3" | "level4";

const LEVEL_NAMES: Record<Level, string> = {
  level1: "Руководитель отдела маркетинга",
  level2: "Финансовый директор",
  level3: "Директор по закупкам",
  level4: "Генеральный директор",
};

const LEVEL_CONTEXT: Record<Level, { role: string; company: string; personality: string }> = {
  level1: {
    role: "Руководитель отдела маркетинга",
    company: "БрендМастер",
    personality: "Ты открыт к общению и заинтересован в инновациях. Фокусируйся на выгодах, не на цене. Ты позитивный и лёгкий собеседник.",
  },
  level2: {
    role: "Финансовый директор",
    company: "СтальПром",
    personality: "Ты занятой человек, у тебя уже есть сисадмин. Тебе нужно чётко показать ROI. Ты скептичен но справедлив.",
  },
  level3: {
    role: "Директор по закупкам",
    company: "ПроизвЛабиринт",
    personality: "Ты перфекционист, требуешь доказательства. Ты критикуешь всё, не веришь словам. Тебе нужны кейсы, факты и цифры.",
  },
  level4: {
    role: "Генеральный директор",
    company: "ТехноВласть",
    personality: "Ты супер-занятой. Продавец должен показать тебе в первые 10 секунд, почему это для тебя важно. Твоё эго—важнейший фактор. Ты требуешь уважения и реальных данных.",
  },
};

interface TranscriptMessage {
  role: "agent" | "user";
  text: string;
  timestamp: number;
}

interface VoiceCallProps {
  level: Level;
  isOpen: boolean;
  onClose: () => void;
  onCallComplete?: (duration: string, transcript: TranscriptMessage[]) => void;
}

export function VoiceCall({ level, isOpen, onClose, onCallComplete }: VoiceCallProps) {
  const [micMuted, setMicMuted] = useState(false);
  const [startTime, setStartTime] = useState<number | null>(null);
  const [duration, setDuration] = useState("00:00");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const timerRef = useRef<NodeJS.Timeout>();
  const mountedRef = useRef(true);
  const wasConnectedRef = useRef(false);
  const lastDurationRef = useRef("00:00");
  const transcriptRef = useRef<TranscriptMessage[]>([]);

  const conversation = useConversation({
    onConnect: () => {
      console.log("Voice call connected for level:", level);
      if (!mountedRef.current) return;
      setSessionState("connected");
      setStartTime(Date.now());
      setError(null);
      setIsLoading(false);
      wasConnectedRef.current = true;
      transcriptRef.current = [];
    },
    onDisconnect: () => {
      console.log("Voice call disconnected");
      if (!mountedRef.current) return;
      setSessionState("idle");
      setEndSessionFn(null);
      
      if (wasConnectedRef.current && lastDurationRef.current !== "00:00" && onCallComplete) {
        const finalDuration = lastDurationRef.current;
        const finalTranscript = [...transcriptRef.current];
        wasConnectedRef.current = false;
        lastDurationRef.current = "00:00";
        onCallComplete(finalDuration, finalTranscript);
        onClose();
      }
    },
    onError: (error) => {
      console.error("Voice call error:", error);
      if (!mountedRef.current) return;
      setSessionState("idle");
      setEndSessionFn(null);
      setError("Ошибка голосового подключения. Попробуйте ещё раз.");
      setIsLoading(false);
    },
    onMessage: (message: { message: string; source: string }) => {
      if (!mountedRef.current) return;
      const role = message.source === "ai" ? "agent" : "user";
      transcriptRef.current.push({
        role,
        text: message.message,
        timestamp: Date.now()
      });
      console.log(`[${role}]: ${message.message}`);
    },
  });

  // Register endSession function for global access
  useEffect(() => {
    setEndSessionFn(() => conversation.endSession());
    return () => {
      setEndSessionFn(null);
    };
  }, [conversation]);

  // Track mounted state
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Start call when panel opens
  useEffect(() => {
    if (!isOpen) return;

    const startCall = async () => {
      // First, end any existing session
      await endCurrentSession();
      
      // Check if we can start
      if (!canStartNewSession()) {
        console.log("Cannot start new session, current state:", getSessionState());
        return;
      }

      setSessionState("connecting");
      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch(`/api/voice/signed-url?level=${level}`);
        
        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.message || "Не удалось получить доступ к голосовому агенту");
        }
        
        const { signedUrl } = await response.json();
        
        if (!signedUrl) {
          throw new Error("Подписанный URL не получен");
        }

        const levelData = LEVEL_CONTEXT[level];
        
        await conversation.startSession({
          signedUrl,
          dynamicVariables: {
            role: levelData.role,
            company: levelData.company,
            personality: levelData.personality,
            level: level,
          },
        });
      } catch (err: any) {
        console.error("Failed to start voice call:", err);
        if (mountedRef.current) {
          setError(err.message || "Не удалось начать звонок");
          setSessionState("idle");
          setIsLoading(false);
        }
      }
    };

    startCall();
  }, [isOpen, level]);

  // Timer effect
  useEffect(() => {
    if (conversation.status !== "connected" || !startTime) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    timerRef.current = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startTime) / 1000);
      const mins = Math.floor(elapsed / 60);
      const secs = elapsed % 60;
      const newDuration = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
      setDuration(newDuration);
      lastDurationRef.current = newDuration;
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [conversation.status, startTime]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (conversation.status === "connected") {
        conversation.endSession().catch(() => {});
      }
    };
  }, []);

  const handleEndCall = async () => {
    const finalDuration = lastDurationRef.current;
    const hadConnection = wasConnectedRef.current;
    const finalTranscript = [...transcriptRef.current];
    
    wasConnectedRef.current = false;
    lastDurationRef.current = "00:00";
    
    try {
      if (timerRef.current) clearInterval(timerRef.current);
      setStartTime(null);
      setDuration("00:00");
      setMicMuted(false);
      
      await endCurrentSession();
    } catch (err) {
      console.error("Error ending call:", err);
    } finally {
      onClose();
      if (hadConnection && finalDuration !== "00:00" && onCallComplete) {
        onCallComplete(finalDuration, finalTranscript);
      }
    }
  };

  const handleToggleMute = async () => {
    const newMuted = !micMuted;
    setMicMuted(newMuted);
    
    try {
      await conversation.setVolume({ volume: newMuted ? 0 : 1 });
    } catch (err) {
      console.error("Failed to toggle mute:", err);
    }
  };

  if (!isOpen) return null;

  const getStatusInfo = () => {
    if (error) return { text: error, color: "bg-red-500" };
    if (isLoading) return { text: "Подключение...", color: "bg-yellow-500" };
    
    switch (conversation.status) {
      case "connected":
        return { text: conversation.isSpeaking ? "Агент говорит..." : "Звонок активен", color: "bg-green-500" };
      case "connecting":
        return { text: "Подключение к агенту...", color: "bg-yellow-500" };
      case "disconnected":
        return { text: "Звонок завершён", color: "bg-gray-500" };
      default:
        return { text: "Загрузка...", color: "bg-gray-400" };
    }
  };

  const statusInfo = getStatusInfo();

  return (
    <Card className="fixed bottom-4 right-4 w-80 p-6 shadow-lg z-50 bg-gradient-to-br from-primary/5 to-primary/10 border-primary/20">
      <div className="space-y-4">
        <div className="text-center">
          <p className="text-xs text-muted-foreground mb-1">{LEVEL_NAMES[level]}</p>
          <div className="flex items-center justify-center gap-2 mb-2">
            <div className={`w-3 h-3 rounded-full animate-pulse ${statusInfo.color}`} />
            <span className="text-sm font-medium">{statusInfo.text}</span>
          </div>
          <div className="text-2xl font-mono font-bold text-primary">{duration}</div>
        </div>

        {conversation.status === "connected" && (
          <div className="flex items-center justify-center gap-1 h-8">
            {[0, 1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className={`w-1 rounded-full transition-all duration-150 ${
                  conversation.isSpeaking 
                    ? "bg-primary animate-pulse" 
                    : "bg-muted-foreground/30"
                }`}
                style={{
                  height: conversation.isSpeaking ? `${12 + Math.random() * 16}px` : "8px",
                  animationDelay: `${i * 100}ms`,
                }}
              />
            ))}
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 text-destructive text-sm bg-destructive/10 px-3 py-2 rounded-lg">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex gap-2">
          {conversation.status === "connected" && (
            <Button
              variant={micMuted ? "destructive" : "secondary"}
              size="sm"
              onClick={handleToggleMute}
              className="flex-1"
              data-testid="button-toggle-mute"
            >
              {micMuted ? (
                <MicOff className="h-4 w-4 mr-2" />
              ) : (
                <Mic className="h-4 w-4 mr-2" />
              )}
              {micMuted ? "Вкл микр" : "Выкл микр"}
            </Button>
          )}

          <Button
            variant={isLoading || conversation.status === "connecting" ? "outline" : "destructive"}
            size="sm"
            onClick={handleEndCall}
            className="flex-1"
            data-testid="button-end-call"
          >
            {isLoading || conversation.status === "connecting" ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <PhoneOff className="h-4 w-4 mr-2" />
            )}
            {isLoading || conversation.status === "connecting" ? "Отмена" : "Завершить"}
          </Button>
        </div>

        {conversation.status === "connected" && (
          <div className="text-xs text-muted-foreground text-center space-y-1">
            <p>Микрофон: {micMuted ? "выключен" : "включён"}</p>
            <p>Говорите чётко в микрофон</p>
          </div>
        )}
      </div>
    </Card>
  );
}
