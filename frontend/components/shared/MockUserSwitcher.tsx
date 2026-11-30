"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { MOCK_USERS, switchMockUser, getCurrentMockUserKey, isMockMode } from "@/lib/auth";
import { Users, AlertTriangle } from "lucide-react";

/**
 * Development-only component to switch between mock users.
 * Shows prominent warning that this is mock mode.
 */
export function MockUserSwitcher() {
  const [isOpen, setIsOpen] = useState(false);
  const currentKey = getCurrentMockUserKey();

  // Only show in mock mode
  if (!isMockMode()) return null;

  // Hide in production
  if (process.env.NODE_ENV === "production") return null;

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {/* Floating Button */}
      {!isOpen && (
        <Button
          onClick={() => setIsOpen(true)}
          className="rounded-full shadow-lg"
          size="lg"
          variant="default"
        >
          <Users className="mr-2 h-4 w-4" />
          Mock Mode
        </Button>
      )}

      {/* Switcher Panel */}
      {isOpen && (
        <Card className="w-80 p-4 shadow-2xl">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-warning" />
              <h3 className="font-semibold">Development Mode</h3>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setIsOpen(false)}>
              ✕
            </Button>
          </div>

          <div className="mb-4 rounded-lg bg-warning/10 p-3 text-sm text-warning-foreground">
            <strong>Mock Data Active</strong>
            <br />
            All data is stored in localStorage only.
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium text-muted-foreground">Switch User:</p>
            {Object.entries(MOCK_USERS).map(([key, user]) => (
              <Button
                key={key}
                onClick={() => switchMockUser(key as keyof typeof MOCK_USERS)}
                variant={currentKey === key ? "default" : "outline"}
                className="w-full justify-start"
                size="sm"
              >
                <div className="text-left">
                  <div className="font-medium">{user.fullName}</div>
                  <div className="text-xs opacity-70">
                    {user.role === "admin" ? "Admin" : user.isApprover ? "Dept Manager" : "Employee"}
                  </div>
                </div>
              </Button>
            ))}
          </div>

          <div className="mt-4 border-t pt-3 text-xs text-muted-foreground">
            Current: <strong>{MOCK_USERS[currentKey].fullName}</strong>
          </div>
        </Card>
      )}
    </div>
  );
}
