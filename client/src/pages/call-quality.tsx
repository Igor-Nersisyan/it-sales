import { useState, useCallback, useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Upload, 
  FileText, 
  Loader2, 
  CheckCircle2, 
  XCircle, 
  Lightbulb,
  TrendingUp,
  AlertTriangle,
  ChevronDown,
  X,
  Eraser,
  Maximize2,
  Minimize2
} from "lucide-react";
import type { CallAnalysisResult } from "@shared/schema";

export default function CallQuality() {
  const [content, setContent] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const analysisMutation = useMutation({
    mutationFn: async (data: { content: string; type: "text" | "audio" }) => {
      const response = await apiRequest("POST", "/api/analyze-call", data);
      return await response.json() as CallAnalysisResult;
    },
  });

  const identifySpeakersMutation = useMutation({
    mutationFn: async (transcript: string) => {
      const response = await fetch("/api/identify-speakers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript }),
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to identify speakers");
      }
      
      return await response.json() as { transcript: string; speakers: Record<string, string> };
    },
  });

  const transcribeMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("audio", file);
      
      const response = await fetch("/api/transcribe-audio", {
        method: "POST",
        body: formData,
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to transcribe");
      }
      
      return await response.json() as { transcription: string };
    },
  });

  const handleFileUpload = useCallback((file: File) => {
    if (file.type.startsWith("text/") || file.name.endsWith(".txt")) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setContent(e.target?.result as string);
        setFileName(file.name);
      };
      reader.readAsText(file);
    } else if (file.type.startsWith("audio/")) {
      setFileName(file.name);
      setContent(`Транскрибируем аудиофайл: ${file.name}...`);
      setIsTranscribing(true);
      
      transcribeMutation.mutate(file, {
        onSuccess: (data) => {
          // After transcription, identify speakers
          identifySpeakersMutation.mutate(data.transcription, {
            onSuccess: (identifiedData) => {
              setContent(identifiedData.transcript);
              setIsTranscribing(false);
            },
            onError: () => {
              // If speaker identification fails, still use the original transcript
              setContent(data.transcription);
              setIsTranscribing(false);
            },
          });
        },
        onError: () => {
          setContent(`Ошибка при транскрибации файла ${file.name}. Попробуйте ещё раз.`);
          setIsTranscribing(false);
        },
      });
    }
  }, [transcribeMutation]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFileUpload(file);
  }, [handleFileUpload]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragOver(false);
  }, []);

  const handleAnalyze = () => {
    if (content.trim()) {
      setExpandedItems(new Set());
      analysisMutation.mutate({ content, type: "text" });
    }
  };

  const toggleExpanded = (key: string) => {
    const newSet = new Set(expandedItems);
    if (newSet.has(key)) {
      newSet.delete(key);
    } else {
      newSet.add(key);
    }
    setExpandedItems(newSet);
  };

  const clearFile = () => {
    setFileName(null);
    setContent("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const clearContent = () => {
    setContent("");
    setFileName(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const result = analysisMutation.data;

  const checklistItems = [
    { key: "greeting", label: "Приветствие и представление" },
    { key: "needsIdentification", label: "Выявление потребностей клиента" },
    { key: "serverNeeds", label: "Уточнение потребности в серверах" },
    { key: "objectionHandling", label: "Отработка возражения 'Дорого'" },
    { key: "closingAttempt", label: "Попытка закрытия сделки" },
  ] as const;

  if (isFullscreen) {
    return (
      <div className="fixed inset-0 z-50 bg-background flex flex-col">
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-xl font-semibold">Текст диалога</h2>
          <Button
            size="icon"
            variant="outline"
            onClick={() => setIsFullscreen(false)}
            data-testid="fullscreen-exit-button"
          >
            <Minimize2 className="h-4 w-4" />
          </Button>
        </div>
        <Textarea
          placeholder="Или вставьте текст диалога здесь...&#10;&#10;Пример:&#10;Менеджер: Добрый день! Меня зовут Алексей, компания IT-Pro...&#10;Клиент: Здравствуйте, слушаю вас..."
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="flex-1 resize-none rounded-none border-0 focus-visible:ring-0"
          data-testid="dialog-input-fullscreen"
        />
        <div className="flex gap-3 p-4 border-t">
          <Button
            onClick={handleAnalyze}
            disabled={!content.trim() || analysisMutation.isPending || isTranscribing}
            className="flex-1 h-12"
            data-testid="analyze-button-fullscreen"
          >
            {analysisMutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Анализируем...
              </>
            ) : isTranscribing ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Транскрибируем...
              </>
            ) : (
              <>
                {fileName && content ? "Анализировать загруженный файл" : "Проанализировать звонок"}
              </>
            )}
          </Button>
          <Button
            onClick={clearContent}
            variant="outline"
            size="icon"
            className="h-12 w-12 shrink-0"
            data-testid="clear-content-button-fullscreen"
            disabled={isTranscribing}
          >
            <Eraser className="h-4 w-4" />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8 h-[calc(100vh-8rem)]">
      <div className="px-6">
        <h1 className="text-3xl font-bold tracking-tight" data-testid="page-title">
          Анализ звонков менеджеров
        </h1>
        <p className="text-muted-foreground mt-2">
          Загрузите аудио или текст диалога для автоматического анализа качества
        </p>
      </div>

      <div className="flex flex-1 gap-6 overflow-hidden px-6">
        <div className="w-96 flex flex-col gap-6 overflow-y-auto pr-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Загрузка диалога</CardTitle>
              <CardDescription>
                Перетащите файл или введите текст диалога
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                className={`
                  relative border-2 border-dashed rounded-xl p-8 text-center transition-colors cursor-pointer
                  ${isDragOver 
                    ? "border-primary bg-primary/5" 
                    : "border-muted-foreground/25 hover:border-muted-foreground/50"
                  }
                `}
                data-testid="file-dropzone"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,.mp3,.wav,audio/*,text/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFileUpload(file);
                  }}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  data-testid="file-input"
                />
                <div className="flex flex-col items-center gap-3">
                  <div className="p-3 rounded-full bg-muted">
                    <Upload className="h-6 w-6 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="font-medium">Перетащите файл сюда</p>
                    <p className="text-sm text-muted-foreground">
                      MP3, WAV или TXT
                    </p>
                  </div>
                </div>
              </div>

              {fileName && (
                <div className="flex items-center justify-between gap-2 p-3 rounded-lg bg-muted">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                    <span className="text-sm font-medium truncate">{fileName}</span>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={clearFile}
                    className="h-7 w-7 shrink-0"
                    data-testid="clear-file-button"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              )}

              <Textarea
                placeholder="Или вставьте текст диалога здесь...&#10;&#10;Пример:&#10;Менеджер: Добрый день! Меня зовут Алексей, компания IT-Pro...&#10;Клиент: Здравствуйте, слушаю вас..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="min-h-48 resize-none"
                data-testid="dialog-input"
              />

              <div className="flex gap-3">
                <Button
                  onClick={handleAnalyze}
                  disabled={!content.trim() || analysisMutation.isPending || isTranscribing}
                  className="flex-1 h-12"
                  data-testid="analyze-button"
                  title={!content.trim() ? "Загрузите файл или вставьте текст диалога" : ""}
                >
                  {analysisMutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Анализируем...
                    </>
                  ) : isTranscribing ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Транскрибируем...
                    </>
                  ) : (
                    <>
                      {fileName && content ? "Анализировать загруженный файл" : "Проанализировать звонок"}
                    </>
                  )}
                </Button>
                {content && (
                  <Button
                    onClick={() => setIsFullscreen(true)}
                    size="icon"
                    variant="outline"
                    className="h-12 w-12 shrink-0"
                    data-testid="fullscreen-button"
                    title="Развернуть на весь экран"
                  >
                    <Maximize2 className="h-4 w-4" />
                  </Button>
                )}
                <Button
                  onClick={clearContent}
                  variant="outline"
                  size="icon"
                  className="h-12 w-12 shrink-0"
                  data-testid="clear-content-button"
                  title="Очистить текст"
                  disabled={isTranscribing}
                >
                  <Eraser className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="flex-1 flex flex-col gap-6 overflow-y-auto">
          {analysisMutation.isPending && (
            <Card>
              <CardContent className="p-12">
                <div className="flex flex-col items-center gap-4">
                  <Loader2 className="h-10 w-10 animate-spin text-primary" />
                  <p className="text-muted-foreground">Анализируем диалог с помощью AI...</p>
                </div>
              </CardContent>
            </Card>
          )}

          {analysisMutation.isError && (
            <Card className="border-destructive">
              <CardContent className="p-6">
                <div className="flex items-center gap-3 text-destructive">
                  <AlertTriangle className="h-5 w-5" />
                  <p>Ошибка при анализе. Попробуйте ещё раз.</p>
                </div>
              </CardContent>
            </Card>
          )}

          {result && (
            <>
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold text-sm">
                      {result.score}
                    </div>
                    <span>из 10 баллов</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground" data-testid="analysis-feedback">
                    {result.feedback}
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg">Чек-лист</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2" data-testid="analysis-checklist">
                    {checklistItems.map((item) => {
                      const itemData = result.checklist[item.key];
                      const isExpanded = expandedItems.has(item.key);
                      return (
                        <div
                          key={item.key}
                          className="rounded-lg border border-muted-foreground/20 overflow-hidden"
                        >
                          <button
                            onClick={() => toggleExpanded(item.key)}
                            className="w-full flex items-center justify-between p-3 hover:bg-muted/50 transition-colors text-left"
                            data-testid={`checklist-item-${item.key}`}
                          >
                            <div className="flex items-center gap-3 flex-1 min-w-0">
                              <span className="text-sm flex-1">{item.label}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge variant={itemData.passed ? "default" : "secondary"}>
                                {itemData.passed ? (
                                  <><CheckCircle2 className="h-3 w-3 mr-1" /> ОК</>
                                ) : (
                                  <><XCircle className="h-3 w-3 mr-1" /> Нет</>
                                )}
                              </Badge>
                              <ChevronDown className={`h-4 w-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                            </div>
                          </button>
                          {isExpanded && (
                            <div className="px-3 pb-3 pt-0 border-t border-muted-foreground/10 bg-muted/30">
                              <p className="text-sm text-muted-foreground">{itemData.comment}</p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>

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
                      {result.strengths.map((item, i) => (
                        <li key={i} className="text-sm text-muted-foreground flex items-start gap-3">
                          <CheckCircle2 className="h-5 w-5 text-green-500 mt-0.5 shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
                      <Lightbulb className="h-5 w-5" />
                      Что улучшить
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-3">
                      {result.improvements.map((item, i) => (
                        <li key={i} className="text-sm text-muted-foreground flex items-start gap-3">
                          <AlertTriangle className="h-5 w-5 text-amber-500 mt-0.5 shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              </div>
            </>
          )}

          {!result && !analysisMutation.isPending && !analysisMutation.isError && (
            <Card className="border-dashed">
              <CardContent className="p-12">
                <div className="flex flex-col items-center gap-3 text-center">
                  <div className="p-3 rounded-full bg-muted">
                    <Lightbulb className="h-6 w-6 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="font-medium">Результаты анализа</p>
                    <p className="text-sm text-muted-foreground">
                      Здесь появятся результаты после анализа диалога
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
