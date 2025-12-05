import { useState, useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { 
  PhoneCall, 
  PhoneIncoming, 
  UserX, 
  Loader2, 
  MessageSquareText,
  Lightbulb,
  Copy,
  Check,
  AlertCircle,
  Target,
  ChevronDown,
  ChevronUp,
  Upload,
  FileText,
  X,
  Sparkles,
  RefreshCw,
  MessageCircle
} from "lucide-react";
import type { ScriptResult, ScriptImprovementResponse } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";

type ScenarioType = "cold_call" | "inbound_lead" | "lost_client";

const scenarios: { type: ScenarioType; title: string; description: string; icon: typeof PhoneCall }[] = [
  {
    type: "cold_call",
    title: "Холодный звонок",
    description: "Первый контакт с потенциальным клиентом",
    icon: PhoneCall,
  },
  {
    type: "inbound_lead",
    title: "Входящая заявка",
    description: "Обработка заявки с сайта или рекламы",
    icon: PhoneIncoming,
  },
  {
    type: "lost_client",
    title: "Возврат клиента",
    description: "Возобновление контакта с потерянным клиентом",
    icon: UserX,
  },
];

export default function Scripts() {
  const { toast } = useToast();
  const [selectedScenario, setSelectedScenario] = useState<ScenarioType | null>(null);
  const [copiedStep, setCopiedStep] = useState<number | null>(null);
  const [showContext, setShowContext] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  
  const [companyDescription, setCompanyDescription] = useState("");
  const [keyUSPs, setKeyUSPs] = useState("");
  const [possibleObjections, setPossibleObjections] = useState("");
  
  const [feedbackText, setFeedbackText] = useState("");
  const [editInstructions, setEditInstructions] = useState("");
  const [uploadedScript, setUploadedScript] = useState("");
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [changes, setChanges] = useState<string[]>([]);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const scriptMutation = useMutation({
    mutationFn: async (scenarioType: ScenarioType) => {
      const response = await apiRequest("POST", "/api/generate-script", { 
        scenarioType,
        companyDescription: companyDescription || undefined,
        keyUSPs: keyUSPs || undefined,
        possibleObjections: possibleObjections || undefined,
      });
      return await response.json() as ScriptResult;
    },
    onSuccess: () => {
      setChanges([]);
    },
  });

  const improveMutation = useMutation({
    mutationFn: async (data: { currentScript: string; feedback?: string }) => {
      const response = await apiRequest("POST", "/api/improve-script", {
        currentScript: data.currentScript,
        feedback: data.feedback,
        mode: "improve",
      });
      return await response.json() as ScriptImprovementResponse;
    },
    onSuccess: (data) => {
      setChanges(data.changes);
      setFeedbackText("");
      toast({
        title: "Скрипт улучшен",
        description: `Внесено ${data.changes.length} изменений`,
      });
    },
  });

  const editMutation = useMutation({
    mutationFn: async (data: { currentScript: string; instructions: string }) => {
      const response = await apiRequest("POST", "/api/improve-script", {
        currentScript: data.currentScript,
        instructions: data.instructions,
        mode: "edit",
      });
      return await response.json() as ScriptImprovementResponse;
    },
    onSuccess: (data) => {
      setChanges(data.changes);
      setEditInstructions("");
      setShowFeedback(false);
      toast({
        title: "Изменения внесены",
        description: `Внесено ${data.changes.length} изменений`,
      });
    },
  });

  const handleGenerate = () => {
    if (selectedScenario) {
      scriptMutation.mutate(selectedScenario);
    } else if (uploadedScript) {
      const parsed = parseUploadedScript(uploadedScript);
      if (parsed) {
        const formatted = formatScriptForImprovement(parsed);
        improveMutation.mutate({ currentScript: formatted });
      }
    }
  };

  const handleEdit = () => {
    const currentScript = scriptMutation.data || improveMutation.data?.improvedScript || editMutation.data?.improvedScript || (uploadedScript ? parseUploadedScript(uploadedScript) : null);
    if (!currentScript || !editInstructions.trim()) return;
    
    const scriptText = formatScriptForImprovement(currentScript);
    editMutation.mutate({ currentScript: scriptText, instructions: editInstructions });
  };

  const handleImprove = () => {
    const currentScript = scriptMutation.data || improveMutation.data?.improvedScript || editMutation.data?.improvedScript || (uploadedScript ? parseUploadedScript(uploadedScript) : null);
    if (!currentScript) return;
    
    const scriptText = formatScriptForImprovement(currentScript);
    improveMutation.mutate({ currentScript: scriptText, feedback: feedbackText || undefined });
  };

  const formatScriptForImprovement = (script: ScriptResult): string => {
    let text = `Сценарий: ${script.scenarioTitle}\nЦель: ${script.objective}\n\n`;
    script.steps.forEach(step => {
      text += `Шаг ${step.step}: ${step.title}\n`;
      text += `Скрипт: ${step.script}\n`;
      text += `Советы: ${step.tips}\n\n`;
    });
    return text;
  };

  const parseUploadedScript = (text: string): ScriptResult | null => {
    return {
      scenarioTitle: "Загруженный скрипт",
      objective: "Улучшение существующего скрипта",
      steps: [{ step: 1, title: "Содержимое", script: text, tips: "" }],
    };
  };

  const handleFileUpload = (file: File) => {
    if (file.type.startsWith("text/") || file.name.endsWith(".txt")) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        setUploadedScript(content);
        setUploadedFileName(file.name);
        setShowUpload(false);
        toast({
          title: "Файл загружен",
          description: `Скрипт из ${file.name} готов к улучшению`,
        });
      };
      reader.readAsText(file);
    } else {
      toast({
        title: "Неподдерживаемый формат",
        description: "Загрузите текстовый файл (.txt)",
        variant: "destructive",
      });
    }
  };

  const copyStep = (stepIndex: number, script: string) => {
    navigator.clipboard.writeText(script);
    setCopiedStep(stepIndex);
    toast({
      title: "Скопировано",
      description: "Текст скрипта скопирован в буфер обмена",
    });
    setTimeout(() => setCopiedStep(null), 2000);
  };

  const clearUploadedScript = () => {
    setUploadedScript("");
    setUploadedFileName(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const result = editMutation.data?.improvedScript || improveMutation.data?.improvedScript || scriptMutation.data;
  const isLoading = scriptMutation.isPending || improveMutation.isPending || editMutation.isPending;

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight" data-testid="page-title">
          Генератор скриптов
        </h1>
        <p className="text-muted-foreground mt-2">
          Создайте пошаговый скрипт для любого сценария продаж или улучшите существующий
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-1 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Выберите сценарий</CardTitle>
              <CardDescription>
                Тип звонка определяет структуру скрипта
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {scenarios.map((scenario) => {
                const isSelected = selectedScenario === scenario.type;
                const Icon = scenario.icon;
                return (
                  <div
                    key={scenario.type}
                    onClick={() => {
                      setSelectedScenario(scenario.type);
                      clearUploadedScript();
                    }}
                    className={`
                      p-4 rounded-lg border-2 cursor-pointer transition-all
                      ${isSelected 
                        ? "border-primary bg-primary/5" 
                        : "border-transparent bg-muted/50 hover:bg-muted"
                      }
                    `}
                    data-testid={`scenario-${scenario.type}`}
                  >
                    <div className="flex items-start gap-3">
                      <div className={`
                        p-2 rounded-lg shrink-0
                        ${isSelected ? "bg-primary text-primary-foreground" : "bg-background"}
                      `}>
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="font-medium">{scenario.title}</p>
                        <p className="text-sm text-muted-foreground">{scenario.description}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3 cursor-pointer" onClick={() => setShowContext(!showContext)}>
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">Персонализация</CardTitle>
                {showContext ? (
                  <ChevronUp className="h-5 w-5" />
                ) : (
                  <ChevronDown className="h-5 w-5" />
                )}
              </div>
              <CardDescription>
                Добавьте информацию для более релевантного скрипта
              </CardDescription>
            </CardHeader>
            {showContext && (
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="company-desc" className="text-sm mb-2">
                    Описание компании/услуги
                  </Label>
                  <Textarea
                    id="company-desc"
                    placeholder="Например: Мы предоставляем облачные решения для управления складом..."
                    value={companyDescription}
                    onChange={(e) => setCompanyDescription(e.target.value)}
                    className="text-sm"
                    data-testid="input-company-description"
                  />
                </div>
                <div>
                  <Label htmlFor="key-utps" className="text-sm mb-2">
                    Ключевые УТП (преимущества)
                  </Label>
                  <Textarea
                    id="key-utps"
                    placeholder="Например: Быстрая интеграция за 2 дня, экономия 40%, техподдержка 24/7..."
                    value={keyUSPs}
                    onChange={(e) => setKeyUSPs(e.target.value)}
                    className="text-sm"
                    data-testid="input-key-utps"
                  />
                </div>
                <div>
                  <Label htmlFor="objections" className="text-sm mb-2">
                    Возможные возражения клиента
                  </Label>
                  <Textarea
                    id="objections"
                    placeholder="Например: 'У нас уже есть решение', 'Слишком дорого', 'Нужно согласовать с руководством'..."
                    value={possibleObjections}
                    onChange={(e) => setPossibleObjections(e.target.value)}
                    className="text-sm"
                    data-testid="input-possible-objections"
                  />
                </div>
              </CardContent>
            )}
          </Card>

          <Card>
            <CardHeader className="pb-3 cursor-pointer" onClick={() => setShowUpload(!showUpload)}>
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Upload className="h-5 w-5" />
                  Загрузить скрипт
                </CardTitle>
                {showUpload ? (
                  <ChevronUp className="h-5 w-5" />
                ) : (
                  <ChevronDown className="h-5 w-5" />
                )}
              </div>
              <CardDescription>
                Загрузите существующий скрипт для улучшения
              </CardDescription>
            </CardHeader>
            {showUpload && (
              <CardContent className="space-y-4">
                <div
                  className="border-2 border-dashed rounded-lg p-6 text-center cursor-pointer hover:border-primary/50 transition-colors relative"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".txt,text/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleFileUpload(file);
                    }}
                    className="hidden"
                    data-testid="script-file-input"
                  />
                  <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                  <p className="text-sm font-medium">Нажмите для загрузки</p>
                  <p className="text-xs text-muted-foreground">TXT файлы</p>
                </div>
                
                {uploadedFileName && (
                  <div className="flex items-center justify-between gap-2 p-3 rounded-lg bg-muted">
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                      <span className="text-sm font-medium truncate">{uploadedFileName}</span>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={clearUploadedScript}
                      className="h-7 w-7 shrink-0"
                      data-testid="clear-uploaded-script"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                )}

                <Textarea
                  placeholder="Или вставьте текст скрипта здесь..."
                  value={uploadedScript}
                  onChange={(e) => {
                    setUploadedScript(e.target.value);
                    setSelectedScenario(null);
                  }}
                  className="min-h-32 text-sm"
                  data-testid="script-paste-area"
                />
              </CardContent>
            )}
          </Card>

          <Button
            onClick={handleGenerate}
            disabled={(!selectedScenario && !uploadedScript) || isLoading}
            className="w-full h-12"
            data-testid="generate-script-button"
          >
            {scriptMutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Создаём скрипт...
              </>
            ) : (
              <>
                <MessageSquareText className="mr-2 h-4 w-4" />
                {uploadedScript ? "Улучшить загруженный скрипт" : "Создать скрипт"}
              </>
            )}
          </Button>
        </div>

        <div className="lg:col-span-2">
          {isLoading && (
            <Card>
              <CardContent className="p-12">
                <div className="flex flex-col items-center gap-4">
                  <Loader2 className="h-10 w-10 animate-spin text-primary" />
                  <div className="text-center">
                    <p className="font-medium">
                      {improveMutation.isPending ? "Улучшаем скрипт" : "Генерируем скрипт"}
                    </p>
                    <p className="text-sm text-muted-foreground">AI создаёт пошаговый алгоритм...</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {(scriptMutation.isError || improveMutation.isError) && (
            <Card className="border-destructive">
              <CardContent className="p-6">
                <div className="flex items-center gap-3 text-destructive">
                  <AlertCircle className="h-5 w-5" />
                  <p>Ошибка при генерации. Попробуйте ещё раз.</p>
                </div>
              </CardContent>
            </Card>
          )}

          {result && !isLoading && (
            <div className="space-y-4">
              {changes.length > 0 && (
                <Card className="border-green-200 dark:border-green-900 bg-green-50/50 dark:bg-green-950/20">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2 text-green-700 dark:text-green-400">
                      <Sparkles className="h-5 w-5" />
                      Внесённые улучшения
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2">
                      {changes.map((change, i) => (
                        <li key={i} className="text-sm text-green-700 dark:text-green-300 flex items-start gap-2">
                          <Check className="h-4 w-4 mt-0.5 shrink-0" />
                          <span>{change}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}

              <Card className="flex flex-col">
                <CardHeader>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <CardTitle className="text-xl" data-testid="script-title">
                        {result.scenarioTitle}
                      </CardTitle>
                      <CardDescription className="flex items-center gap-2 mt-2">
                        <Target className="h-4 w-4" />
                        {result.objective}
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="flex-1">
                  <ScrollArea className="h-[400px] pr-4">
                    <div className="space-y-4" data-testid="script-steps">
                      {result.steps.map((step, index) => (
                        <Card key={index} className="overflow-hidden">
                          <CardHeader className="pb-3 bg-muted/30">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-3">
                                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-bold">
                                  {step.step}
                                </div>
                                <CardTitle className="text-base">{step.title}</CardTitle>
                              </div>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => copyStep(index, step.script)}
                                data-testid={`copy-step-${index}`}
                              >
                                {copiedStep === index ? (
                                  <Check className="h-4 w-4 text-green-500" />
                                ) : (
                                  <Copy className="h-4 w-4" />
                                )}
                              </Button>
                            </div>
                          </CardHeader>
                          <CardContent className="pt-4 space-y-4">
                            <div>
                              <p className="text-sm font-medium text-muted-foreground mb-2">Что говорить:</p>
                              <p className="text-sm leading-relaxed bg-muted/50 p-3 rounded-lg">
                                {step.script}
                              </p>
                            </div>
                            {step.tips && (
                              <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900">
                                <Lightbulb className="h-4 w-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                                <p className="text-sm text-amber-800 dark:text-amber-200">
                                  {step.tips}
                                </p>
                              </div>
                            )}
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3 cursor-pointer" onClick={() => setShowFeedback(!showFeedback)}>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base flex items-center gap-2">
                      <MessageCircle className="h-5 w-5 text-primary" />
                      Редактировать скрипт
                    </CardTitle>
                    {showFeedback ? (
                      <ChevronUp className="h-5 w-5" />
                    ) : (
                      <ChevronDown className="h-5 w-5" />
                    )}
                  </div>
                  <CardDescription>
                    Укажите что добавить, удалить или изменить — AI внесёт только эти правки
                  </CardDescription>
                </CardHeader>
                {showFeedback && (
                  <CardContent className="space-y-4">
                    <Textarea
                      placeholder="Напишите что нужно изменить:&#10;&#10;• ДОБАВИТЬ: новый шаг работы с возражением 'нет бюджета'&#10;• ИЗМЕНИТЬ: сделай приветствие более дружелюбным&#10;• УДАЛИТЬ: убери шаг 3 про презентацию компании"
                      value={editInstructions}
                      onChange={(e) => setEditInstructions(e.target.value)}
                      className="min-h-32"
                      data-testid="script-edit-input"
                    />
                    <Button
                      onClick={handleEdit}
                      disabled={editMutation.isPending || !editInstructions.trim()}
                      className="w-full"
                      data-testid="edit-script-button"
                    >
                      {editMutation.isPending ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Вносим изменения...
                        </>
                      ) : (
                        <>
                          <Sparkles className="mr-2 h-4 w-4" />
                          Внести изменения
                        </>
                      )}
                    </Button>
                  </CardContent>
                )}
              </Card>
            </div>
          )}

          {!result && !isLoading && !scriptMutation.isError && !improveMutation.isError && (
            <Card className="border-dashed h-full min-h-[400px]">
              <CardContent className="h-full flex items-center justify-center p-12">
                <div className="flex flex-col items-center gap-3 text-center">
                  <div className="p-4 rounded-full bg-muted">
                    <MessageSquareText className="h-8 w-8 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="font-medium text-lg">Скрипт продаж</p>
                    <p className="text-sm text-muted-foreground max-w-sm">
                      Выберите сценарий слева или загрузите существующий скрипт для улучшения
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
