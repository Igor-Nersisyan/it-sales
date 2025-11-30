import { useState, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { 
  FileText, 
  Loader2, 
  Building2, 
  Monitor, 
  Server, 
  AlertCircle,
  CheckCircle2,
  Copy,
  Check,
  Sparkles,
  Maximize2,
  X,
  Download,
  TrendingUp
} from "lucide-react";
import { proposalRequestSchema, type ProposalRequest, type ProposalResult } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";

export default function Proposals() {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const [computerUnknown, setComputerUnknown] = useState(false);
  const [serverUnknown, setServerUnknown] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const pdfContentRef = useRef<HTMLDivElement>(null);

  const form = useForm<ProposalRequest>({
    resolver: zodResolver(proposalRequestSchema),
    defaultValues: {
      companyName: "",
      computerCount: 10,
      serverCount: 1,
      painPoints: "",
      mustMention: "",
    },
  });

  const proposalMutation = useMutation({
    mutationFn: async (data: ProposalRequest) => {
      const response = await apiRequest("POST", "/api/generate-proposal", data);
      return await response.json() as ProposalResult;
    },
  });

  const onSubmit = (data: ProposalRequest) => {
    proposalMutation.mutate(data);
  };

  const result = proposalMutation.data;

  const copyToClipboard = () => {
    if (!result) return;
    
    const text = `
${result.title}

${result.introduction}

АНАЛИЗ СИТУАЦИИ
${result.problemAnalysis}

НАШЕ РЕШЕНИЕ
${result.solution}

СТОИМОСТЬ
${result.pricing}

ВАШИ ВЫГОДЫ:
${result.benefits.map((b, i) => `${i + 1}. ${b}`).join("\n")}

${result.conclusion}
    `.trim();

    navigator.clipboard.writeText(text);
    setCopied(true);
    toast({
      title: "Скопировано",
      description: "КП скопировано в буфер обмена",
    });
    setTimeout(() => setCopied(false), 2000);
  };

  const exportToPdf = async () => {
    if (!result || !pdfContentRef.current) return;
    
    try {
      setIsExporting(true);
      
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });
      
      const pageWidth = 210;
      const pageHeight = 297;
      const margin = 15;
      const contentWidth = pageWidth - margin * 2;
      const maxContentHeight = pageHeight - margin * 2;
      
      let currentY = margin;
      
      const sections = pdfContentRef.current.querySelectorAll('[data-pdf-section]');
      
      for (let i = 0; i < sections.length; i++) {
        const section = sections[i] as HTMLElement;
        
        const canvas = await html2canvas(section, {
          scale: 2,
          backgroundColor: "#ffffff",
          logging: false,
        });
        
        const imgData = canvas.toDataURL("image/png");
        const imgWidth = contentWidth;
        const imgHeight = (canvas.height * imgWidth) / canvas.width;
        
        if (currentY + imgHeight > pageHeight - margin && currentY > margin) {
          pdf.addPage();
          currentY = margin;
        }
        
        if (imgHeight > maxContentHeight) {
          let remainingHeight = imgHeight;
          let sourceY = 0;
          
          while (remainingHeight > 0) {
            const availableHeight = currentY === margin ? maxContentHeight : pageHeight - margin - currentY;
            const heightToDraw = Math.min(remainingHeight, availableHeight);
            
            const tempCanvas = document.createElement('canvas');
            const tempCtx = tempCanvas.getContext('2d');
            const sourceHeightPx = (heightToDraw / imgHeight) * canvas.height;
            const sourceYPx = (sourceY / imgHeight) * canvas.height;
            
            tempCanvas.width = canvas.width;
            tempCanvas.height = sourceHeightPx;
            
            if (tempCtx) {
              tempCtx.drawImage(
                canvas,
                0, sourceYPx,
                canvas.width, sourceHeightPx,
                0, 0,
                canvas.width, sourceHeightPx
              );
              
              const tempImgData = tempCanvas.toDataURL("image/png");
              pdf.addImage(tempImgData, "PNG", margin, currentY, imgWidth, heightToDraw);
            }
            
            remainingHeight -= heightToDraw;
            sourceY += heightToDraw;
            currentY += heightToDraw;
            
            if (remainingHeight > 0) {
              pdf.addPage();
              currentY = margin;
            }
          }
        } else {
          pdf.addImage(imgData, "PNG", margin, currentY, imgWidth, imgHeight);
          currentY += imgHeight + 8;
        }
      }
      
      const fileName = `КП_${result.title.replace(/[^а-яА-Я0-9]/g, "_")}_${new Date().toLocaleDateString().replace(/\//g, "-")}.pdf`;
      pdf.save(fileName);
      
      toast({
        title: "Скачано",
        description: "КП скачано в PDF",
      });
    } catch (error) {
      toast({
        title: "Ошибка",
        description: "Не удалось экспортировать в PDF",
        variant: "destructive",
      });
    } finally {
      setIsExporting(false);
    }
  };

  if (isFullscreen && result) {
    return (
      <div className="fixed inset-0 bg-background z-50 flex flex-col">
        <div className="flex items-center justify-center p-4 border-b">
          <div className="flex items-center justify-between w-full max-w-4xl">
            <h2 className="text-xl font-semibold">{result.title}</h2>
            <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={exportToPdf}
              disabled={isExporting}
              data-testid="export-pdf-button-fullscreen"
            >
              {isExporting ? (
                <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Экспортируем</>
              ) : (
                <><Download className="h-4 w-4 mr-2" /> Скачать PDF</>
              )}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={copyToClipboard}
              data-testid="copy-proposal-button-fullscreen"
            >
              {copied ? (
                <><Check className="h-4 w-4 mr-2" /> Скопировано</>
              ) : (
                <><Copy className="h-4 w-4 mr-2" /> Копировать</>
              )}
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={() => setIsFullscreen(false)}
              data-testid="button-exit-fullscreen"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          </div>
        </div>
        <div className="flex-1 overflow-auto flex justify-center bg-background">
          <div className="p-8 max-w-4xl w-full">
            <ScrollArea className="h-full pr-4">
              <div className="space-y-8" data-testid="proposal-content-fullscreen">
                {/* Introduction */}
                <div className="border-l-4 border-l-primary pl-6 py-2">
                  <p className="text-foreground leading-relaxed text-lg">
                    {result.introduction}
                  </p>
                </div>

                {/* Problem Analysis Section */}
                <div className="bg-gradient-to-r from-red-50 to-red-50/0 dark:from-red-950/20 dark:to-red-950/0 p-6 rounded-lg border border-red-200/50 dark:border-red-900/30">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="p-2 bg-red-100 dark:bg-red-900/40 rounded-lg flex items-center justify-center">
                      <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400" />
                    </div>
                    <h3 className="font-bold text-xl text-foreground m-0">Анализ ситуации</h3>
                  </div>
                  <p className="text-foreground leading-relaxed text-base">
                    {result.problemAnalysis}
                  </p>
                </div>

                {/* Solution Section */}
                <div className="bg-gradient-to-r from-blue-50 to-blue-50/0 dark:from-blue-950/20 dark:to-blue-950/0 p-6 rounded-lg border border-blue-200/50 dark:border-blue-900/30">
                  <div style={{display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px'}}>
                    <div style={{display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', backgroundColor: 'rgb(219, 234, 254)', borderRadius: '8px', flexShrink: 0}}>
                      <TrendingUp className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                    </div>
                    <h3 style={{fontWeight: 'bold', fontSize: '20px', margin: 0, display: 'flex', alignItems: 'center', height: '32px'}}>Наше решение</h3>
                  </div>
                  <p className="text-foreground leading-relaxed text-base">
                    {result.solution}
                  </p>
                </div>

                {/* Pricing Section */}
                <div className="bg-gradient-to-r from-green-50 to-green-50/0 dark:from-green-950/20 dark:to-green-950/0 p-6 rounded-lg border border-green-200/50 dark:border-green-900/30">
                  <div style={{display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px'}}>
                    <div style={{display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', backgroundColor: 'rgb(220, 252, 231)', borderRadius: '8px', flexShrink: 0}}>
                      <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
                    </div>
                    <h3 style={{fontWeight: 'bold', fontSize: '20px', margin: 0, display: 'flex', alignItems: 'center', height: '32px'}}>Стоимость</h3>
                  </div>
                  <p className="text-foreground leading-relaxed font-medium text-base">
                    {result.pricing}
                  </p>
                </div>

                {/* Benefits Section */}
                <div>
                  <div style={{display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px'}}>
                    <div style={{display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', backgroundColor: 'rgba(var(--primary), 0.1)', borderRadius: '8px', flexShrink: 0}}>
                      <Sparkles className="h-5 w-5 text-primary" />
                    </div>
                    <h3 style={{fontWeight: 'bold', fontSize: '20px', margin: 0, display: 'flex', alignItems: 'center', height: '32px'}}>Ваши выгоды</h3>
                  </div>
                  <div className="grid gap-4">
                    {result.benefits.map((benefit, index) => (
                      <div key={index} className="flex items-center gap-4 p-4 rounded-lg bg-accent/50 dark:bg-accent/10 border border-accent/30">
                        <div style={{display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px', borderRadius: '50%', backgroundColor: 'var(--primary)', color: 'var(--primary-foreground)', fontWeight: 'bold', fontSize: '16px', flexShrink: 0}}>
                          {index + 1}
                        </div>
                        <p className="text-foreground leading-relaxed text-base">{benefit}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Conclusion */}
                <div className="border-l-4 border-l-primary bg-primary/5 dark:bg-primary/10 p-6 rounded-lg">
                  <p className="text-foreground leading-relaxed font-medium italic text-base">
                    "{result.conclusion}"
                  </p>
                </div>
              </div>
            </ScrollArea>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight" data-testid="page-title">
          Создание КП для IT-услуг
        </h1>
        <p className="text-muted-foreground mt-2">
          Сгенерируйте персонализированное коммерческое предложение за секунды
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Данные клиента</CardTitle>
              <CardDescription>
                Заполните информацию о потенциальном клиенте
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                  <FormField
                    control={form.control}
                    name="companyName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="flex items-center gap-2">
                          <Building2 className="h-4 w-4" />
                          Название компании
                        </FormLabel>
                        <FormControl>
                          <Input 
                            placeholder='ООО "Ромашка"' 
                            {...field} 
                            data-testid="input-company-name"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="computerCount"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center gap-2">
                            <Monitor className="h-4 w-4" />
                            Компьютеры
                          </FormLabel>
                          <FormControl>
                            <div className="flex gap-2">
                              {computerUnknown ? (
                                <div className="flex-1 flex items-center px-3 bg-muted rounded-md text-sm">
                                  Неизвестно
                                </div>
                              ) : (
                                <Input
                                  type="number"
                                  min={1}
                                  {...field}
                                  value={typeof field.value === "number" ? field.value : ""}
                                  onChange={(e) => field.onChange(parseInt(e.target.value) || 1)}
                                  data-testid="input-computer-count"
                                />
                              )}
                              <Button
                                type="button"
                                variant={computerUnknown ? "default" : "outline"}
                                size="sm"
                                onClick={() => {
                                  setComputerUnknown(!computerUnknown);
                                  field.onChange(computerUnknown ? 10 : "unknown");
                                }}
                                data-testid="toggle-computer-unknown"
                              >
                                ?
                              </Button>
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="serverCount"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center gap-2">
                            <Server className="h-4 w-4" />
                            Серверы
                          </FormLabel>
                          <FormControl>
                            <div className="flex gap-2">
                              {serverUnknown ? (
                                <div className="flex-1 flex items-center px-3 bg-muted rounded-md text-sm">
                                  Неизвестно
                                </div>
                              ) : (
                                <Input
                                  type="number"
                                  min={0}
                                  {...field}
                                  value={typeof field.value === "number" ? field.value : ""}
                                  onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                                  data-testid="input-server-count"
                                />
                              )}
                              <Button
                                type="button"
                                variant={serverUnknown ? "default" : "outline"}
                                size="sm"
                                onClick={() => {
                                  setServerUnknown(!serverUnknown);
                                  field.onChange(serverUnknown ? 1 : "unknown");
                                }}
                                data-testid="toggle-server-unknown"
                              >
                                ?
                              </Button>
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="painPoints"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="flex items-center gap-2">
                          <AlertCircle className="h-4 w-4" />
                          Основные боли клиента
                        </FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Опишите текущие проблемы клиента с IT...&#10;&#10;Например: частые сбои 1С, медленный интернет, нет бэкапов данных"
                            className="min-h-32 resize-none"
                            {...field}
                            data-testid="input-pain-points"
                          />
                        </FormControl>
                        <FormDescription>
                          Чем подробнее, тем лучше будет КП
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="mustMention"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="flex items-center gap-2">
                          <Sparkles className="h-4 w-4" />
                          Что обязательно упомянуть
                        </FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Перечислите, что важно включить в КП...&#10;&#10;Например: наши преимущества, условия обслуживания, гарантии, SLA"
                            className="min-h-24 resize-none"
                            {...field}
                            data-testid="input-must-mention"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <Button
                    type="submit"
                    disabled={proposalMutation.isPending}
                    className="w-full h-12"
                    data-testid="generate-proposal-button"
                  >
                    {proposalMutation.isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Генерируем КП...
                      </>
                    ) : (
                      <>
                        <Sparkles className="mr-2 h-4 w-4" />
                        Сгенерировать КП
                      </>
                    )}
                  </Button>
                </form>
              </Form>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-3">
          {proposalMutation.isPending && (
            <Card>
              <CardContent className="p-12">
                <div className="flex flex-col items-center gap-4">
                  <Loader2 className="h-10 w-10 animate-spin text-primary" />
                  <div className="text-center">
                    <p className="font-medium">Генерируем коммерческое предложение</p>
                    <p className="text-sm text-muted-foreground">Это займёт несколько секунд...</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {proposalMutation.isError && (
            <Card className="border-destructive">
              <CardContent className="p-6">
                <div className="flex items-center gap-3 text-destructive">
                  <AlertCircle className="h-5 w-5" />
                  <p>Ошибка при генерации. Попробуйте ещё раз.</p>
                </div>
              </CardContent>
            </Card>
          )}

          {result && (
            <Card>
              <CardHeader className="flex flex-row items-start justify-between gap-4">
                <div>
                  <CardTitle className="text-xl" data-testid="proposal-title">
                    {result.title}
                  </CardTitle>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={exportToPdf}
                    disabled={isExporting}
                    data-testid="export-pdf-button"
                  >
                    {isExporting ? (
                      <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Экспортируем</>
                    ) : (
                      <><Download className="h-4 w-4 mr-2" /> Скачать PDF</>
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsFullscreen(true)}
                    data-testid="button-fullscreen"
                  >
                    <Maximize2 className="h-4 w-4 mr-2" />
                    На весь экран
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={copyToClipboard}
                    data-testid="copy-proposal-button"
                  >
                    {copied ? (
                      <><Check className="h-4 w-4 mr-2" /> Скопировано</>
                    ) : (
                      <><Copy className="h-4 w-4 mr-2" /> Копировать</>
                    )}
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[600px] pr-4">
                  <div className="space-y-8 pr-4 pl-2" data-testid="proposal-content" ref={pdfContentRef}>
                    {/* Title */}
                    <div data-pdf-section className="pb-2">
                      <h1 style={{fontSize: '24px', fontWeight: 'bold', color: 'var(--foreground)', margin: 0}}>
                        {result.title}
                      </h1>
                    </div>

                    {/* Introduction */}
                    <div data-pdf-section className="border-l-4 border-l-primary pl-6 py-2">
                      <p className="text-foreground leading-relaxed text-base">
                        {result.introduction}
                      </p>
                    </div>

                    {/* Problem Analysis Section */}
                    <div data-pdf-section className="bg-gradient-to-r from-red-50 to-red-50/0 dark:from-red-950/20 dark:to-red-950/0 p-6 rounded-lg border border-red-200/50 dark:border-red-900/30">
                      <div style={{display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px'}}>
                        <div style={{display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', backgroundColor: 'rgb(254, 226, 226)', borderRadius: '8px', flexShrink: 0}}>
                          <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400" />
                        </div>
                        <h3 style={{fontWeight: 'bold', fontSize: '18px', margin: 0, display: 'flex', alignItems: 'center', height: '32px'}}>Анализ ситуации</h3>
                      </div>
                      <p className="text-foreground leading-relaxed">
                        {result.problemAnalysis}
                      </p>
                    </div>

                    {/* Solution Section */}
                    <div data-pdf-section className="bg-gradient-to-r from-blue-50 to-blue-50/0 dark:from-blue-950/20 dark:to-blue-950/0 p-6 rounded-lg border border-blue-200/50 dark:border-blue-900/30">
                      <div style={{display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px'}}>
                        <div style={{display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', backgroundColor: 'rgb(219, 234, 254)', borderRadius: '8px', flexShrink: 0}}>
                          <TrendingUp className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                        </div>
                        <h3 style={{fontWeight: 'bold', fontSize: '18px', margin: 0, display: 'flex', alignItems: 'center', height: '32px'}}>Наше решение</h3>
                      </div>
                      <p className="text-foreground leading-relaxed">
                        {result.solution}
                      </p>
                    </div>

                    {/* Pricing Section */}
                    <div data-pdf-section className="bg-gradient-to-r from-green-50 to-green-50/0 dark:from-green-950/20 dark:to-green-950/0 p-6 rounded-lg border border-green-200/50 dark:border-green-900/30">
                      <div style={{display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px'}}>
                        <div style={{display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', backgroundColor: 'rgb(220, 252, 231)', borderRadius: '8px', flexShrink: 0}}>
                          <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
                        </div>
                        <h3 style={{fontWeight: 'bold', fontSize: '18px', margin: 0, display: 'flex', alignItems: 'center', height: '32px'}}>Стоимость</h3>
                      </div>
                      <p className="text-foreground leading-relaxed font-medium">
                        {result.pricing}
                      </p>
                    </div>

                    {/* Benefits Section */}
                    <div data-pdf-section>
                      <div style={{display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px'}}>
                        <div style={{display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', backgroundColor: 'rgba(var(--primary), 0.1)', borderRadius: '8px', flexShrink: 0}}>
                          <Sparkles className="h-5 w-5 text-primary" />
                        </div>
                        <h3 style={{fontWeight: 'bold', fontSize: '18px', margin: 0, display: 'flex', alignItems: 'center', height: '32px'}}>Ваши выгоды</h3>
                      </div>
                      <div className="grid gap-4">
                        {result.benefits.map((benefit, index) => (
                          <div key={index} className="flex items-center gap-4 p-4 rounded-lg bg-accent/50 dark:bg-accent/10 hover:bg-accent/70 dark:hover:bg-accent/20 transition-colors">
                            <div style={{display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', borderRadius: '50%', backgroundColor: 'var(--primary)', color: 'var(--primary-foreground)', fontWeight: 'bold', fontSize: '14px', flexShrink: 0}}>
                              {index + 1}
                            </div>
                            <p className="text-foreground leading-relaxed">{benefit}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Conclusion */}
                    <div data-pdf-section className="border-l-4 border-l-primary bg-primary/5 dark:bg-primary/10 p-6 rounded-lg">
                      <p className="text-foreground leading-relaxed font-medium italic">
                        "{result.conclusion}"
                      </p>
                    </div>
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          )}

          {!result && !proposalMutation.isPending && !proposalMutation.isError && (
            <Card className="border-dashed h-full min-h-[400px]">
              <CardContent className="h-full flex items-center justify-center p-12">
                <div className="flex flex-col items-center gap-3 text-center">
                  <div className="p-4 rounded-full bg-muted">
                    <FileText className="h-8 w-8 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="font-medium text-lg">Коммерческое предложение</p>
                    <p className="text-sm text-muted-foreground max-w-sm">
                      Заполните данные о клиенте слева и нажмите кнопку для генерации персонализированного КП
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
