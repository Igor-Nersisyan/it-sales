import { useState, useRef, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { VoiceCall } from "@/components/voice-call";
import { 
  Send, 
  Loader2, 
  RotateCcw,
  User,
  Building2,
  MessageSquare,
  AlertCircle,
  ChevronRight,
  AlertTriangle,
  Lightbulb,
  Phone
} from "lucide-react";
import type { ChatMessage, ChatResponse } from "@shared/schema";

type Level = "level1" | "level2" | "level3" | "level4";

const LEVELS: Record<Level, {
  title: string;
  role: string;
  company: string;
  difficulty: string;
  tip: string;
  color: string;
}> = {
  level1: {
    title: "Руководитель отдела маркетинга",
    role: "БрендМастер",
    company: "Маркетинговая компания",
    difficulty: "🟢 Легко",
    tip: "Открытый к общению, заинтересован в инновациях. Фокусируйтесь на выгодах, не на цене. Это ваша разминка перед сложными клиентами.",
    color: "border-green-200 dark:border-green-900",
  },
  level2: {
    title: "Финансовый директор",
    role: "СтальПром",
    company: "Завод по производству стали",
    difficulty: "🟡 Средний",
    tip: "Занятой человек, уже есть сисадмин. Нужно чётко показать ROI. Возражения? Отрабатывайте их спокойно и аргументированно.",
    color: "border-yellow-200 dark:border-yellow-900",
  },
  level3: {
    title: "Директор по закупкам",
    role: "ПроизвЛабиринт",
    company: "Производственная компания",
    difficulty: "🔴 Сложный",
    tip: "Перфекционист, требует доказательства. Будет критиковать всё, не верит словам. Нужны кейсы, факты и цифры. Настойчивость без агрессии.",
    color: "border-red-200 dark:border-red-900",
  },
  level4: {
    title: "Генеральный директор",
    role: "ТехноВласть",
    company: "Технологическая корпорация",
    difficulty: "💀 Эксперт",
    tip: "Супер-занятой. Покажите его в первые 10 секунд, почему это для него. Эго—важнейший фактор. Требует уважения и реальных данных. Это вызов!",
    color: "border-purple-200 dark:border-purple-900",
  },
};

export default function Trainer() {
  const [selectedLevel, setSelectedLevel] = useState<Level | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [lastErrors, setLastErrors] = useState<any[]>([]);
  const [isVoiceCallOpen, setIsVoiceCallOpen] = useState(false);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const chatMutation = useMutation({
    mutationFn: async (allMessages: ChatMessage[]) => {
      const response = await apiRequest("POST", "/api/chat", { messages: allMessages, level: selectedLevel });
      return await response.json() as ChatResponse;
    },
    onSuccess: (data) => {
      setMessages((prev) => [...prev, { role: "assistant", content: data.message }]);
      setLastErrors(data.errors || []);
    },
  });

  const handleSend = () => {
    if (!input.trim() || chatMutation.isPending) return;

    const userMessage: ChatMessage = { role: "user", content: input.trim() };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput("");
    chatMutation.mutate(newMessages);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleReset = () => {
    setSelectedLevel(null);
    setMessages([]);
    setInput("");
    setLastErrors([]);
    setIsVoiceCallOpen(false);
  };

  const startLevel = (level: Level) => {
    setIsVoiceCallOpen(false);
    setSelectedLevel(level);
    setMessages([
      {
        role: "assistant",
        content: LEVELS[level].title === "Руководитель отдела маркетинга" 
          ? "Привет! Спасибо за звонок, слушаю."
          : LEVELS[level].title === "Финансовый директор"
          ? "Слушаю вас, что вы хотели? У нас уже есть сисадмин."
          : LEVELS[level].title === "Директор по закупкам"
          ? "Рано ещё. Что ты хочешь?"
          : "Ты серьёзно? У тебя есть 10 секунд",
      }
    ]);
    setInput("");
    setLastErrors([]);
  };

  useEffect(() => {
    if (scrollAreaRef.current) {
      const scrollContainer = scrollAreaRef.current.querySelector("[data-radix-scroll-area-viewport]");
      if (scrollContainer) {
        scrollContainer.scrollTop = scrollContainer.scrollHeight;
      }
    }
  }, [messages]);

  if (!selectedLevel) {
    return (
      <div className="flex flex-col h-[calc(100vh-8rem)]">
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight" data-testid="page-title">
            Тренажёр менеджера
          </h1>
          <p className="text-muted-foreground mt-2">
            Отработайте навыки продаж на разных уровнях сложности. Каждый уровень — новый ЛПР с собственным стилем переговоров.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(["level1", "level2", "level3", "level4"] as Level[]).map((level) => {
            const levelData = LEVELS[level];
            return (
              <Card 
                key={level} 
                className={`relative cursor-pointer hover-elevate border-2 transition-all ${levelData.color}`}
                onClick={() => startLevel(level)}
                data-testid={`level-card-${level}`}
              >
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <CardTitle className="text-lg">{levelData.title}</CardTitle>
                      <CardDescription className="mt-1">
                        ООО "{levelData.role}" — {levelData.company}
                      </CardDescription>
                    </div>
                    <Badge variant="outline" className="shrink-0 ml-2">
                      {levelData.difficulty}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground mb-4">
                    {levelData.tip}
                  </p>
                  <div className="flex items-center gap-2 text-primary text-sm font-medium">
                    <span>Начать</span>
                    <ChevronRight className="h-4 w-4" />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    );
  }

  const levelData = LEVELS[selectedLevel];

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)]">
      <div className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleReset}
            data-testid="button-back-to-levels"
          >
            ← Выбрать другой уровень
          </Button>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsVoiceCallOpen(!isVoiceCallOpen)}
              data-testid="button-start-voice-call"
              className="gap-2"
            >
              <Phone className="h-4 w-4" />
              {isVoiceCallOpen ? "В звонке" : "Позвонить"}
            </Button>
            <Badge variant="secondary">{levelData.difficulty}</Badge>
          </div>
        </div>
      </div>

      <Card className="flex-1 flex flex-col overflow-hidden">
        <CardHeader className="border-b shrink-0">
          <div className="flex items-center gap-3">
            <Avatar className="h-10 w-10 bg-muted">
              <AvatarFallback className="bg-primary/10 text-primary">
                <Building2 className="h-5 w-5" />
              </AvatarFallback>
            </Avatar>
            <div>
              <CardTitle className="text-base">{levelData.title}</CardTitle>
              <CardDescription className="text-xs">
                ООО "{levelData.role}"
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="flex-1 flex flex-col p-0 overflow-hidden">
          <ScrollArea className="flex-1 p-4" ref={scrollAreaRef}>
            <div className="space-y-4" data-testid="chat-messages">
              {messages.map((message, index) => (
                <div
                  key={index}
                  className={`flex gap-3 ${message.role === "user" ? "justify-end" : "justify-start"}`}
                  data-testid={`message-${message.role}-${index}`}
                >
                  {message.role === "assistant" && (
                    <Avatar className="h-8 w-8 shrink-0">
                      <AvatarFallback className="bg-muted text-muted-foreground text-xs">
                        <Building2 className="h-4 w-4" />
                      </AvatarFallback>
                    </Avatar>
                  )}
                  
                  <div
                    className={`
                      max-w-[80%] rounded-2xl px-4 py-3
                      ${message.role === "user"
                        ? "bg-primary text-primary-foreground rounded-br-md"
                        : "bg-muted rounded-bl-md"
                      }
                    `}
                  >
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">
                      {message.content}
                    </p>
                  </div>

                  {message.role === "user" && (
                    <Avatar className="h-8 w-8 shrink-0">
                      <AvatarFallback className="bg-primary/10 text-primary text-xs">
                        <User className="h-4 w-4" />
                      </AvatarFallback>
                    </Avatar>
                  )}
                </div>
              ))}

              {chatMutation.isPending && (
                <div className="flex gap-3 justify-start">
                  <Avatar className="h-8 w-8 shrink-0">
                    <AvatarFallback className="bg-muted text-muted-foreground text-xs">
                      <Building2 className="h-4 w-4" />
                    </AvatarFallback>
                  </Avatar>
                  <div className="bg-muted rounded-2xl rounded-bl-md px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                      <span className="text-sm text-muted-foreground">Печатает...</span>
                    </div>
                  </div>
                </div>
              )}

              {chatMutation.isError && (
                <div className="flex justify-center">
                  <div className="flex items-center gap-2 text-destructive text-sm bg-destructive/10 px-3 py-2 rounded-lg">
                    <AlertCircle className="h-4 w-4" />
                    Ошибка отправки. Попробуйте ещё раз.
                  </div>
                </div>
              )}

              {lastErrors.length > 0 && (
                <div className="space-y-2 mt-4">
                  {lastErrors.map((errorItem, idx) => (
                    <Alert key={idx} variant="destructive" className="border-red-200 dark:border-red-900">
                      <AlertTriangle className="h-4 w-4" />
                      <AlertTitle className="text-sm font-semibold">{errorItem.error}</AlertTitle>
                      <AlertDescription className="text-xs mt-1 flex items-start gap-2">
                        <Lightbulb className="h-3 w-3 shrink-0 mt-0.5" />
                        <span>{errorItem.advice}</span>
                      </AlertDescription>
                    </Alert>
                  ))}
                </div>
              )}
            </div>
          </ScrollArea>

          <div className="border-t p-4 shrink-0">
            <div className="flex gap-3">
              <div className="flex-1 relative">
                <Textarea
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Ваш ответ клиенту..."
                  className="min-h-[56px] max-h-32 resize-none pr-12"
                  disabled={chatMutation.isPending}
                  data-testid="chat-input"
                />
                <div className="absolute right-2 bottom-2 text-xs text-muted-foreground">
                  {input.length}/500
                </div>
              </div>
              <Button
                onClick={handleSend}
                disabled={!input.trim() || chatMutation.isPending}
                size="icon"
                className="h-14 w-14 shrink-0"
                data-testid="send-message-button"
              >
                {chatMutation.isPending ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <Send className="h-5 w-5" />
                )}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-2 text-center">
              Нажмите Enter для отправки или Shift+Enter для новой строки
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="mt-4 p-4 rounded-lg bg-muted/50 border">
        <div className="flex items-start gap-3">
          <MessageSquare className="h-5 w-5 text-muted-foreground mt-0.5" />
          <div className="text-sm text-muted-foreground">
            <p className="font-medium text-foreground mb-1">Подсказка для этого уровня</p>
            <p>{levelData.tip}</p>
          </div>
        </div>
      </div>

      {/* Компонент голосового звонка */}
      {selectedLevel && (
        <VoiceCall
          key={selectedLevel}
          level={selectedLevel}
          isOpen={isVoiceCallOpen}
          onClose={() => setIsVoiceCallOpen(false)}
        />
      )}
    </div>
  );
}
