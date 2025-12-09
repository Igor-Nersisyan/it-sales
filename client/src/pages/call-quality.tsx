import { useState, useCallback, useRef, useMemo } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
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
  Download,
  MessageCircle,
  Send,
  Target,
  Eye
} from "lucide-react";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { CallAnalysisResult, AnalysisChatResponse, ChecklistConfig } from "@shared/schema";
import { DEFAULT_CHECKLIST_CONFIG } from "@shared/schema";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Settings, Plus, Trash2 } from "lucide-react";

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

      const match = line.match(/^([^:]+):\s*(.*)$/);
      if (match) {
        const [, speaker, text] = match;
        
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

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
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
  
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [isChatOpen, setIsChatOpen] = useState(false);
  const chatScrollRef = useRef<HTMLDivElement>(null);

  const [checklistConfig, setChecklistConfig] = useState<ChecklistConfig[]>(() => {
    if (typeof window === 'undefined') return [...DEFAULT_CHECKLIST_CONFIG];
    const saved = localStorage.getItem('callAnalysisChecklist');
    return saved ? JSON.parse(saved) : [...DEFAULT_CHECKLIST_CONFIG];
  });
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [newItemLabel, setNewItemLabel] = useState("");
  const [newItemDescription, setNewItemDescription] = useState("");

  const saveChecklistConfig = useCallback((config: ChecklistConfig[]) => {
    setChecklistConfig(config);
    if (typeof window !== 'undefined') {
      localStorage.setItem('callAnalysisChecklist', JSON.stringify(config));
    }
  }, []);

  const addChecklistItem = useCallback(() => {
    if (!newItemLabel.trim()) return;
    const key = `custom_${Date.now()}`;
    const newItem: ChecklistConfig = {
      key,
      label: newItemLabel.trim(),
      description: newItemDescription.trim() || newItemLabel.trim(),
    };
    saveChecklistConfig([...checklistConfig, newItem]);
    setNewItemLabel("");
    setNewItemDescription("");
  }, [newItemLabel, newItemDescription, checklistConfig, saveChecklistConfig]);

  const removeChecklistItem = useCallback((key: string) => {
    saveChecklistConfig(checklistConfig.filter(item => item.key !== key));
  }, [checklistConfig, saveChecklistConfig]);

  const resetChecklistConfig = useCallback(() => {
    saveChecklistConfig([...DEFAULT_CHECKLIST_CONFIG]);
  }, [saveChecklistConfig]);

  const analysisMutation = useMutation({
    mutationFn: async (data: { content: string; type: "text" | "audio"; customChecklist?: ChecklistConfig[] }) => {
      const response = await apiRequest("POST", "/api/analyze-call", data);
      return await response.json() as CallAnalysisResult;
    },
    onSuccess: () => {
      setChatMessages([]);
      setIsChatOpen(true);
    },
  });

  const chatMutation = useMutation({
    mutationFn: async (data: { question: string; transcript: string; analysisResult: CallAnalysisResult | undefined }) => {
      const response = await apiRequest("POST", "/api/analysis-chat", {
        question: data.question,
        transcript: data.transcript,
        analysisResult: data.analysisResult || null,
      });
      return await response.json() as AnalysisChatResponse;
    },
    onSuccess: (data) => {
      setChatMessages(prev => [...prev, { role: "assistant", content: data.answer }]);
      setTimeout(() => {
        if (chatScrollRef.current) {
          chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
        }
      }, 100);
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
      
      const result = await response.json() as { transcript: string; speakers: Record<string, string> };
      setContent(result.transcript);
      return result;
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
          identifySpeakersMutation.mutate(data.transcription, {
            onSuccess: (identifiedData) => {
              setContent(identifiedData.transcript);
              setIsTranscribing(false);
            },
            onError: () => {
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
  }, [transcribeMutation, identifySpeakersMutation]);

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
      analysisMutation.mutate({ content, type: "text", customChecklist: checklistConfig });
    }
  };

  const handleSendChat = () => {
    if (!chatInput.trim() || chatMutation.isPending || !content.trim() || !analysisMutation.data) return;
    
    const userMessage = chatInput.trim();
    setChatMessages(prev => [...prev, { role: "user", content: userMessage }]);
    setChatInput("");
    
    chatMutation.mutate({
      question: userMessage,
      transcript: content,
      analysisResult: analysisMutation.data,
    });
  };

  const handleChatKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendChat();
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
    setChatMessages([]);
    setIsChatOpen(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const result = analysisMutation.data;

  const checklistItems = checklistConfig;

  const exportToPdf = useCallback(async () => {
    if (!result || !content) return;

    const speakerColorsPdf = [
      { bg: "#dbeafe", text: "#1e3a8a", border: "#3b82f6" },
      { bg: "#e9d5ff", text: "#581c87", border: "#a855f7" },
      { bg: "#dcfce7", text: "#15803d", border: "#22c55e" },
      { bg: "#fed7aa", text: "#92400e", border: "#f97316" },
      { bg: "#fbcfe8", text: "#831843", border: "#ec4899" },
      { bg: "#cffafe", text: "#164e63", border: "#06b6d4" },
    ];

    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageWidth = 210;
    const pageHeight = 297;
    const margin = 15;
    const contentWidth = pageWidth - margin * 2;
    let currentY = margin;

    const renderBlockToCanvas = async (html: string, width: number): Promise<HTMLCanvasElement> => {
      const container = document.createElement("div");
      container.style.cssText = `position: fixed; top: -10000px; left: 0; width: ${width}px; padding: 0; background: white; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #000;`;
      container.innerHTML = html;
      document.body.appendChild(container);
      const canvas = await html2canvas(container, { scale: 2, backgroundColor: "#ffffff", logging: false });
      document.body.removeChild(container);
      return canvas;
    };

    const addCanvasToPdf = async (canvas: HTMLCanvasElement) => {
      const imgData = canvas.toDataURL("image/png");
      const imgWidthMm = contentWidth;
      const imgHeightMm = (canvas.height * imgWidthMm) / canvas.width;
      
      if (currentY + imgHeightMm > pageHeight - margin) {
        pdf.addPage();
        currentY = margin;
      }
      
      pdf.addImage(imgData, "PNG", margin, currentY, imgWidthMm, imgHeightMm);
      currentY += imgHeightMm + 3;
    };

    try {
      const headerHtml = `
        <div style="font-size: 16px; line-height: 1.6;">
          <h1 style="font-size: 24px; font-weight: bold; margin-bottom: 16px; border-bottom: 2px solid #000; padding-bottom: 8px;">Анализ качества звонка</h1>
          <div style="margin-bottom: 16px; padding: 12px; background: #f5f5f5; border-radius: 8px;">
            <div style="font-size: 18px; font-weight: bold; margin-bottom: 6px;">Оценка: ${result.score} из 10 баллов</div>
            <div style="color: #666; font-size: 14px;">${result.feedback}</div>
          </div>
        </div>
      `;
      await addCanvasToPdf(await renderBlockToCanvas(headerHtml, 600));

      const checklistHtml = `
        <div style="font-size: 14px; line-height: 1.5;">
          <h2 style="font-size: 16px; font-weight: bold; margin-bottom: 12px; border-bottom: 1px solid #ddd; padding-bottom: 6px;">Чек-лист критериев</h2>
          ${checklistItems.map(item => {
            const itemData = result.checklist[item.key];
            if (!itemData) return '';
            return `
              <div style="margin-bottom: 10px; padding: 6px; border-left: 3px solid ${itemData.passed ? "#22c55e" : "#ef4444"};">
                <div style="font-weight: bold; margin-bottom: 2px;">${item.label}</div>
                <div style="color: #666; font-size: 13px;">${itemData.passed ? "Пройдено" : "Не пройдено"}</div>
                ${itemData.comment ? `<div style="color: #666; font-size: 13px;">${itemData.comment}</div>` : ""}
              </div>
            `;
          }).join("")}
        </div>
      `;
      await addCanvasToPdf(await renderBlockToCanvas(checklistHtml, 600));

      const strengthsImprovementsHtml = `
        <div style="font-size: 14px; line-height: 1.5;">
          <div style="margin-bottom: 16px;">
            <h3 style="font-size: 15px; font-weight: bold; color: #22c55e; margin-bottom: 8px;">Сильные стороны</h3>
            ${result.strengths.map(s => `<div style="margin-bottom: 6px; margin-left: 12px;">${s}</div>`).join("")}
          </div>
          <div>
            <h3 style="font-size: 15px; font-weight: bold; color: #ef4444; margin-bottom: 8px;">Рекомендации по улучшению</h3>
            ${result.improvements.map(i => `<div style="margin-bottom: 6px; margin-left: 12px;">${i}</div>`).join("")}
          </div>
        </div>
      `;
      await addCanvasToPdf(await renderBlockToCanvas(strengthsImprovementsHtml, 600));

      if (result.detailedAnalysis) {
        const detailedHtml = `
          <div style="font-size: 14px; line-height: 1.5;">
            <h2 style="font-size: 16px; font-weight: bold; margin-bottom: 12px; border-bottom: 1px solid #ddd; padding-bottom: 6px;">Детальный анализ</h2>
            <div style="margin-bottom: 16px;">
              <div style="font-weight: bold; margin-bottom: 4px; color: #3b82f6;">Стиль общения:</div>
              <div style="color: #666;">${result.detailedAnalysis.communicationStyle}</div>
            </div>
            <div style="margin-bottom: 16px;">
              <div style="font-weight: bold; margin-bottom: 4px; color: #8b5cf6;">Эмоциональный тон:</div>
              <div style="color: #666;">${result.detailedAnalysis.emotionalTone}</div>
            </div>
            ${result.detailedAnalysis.keyMoments.length > 0 ? `
              <div style="margin-bottom: 16px;">
                <div style="font-weight: bold; margin-bottom: 8px; color: #0ea5e9;">Ключевые моменты:</div>
                ${result.detailedAnalysis.keyMoments.map((m, i) => `<div style="margin-bottom: 4px; margin-left: 12px;">${i + 1}. ${m}</div>`).join("")}
              </div>
            ` : ""}
            ${result.detailedAnalysis.missedOpportunities.length > 0 ? `
              <div style="margin-bottom: 16px;">
                <div style="font-weight: bold; margin-bottom: 8px; color: #f59e0b;">Упущенные возможности:</div>
                ${result.detailedAnalysis.missedOpportunities.map(m => `<div style="margin-bottom: 4px; margin-left: 12px;">• ${m}</div>`).join("")}
              </div>
            ` : ""}
            ${result.detailedAnalysis.recommendations.length > 0 ? `
              <div style="margin-bottom: 16px;">
                <div style="font-weight: bold; margin-bottom: 8px; color: #22c55e;">Рекомендации:</div>
                ${result.detailedAnalysis.recommendations.map((r, i) => `<div style="margin-bottom: 4px; margin-left: 12px;">${i + 1}. ${r}</div>`).join("")}
              </div>
            ` : ""}
          </div>
        `;
        await addCanvasToPdf(await renderBlockToCanvas(detailedHtml, 600));
      }

      const transcriptHeaderHtml = `
        <h2 style="font-size: 16px; font-weight: bold; margin-bottom: 12px; border-bottom: 1px solid #ddd; padding-bottom: 6px;">Расшифровка диалога</h2>
      `;
      await addCanvasToPdf(await renderBlockToCanvas(transcriptHeaderHtml, 600));

      const lines = content.split("\n");
      const speakerColors: Record<string, typeof speakerColorsPdf[0]> = {};
      let speakerColorIndex = 0;

      for (const line of lines) {
        if (!line.trim()) continue;

        const match = line.match(/^([^:]+):\s*(.*)$/);
        if (match) {
          const [, speaker, text] = match;
          
          if (!speakerColors[speaker]) {
            speakerColors[speaker] = speakerColorsPdf[speakerColorIndex % speakerColorsPdf.length];
            speakerColorIndex++;
          }

          const colors = speakerColors[speaker];
          const escapedText = text.replace(/</g, "&lt;").replace(/>/g, "&gt;");
          
          const messageHtml = `
            <div style="padding: 10px; background-color: ${colors.bg}; border-left: 4px solid ${colors.border}; border-radius: 4px; margin-bottom: 8px;">
              <div style="color: ${colors.text}; font-weight: bold; margin-bottom: 4px; font-size: 13px;">${speaker}</div>
              <div style="color: ${colors.text}; font-size: 12px; line-height: 1.4;">${escapedText}</div>
            </div>
          `;
          await addCanvasToPdf(await renderBlockToCanvas(messageHtml, 600));
        } else {
          const escapedLine = line.replace(/</g, "&lt;").replace(/>/g, "&gt;");
          const plainLineHtml = `
            <div style="padding: 6px 10px; margin-bottom: 6px; font-size: 12px; line-height: 1.4; color: #666;">
              ${escapedLine}
            </div>
          `;
          await addCanvasToPdf(await renderBlockToCanvas(plainLineHtml, 600));
        }
      }

      pdf.save(`analysis_${new Date().toISOString().split("T")[0]}.pdf`);
    } catch (error) {
      console.error("PDF export error:", error);
    }
  }, [result, content, checklistItems]);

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

          <Collapsible open={isSettingsOpen} onOpenChange={setIsSettingsOpen}>
            <Card>
              <CollapsibleTrigger asChild>
                <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Settings className="h-4 w-4" />
                    Настройка чек-листа
                    <ChevronDown className={`h-4 w-4 ml-auto transition-transform ${isSettingsOpen ? 'rotate-180' : ''}`} />
                  </CardTitle>
                  <CardDescription>
                    Настройте критерии для анализа звонков
                  </CardDescription>
                </CardHeader>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <CardContent className="space-y-4 pt-0">
                  <div className="space-y-2">
                    {checklistConfig.map((item) => (
                      <div key={item.key} className="flex items-center gap-2 p-2 rounded-lg bg-muted/50">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{item.label}</p>
                          <p className="text-xs text-muted-foreground truncate">{item.description}</p>
                        </div>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 shrink-0"
                          onClick={() => removeChecklistItem(item.key)}
                          data-testid={`remove-checklist-${item.key}`}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                  
                  <Separator />
                  
                  <div className="space-y-2">
                    <Input
                      placeholder="Название критерия"
                      value={newItemLabel}
                      onChange={(e) => setNewItemLabel(e.target.value)}
                      data-testid="new-checklist-label"
                    />
                    <Input
                      placeholder="Описание (что проверять)"
                      value={newItemDescription}
                      onChange={(e) => setNewItemDescription(e.target.value)}
                      data-testid="new-checklist-description"
                    />
                    <Button
                      onClick={addChecklistItem}
                      disabled={!newItemLabel.trim()}
                      className="w-full"
                      variant="outline"
                      data-testid="add-checklist-item"
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Добавить критерий
                    </Button>
                  </div>
                  
                  <Button
                    onClick={resetChecklistConfig}
                    variant="ghost"
                    className="w-full text-muted-foreground"
                    data-testid="reset-checklist"
                  >
                    Сбросить к стандартным
                  </Button>
                </CardContent>
              </CollapsibleContent>
            </Card>
          </Collapsible>
        </div>

        <div className="flex-1 flex flex-col gap-6 overflow-y-auto">
          {content && (
            <Card className="border-dashed shrink-0">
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
                <div className="max-h-64 overflow-y-auto pr-4">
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
              <div className="space-y-6">
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between flex-wrap gap-4">
                    <CardTitle className="text-lg flex items-center gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground font-bold text-xl leading-none">
                        {result.score}
                      </div>
                      <div>
                        <span className="text-muted-foreground text-sm font-normal">из 10 баллов</span>
                      </div>
                    </CardTitle>
                    {result.detailedAnalysis && (
                      <div className="flex gap-2 flex-wrap">
                        <Badge variant="outline" className="flex items-center gap-1">
                          <MessageCircle className="h-3 w-3" />
                          {result.detailedAnalysis.communicationStyle.split('.')[0]}
                        </Badge>
                        <Badge variant="outline" className="flex items-center gap-1">
                          <Eye className="h-3 w-3" />
                          {result.detailedAnalysis.emotionalTone.split('.')[0]}
                        </Badge>
                      </div>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                    <div className="space-y-6 overflow-hidden">
                      <p className="text-muted-foreground break-words whitespace-pre-wrap" data-testid="analysis-feedback">
                        {result.feedback}
                      </p>

                      <Separator />

                      <div>
                        <h4 className="text-sm font-semibold mb-3">Чек-лист</h4>
                    <div className="space-y-2" data-testid="analysis-checklist">
                      {checklistItems.map((item) => {
                        const itemData = result.checklist[item.key];
                        if (!itemData) return null;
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
                                <span className="text-sm flex-1 break-words">{item.label}</span>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <Badge variant={itemData.passed ? "default" : "secondary"} className="flex items-center gap-1">
                                  {itemData.passed ? (
                                    <><CheckCircle2 className="h-3 w-3" /> ОК</>
                                  ) : (
                                    <><XCircle className="h-3 w-3" /> Нет</>
                                  )}
                                </Badge>
                                <ChevronDown className={`h-4 w-4 transition-transform shrink-0 ${isExpanded ? 'rotate-180' : ''}`} />
                              </div>
                            </button>
                            {isExpanded && itemData.comment && (
                              <div className="px-3 pb-3 pt-0 border-t border-muted-foreground/10 bg-muted/30">
                                <p className="text-sm text-muted-foreground break-words whitespace-pre-wrap">{itemData.comment}</p>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <Separator />

                  <div className="grid gap-6 lg:grid-cols-2">
                    <div>
                      <h4 className="text-sm font-semibold mb-3 flex items-center gap-2 text-green-600 dark:text-green-400">
                        <TrendingUp className="h-4 w-4 shrink-0" />
                        Сильные стороны
                      </h4>
                      <ul className="space-y-2">
                        {result.strengths.map((item, i) => (
                          <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                            <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
                            <span className="break-words">{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <h4 className="text-sm font-semibold mb-3 flex items-center gap-2 text-amber-600 dark:text-amber-400">
                        <Lightbulb className="h-4 w-4 shrink-0" />
                        Что улучшить
                      </h4>
                      <ul className="space-y-2">
                        {result.improvements.map((item, i) => (
                          <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                            <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                            <span className="break-words">{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {result.detailedAnalysis && result.detailedAnalysis.keyMoments.length > 0 && (
                    <>
                      <Separator />
                      <div>
                        <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                          <Target className="h-4 w-4 text-primary" />
                          Ключевые моменты
                        </h4>
                        <ul className="space-y-2">
                          {result.detailedAnalysis.keyMoments.map((moment, i) => (
                            <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold shrink-0">{i + 1}</span>
                              <span className="break-words">{moment}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </>
                  )}

                  {result.detailedAnalysis && result.detailedAnalysis.missedOpportunities.length > 0 && (
                    <>
                      <Separator />
                      <div>
                        <h4 className="text-sm font-semibold mb-3 text-amber-600 dark:text-amber-400 flex items-center gap-2">
                          <AlertTriangle className="h-4 w-4" />
                          Упущенные возможности
                        </h4>
                        <ul className="space-y-2">
                          {result.detailedAnalysis.missedOpportunities.map((item, i) => (
                            <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                              <XCircle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                              <span className="break-words">{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </>
                  )}

                  {result.detailedAnalysis && result.detailedAnalysis.recommendations.length > 0 && (
                    <>
                      <Separator />
                      <div>
                        <h4 className="text-sm font-semibold mb-3 text-green-600 dark:text-green-400 flex items-center gap-2">
                          <Lightbulb className="h-4 w-4" />
                          Рекомендации
                        </h4>
                        <ul className="space-y-2">
                          {result.detailedAnalysis.recommendations.map((rec, i) => (
                            <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-green-500/10 text-green-600 dark:text-green-400 text-xs font-bold shrink-0">{i + 1}</span>
                              <span className="break-words">{rec}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </>
                  )}
                    </div>
                </CardContent>
              </Card>

              {isChatOpen && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2">
                      <MessageCircle className="h-5 w-5 text-primary" />
                      Задать вопрос по анализу
                    </CardTitle>
                    <CardDescription>
                      Спросите что угодно о звонке, и AI ответит на основе расшифровки
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <ScrollArea className="h-64 border rounded-lg p-4" ref={chatScrollRef}>
                      {chatMessages.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground">
                          <MessageCircle className="h-8 w-8 mb-2 opacity-50" />
                          <p className="text-sm">Задайте вопрос о звонке</p>
                          <p className="text-xs mt-1">Например: "Почему клиент возразил?" или "Что менеджер сделал хорошо?"</p>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {chatMessages.map((msg, i) => (
                            <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                              <div className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${
                                msg.role === "user" 
                                  ? "bg-primary text-primary-foreground" 
                                  : "bg-muted"
                              }`}>
                                {msg.role === "user" ? (
                                  msg.content
                                ) : (
                                  <div className="prose prose-sm dark:prose-invert max-w-none prose-p:my-1 prose-ul:my-1 prose-ol:my-1 prose-li:my-0.5 prose-headings:my-2 prose-strong:text-foreground prose-blockquote:text-muted-foreground prose-blockquote:border-l-primary">
                                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                      {msg.content}
                                    </ReactMarkdown>
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                          {chatMutation.isPending && (
                            <div className="flex justify-start">
                              <div className="bg-muted rounded-lg px-3 py-2 flex items-center gap-2">
                                <Loader2 className="h-4 w-4 animate-spin" />
                                <span className="text-sm text-muted-foreground">Думаю...</span>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </ScrollArea>
                    {!analysisMutation.data && (
                      <div className="flex items-center gap-2 text-sm text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2">
                        <AlertTriangle className="h-4 w-4 shrink-0" />
                        <span>Сначала проанализируйте звонок, чтобы задавать вопросы</span>
                      </div>
                    )}
                    <div className="flex gap-2">
                      <Input
                        placeholder={analysisMutation.data ? "Например: Почему клиент сомневался?" : "Сначала запустите анализ..."}
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        onKeyDown={handleChatKeyDown}
                        disabled={chatMutation.isPending || !analysisMutation.data}
                        data-testid="analysis-chat-input"
                      />
                      <Button
                        onClick={handleSendChat}
                        disabled={!chatInput.trim() || chatMutation.isPending || !analysisMutation.data}
                        size="icon"
                        data-testid="send-chat-button"
                      >
                        <Send className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}

              <div className="flex justify-end gap-3">
                {!isChatOpen && (
                  <Button
                    onClick={() => setIsChatOpen(true)}
                    variant="outline"
                    className="gap-2"
                    data-testid="open-chat-button"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Задать вопрос по анализу
                  </Button>
                )}
                <Button
                  onClick={exportToPdf}
                  size="lg"
                  variant="outline"
                  className="gap-2 bg-[#ed1f5d] text-[#ffffff]"
                  data-testid="export-pdf-button"
                  title="Экспортировать анализ в PDF"
                >
                  <Download className="h-4 w-4" />
                  Скачать анализ в PDF
                </Button>
              </div>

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
