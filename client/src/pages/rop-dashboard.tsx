import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { 
  Loader2, 
  Users, 
  Award,
  TrendingUp,
  TrendingDown,
  BarChart3,
  Calendar,
  Target,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Phone,
  MessageSquare
} from "lucide-react";
import type { TrainingSession, Manager } from "@shared/schema";

const LEVEL_LABELS: Record<string, string> = {
  level1: "Легко",
  level2: "Средний",
  level3: "Сложный",
  level4: "Эксперт",
};

const SKILL_NAMES: Record<string, string> = {
  greeting: "Приветствие",
  needsIdentification: "Потребности",
  objectionHandling: "Возражения",
  valueProposition: "Ценность",
  closing: "Закрытие",
};

function getScoreColor(score: number): string {
  if (score >= 8) return "text-green-600 dark:text-green-400";
  if (score >= 6) return "text-yellow-600 dark:text-yellow-400";
  if (score >= 4) return "text-orange-600 dark:text-orange-400";
  return "text-red-600 dark:text-red-400";
}

function getScoreBadgeVariant(score: number): "default" | "secondary" | "destructive" {
  if (score >= 7) return "default";
  if (score >= 5) return "secondary";
  return "destructive";
}

export default function RopDashboard() {
  const sessionsQuery = useQuery<TrainingSession[]>({
    queryKey: ["/api/training-sessions"],
  });

  const managersQuery = useQuery<Manager[]>({
    queryKey: ["/api/managers"],
  });

  const sessions = sessionsQuery.data || [];
  const managers = managersQuery.data || [];

  const isLoading = sessionsQuery.isLoading || managersQuery.isLoading;

  const managerStats = managers.map(manager => {
    const managerSessions = sessions.filter(s => s.managerId === manager.id);
    const managerVoiceSessions = managerSessions.filter(s => s.isVoiceCall);
    const managerTextSessions = managerSessions.filter(s => !s.isVoiceCall);
    const avgScore = managerSessions.length > 0 
      ? managerSessions.reduce((sum, s) => sum + s.score, 0) / managerSessions.length 
      : 0;
    
    const avgSkills = managerSessions.length > 0 ? {
      greeting: managerSessions.reduce((sum, s) => sum + s.skillScores.greeting, 0) / managerSessions.length,
      needsIdentification: managerSessions.reduce((sum, s) => sum + s.skillScores.needsIdentification, 0) / managerSessions.length,
      objectionHandling: managerSessions.reduce((sum, s) => sum + s.skillScores.objectionHandling, 0) / managerSessions.length,
      valueProposition: managerSessions.reduce((sum, s) => sum + s.skillScores.valueProposition, 0) / managerSessions.length,
      closing: managerSessions.reduce((sum, s) => sum + s.skillScores.closing, 0) / managerSessions.length,
    } : null;

    const lastSession = managerSessions[0];
    const previousSession = managerSessions[1];
    const trend = lastSession && previousSession 
      ? lastSession.score - previousSession.score 
      : 0;

    return {
      manager,
      sessions: managerSessions,
      voiceSessionCount: managerVoiceSessions.length,
      textSessionCount: managerTextSessions.length,
      avgScore,
      avgSkills,
      lastSession,
      trend,
    };
  }).sort((a, b) => b.avgScore - a.avgScore);

  const totalSessions = sessions.length;
  const voiceSessions = sessions.filter(s => s.isVoiceCall);
  const textSessions = sessions.filter(s => !s.isVoiceCall);
  const avgTeamScore = sessions.length > 0 
    ? sessions.reduce((sum, s) => sum + s.score, 0) / sessions.length 
    : 0;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-8rem)]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight" data-testid="page-title">
          Дашборд РОП
        </h1>
        <p className="text-muted-foreground mt-2">
          Отслеживайте прогресс тренировок менеджеров
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Менеджеров</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{managers.length}</div>
            <p className="text-xs text-muted-foreground">
              активных в системе
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Тренировок</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalSessions}</div>
            <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
              <span className="flex items-center gap-1">
                <MessageSquare className="h-3 w-3" />
                {textSessions.length} чат
              </span>
              <span className="flex items-center gap-1">
                <Phone className="h-3 w-3" />
                {voiceSessions.length} голос
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Средний балл</CardTitle>
            <Award className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${getScoreColor(avgTeamScore)}`}>
              {avgTeamScore.toFixed(1)}
            </div>
            <p className="text-xs text-muted-foreground">
              по команде
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Лидер</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold truncate">
              {managerStats[0]?.manager.name || "—"}
            </div>
            <p className="text-xs text-muted-foreground">
              лучший результат
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5" />
                Рейтинг менеджеров
              </CardTitle>
              <CardDescription>
                Средние оценки по результатам тренировок
              </CardDescription>
            </CardHeader>
            <CardContent>
              {managers.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Users className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p>Нет данных</p>
                  <p className="text-sm">Добавьте менеджеров и проведите тренировки</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {managerStats.map((stat, index) => (
                    <div key={stat.manager.id} className="flex items-center gap-4">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-sm font-bold">
                        {index + 1}
                      </div>
                      <Avatar>
                        <AvatarFallback className="bg-primary/10 text-primary">
                          {stat.manager.name.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-medium truncate">{stat.manager.name}</p>
                          <div className="flex items-center gap-2 shrink-0">
                            {stat.trend !== 0 && (
                              <span className={`flex items-center text-xs ${stat.trend > 0 ? "text-green-600" : "text-red-600"}`}>
                                {stat.trend > 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                                {Math.abs(stat.trend).toFixed(1)}
                              </span>
                            )}
                            <Badge variant={getScoreBadgeVariant(stat.avgScore)}>
                              {stat.avgScore.toFixed(1)}
                            </Badge>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <Progress value={stat.avgScore * 10} className="h-2 flex-1" />
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground shrink-0">
                            <span className="flex items-center gap-0.5" title="Текстовые тренировки">
                              <MessageSquare className="h-3 w-3" />
                              {stat.textSessionCount}
                            </span>
                            <span className="flex items-center gap-0.5" title="Голосовые тренировки">
                              <Phone className="h-3 w-3" />
                              {stat.voiceSessionCount}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-1">
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Последние тренировки
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[300px]">
                {sessions.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Target className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">Нет тренировок</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {sessions.slice(0, 10).map((session) => (
                      <div key={session.id} className="flex items-start gap-3 p-2 rounded-lg hover:bg-muted/50">
                        <Avatar className="h-8 w-8">
                          <AvatarFallback className="text-xs bg-primary/10 text-primary">
                            {session.managerName.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-medium truncate">{session.managerName}</p>
                            <Badge variant={getScoreBadgeVariant(session.score)} className="shrink-0">
                              {session.score}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                            {session.isVoiceCall ? (
                              <span className="flex items-center gap-0.5" title="Голосовой звонок">
                                <Phone className="h-3 w-3" />
                              </span>
                            ) : (
                              <span className="flex items-center gap-0.5" title="Текстовый чат">
                                <MessageSquare className="h-3 w-3" />
                              </span>
                            )}
                            <span>{LEVEL_LABELS[session.level] || session.level}</span>
                            <span>•</span>
                            <span>{new Date(session.createdAt).toLocaleDateString("ru-RU")}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </CardContent>
          </Card>
        </div>
      </div>

      {sessions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Детальная таблица тренировок</CardTitle>
            <CardDescription>
              Все результаты тренировок с оценками по навыкам
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-2 font-medium">Менеджер</th>
                    <th className="text-center py-3 px-2 font-medium">Тип</th>
                    <th className="text-left py-3 px-2 font-medium">Уровень</th>
                    <th className="text-left py-3 px-2 font-medium">Дата</th>
                    <th className="text-center py-3 px-2 font-medium">Общий</th>
                    {Object.keys(SKILL_NAMES).map(skill => (
                      <th key={skill} className="text-center py-3 px-2 font-medium whitespace-nowrap">
                        {SKILL_NAMES[skill]}
                      </th>
                    ))}
                    <th className="text-left py-3 px-2 font-medium">Резюме</th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.map((session) => (
                    <tr key={session.id} className="border-b hover:bg-muted/50">
                      <td className="py-3 px-2">
                        <div className="flex items-center gap-2">
                          <Avatar className="h-6 w-6">
                            <AvatarFallback className="text-xs">
                              {session.managerName.charAt(0).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <span className="truncate max-w-[120px]">{session.managerName}</span>
                        </div>
                      </td>
                      <td className="py-3 px-2 text-center">
                        {session.isVoiceCall ? (
                          <span className="flex items-center justify-center" title="Голосовой звонок">
                            <Phone className="h-4 w-4 text-primary" />
                          </span>
                        ) : (
                          <span className="flex items-center justify-center" title="Текстовый чат">
                            <MessageSquare className="h-4 w-4 text-muted-foreground" />
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-2">
                        <Badge variant="outline" className="whitespace-nowrap">
                          {LEVEL_LABELS[session.level] || session.level}
                        </Badge>
                      </td>
                      <td className="py-3 px-2 text-muted-foreground whitespace-nowrap">
                        {new Date(session.createdAt).toLocaleDateString("ru-RU")}
                      </td>
                      <td className="py-3 px-2 text-center">
                        <Badge variant={getScoreBadgeVariant(session.score)}>
                          {session.score}
                        </Badge>
                      </td>
                      {Object.keys(SKILL_NAMES).map(skill => {
                        const score = session.skillScores[skill as keyof typeof session.skillScores];
                        return (
                          <td key={skill} className="py-3 px-2 text-center">
                            <span className={getScoreColor(score)}>{score}</span>
                          </td>
                        );
                      })}
                      <td className="py-3 px-2">
                        <p className="text-muted-foreground text-xs max-w-[200px] truncate" title={session.summary}>
                          {session.summary}
                        </p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
