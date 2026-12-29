import type { ReactNode } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { CalendarDays, ClipboardList, DoorOpen, LogOut, Users as UsersIcon } from "lucide-react";

import { AppShell, type NavItem } from "@/components/layout/AppShell";
import { BrandMark } from "@/components/BrandMark";
import { Button } from "@/components/ui/button";
import { RequireAdmin, RequireSignIn, signOut, useUser } from "@/lib/auth";
import Calendar from "./pages/Calendar";
import Login from "./pages/Login";
import MyBookings from "./pages/MyBookings";
import Rooms from "./pages/Rooms";
import Users from "./pages/Users";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});

function SignedInShell({ children }: { children: ReactNode }) {
  const user = useUser();
  const nav: NavItem[] = [
    { label: "Calendar", href: "/", icon: CalendarDays },
    { label: "My bookings", href: "/bookings", icon: ClipboardList },
    ...(user?.role === "admin"
      ? [
          { label: "Rooms", href: "/rooms", icon: DoorOpen },
          { label: "Users", href: "/users", icon: UsersIcon },
        ]
      : []),
  ];

  return (
    <AppShell
      appName="RoomBook"
      logo={<BrandMark className="size-6 text-primary" />}
      nav={nav}
      footer={
        <div className="space-y-3 p-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{user?.name}</p>
            <p className="truncate text-xs capitalize text-muted-foreground">{user?.role}</p>
          </div>
          <Button variant="outline" className="w-full justify-start" onClick={signOut}>
            <LogOut className="size-4" />
            Sign out
          </Button>
        </div>
      }
    >
      {children}
    </AppShell>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="/*"
            element={
              <RequireSignIn>
                <SignedInShell>
                  <Routes>
                    <Route index element={<Calendar />} />
                    <Route path="bookings" element={<MyBookings />} />
                    <Route
                      path="rooms"
                      element={
                        <RequireAdmin>
                          <Rooms />
                        </RequireAdmin>
                      }
                    />
                    <Route
                      path="users"
                      element={
                        <RequireAdmin>
                          <Users />
                        </RequireAdmin>
                      }
                    />
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </SignedInShell>
              </RequireSignIn>
            }
          />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
