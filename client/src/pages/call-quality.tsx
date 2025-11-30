import { useState, useCallback, useRef, useMemo } from "react";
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
  Minimize2,
  Download
} from "lucide-react";
import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";
import type { CallAnalysisResult } from "@shared/schema";

// Speaker colors for visual distinction
const SPEAKER_COLORS = [
  { name: "bg-blue-100 dark:bg-blue-950", text: "text-blue-900 dark:text-blue-100", border: "border-blue-300 dark:border-blue-700" },
  { name: "bg-purple-100 dark:bg-purple-950", text: "text-purple-900 dark:text-purple-100", border: "border-purple-300 dark:border-purple-700" },
  { name: "bg-green-100 dark:bg-green-950", text: "text-green-900 dark:text-green-100", border: "border-green-300 dark:border-green-700" },
  { name: "bg-orange-100 dark:bg-orange-950", text: "text-orange-900 dark:text-orange-100", border: "border-orange-300 dark:border-orange-700" },
  { name: "bg-pink-100 dark:bg-pink-950", text: "text-pink-900 dark:text-pink-100", border: "border-pink-300 dark:border-pink-700" },
  { name: "bg-cyan-100 dark:bg-cyan-950", text: "text-cyan-900 dark:text-cyan-100", border: "border-cyan-300 dark:border-cyan-700" },
];

function TranscriptDisplay({ transcript }: { transcript: string }) {
  const formattedTranscript = useMemo(() => {
    const lines = transcript.split("\n");
    const elements: JSX.Element[] = [];
    let speakerColorIndex = 0;
    const speakerColors: Record<string, typeof SPEAKER_COLORS[0]> = {};

    for (const line of lines) {
      if (!line.trim()) {
        elements.push(<div key={elements.length} className="h-2" />);
        continue;
      }

      // Match speaker: text pattern
      const match = line.match(/^([^:]+):\s*(.*)$/);
      if (match) {
        const [, speaker, text] = match;
        
        // Assign color to speaker if not seen before
        if (!speakerColors[speaker]) {
          speakerColors[speaker] = SPEAKER_COLORS[speakerColorIndex % SPEAKER_COLORS.length];
          speakerColorIndex++;
        }

        const colors = speakerColors[speaker];
        elements.push(
          <div key={elements.length} className={`${colors.name} ${colors.border} border-l-4 pl-3 py-2 mb-2 rounded-sm`}>
            <div className={`${colors.text} font-semibold text-sm`}>{speaker}</div>
            <div className={`${colors.text} text-sm mt-1`}>{text}</div>
          </div>
        );
      } else {
        elements.push(
          <div key={elements.length} className="text-sm text-muted-foreground py-1">
            {line}
          </div>
        );
      }
    }

    return elements;
  }, [transcript]);

  return (
    <div className="space-y-0.5">
      {formattedTranscript}
    </div>
  );
}

export default function CallQuality() {
  const [content, setContent] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isTranscriptModalOpen, setIsTranscriptModalOpen] = useState(false);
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
    { key: "objectionHandling", label: "Отработка возражений" },
    { key: "closingAttempt", label: "Попытка закрытия сделки" },
  ] as const;

  const exportToPdf = async () => {
    if (!result) return;

    try {
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4"
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 10;
      let yPosition = margin;

      // Title
      pdf.setFontSize(18);
      pdf.text("Анализ качества звонка", margin, yPosition);
      yPosition += 10;

      // Score
      pdf.setFontSize(12);
      pdf.text(`Оценка: ${result.score}/10`, margin, yPosition);
      yPosition += 8;

      // Feedback
      pdf.setFontSize(11);
      pdf.text("Общий комментарий:", margin, yPosition);
      yPosition += 6;
      const feedbackLines = pdf.splitTextToSize(result.feedback, pageWidth - 2 * margin);
      pdf.setFontSize(10);
      pdf.text(feedbackLines, margin, yPosition);
      yPosition += feedbackLines.length * 5 + 8;

      // Check if we need a new page
      if (yPosition > pageHeight - 20) {
        pdf.addPage();
        yPosition = margin;
      }

      // Checklist
      pdf.setFontSize(12);
      pdf.text("Чек-лист:", margin, yPosition);
      yPosition += 8;

      pdf.setFontSize(10);
      for (const item of checklistItems) {
        const itemData = result.checklist[item.key];
        const status = itemData.passed ? "✓" : "✗";
        pdf.text(`${status} ${item.label}: ${itemData.passed ? "ОК" : "Нет"}`, margin + 2, yPosition);
        yPosition += 5;

        if (itemData.comment) {
          const commentLines = pdf.splitTextToSize(itemData.comment, pageWidth - 2 * margin - 4);
          pdf.setFontSize(9);
          pdf.text(commentLines, margin + 4, yPosition);
          yPosition += commentLines.length * 4 + 2;
          pdf.setFontSize(10);
        }

        if (yPosition > pageHeight - 20) {
          pdf.addPage();
          yPosition = margin;
        }
      }

      yPosition += 3;

      // Strengths
      if (yPosition > pageHeight - 30) {
        pdf.addPage();
        yPosition = margin;
      }

      pdf.setFontSize(11);
      pdf.text("Сильные стороны:", margin, yPosition);
      yPosition += 6;
      pdf.setFontSize(10);
      for (const strength of result.strengths) {
        const lines = pdf.splitTextToSize(`• ${strength}`, pageWidth - 2 * margin - 2);
        pdf.text(lines, margin + 2, yPosition);
        yPosition += lines.length * 4 + 2;
      }

      yPosition += 3;

      // Improvements
      if (yPosition > pageHeight - 30) {
        pdf.addPage();
        yPosition = margin;
      }

      pdf.setFontSize(11);
      pdf.text("Рекомендации по улучшению:", margin, yPosition);
      yPosition += 6;
      pdf.setFontSize(10);
      for (const improvement of result.improvements) {
        const lines = pdf.splitTextToSize(`• ${improvement}`, pageWidth - 2 * margin - 2);
        pdf.text(lines, margin + 2, yPosition);
        yPosition += lines.length * 4 + 2;
      }

      // Transcript
      if (yPosition > pageHeight - 40) {
        pdf.addPage();
        yPosition = margin;
      }

      yPosition += 5;
      pdf.setFontSize(12);
      pdf.text("Расшифровка диалога:", margin, yPosition);
      yPosition += 8;

      pdf.setFontSize(9);
      const transcriptLines = pdf.splitTextToSize(content, pageWidth - 2 * margin);
      for (const line of transcriptLines) {
        if (yPosition > pageHeight - 10) {
          pdf.addPage();
          yPosition = margin;
        }
        pdf.text(line, margin, yPosition);
        yPosition += 4;
      }

      pdf.save(`call-analysis-${new Date().toISOString().split('T')[0]}.pdf`);
    } catch (error) {
      console.error("PDF export error:", error);
    }
  };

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

  // Transcript modal
  const transcriptModal = isTranscriptModalOpen && (
    <div className="fixed inset-0 z-50 bg-background flex flex-col">
      <div className="flex items-center justify-between p-4 border-b">
        <h2 className="text-xl font-semibold">Расшифровка диалога</h2>
        <Button
          size="icon"
          variant="outline"
          onClick={() => setIsTranscriptModalOpen(false)}
          data-testid="close-transcript-modal"
        >
          <Minimize2 className="h-4 w-4" />
        </Button>
      </div>
      <div className="flex-1 overflow-y-auto p-6">
        <TranscriptDisplay transcript={content} />
      </div>
    </div>
  );

  return (
    <>
      {transcriptModal}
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

              <div className="flex gap-3 flex-wrap">
                <Button
                  onClick={handleAnalyze}
                  disabled={!content.trim() || analysisMutation.isPending || isTranscribing}
                  className="flex-1 min-w-0 h-12"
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
                      {fileName && content ? "Анализировать файл" : "Проанализировать звонок"}
                    </>
                  )}
                </Button>
                {content && (
                  <Button
                    onClick={() => setIsFullscreen(true)}
                    size="icon"
                    variant="outline"
                    className="h-12 w-12"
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
                  className="h-12 w-12"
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
          {content && !analysisMutation.isError && (
            <Card className="border-dashed">
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <CardTitle className="text-lg">Расшифровка диалога</CardTitle>
                <Button
                  onClick={() => setIsTranscriptModalOpen(true)}
                  size="icon"
                  variant="outline"
                  className="h-8 w-8"
                  data-testid="open-transcript-fullscreen"
                  title="Развернуть расшифровку на весь экран"
                >
                  <Maximize2 className="h-4 w-4" />
                </Button>
              </CardHeader>
              <CardContent>
                <div className="max-h-96 overflow-y-auto pr-4">
                  <TranscriptDisplay transcript={content} />
                </div>
              </CardContent>
            </Card>
          )}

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
                <CardHeader className="pb-3 flex flex-row items-center justify-between">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold text-sm">
                      {result.score}
                    </div>
                    <span>из 10 баллов</span>
                  </CardTitle>
                  <Button
                    onClick={exportToPdf}
                    size="icon"
                    variant="outline"
                    data-testid="export-pdf-button"
                    title="Экспортировать в PDF"
                  >
                    <Download className="h-4 w-4" />
                  </Button>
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
                          {isExpanded && itemData.comment && (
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
    </>
  );
}
