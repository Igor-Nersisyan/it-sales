import { useState, useRef, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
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
  Phone,
  UserPlus,
  Users,
  Award,
  TrendingUp,
  Target,
  CheckCircle2,
  Volume2,
  BarChart3,
  Play
} from "lucide-react";
import type { ChatMessage, ChatResponse, Manager, TrainingAnalysisResult } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";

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
    difficulty: "Легко",
    tip: "Открытый к общению, заинтересован в инновациях. Фокусируйтесь на выгодах, не на цене. Это ваша разминка перед сложными клиентами.",
    color: "border-green-200 dark:border-green-900",
  },
  level2: {
    title: "Финансовый директор",
    role: "СтальПром",
    company: "Завод по производству стали",
    difficulty: "Средний",
    tip: "Занятой человек, уже есть сисадмин. Нужно чётко показать ROI. Возражения? Отрабатывайте их спокойно и аргументированно.",
    color: "border-yellow-200 dark:border-yellow-900",
  },
  level3: {
    title: "Директор по закупкам",
    role: "ПроизвЛабиринт",
    company: "Производственная компания",
    difficulty: "Сложный",
    tip: "Перфекционист, требует доказательства. Будет критиковать всё, не верит словам. Нужны кейсы, факты и цифры. Настойчивость без агрессии.",
    color: "border-red-200 dark:border-red-900",
  },
  level4: {
    title: "Генеральный директор",
    role: "ТехноВласть",
    company: "Технологическая корпорация",
    difficulty: "Эксперт",
    tip: "Супер-занятой. Покажите его в первые 10 секунд, почему это для него. Эго—важнейший фактор. Требует уважения и реальных данных. Это вызов!",
    color: "border-purple-200 dark:border-purple-900",
  },
};

const SKILL_NAMES: Record<string, string> = {
  greeting: "Приветствие",
  needsIdentification: "Выявление потребностей",
  objectionHandling: "Работа с возражениями",
  valueProposition: "Презентация ценности",
  closing: "Закрытие сделки",
};

export default function Trainer() {
  const { toast } = useToast();
  const [selectedLevel, setSelectedLevel] = useState<Level | null>(null);
  const [selectedManager, setSelectedManager] = useState<Manager | null>(null);
  const [newManagerName, setNewManagerName] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [lastErrors, setLastErrors] = useState<any[]>([]);
  const [isVoiceCallOpen, setIsVoiceCallOpen] = useState(false);
  const [showAnalysis, setShowAnalysis] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<TrainingAnalysisResult | null>(null);
  const [showVoiceCallComplete, setShowVoiceCallComplete] = useState(false);
  const [voiceCallDuration, setVoiceCallDuration] = useState<string | null>(null);
  const [voiceTranscript, setVoiceTranscript] = useState<{ role: "agent" | "user"; text: string; timestamp: number }[]>([]);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const managersQuery = useQuery({
    queryKey: ["/api/managers"],
  });

  const createManagerMutation = useMutation({
    mutationFn: async (name: string) => {
      const response = await apiRequest("POST", "/api/managers", { name });
      return await response.json() as Manager;
    },
    onSuccess: (manager) => {
      queryClient.invalidateQueries({ queryKey: ["/api/managers"] });
      setSelectedManager(manager);
      setNewManagerName("");
      toast({
        title: "Менеджер добавлен",
        description: `${manager.name} добавлен в систему`,
      });
    },
  });

  const analysisMutation = useMutation({
    mutationFn: async (data: { messages: ChatMessage[]; level: Level; managerName: string }) => {
      const response = await apiRequest("POST", "/api/training-analysis", data);
      return await response.json() as TrainingAnalysisResult;
    },
    onSuccess: (data) => {
      setAnalysisResult(data);
      setShowAnalysis(true);
    },
  });

  const voiceAnalysisMutation = useMutation({
    mutationFn: async (data: { transcript: { role: string; text: string }[]; level: Level; managerName: string; duration: string }) => {
      const response = await apiRequest("POST", "/api/voice-training-analysis", data);
      return await response.json() as TrainingAnalysisResult;
    },
    onSuccess: (data) => {
      setAnalysisResult(data);
      setShowVoiceCallComplete(false);
      setShowAnalysis(true);
    },
  });

  const chatMutation = useMutation({
    mutationFn: async (allMessages: ChatMessage[]) => {
      const response = await apiRequest("POST", "/api/chat", { 
        messages: allMessages, 
        level: selectedLevel,
        managerName: selectedManager?.name,
      });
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

  const handleVoiceCallComplete = (duration: string, transcript: { role: "agent" | "user"; text: string; timestamp: number }[]) => {
    setVoiceCallDuration(duration);
    setVoiceTranscript(transcript);
    setShowVoiceCallComplete(true);
  };

  const handleReset = () => {
    setSelectedLevel(null);
    setMessages([]);
    setInput("");
    setLastErrors([]);
    setIsVoiceCallOpen(false);
    setShowAnalysis(false);
    setShowVoiceCallComplete(false);
    setVoiceCallDuration(null);
    setVoiceTranscript([]);
    setAnalysisResult(null);
  };

  const handleBackToManagers = () => {
    handleReset();
    setSelectedManager(null);
  };

  const handleEndSession = () => {
    if (selectedLevel && selectedManager && messages.length >= 4) {
      analysisMutation.mutate({
        messages,
        level: selectedLevel,
        managerName: selectedManager.name,
      });
    } else {
      toast({
        title: "Недостаточно сообщений",
        description: "Проведите более длинный диалог для анализа",
        variant: "destructive",
      });
    }
  };

  const handleCreateManager = () => {
    if (newManagerName.trim()) {
      createManagerMutation.mutate(newManagerName.trim());
    }
  };

  const startLevel = (level: Level) => {
    setIsVoiceCallOpen(false);
    setSelectedLevel(level);
    setShowAnalysis(false);
    setAnalysisResult(null);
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

  const managers = (managersQuery.data as Manager[]) || [];

  if (!selectedManager) {
    return (
      <div className="flex flex-col h-[calc(100vh-8rem)]">
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight" data-testid="page-title">
            Тренажёр менеджера
          </h1>
          <p className="text-muted-foreground mt-2">
            Выберите менеджера для тренировки или добавьте нового
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Менеджеры
              </CardTitle>
              <CardDescription>
                Выберите менеджера для начала тренировки
              </CardDescription>
            </CardHeader>
            <CardContent>
              {managersQuery.isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : managers.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <User className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p>Нет менеджеров</p>
                  <p className="text-sm">Добавьте первого менеджера справа</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {managers.map((manager) => (
                    <div
                      key={manager.id}
                      onClick={() => setSelectedManager(manager)}
                      className="flex items-center gap-3 p-3 rounded-lg border cursor-pointer hover-elevate transition-all relative"
                      data-testid={`manager-${manager.id}`}
                    >
                      <Avatar>
                        <AvatarFallback className="bg-primary/10 text-primary">
                          {manager.name.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1">
                        <p className="font-medium">{manager.name}</p>
                        <p className="text-xs text-muted-foreground">
                          Добавлен {new Date(manager.createdAt).toLocaleDateString("ru-RU")}
                        </p>
                      </div>
                      <ChevronRight className="h-5 w-5 text-muted-foreground" />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserPlus className="h-5 w-5" />
                Новый менеджер
              </CardTitle>
              <CardDescription>
                Добавьте менеджера для отслеживания прогресса
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <Input
                  placeholder="Имя менеджера"
                  value={newManagerName}
                  onChange={(e) => setNewManagerName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleCreateManager()}
                  data-testid="new-manager-input"
                />
                <Button
                  onClick={handleCreateManager}
                  disabled={!newManagerName.trim() || createManagerMutation.isPending}
                  data-testid="add-manager-button"
                >
                  {createManagerMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    "Добавить"
                  )}
                </Button>
              </div>
              
              <div className="p-4 rounded-lg bg-muted/50 border">
                <div className="flex items-start gap-3">
                  <Award className="h-5 w-5 text-primary mt-0.5" />
                  <div className="text-sm">
                    <p className="font-medium mb-1">Отслеживание прогресса</p>
                    <p className="text-muted-foreground">
                      Результаты тренировок каждого менеджера сохраняются для анализа в дашборде РОП
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (!selectedLevel) {
    return (
      <div className="flex flex-col h-[calc(100vh-8rem)]">
        <div className="mb-8">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleBackToManagers}
            className="mb-4"
            data-testid="button-back-to-managers"
          >
            ← Назад к списку менеджеров
          </Button>
          <div className="flex items-center gap-3">
            <Avatar className="h-12 w-12">
              <AvatarFallback className="bg-primary text-primary-foreground text-lg">
                {selectedManager.name.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div>
              <h1 className="text-3xl font-bold tracking-tight" data-testid="page-title">
                Тренировка: {selectedManager.name}
              </h1>
              <p className="text-muted-foreground mt-1">
                Выберите уровень сложности для тренировки
              </p>
            </div>
          </div>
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
                  <div className="flex items-start justify-between gap-2">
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
                    <Play className="h-4 w-4" />
                    <span>Начать тренировку</span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    );
  }

  if (showVoiceCallComplete && selectedLevel && selectedManager) {
    const levelData = LEVELS[selectedLevel];
    return (
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Голосовой звонок завершён</h1>
            <p className="text-muted-foreground mt-1">
              {selectedManager.name} — {levelData.title}
            </p>
          </div>
          <Button onClick={handleReset} variant="outline" data-testid="button-new-training">
            Новая тренировка
          </Button>
        </div>

        <Card className="bg-gradient-to-br from-primary/5 to-primary/10 border-primary/20">
          <CardContent className="p-8">
            <div className="flex flex-col items-center text-center space-y-6">
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-primary/10">
                <Phone className="h-10 w-10 text-primary" />
              </div>
              <div>
                <h2 className="text-2xl font-bold mb-2">Отличная работа!</h2>
                <p className="text-muted-foreground max-w-md">
                  Вы провели тренировочный звонок с {levelData.role} из компании "{levelData.company}".
                </p>
              </div>
              {voiceCallDuration && (
                <div className="flex items-center gap-2 text-lg">
                  <Badge variant="outline" className="text-lg px-4 py-2">
                    Длительность: {voiceCallDuration}
                  </Badge>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-green-600 dark:text-green-400">
                <CheckCircle2 className="h-5 w-5" />
                Рекомендации после звонка
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3">
                <li className="text-sm text-muted-foreground flex items-start gap-3">
                  <Volume2 className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                  <span>Прослушайте запись звонка (если доступна) и отметьте удачные моменты</span>
                </li>
                <li className="text-sm text-muted-foreground flex items-start gap-3">
                  <MessageSquare className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                  <span>Обратите внимание на ваши паузы и темп речи — были ли они естественными?</span>
                </li>
                <li className="text-sm text-muted-foreground flex items-start gap-3">
                  <Target className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                  <span>Записали ли вы контактные данные и договорённости с клиентом?</span>
                </li>
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
                <Lightbulb className="h-5 w-5" />
                На что обратить внимание
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3">
                <li className="text-sm text-muted-foreground flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
                  <span>Уточняющие вопросы: задавали ли вы открытые вопросы для выявления потребностей?</span>
                </li>
                <li className="text-sm text-muted-foreground flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
                  <span>Работа с возражениями: удалось ли вам отработать сомнения клиента?</span>
                </li>
                <li className="text-sm text-muted-foreground flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
                  <span>Закрытие: предложили ли вы конкретный следующий шаг?</span>
                </li>
              </ul>
            </CardContent>
          </Card>
        </div>

        {voiceTranscript.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5 text-primary" />
                Транскрипт разговора
              </CardTitle>
              <CardDescription>
                Записанные реплики из голосового звонка
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-64">
                <div className="space-y-3 pr-4">
                  {voiceTranscript.map((msg, idx) => (
                    <div 
                      key={idx} 
                      className={`flex gap-3 ${msg.role === "user" ? "justify-end" : ""}`}
                    >
                      {msg.role === "agent" && (
                        <Avatar className="h-8 w-8 shrink-0">
                          <AvatarFallback className="bg-primary/10 text-primary text-xs">
                            AI
                          </AvatarFallback>
                        </Avatar>
                      )}
                      <div className={`rounded-lg px-3 py-2 max-w-[80%] ${
                        msg.role === "user" 
                          ? "bg-primary text-primary-foreground" 
                          : "bg-muted"
                      }`}>
                        <p className="text-sm">{msg.text}</p>
                      </div>
                      {msg.role === "user" && (
                        <Avatar className="h-8 w-8 shrink-0">
                          <AvatarFallback className="bg-secondary text-secondary-foreground text-xs">
                            <User className="h-4 w-4" />
                          </AvatarFallback>
                        </Avatar>
                      )}
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              Следующие шаги
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-3">
              {voiceTranscript.length >= 2 && (
                <Button 
                  onClick={() => {
                    if (selectedLevel && selectedManager && voiceCallDuration) {
                      voiceAnalysisMutation.mutate({
                        transcript: voiceTranscript,
                        level: selectedLevel,
                        managerName: selectedManager.name,
                        duration: voiceCallDuration,
                      });
                    }
                  }}
                  disabled={voiceAnalysisMutation.isPending}
                  data-testid="button-analyze-voice"
                >
                  {voiceAnalysisMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Анализируем...
                    </>
                  ) : (
                    <>
                      <BarChart3 className="h-4 w-4 mr-2" />
                      Получить анализ AI
                    </>
                  )}
                </Button>
              )}
              <Button onClick={handleReset} variant={voiceTranscript.length >= 2 ? "outline" : "default"} data-testid="button-try-again">
                <RotateCcw className="h-4 w-4 mr-2" />
                Попробовать снова
              </Button>
              <Button 
                variant="outline" 
                onClick={() => {
                  setShowVoiceCallComplete(false);
                  setSelectedLevel(null);
                }}
                data-testid="button-choose-level"
              >
                Выбрать другой уровень
              </Button>
            </div>
            {voiceTranscript.length < 2 && (
              <p className="text-sm text-muted-foreground mt-3">
                К сожалению, транскрипт разговора недоступен для анализа. Продолжайте практиковаться!
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (showAnalysis && analysisResult) {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Результаты тренировки</h1>
            <p className="text-muted-foreground mt-1">
              {selectedManager.name} — {LEVELS[selectedLevel].title}
            </p>
          </div>
          <Button onClick={handleReset} variant="outline" data-testid="button-new-training">
            Новая тренировка
          </Button>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-1">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <Award className="h-5 w-5 text-primary" />
                Общая оценка
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-center">
                <div className="relative">
                  <div className="flex h-32 w-32 items-center justify-center rounded-full bg-primary/10">
                    <span className="text-4xl font-bold text-primary">{analysisResult.overallScore}</span>
                  </div>
                  <div className="absolute -bottom-2 left-1/2 -translate-x-1/2">
                    <Badge variant={analysisResult.overallScore >= 7 ? "default" : analysisResult.overallScore >= 5 ? "secondary" : "destructive"}>
                      из 10
                    </Badge>
                  </div>
                </div>
              </div>
              <p className="text-center text-sm text-muted-foreground mt-6">
                {analysisResult.summary}
              </p>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5" />
                Оценка навыков
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {Object.entries(analysisResult.skillScores).map(([skill, score]) => (
                <div key={skill} className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span>{SKILL_NAMES[skill] || skill}</span>
                    <span className="font-medium">{score}/10</span>
                  </div>
                  <Progress value={score * 10} className="h-2" />
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-green-600 dark:text-green-400">
                <TrendingUp className="h-5 w-5" />
                Сильные стороны
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3">
                {analysisResult.strengths.map((item, i) => (
                  <li key={i} className="text-sm text-muted-foreground flex items-start gap-3">
                    <CheckCircle2 className="h-5 w-5 text-green-500 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
                <Target className="h-5 w-5" />
                Области для улучшения
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3">
                {analysisResult.areasToImprove.map((item, i) => (
                  <li key={i} className="text-sm text-muted-foreground flex items-start gap-3">
                    <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2">
              <Lightbulb className="h-5 w-5 text-primary" />
              Рекомендации
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {analysisResult.recommendations.map((rec, i) => (
                <li key={i} className="text-sm text-muted-foreground flex items-start gap-3">
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold shrink-0">
                    {i + 1}
                  </div>
                  <span>{rec}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    );
  }

  const levelData = LEVELS[selectedLevel];

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)]">
      <div className="mb-6">
        <div className="flex items-center justify-between mb-4 gap-4 flex-wrap">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleReset}
            data-testid="button-back-to-levels"
          >
            ← Выбрать другой уровень
          </Button>
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="outline">{selectedManager.name}</Badge>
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
            <Button
              variant="default"
              size="sm"
              onClick={handleEndSession}
              disabled={messages.length < 4 || analysisMutation.isPending}
              data-testid="button-end-session"
              className="gap-2"
            >
              {analysisMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Анализируем...
                </>
              ) : (
                <>
                  <Award className="h-4 w-4" />
                  Завершить и получить анализ
                </>
              )}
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

      {selectedLevel && (
        <VoiceCall
          key={selectedLevel}
          level={selectedLevel}
          isOpen={isVoiceCallOpen}
          onClose={() => setIsVoiceCallOpen(false)}
          onCallComplete={handleVoiceCallComplete}
        />
      )}
    </div>
  );
}
