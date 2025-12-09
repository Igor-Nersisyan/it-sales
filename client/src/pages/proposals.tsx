import { useState, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
  TrendingUp,
  Users,
  Briefcase,
  Target,
  Wallet,
  Plus,
  Trash2,
  Database
} from "lucide-react";
import { proposalRequestSchema, type ProposalRequest, type ProposalResult } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";

export default function Proposals() {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const [staffUnknown, setStaffUnknown] = useState(false);
  const [computerUnknown, setComputerUnknown] = useState(false);
  const [serverUnknown, setServerUnknown] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [newPainPoint, setNewPainPoint] = useState("");
  const [painPointsList, setPainPointsList] = useState<string[]>([]);
  const pdfContentRef = useRef<HTMLDivElement>(null);

  const form = useForm<ProposalRequest>({
    resolver: zodResolver(proposalRequestSchema),
    defaultValues: {
      companyName: "",
      industry: "",
      staffCount: 25,
      computerCount: 28,
      serverCount: 2,
      has1C: true,
      crmUsed: "нет",
      painPoints: [],
      desiredBudget: "",
      keyGoal: "",
    },
  });

  const addPainPoint = () => {
    const trimmed = newPainPoint.trim();
    if (trimmed) {
      const updated = [...painPointsList, trimmed];
      setPainPointsList(updated);
      form.setValue("painPoints", updated, { shouldValidate: true });
      setNewPainPoint("");
    }
  };

  const removePainPoint = (index: number) => {
    const updated = painPointsList.filter((_, i) => i !== index);
    setPainPointsList(updated);
    form.setValue("painPoints", updated, { shouldValidate: true });
  };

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
${result.slide1_title}
${result.slide1_subtitle}

ГЛАВНАЯ ВЫГОДА
${result.slide2_main_benefit}

РАСЧЁТ ЭКОНОМИИ
${result.slide2_savings_calculation}

АНАЛИЗ ПРОБЛЕМ
${result.slide3_pain_analysis.map((p, i) => `${i + 1}. ${p}`).join("\n")}

РЕКОМЕНДУЕМЫЙ ПАКЕТ: ${result.slide4_recommended_package}
${result.slide4_package_reason}

СТОИМОСТЬ
${result.slide4_monthly_cost} в месяц
${result.slide4_yearly_cost} в год
${result.slide4_crm_options ? `CRM: ${result.slide4_crm_options}` : ""}

ЭТАПЫ ВНЕДРЕНИЯ
${result.slide5_steps.map((s, i) => `${i + 1}. ${s}`).join("\n")}

БОНУСЫ
${result.slide6_bonuses.map((b, i) => `• ${b}`).join("\n")}

ГАРАНТИИ
${result.slide6_guarantees.map((g, i) => `• ${g}`).join("\n")}

${result.slide7_cta}

СЛЕДУЮЩИЕ ШАГИ
${result.slide7_next_steps.map((s, i) => `${i + 1}. ${s}`).join("\n")}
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
      
      const fileName = `КП_${result.slide1_title.replace(/[^а-яА-Я0-9]/g, "_")}_${new Date().toLocaleDateString().replace(/\//g, "-")}.pdf`;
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
          <div className="flex items-center justify-between w-full max-w-4xl gap-4">
            <h2 className="text-xl font-semibold">{result.slide1_title}</h2>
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
                <div className="border-l-4 border-l-primary pl-6 py-2">
                  <p className="text-foreground leading-relaxed text-lg">
                    {result.slide1_subtitle}
                  </p>
                </div>

                <div className="bg-gradient-to-r from-blue-50 to-blue-50/0 dark:from-blue-950/20 dark:to-blue-950/0 p-6 rounded-lg border border-blue-200/50 dark:border-blue-900/30">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="p-2 bg-blue-100 dark:bg-blue-900/40 rounded-lg flex items-center justify-center">
                      <TrendingUp className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                    </div>
                    <h3 className="font-bold text-xl text-foreground m-0">Главная выгода</h3>
                  </div>
                  <p className="text-foreground leading-relaxed text-base mb-4">
                    {result.slide2_main_benefit}
                  </p>
                  <div className="bg-blue-100/50 dark:bg-blue-900/20 p-4 rounded-lg">
                    <p className="text-foreground text-sm font-medium">{result.slide2_savings_calculation}</p>
                  </div>
                </div>

                <div className="bg-gradient-to-r from-red-50 to-red-50/0 dark:from-red-950/20 dark:to-red-950/0 p-6 rounded-lg border border-red-200/50 dark:border-red-900/30">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="p-2 bg-red-100 dark:bg-red-900/40 rounded-lg flex items-center justify-center">
                      <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400" />
                    </div>
                    <h3 className="font-bold text-xl text-foreground m-0">Анализ проблем</h3>
                  </div>
                  <div className="space-y-2">
                    {result.slide3_pain_analysis.map((pain, index) => (
                      <div key={index} className="flex items-start gap-3">
                        <Badge variant="outline" className="shrink-0 mt-0.5">{index + 1}</Badge>
                        <p className="text-foreground">{pain}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-gradient-to-r from-green-50 to-green-50/0 dark:from-green-950/20 dark:to-green-950/0 p-6 rounded-lg border border-green-200/50 dark:border-green-900/30">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="p-2 bg-green-100 dark:bg-green-900/40 rounded-lg flex items-center justify-center">
                      <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
                    </div>
                    <h3 className="font-bold text-xl text-foreground m-0">{result.slide4_recommended_package}</h3>
                  </div>
                  <p className="text-foreground leading-relaxed text-base mb-4">
                    {result.slide4_package_reason}
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div className="bg-green-100/50 dark:bg-green-900/20 p-4 rounded-lg">
                      <p className="text-sm text-muted-foreground">В месяц</p>
                      <p className="text-lg font-bold text-foreground">{result.slide4_monthly_cost}</p>
                    </div>
                    <div className="bg-green-100/50 dark:bg-green-900/20 p-4 rounded-lg">
                      <p className="text-sm text-muted-foreground">В год</p>
                      <p className="text-lg font-bold text-foreground">{result.slide4_yearly_cost}</p>
                    </div>
                  </div>
                  {result.slide4_crm_options && (
                    <div className="mt-4 p-3 bg-green-100/30 dark:bg-green-900/10 rounded-lg">
                      <p className="text-sm text-foreground"><strong>CRM:</strong> {result.slide4_crm_options}</p>
                    </div>
                  )}
                </div>

                <div className="p-6 rounded-lg border">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="p-2 bg-primary/10 rounded-lg flex items-center justify-center">
                      <Target className="h-5 w-5 text-primary" />
                    </div>
                    <h3 className="font-bold text-xl text-foreground m-0">Этапы внедрения</h3>
                  </div>
                  <div className="space-y-3">
                    {result.slide5_steps.map((step, index) => (
                      <div key={index} className="flex items-center gap-4 p-3 rounded-lg bg-accent/30">
                        <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold text-sm shrink-0">
                          {index + 1}
                        </div>
                        <p className="text-foreground">{step}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid gap-6 sm:grid-cols-2">
                  <div className="p-6 rounded-lg border bg-gradient-to-r from-purple-50 to-purple-50/0 dark:from-purple-950/20 dark:to-purple-950/0 border-purple-200/50 dark:border-purple-900/30">
                    <div className="flex items-center gap-3 mb-4">
                      <Sparkles className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                      <h3 className="font-bold text-lg text-foreground m-0">Бонусы</h3>
                    </div>
                    <div className="space-y-2">
                      {result.slide6_bonuses.map((bonus, index) => (
                        <div key={index} className="flex items-start gap-2">
                          <CheckCircle2 className="h-4 w-4 text-purple-600 dark:text-purple-400 mt-0.5 shrink-0" />
                          <p className="text-foreground text-sm">{bonus}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="p-6 rounded-lg border bg-gradient-to-r from-amber-50 to-amber-50/0 dark:from-amber-950/20 dark:to-amber-950/0 border-amber-200/50 dark:border-amber-900/30">
                    <div className="flex items-center gap-3 mb-4">
                      <CheckCircle2 className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                      <h3 className="font-bold text-lg text-foreground m-0">Гарантии</h3>
                    </div>
                    <div className="space-y-2">
                      {result.slide6_guarantees.map((guarantee, index) => (
                        <div key={index} className="flex items-start gap-2">
                          <CheckCircle2 className="h-4 w-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                          <p className="text-foreground text-sm">{guarantee}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="border-l-4 border-l-primary bg-primary/5 dark:bg-primary/10 p-6 rounded-lg">
                  <p className="text-foreground leading-relaxed font-bold text-lg mb-4">
                    {result.slide7_cta}
                  </p>
                  <div className="space-y-2">
                    {result.slide7_next_steps.map((step, index) => (
                      <div key={index} className="flex items-center gap-2">
                        <Badge variant="secondary" className="shrink-0">{index + 1}</Badge>
                        <p className="text-foreground">{step}</p>
                      </div>
                    ))}
                  </div>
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
                            placeholder='ООО "Рога и копыта"' 
                            {...field} 
                            data-testid="input-company-name"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="industry"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="flex items-center gap-2">
                          <Briefcase className="h-4 w-4" />
                          Отрасль
                        </FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="оптовая торговля, производство, услуги..." 
                            {...field} 
                            data-testid="input-industry"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid gap-4 sm:grid-cols-3">
                    <FormField
                      control={form.control}
                      name="staffCount"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center gap-2">
                            <Users className="h-4 w-4" />
                            Сотрудники
                          </FormLabel>
                          <FormControl>
                            <div className="flex gap-2">
                              {staffUnknown ? (
                                <div className="flex-1 flex items-center px-3 bg-muted rounded-md text-sm">
                                  ?
                                </div>
                              ) : (
                                <Input
                                  type="number"
                                  min={1}
                                  {...field}
                                  value={typeof field.value === "number" ? field.value : ""}
                                  onChange={(e) => field.onChange(parseInt(e.target.value) || 1)}
                                  data-testid="input-staff-count"
                                />
                              )}
                              <Button
                                type="button"
                                variant={staffUnknown ? "default" : "outline"}
                                size="sm"
                                onClick={() => {
                                  setStaffUnknown(!staffUnknown);
                                  field.onChange(staffUnknown ? 25 : "unknown");
                                }}
                                data-testid="toggle-staff-unknown"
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
                      name="computerCount"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center gap-2">
                            <Monitor className="h-4 w-4" />
                            ПК
                          </FormLabel>
                          <FormControl>
                            <div className="flex gap-2">
                              {computerUnknown ? (
                                <div className="flex-1 flex items-center px-3 bg-muted rounded-md text-sm">
                                  ?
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
                                  field.onChange(computerUnknown ? 28 : "unknown");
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
                                  ?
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
                                  field.onChange(serverUnknown ? 2 : "unknown");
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
                    name="has1C"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                        <div className="space-y-0.5">
                          <FormLabel className="text-base">Используют 1С</FormLabel>
                          <FormDescription>
                            Клиент работает с 1С:Предприятие
                          </FormDescription>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            data-testid="switch-has-1c"
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="crmUsed"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="flex items-center gap-2">
                          <Database className="h-4 w-4" />
                          CRM-система
                        </FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-crm">
                              <SelectValue placeholder="Выберите CRM" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="нет">Не используют CRM</SelectItem>
                            <SelectItem value="bitrix24">Битрикс24</SelectItem>
                            <SelectItem value="amocrm">amoCRM</SelectItem>
                            <SelectItem value="мегаплан">Мегаплан</SelectItem>
                            <SelectItem value="другое">Другая CRM</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormDescription>
                          Какую CRM-систему использует клиент
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="painPoints"
                    render={() => (
                      <FormItem>
                        <FormLabel className="flex items-center gap-2">
                          <AlertCircle className="h-4 w-4" />
                          IT-проблемы клиента
                        </FormLabel>
                        <div className="space-y-3">
                          <div className="flex gap-2">
                            <Input
                              placeholder="медленный интернет, 1С тормозит..."
                              value={newPainPoint}
                              onChange={(e) => setNewPainPoint(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  addPainPoint();
                                }
                              }}
                              data-testid="input-new-pain-point"
                            />
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              onClick={addPainPoint}
                              data-testid="button-add-pain-point"
                            >
                              <Plus className="h-4 w-4" />
                            </Button>
                          </div>
                          {painPointsList.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              {painPointsList.map((point, index) => (
                                <Badge 
                                  key={index} 
                                  variant="secondary"
                                  className="flex items-center gap-1 pr-1"
                                >
                                  {point}
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="h-4 w-4 p-0 hover:bg-transparent"
                                    onClick={() => removePainPoint(index)}
                                    data-testid={`button-remove-pain-point-${index}`}
                                  >
                                    <X className="h-3 w-3" />
                                  </Button>
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>
                        <FormDescription>
                          Добавьте проблемы по одной, нажимая Enter или +
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="desiredBudget"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="flex items-center gap-2">
                          <Wallet className="h-4 w-4" />
                          Желаемый бюджет
                        </FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="не указан, до 50 000 руб/мес..." 
                            {...field} 
                            data-testid="input-budget"
                          />
                        </FormControl>
                        <FormDescription>
                          Оставьте пустым, если неизвестно
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="keyGoal"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="flex items-center gap-2">
                          <Target className="h-4 w-4" />
                          Ключевая цель клиента
                        </FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="стабильность, чтобы не было простоев" 
                            {...field} 
                            data-testid="input-key-goal"
                          />
                        </FormControl>
                        <FormDescription>
                          Что главное для клиента?
                        </FormDescription>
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
                  <div>
                    <p className="font-medium">Ошибка генерации</p>
                    <p className="text-sm">Не удалось создать КП. Попробуйте ещё раз.</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {result && !proposalMutation.isPending && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 flex-wrap">
                <div>
                  <CardTitle className="text-xl" data-testid="proposal-title">
                    {result.slide1_title}
                  </CardTitle>
                  <CardDescription>
                    {result.slide1_subtitle}
                  </CardDescription>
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
                      <><Download className="h-4 w-4 mr-2" /> PDF</>
                    )}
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
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setIsFullscreen(true)}
                    data-testid="button-fullscreen"
                  >
                    <Maximize2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardHeader>
              <Separator />
              <CardContent className="p-6">
                <ScrollArea className="h-[600px] pr-4">
                  <div ref={pdfContentRef} className="space-y-6" data-testid="proposal-content">
                    <div data-pdf-section className="bg-white dark:bg-background p-4 rounded-lg border">
                      <div className="flex items-center gap-2 mb-3">
                        <span className="inline-flex shrink-0" style={{ verticalAlign: 'middle' }}>
                          <TrendingUp className="h-5 w-5 text-blue-500" />
                        </span>
                        <h3 className="font-semibold text-lg leading-none">Главная выгода</h3>
                      </div>
                      <p className="text-muted-foreground leading-relaxed mb-3">
                        {result.slide2_main_benefit}
                      </p>
                      <div className="bg-blue-50 dark:bg-blue-950/20 p-3 rounded-lg">
                        <p className="text-sm font-medium text-foreground">{result.slide2_savings_calculation}</p>
                      </div>
                    </div>

                    <div data-pdf-section className="bg-white dark:bg-background p-4 rounded-lg border">
                      <div className="flex items-center gap-2 mb-3">
                        <span className="inline-flex shrink-0" style={{ verticalAlign: 'middle' }}>
                          <AlertCircle className="h-5 w-5 text-red-500" />
                        </span>
                        <h3 className="font-semibold text-lg leading-none">Анализ проблем</h3>
                      </div>
                      <div className="space-y-2">
                        {result.slide3_pain_analysis.map((pain, index) => (
                          <div key={index} className="flex items-start gap-3">
                            <Badge variant="outline" className="shrink-0 mt-0.5">{index + 1}</Badge>
                            <p className="text-muted-foreground">{pain}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div data-pdf-section className="bg-white dark:bg-background p-4 rounded-lg border">
                      <div className="flex items-center gap-2 mb-3">
                        <span className="inline-flex shrink-0" style={{ verticalAlign: 'middle' }}>
                          <CheckCircle2 className="h-5 w-5 text-green-500" />
                        </span>
                        <h3 className="font-semibold text-lg leading-none">{result.slide4_recommended_package}</h3>
                      </div>
                      <p className="text-muted-foreground leading-relaxed mb-3">
                        {result.slide4_package_reason}
                      </p>
                      <div className="grid gap-2 sm:grid-cols-2 mb-3">
                        <div className="bg-green-50 dark:bg-green-950/20 p-3 rounded-lg">
                          <p className="text-xs text-muted-foreground">В месяц</p>
                          <p className="font-bold text-foreground">{result.slide4_monthly_cost}</p>
                        </div>
                        <div className="bg-green-50 dark:bg-green-950/20 p-3 rounded-lg">
                          <p className="text-xs text-muted-foreground">В год</p>
                          <p className="font-bold text-foreground">{result.slide4_yearly_cost}</p>
                        </div>
                      </div>
                      {result.slide4_crm_options && (
                        <div className="bg-green-50/50 dark:bg-green-950/10 p-2 rounded-lg">
                          <p className="text-sm text-muted-foreground"><strong>CRM:</strong> {result.slide4_crm_options}</p>
                        </div>
                      )}
                    </div>

                    <div data-pdf-section className="bg-white dark:bg-background p-4 rounded-lg border">
                      <div className="flex items-center gap-2 mb-3">
                        <span className="inline-flex shrink-0" style={{ verticalAlign: 'middle' }}>
                          <Target className="h-5 w-5 text-primary" />
                        </span>
                        <h3 className="font-semibold text-lg leading-none">Этапы внедрения</h3>
                      </div>
                      <div className="space-y-2">
                        {result.slide5_steps.map((step, index) => (
                          <div key={index} className="flex items-center gap-3 p-2 rounded-lg bg-accent/30">
                            <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground inline-flex items-center justify-center font-bold text-xs shrink-0" style={{ lineHeight: '24px' }}>
                              {index + 1}
                            </span>
                            <p className="text-muted-foreground text-sm leading-normal">{step}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div data-pdf-section className="bg-white dark:bg-background p-4 rounded-lg border">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <div className="flex items-center gap-2 mb-3">
                            <span className="inline-flex shrink-0" style={{ verticalAlign: 'middle' }}>
                              <Sparkles className="h-5 w-5 text-purple-500" />
                            </span>
                            <h3 className="font-semibold text-lg leading-none">Бонусы</h3>
                          </div>
                          <div className="space-y-2">
                            {result.slide6_bonuses.map((bonus, index) => (
                              <div key={index} className="flex items-start gap-2">
                                <span className="inline-flex shrink-0 mt-0.5" style={{ verticalAlign: 'top' }}>
                                  <CheckCircle2 className="h-4 w-4 text-purple-500" />
                                </span>
                                <p className="text-muted-foreground text-sm leading-tight">{bonus}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                        <div>
                          <div className="flex items-center gap-2 mb-3">
                            <span className="inline-flex shrink-0" style={{ verticalAlign: 'middle' }}>
                              <CheckCircle2 className="h-5 w-5 text-amber-500" />
                            </span>
                            <h3 className="font-semibold text-lg leading-none">Гарантии</h3>
                          </div>
                          <div className="space-y-2">
                            {result.slide6_guarantees.map((guarantee, index) => (
                              <div key={index} className="flex items-start gap-2">
                                <span className="inline-flex shrink-0 mt-0.5" style={{ verticalAlign: 'top' }}>
                                  <CheckCircle2 className="h-4 w-4 text-amber-500" />
                                </span>
                                <p className="text-muted-foreground text-sm leading-tight">{guarantee}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div data-pdf-section className="bg-white dark:bg-background border-l-4 border-l-primary bg-primary/5 p-4 rounded-lg">
                      <p className="text-foreground leading-relaxed font-bold mb-3">
                        {result.slide7_cta}
                      </p>
                      <div className="space-y-2">
                        {result.slide7_next_steps.map((step, index) => (
                          <div key={index} className="flex items-center gap-2">
                            <span className="inline-flex shrink-0 items-center justify-center w-5 h-5 rounded text-xs font-medium bg-secondary text-secondary-foreground" style={{ lineHeight: '20px' }}>
                              {index + 1}
                            </span>
                            <p className="text-muted-foreground text-sm leading-normal">{step}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          )}

          {!result && !proposalMutation.isPending && !proposalMutation.isError && (
            <Card>
              <CardContent className="p-12">
                <div className="flex flex-col items-center gap-4 text-center text-muted-foreground">
                  <FileText className="h-12 w-12" />
                  <div>
                    <p className="font-medium text-foreground">Заполните форму слева</p>
                    <p className="text-sm">и получите готовое КП за несколько секунд</p>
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
