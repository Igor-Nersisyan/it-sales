import { useLocation, Link } from "wouter";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarFooter,
} from "@/components/ui/sidebar";
import { 
  Headphones, 
  FileText, 
  MessageSquareText, 
  GraduationCap,
  Server,
  BarChart3
} from "lucide-react";

const menuItems = [
  {
    title: "Нейро-КК",
    description: "Контроль качества",
    url: "/",
    icon: Headphones,
  },
  {
    title: "Генератор КП",
    description: "Коммерческие предложения",
    url: "/proposals",
    icon: FileText,
  },
  {
    title: "Скрипты продаж",
    description: "Генератор скриптов",
    url: "/scripts",
    icon: MessageSquareText,
  },
  {
    title: "Тренажёр",
    description: "Тренировка менеджера",
    url: "/trainer",
    icon: GraduationCap,
  },
  {
    title: "Дашборд РОП",
    description: "Аналитика тренировок",
    url: "/rop",
    icon: BarChart3,
  },
];

export function AppSidebar() {
  const [location] = useLocation();

  return (
    <Sidebar>
      <SidebarHeader className="p-6 border-b border-sidebar-border">
        <Link href="/" className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary">
            <Server className="h-5 w-5 text-primary-foreground" />
          </div>
          <div className="flex flex-col">
            <span className="font-semibold text-sidebar-foreground">IT Sales</span>
            <span className="text-xs text-muted-foreground">Автоматизация</span>
          </div>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="px-4 text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Инструменты
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {menuItems.map((item) => {
                const isActive = location === item.url;
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive}
                      className="h-auto py-3"
                      data-testid={`nav-${item.url.replace("/", "") || "home"}`}
                    >
                      <Link href={item.url}>
                        <item.icon className="h-5 w-5" />
                        <div className="flex flex-col items-start">
                          <span className="font-medium">{item.title}</span>
                          <span className="text-xs text-muted-foreground">{item.description}</span>
                        </div>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="p-4 border-t border-sidebar-border">
        <div className="text-xs text-muted-foreground text-center">
          IT-Аутсорсинг Pro
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
