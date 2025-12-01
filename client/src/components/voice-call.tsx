import { useEffect, useState, useRef } from "react";
import { useConversation } from "@elevenlabs/react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Phone, PhoneOff, Loader2, Mic, MicOff } from "lucide-react";

type Level = "level1" | "level2" | "level3" | "level4";

const LEVEL_CONTEXT: Record<Level, string> = {
  level1: "Ты разговариваешь с Руководителем отдела маркетинга. Он открыт к общению и заинтересован в инновациях. Фокусируйся на выгодах, не на цене.",
  level2: "Ты разговариваешь с Финансовым директором. Он занятой человек, уже есть сисадмин. Нужно чётко показать ROI.",
  level3: "Ты разговариваешь с Директором по закупкам. Он перфекционист, требует доказательство. Будет критиковать всё, не верит словам. Нужны кейсы, факты и цифры.",
  level4: "Ты разговариваешь с Генеральным директором. Супер-занятой. Покажи ему в первые 10 секунд, почему это для него. Эго—важнейший фактор. Требует уважения и реальных данных.",
};

interface VoiceCallProps {
  level: Level;
  isOpen: boolean;
  onClose: () => void;
}

export function VoiceCall({ level, isOpen, onClose }: VoiceCallProps) {
  const conversation = useConversation();
  const [isMuted, setIsMuted] = useState(false);
  const [startTime, setStartTime] = useState<number | null>(null);
  const [duration, setDuration] = useState("00:00");
  const timerRef = useRef<NodeJS.Timeout>();

  // Инициализация звонка
  useEffect(() => {
    if (!isOpen) return;

    const startCall = async () => {
      try {
        const agentId = import.meta.env.VITE_ELEVENLABS_AGENT_ID;
        if (!agentId) {
          console.error("Agent ID not configured");
          return;
        }

        // Начинаем сессию с контекстом уровня
        await conversation.startSession({
          agentId,
          // Передаём контекст через custom data
          overrides: {
            agent: {
              prompt: {
                custom: LEVEL_CONTEXT[level],
              },
            },
          },
        });

        setStartTime(Date.now());
      } catch (error) {
        console.error("Failed to start voice call:", error);
      }
    };

    startCall();
  }, [isOpen, level, conversation]);

  // Таймер для отслеживания длительности
  useEffect(() => {
    if (conversation.status !== "connected" || !startTime) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    timerRef.current = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startTime) / 1000);
      const mins = Math.floor(elapsed / 60);
      const secs = elapsed % 60;
      setDuration(`${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`);
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [conversation.status, startTime]);

  const handleEndCall = async () => {
    await conversation.endSession();
    if (timerRef.current) clearInterval(timerRef.current);
    setStartTime(null);
    setDuration("00:00");
    onClose();
  };

  const handleToggleMute = () => {
    conversation.isMuted ? conversation.unmute() : conversation.mute();
    setIsMuted(!isMuted);
  };

  if (!isOpen) return null;

  const statusMessages = {
    connecting: "Подключение к агенту...",
    connected: "Звонок активен",
    disconnected: "Звонок завершён",
    error: "Ошибка подключения",
  };

  return (
    <Card className="fixed bottom-4 right-4 w-80 p-6 shadow-lg z-50 bg-gradient-to-br from-primary/5 to-primary/10 border-primary/20">
      <div className="space-y-4">
        {/* Статус */}
        <div className="text-center">
          <div className="flex items-center justify-center gap-2 mb-2">
            <div
              className={`w-3 h-3 rounded-full animate-pulse ${
                conversation.status === "connected"
                  ? "bg-green-500"
                  : conversation.status === "connecting"
                    ? "bg-yellow-500"
                    : "bg-red-500"
              }`}
            />
            <span className="text-sm font-medium">
              {statusMessages[conversation.status] || "Загрузка..."}
            </span>
          </div>
          <div className="text-2xl font-mono font-bold text-primary">{duration}</div>
        </div>

        {/* Визуализация звука (простая волна) */}
        {conversation.status === "connected" && (
          <div className="flex items-center justify-center gap-1 h-8">
            {[0, 1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="w-1 bg-primary/60 rounded-full animate-pulse"
                style={{
                  height: `${12 + i * 4}px`,
                  animationDelay: `${i * 100}ms`,
                }}
              />
            ))}
          </div>
        )}

        {/* Кнопки */}
        <div className="flex gap-2">
          {conversation.status === "connected" && (
            <Button
              variant={isMuted ? "destructive" : "secondary"}
              size="sm"
              onClick={handleToggleMute}
              className="flex-1"
              data-testid="button-toggle-mute"
            >
              {isMuted ? (
                <MicOff className="h-4 w-4 mr-2" />
              ) : (
                <Mic className="h-4 w-4 mr-2" />
              )}
              {isMuted ? "Выкл" : "Вкл"}
            </Button>
          )}

          <Button
            variant={conversation.status === "connecting" ? "outline" : "destructive"}
            size="sm"
            onClick={handleEndCall}
            className="flex-1"
            data-testid="button-end-call"
          >
            {conversation.status === "connecting" ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <PhoneOff className="h-4 w-4 mr-2" />
            )}
            {conversation.status === "connecting" ? "Отмена" : "Завершить"}
          </Button>
        </div>

        {/* Информация */}
        <div className="text-xs text-muted-foreground text-center">
          <p>🎤 Микрофон включен</p>
          <p>🔊 Динамик включен</p>
        </div>
      </div>
    </Card>
  );
}
