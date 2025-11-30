import { useState, useRef, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { 
  Send, 
  Loader2, 
  RotateCcw,
  User,
  Building2,
  MessageSquare,
  AlertCircle
} from "lucide-react";
import type { ChatMessage, ChatResponse } from "@shared/schema";

const INITIAL_MESSAGE: ChatMessage = {
  role: "assistant",
  content: "Слушаю вас, что вы хотели? У нас уже есть сисадмин.",
};

type Difficulty = "easy" | "medium" | "hard";

const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: "Легко - дружелюбный клиент",
  medium: "Средне - скептичный клиент",
  hard: "Сложно - очень враждебный клиент",
};

export default function Trainer() {
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const chatMutation = useMutation({
    mutationFn: async (allMessages: ChatMessage[]) => {
      const response = await apiRequest("POST", "/api/chat", { messages: allMessages, difficulty });
      return await response.json() as ChatResponse;
    },
    onSuccess: (data) => {
      setMessages((prev) => [...prev, { role: "assistant", content: data.message }]);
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
    setMessages([INITIAL_MESSAGE]);
    setInput("");
  };

  const handleDifficultyChange = (newDifficulty: string) => {
    setDifficulty(newDifficulty as Difficulty);
    setMessages([INITIAL_MESSAGE]);
    setInput("");
  };

  useEffect(() => {
    if (scrollAreaRef.current) {
      const scrollContainer = scrollAreaRef.current.querySelector("[data-radix-scroll-area-viewport]");
      if (scrollContainer) {
        scrollContainer.scrollTop = scrollContainer.scrollHeight;
      }
    }
  }, [messages]);

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)]">
      <div className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight" data-testid="page-title">
          Тренажёр менеджера
        </h1>
        <p className="text-muted-foreground mt-2">
          Отработайте навыки продаж в диалоге со скептичным клиентом
        </p>
        <div className="mt-4 flex items-center gap-3">
          <label htmlFor="difficulty" className="text-sm font-medium">Уровень сложности:</label>
          <Select value={difficulty} onValueChange={handleDifficultyChange}>
            <SelectTrigger className="w-80" data-testid="select-difficulty">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="easy">{DIFFICULTY_LABELS.easy}</SelectItem>
              <SelectItem value="medium">{DIFFICULTY_LABELS.medium}</SelectItem>
              <SelectItem value="hard">{DIFFICULTY_LABELS.hard}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <Card className="flex-1 flex flex-col overflow-hidden">
        <CardHeader className="border-b shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Avatar className="h-10 w-10 bg-muted">
                <AvatarFallback className="bg-primary/10 text-primary">
                  <Building2 className="h-5 w-5" />
                </AvatarFallback>
              </Avatar>
              <div>
                <CardTitle className="text-base">Финансовый директор</CardTitle>
                <CardDescription className="text-xs">
                  ООО "СтальПром" — скептичный клиент
                </CardDescription>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleReset}
              data-testid="reset-chat-button"
            >
              <RotateCcw className="h-4 w-4 mr-2" />
              Начать заново
            </Button>
          </div>
        </CardHeader>

        <CardContent className="flex-1 flex flex-col p-0 overflow-hidden">
          <ScrollArea className="flex-1 p-4" ref={scrollAreaRef}>
            <div className="space-y-4" data-testid="chat-messages">
              <div className="flex justify-center">
                <Badge variant="secondary" className="text-xs">
                  Сценарий: Холодный звонок IT-аутсорсинга
                </Badge>
              </div>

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
            <p className="font-medium text-foreground mb-1">Подсказка</p>
            <p>
              Финансовый директор — занятой и скептичный человек. Старайтесь быстро выявить его боли, 
              предложить конкретную ценность и не давить. Цель — назначить встречу или получить согласие на КП.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
