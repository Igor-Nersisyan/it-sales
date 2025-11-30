import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useThemeSafe } from "./theme-provider";

export function ThemeToggle() {
  const { theme, toggleTheme, mounted } = useThemeSafe();

  if (!mounted) {
    return <Button size="icon" variant="ghost" className="h-9 w-9" disabled />;
  }

  return (
    <Button
      size="icon"
      variant="ghost"
      onClick={toggleTheme}
      data-testid="button-theme-toggle"
      className="h-9 w-9"
    >
      {theme === "light" ? (
        <Moon className="h-4 w-4" />
      ) : (
        <Sun className="h-4 w-4" />
      )}
      <span className="sr-only">Toggle theme</span>
    </Button>
  );
}
